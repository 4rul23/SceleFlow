"""SCELE (Moodle Web Services) adapter, academic term detection, and HTML fallback."""

from __future__ import annotations

import asyncio
import html
import math
import re
import time
import unicodedata
from datetime import datetime, timezone
from typing import Any, Mapping, Sequence
from urllib.parse import urljoin

import httpx
from bs4 import BeautifulSoup

from app.services.rubric import infer_default_fasilkom_credits

MOODLE_MOBILE_SERVICE = "moodle_mobile_app"
REQUEST_TIMEOUT_SECONDS = 20.0
AUTH_ERROR_CODES = frozenset(
    {
        "invalidtoken",
        "invalidtokenexpired",
        "servicenotavailable",
    }
)


class SceleAuthError(Exception):
    """Authentication or token permission error from SCELE / Moodle."""

    def __init__(self, message: str, code: str = "SCELE_AUTH_ERROR") -> None:
        super().__init__(message)
        self.code = code
        self.message = message


def normalize_scele_base_url(base_url: str) -> str:
    """Trim whitespace and trailing slashes from a SCELE base URL."""
    return base_url.strip().rstrip("/")


def parse_scele_student_identity(
    site_info: Mapping[str, Any],
    idnumber: str | None = None,
) -> dict[str, str | None]:
    """Extract 10-digit UI NPM and clean full name from Moodle site info."""
    trimmed_id = (idnumber or "").strip()
    firstname = site_info.get("firstname")
    fullname = site_info.get("fullname")
    username = site_info.get("username")

    npm: str | None = None
    if trimmed_id and re.fullmatch(r"\d{10}", trimmed_id):
        npm = trimmed_id
    else:
        for field in (firstname, fullname):
            if isinstance(field, str):
                match = re.search(r"\b(\d{10})\b", field)
                if match:
                    npm = match.group(1)
                    break

    clean_full_name = ""
    for candidate in (fullname, firstname):
        if not isinstance(candidate, str) or not candidate:
            continue
        stripped = re.sub(r"\s*-\s*\d{10}\b.*$", "", candidate)
        stripped = re.sub(r"\s+", " ", stripped).strip()
        if stripped:
            clean_full_name = stripped
            break

    if not clean_full_name:
        clean_full_name = (
            (fullname.strip() if isinstance(fullname, str) else "")
            or (firstname.strip() if isinstance(firstname, str) else "")
            or (username.strip() if isinstance(username, str) else "")
            or ""
        )

    return {"npm": npm, "cleanFullName": clean_full_name}


def flatten_moodle_params(
    params: Any,
    prefix: str = "",
    target: dict[str, str] | None = None,
) -> dict[str, str]:
    """Convert nested dicts/lists into Moodle REST form-encoded bracket keys."""
    if target is None:
        target = {}
    if params is None:
        return target

    if isinstance(params, (list, tuple)):
        for index, item in enumerate(params):
            next_prefix = f"{prefix}[{index}]" if prefix else str(index)
            flatten_moodle_params(item, next_prefix, target)
        return target

    if isinstance(params, Mapping):
        for key, value in params.items():
            if value is None:
                continue
            next_prefix = f"{prefix}[{key}]" if prefix else str(key)
            flatten_moodle_params(value, next_prefix, target)
        return target

    if prefix:
        if isinstance(params, bool):
            target[prefix] = "1" if params else "0"
        else:
            target[prefix] = str(params)

    return target


def parse_entry_year_from_npm(npm: str | None) -> int | None:
    """Derive 4-digit entry year (2005..2040) from a 10-digit UI NPM."""
    if not npm:
        return None
    match = re.match(r"^(\d{2})\d{8}$", npm.strip())
    if not match:
        return None
    year = 2000 + int(match.group(1))
    return year if 2005 <= year <= 2040 else None


_PRE_SEMESTER_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(r"\bmath\s*101\b", re.IGNORECASE),
    re.compile(r"\bmatrikulasi\b", re.IGNORECASE),
    re.compile(r"\bpra[- ]?(?:kuliah|semester|kalkulus)\b", re.IGNORECASE),
    re.compile(r"\b(?:psaf|okk|pmb|orientasi)\b", re.IGNORECASE),
    re.compile(r"\bddp\s*0\b", re.IGNORECASE),
)

_STANDARD_FASILKOM_SEM1_CODE_PATTERN = re.compile(
    r"^(?:CSGE601020|CSGE601010|CSCM601150|CSGE601011|CSGE601012|CSIM601100|UIGE6000\d{2})$",
    re.IGNORECASE,
)

_STANDARD_FASILKOM_SEM1_NAME_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(
        r"dasar[- ]?dasar\s+pemrograman\s*1\b|\bddp\s*1\b", re.IGNORECASE
    ),
    re.compile(
        r"matematika\s+diskr[ei]t\s*1\b|\bmatdis\s*1\b|\bmd\s*1\b",
        re.IGNORECASE,
    ),
    re.compile(r"pengantar\s+sistem\s+di[gj]ital\b|\bpsd\b", re.IGNORECASE),
    re.compile(r"\bkalkulus\s*1\b", re.IGNORECASE),
    re.compile(
        r"\bmpkt\b|pengembangan\s+karakter|bahasa\s+inggris|bahasa\s+indonesia|\bagama\b|pancasila|kewarganegaraan|academic\s+english",
        re.IGNORECASE,
    ),
    re.compile(
        r"pengantar\s+sistem\s+informasi|dasar[- ]?dasar\s+sistem\s+informasi|manajemen\s*(?:&|dan)\s*bisnis|pengantar\s+bisnis",
        re.IGNORECASE,
    ),
)


def is_pre_semester_non_credit_course(name: str, code: str) -> bool:
    """Return True if course is a pre-semester/matrikulasi/orientation course."""
    combined = f"{code} {name}".strip()
    return any(pattern.search(combined) for pattern in _PRE_SEMESTER_PATTERNS)


def is_standard_fasilkom_semester1_course(name: str, code: str) -> bool:
    """Return True if course matches standard Fasilkom Semester 1 curriculum."""
    trimmed_code = code.strip()
    if (
        trimmed_code.upper() == "PSD"
        or _STANDARD_FASILKOM_SEM1_CODE_PATTERN.fullmatch(trimmed_code)
    ):
        return True
    return any(
        pattern.search(name)
        for pattern in _STANDARD_FASILKOM_SEM1_NAME_PATTERNS
    )


_TERM_ORDER: dict[str, dict[str, Any]] = {
    "gasal": {"canonical": "Gasal", "order": 1},
    "ganjil": {"canonical": "Gasal", "order": 1},
    "genap": {"canonical": "Genap", "order": 2},
    "pendek": {"canonical": "Pendek", "order": 3},
}


def parse_academic_term(text: str) -> dict[str, Any] | None:
    """Parse UI academic term labels like 'Gasal 2025/2026' or '2025/2026 Genap'."""
    normalized = text.strip()
    if not normalized:
        return None

    term_first = re.search(
        r"(?:Semester\s+)?(Gasal|Ganjil|Genap|Pendek)\s+(\d{4}(?:\s*/\s*\d{4})?)",
        normalized,
        re.IGNORECASE,
    )
    year_first = re.search(
        r"(\d{4}(?:\s*/\s*\d{4})?)\s*[-\u2013/]?\s*(?:Semester\s+)?(Gasal|Ganjil|Genap|Pendek)",
        normalized,
        re.IGNORECASE,
    )

    raw_term = (
        term_first.group(1)
        if term_first
        else (year_first.group(2) if year_first else None)
    )
    raw_year = (
        term_first.group(2)
        if term_first
        else (year_first.group(1) if year_first else None)
    )
    if not raw_term or not raw_year:
        return None

    meta = _TERM_ORDER.get(raw_term.lower())
    if not meta:
        return None

    clean_year = re.sub(r"\s+", "", raw_year)
    try:
        start_year = int(clean_year[:4])
    except ValueError:
        return None

    return {
        "label": f"{meta['canonical']} {clean_year}",
        "startYear": start_year,
        "order": meta["order"],
        "sortRank": start_year * 10 + meta["order"],
    }


def _get_category_entry(
    category_map: Mapping[Any, Any],
    category_id: int,
) -> Any:
    if category_id in category_map:
        return category_map[category_id]
    return category_map.get(str(category_id))


def _collect_category_names(
    category_id: int | None,
    category_map: Mapping[Any, Any],
) -> list[str]:
    if not category_id:
        return []
    names: list[str] = []
    visited: set[int] = set()
    current_id: int | None = category_id

    while current_id and current_id not in visited:
        visited.add(current_id)
        entry = _get_category_entry(category_map, current_id)
        if not entry:
            break

        if isinstance(entry, str):
            names.append(entry)
            break

        entry_name = entry.get("name") if isinstance(entry, Mapping) else None
        if entry_name:
            names.append(str(entry_name))

        entry_parent = (
            entry.get("parent") if isinstance(entry, Mapping) else None
        )
        if isinstance(entry_parent, int) and entry_parent > 0:
            current_id = entry_parent
            continue

        entry_path = entry.get("path") if isinstance(entry, Mapping) else None
        if isinstance(entry_path, str) and entry_path:
            ancestor_ids: list[int] = []
            for part in entry_path.split("/"):
                part = part.strip()
                if not part:
                    continue
                try:
                    parsed_id = int(part)
                except ValueError:
                    continue
                if parsed_id > 0 and parsed_id not in visited:
                    ancestor_ids.append(parsed_id)
            for ancestor_id in reversed(ancestor_ids):
                visited.add(ancestor_id)
                ancestor = _get_category_entry(category_map, ancestor_id)
                if isinstance(ancestor, str):
                    names.append(ancestor)
                elif isinstance(ancestor, Mapping) and ancestor.get("name"):
                    names.append(str(ancestor["name"]))
        break

    return names


def _is_within_date_window(course: Mapping[str, Any], now_ms: int) -> bool:
    start_sec = course.get("startdate") or 0
    end_sec = course.get("enddate") or 0
    if not isinstance(start_sec, (int, float)) or start_sec <= 0:
        return False
    start_ms = start_sec * 1000
    end_ms = (
        end_sec * 1000
        if isinstance(end_sec, (int, float)) and end_sec > 0
        else float("inf")
    )
    return start_ms <= now_ms <= end_ms


def detect_current_semester(
    courses: Sequence[Mapping[str, Any]],
    category_map: Mapping[Any, Any],
    now_ms: int | None = None,
) -> dict[str, Any]:
    """Detect the active academic semester and tag each Moodle course."""
    if not courses:
        return {"activeSemesterLabel": None, "courses": []}

    effective_now_ms = int(time.time() * 1000) if now_ms is None else now_ms

    parsed_items: list[dict[str, Any]] = []
    for course in courses:
        category_id = (
            course.get("categoryid")
            if course.get("categoryid") is not None
            else course.get("category")
        )
        category_names = _collect_category_names(category_id, category_map)

        parsed_term: dict[str, Any] | None = None
        for cat_name in category_names:
            parsed_term = parse_academic_term(cat_name)
            if parsed_term:
                break

        if not parsed_term:
            for fallback_text in (
                course.get("fullname") or "",
                course.get("displayname") or "",
                course.get("shortname") or "",
            ):
                parsed_term = parse_academic_term(str(fallback_text))
                if parsed_term:
                    break

        fallback_category = (
            category_names[0].strip()
            if category_names and category_names[0].strip()
            else None
        )

        parsed_items.append(
            {
                "course": course,
                "parsedTerm": parsed_term,
                "semesterLabel": (
                    parsed_term["label"] if parsed_term else fallback_category
                ),
                "activeByWindow": _is_within_date_window(
                    course, effective_now_ms
                ),
            }
        )

    recognized_terms = [
        item for item in parsed_items if item["parsedTerm"] is not None
    ]

    if recognized_terms:
        active_window_terms = [
            item for item in recognized_terms if item["activeByWindow"]
        ]
        pool = active_window_terms if active_window_terms else recognized_terms

        best_term = pool[0]["parsedTerm"]
        for item in pool:
            if (
                item["parsedTerm"]
                and item["parsedTerm"]["sortRank"] > best_term["sortRank"]
            ):
                best_term = item["parsedTerm"]

        return {
            "activeSemesterLabel": best_term["label"],
            "courses": [
                {
                    "course": item["course"],
                    "semesterLabel": item["semesterLabel"],
                    "isCurrentSemester": (
                        item["parsedTerm"] is not None
                        and item["parsedTerm"]["label"] == best_term["label"]
                    ),
                    "termRank": (
                        item["parsedTerm"]["sortRank"]
                        if item["parsedTerm"]
                        else None
                    ),
                    "parsedTerm": item["parsedTerm"],
                }
                for item in parsed_items
            ],
        }

    active_window_items = [
        item for item in parsed_items if item["activeByWindow"]
    ]
    if active_window_items:
        active_ids = {item["course"].get("id") for item in active_window_items}
        return {
            "activeSemesterLabel": active_window_items[0]["semesterLabel"],
            "courses": [
                {
                    "course": item["course"],
                    "semesterLabel": item["semesterLabel"],
                    "isCurrentSemester": item["course"].get("id") in active_ids,
                    "termRank": None,
                    "parsedTerm": item["parsedTerm"],
                }
                for item in parsed_items
            ],
        }

    max_start = max(
        [0, *(item["course"].get("startdate") or 0 for item in parsed_items)]
    )
    newest_ids = {
        item["course"].get("id")
        for item in parsed_items
        if (
            (item["course"].get("startdate") or 0) == max_start
            if max_start > 0
            else True
        )
    }

    return {
        "activeSemesterLabel": None,
        "courses": [
            {
                "course": item["course"],
                "semesterLabel": item["semesterLabel"],
                "isCurrentSemester": item["course"].get("id") in newest_ids,
                "termRank": None,
                "parsedTerm": item["parsedTerm"],
            }
            for item in parsed_items
        ],
    }


_TERM_CODE_PATTERN = re.compile(
    r"^(?:GSL|GNP|PDK|SEM)\d{4}$", re.IGNORECASE
)
_SHORTNAME_COURSE_CODE_PATTERN = re.compile(
    r"^\d{4}-(?:GSL|GNP|PDK)-([A-Z0-9_-]+)$", re.IGNORECASE
)


def extract_course_code(course: Mapping[str, Any]) -> str:
    """Extract course code from Moodle shortname, fullname, or displayname."""
    shortname = str(course.get("shortname") or "").strip()
    if shortname:
        short_match = _SHORTNAME_COURSE_CODE_PATTERN.match(shortname)
        if short_match and short_match.group(1):
            return short_match.group(1).upper()[:32]

    sources = (
        shortname,
        str(course.get("fullname") or ""),
        str(course.get("displayname") or ""),
    )
    for text in sources:
        for match in re.finditer(r"\b([A-Z]{2,6}\d{4,6})\b", text):
            candidate = match.group(1)
            if candidate and not _TERM_CODE_PATTERN.match(candidate):
                return candidate[:32]
    return ""


def decode_html_entities(text: str) -> str:
    """Decode HTML entities and normalize non-breaking spaces."""
    return html.unescape(text).replace("\xa0", " ")


def clean_assignment_title(
    raw: str | None, fallback: str = "Tugas SCELE"
) -> str:
    """Clean and truncate an assignment or quiz title."""
    cleaned = re.sub(r"\s+", " ", decode_html_entities(raw or "")).strip()
    return (cleaned or fallback)[:200]


def normalize_event_key(raw: str | None) -> str:
    """Normalize an item title for deduplication across Moodle endpoints."""
    if not raw:
        return ""
    decoded = decode_html_entities(raw).lower().strip()
    stripped = re.sub(
        r"\s+(?:is\s+due|closes)\s*[.!?]*\s*$",
        "",
        decoded,
        flags=re.IGNORECASE,
    )
    return "".join(
        ch
        for ch in stripped
        if not ch.isspace()
        and unicodedata.category(ch)[0] not in ("P", "S", "Z")
    ).strip()


def normalize_task_title_key(raw: str | None) -> str:
    """Mirror ``normalizeTaskTitleKey`` in apps/web/src/routes/assignments.tsx.

    Lowercase, strip a trailing " is due" / " closes" / " opens", replace
    every run of characters that are not unicode letters/digits/whitespace
    with a space, collapse whitespace, and trim.
    """
    if not raw:
        return ""
    lowered = decode_html_entities(str(raw)).lower()
    lowered = re.sub(r"\s+(?:is\s+due|closes|opens)\s*$", "", lowered)
    # ``\w`` (unicode) keeps letters/digits; the ``|_`` alternative also
    # drops underscores, matching TS ``[^\p{L}\p{N}\s]+``.
    lowered = re.sub(r"(?:[^\w\s]|_)+", " ", lowered)
    return re.sub(r"\s+", " ", lowered).strip()


def _is_course_total_grade_item(item: Mapping[str, Any]) -> bool:
    """True for aggregate "Course total" grade items (never an assignment)."""
    name = item.get("name")
    return bool(name) and normalize_task_title_key(str(name)) == "course total"


def _item_module_of(item: Mapping[str, Any]) -> str:
    raw = item.get("itemModule") or item.get("item_module")
    return str(raw).strip().lower() if isinstance(raw, str) else ""


def _expected_module_for_assignment(assignment_id: str) -> str:
    if assignment_id.startswith("quiz-") or assignment_id.startswith("gradequiz-"):
        return "quiz"
    if assignment_id.startswith("gradeassign-"):
        return "assign"
    if assignment_id.isdigit():
        # Plain numeric ids are mod_assign instance ids in this system.
        return "assign"
    return ""


def _module_compatible(item_module: str, expected_module: str) -> bool:
    if not expected_module or not item_module:
        return True
    return item_module == expected_module


_STEM_KIND_PATTERN = (
    r"(pre class quiz|tugas individu|tugas kelompok|tugas mandiri|"
    r"lab|kuis|quiz|tugas|tm|pr)"
)


def _stem_kind_canonical(raw_kind: str) -> str:
    kind = re.sub(r"\s+", " ", raw_kind.strip().lower())
    if kind == "quiz":
        return "kuis"
    return kind


def _title_stems(title_key: str) -> list[tuple[str, int]]:
    """All (kind, number) stems in a normalized title, e.g. lab 1, kuis 2."""
    return [
        (_stem_kind_canonical(kind), int(num))
        for kind, num in re.findall(rf"\b{_STEM_KIND_PATTERN}\s*(\d+)\b", title_key)
    ]


def _is_combined_multi_item_title(title_key: str) -> bool:
    """True for range/composite titles covering several graded items.

    Examples: "lab 00 09 lengkap ...", "tugas individu 1 4 ...",
    "praktikum lab 1 6 tugas mandiri 1 4". A single score mirror cannot
    represent those; exact-title matches above still win, but prefix/stem
    tiers must not pick just the first item.
    """
    if re.search(rf"\b{_STEM_KIND_PATTERN}\s+(\d+)\s+(\d+)\b", title_key):
        return True
    return len(set(_title_stems(title_key))) > 1


def find_matching_grade_item(
    lms_assignment_id: Any,
    title: Any,
    grade_items: Any,
    lms_grade_item_id: Any = None,
) -> Mapping[str, Any] | None:
    """Find the SCELE grade item mirroring an assignment (single matcher).

    Used in the adapter when assembling synced assignments, in
    ``sync_service`` at persist time, and for live DTO resolution.
    ``grade_items`` must already be scoped to the assignment's own course.
    Rules, in order:

    0. Stored link: ``lms_grade_item_id`` equals the grade item id (the
       link persisted at sync time; also ``manual:<assignmentId>``).
    1. Synthetic-id match: ``gradequiz-<id>`` / ``gradeassign-<id>`` grade
       item id equal to the suffix.
    2. Instance match (name-proof): the assignment instance id parsed from
       ``lms_assignment_id`` (``quiz-<id>``, plain numeric assign id)
       equals the grade item's ``itemInstance`` within a compatible
       ``itemModule``. This is what keeps dynamic lab titles connected.
    3. Grade-item-id match: grade item id exactly equal to
       ``lms_assignment_id`` (legacy/synthetic records).
    4. Exact normalized-title match (``normalize_task_title_key``),
       preferring a graded item (``score is not None``).
    5. Word-boundary prefix match, either direction (longest overlap wins,
       graded breaks ties) -- handles long assignment titles such as
       "Kuis 1 DDP 1 (...)"/"UTS Dasar-Dasar Pemrograman 1" and grade-item
       names carrying a suffix such as "Lab 09 Tito".
    6. Stem match: first (kind, number) stem equal, ignoring zero padding
       ("Lab 1" == "Lab 01"), within a compatible module.

    Combined/range titles (one assignment covering several grade items)
    are rejected by tiers 5-6: no single score can mirror them.
    "Course total" items are skipped defensively (the extractor already
    drops ``itemtype`` course/category items). Returned ``score`` /
    ``maxScore`` are the raw graderaw/grademax values stored on the grade
    item dicts -- never converted to a percentage.
    """
    if not isinstance(grade_items, (list, tuple)):
        return None
    items = [
        item
        for item in grade_items
        if isinstance(item, Mapping) and not _is_course_total_grade_item(item)
    ]
    if not items:
        return None

    def _prefer_graded(
        candidates: list[Mapping[str, Any]],
    ) -> Mapping[str, Any] | None:
        best: Mapping[str, Any] | None = None
        for candidate in candidates:
            if best is None or (
                best.get("score") is None and candidate.get("score") is not None
            ):
                best = candidate
        return best

    assignment_id = str(lms_assignment_id).strip() if lms_assignment_id else ""

    # 0. Persisted link.
    stored_grade_item_id = (
        str(lms_grade_item_id).strip() if lms_grade_item_id else ""
    )
    if stored_grade_item_id:
        hit = _prefer_graded(
            [
                item
                for item in items
                if item.get("id") is not None
                and str(item.get("id")) == stored_grade_item_id
            ]
        )
        if hit is not None:
            return hit

    # 1. Synthetic backfill ids encode the grade item id directly.
    for prefix in ("gradequiz-", "gradeassign-"):
        if assignment_id.startswith(prefix):
            suffix = assignment_id[len(prefix) :].strip()
            if suffix:
                hit = _prefer_graded(
                    [
                        item
                        for item in items
                        if item.get("id") is not None
                        and str(item.get("id")) == suffix
                    ]
                )
                if hit is not None:
                    return hit
            break

    expected_module = _expected_module_for_assignment(assignment_id)

    # 2. Instance match (itemmodule + iteminstance), name-proof.
    instance_id = ""
    if assignment_id.startswith("quiz-"):
        instance_id = assignment_id[len("quiz-") :].strip()
    elif assignment_id.isdigit():
        instance_id = assignment_id
    if instance_id:
        hit = _prefer_graded(
            [
                item
                for item in items
                if item.get("itemInstance") is not None
                and str(item.get("itemInstance")) == instance_id
                and _module_compatible(_item_module_of(item), expected_module)
            ]
        )
        if hit is not None:
            return hit

    # 3. Legacy exact grade-item-id match.
    if assignment_id:
        hit = _prefer_graded(
            [
                item
                for item in items
                if item.get("id") is not None
                and str(item.get("id")) == assignment_id
            ]
        )
        if hit is not None:
            return hit

    title_key = normalize_task_title_key(
        str(title) if isinstance(title, str) else None
    )
    if not title_key:
        return None

    def _name_key(item: Mapping[str, Any]) -> str:
        item_name = item.get("name")
        return normalize_task_title_key(
            item_name if isinstance(item_name, str) else None
        )

    # 4. Exact normalized title.
    hit = _prefer_graded([item for item in items if _name_key(item) == title_key])
    if hit is not None:
        return hit

    # Combined/range titles cover several grade items; a single mirror
    # score would silently misrepresent them.
    if _is_combined_multi_item_title(title_key):
        return None

    # 5. Word-boundary prefix, either direction; longest overlap wins.
    prefix_candidates: list[tuple[int, Mapping[str, Any]]] = []
    for item in items:
        if not _module_compatible(_item_module_of(item), expected_module):
            continue
        name_key = _name_key(item)
        if not name_key:
            continue
        if title_key.startswith(name_key + " "):
            prefix_candidates.append((len(name_key), item))
        elif name_key.startswith(title_key + " "):
            prefix_candidates.append((len(title_key), item))
    if prefix_candidates:
        max_overlap = max(overlap for overlap, _ in prefix_candidates)
        return _prefer_graded(
            [item for overlap, item in prefix_candidates if overlap == max_overlap]
        )

    # 6. Stem match (kind + number, zero-padding insensitive).
    title_stems = _title_stems(title_key)
    if title_stems:
        wanted = title_stems[0]
        return _prefer_graded(
            [
                item
                for item in items
                if _module_compatible(_item_module_of(item), expected_module)
                and _title_stems(_name_key(item))[:1] == [wanted]
            ]
        )
    return None


def clean_course_name(course: Mapping[str, Any]) -> str:
    """Strip class-track tags and academic term suffixes from a Moodle course name."""
    raw_source = (
        course.get("fullname")
        or course.get("displayname")
        or course.get("shortname")
        or ""
    )
    decoded = decode_html_entities(str(raw_source))
    decoded = re.sub(
        r"^\s*(?:\[(?:Reg|KI|Par|Ext)\]\s*)+",
        "",
        decoded,
        flags=re.IGNORECASE,
    )
    decoded = re.sub(
        r"(?:^|\s)\d{4}(?:\s*[-\u2013/]\s*\d{4})?\s*[-\u2013/]?\s*(?:Semester\s+)?(?:Gasal|Ganjil|Genap|Pendek)\b",
        " ",
        decoded,
        flags=re.IGNORECASE,
    )
    decoded = re.sub(
        r"(?:^|\s)(?:Semester\s+)?(?:Gasal|Ganjil|Genap|Pendek)\s+\d{4}(?:\s*[-\u2013/]\s*\d{4})?\b",
        " ",
        decoded,
        flags=re.IGNORECASE,
    )
    decoded = re.sub(r"\s+", " ", decoded).strip()
    course_id = course.get("id", "")
    return (decoded or f"Course {course_id}")[:160]


def _is_finite_number(value: Any) -> bool:
    return (
        isinstance(value, (int, float))
        and not isinstance(value, bool)
        and math.isfinite(value)
    )


def _parse_percentage_formatted(raw: Any) -> float | None:
    if not isinstance(raw, str) or not raw:
        return None
    cleaned = re.sub(r"[^\d.,-]", "", raw).replace(",", ".", 1)
    match = re.match(r"^[+-]?(?:\d+\.?\d*|\.\d+)", cleaned)
    if not match:
        return None
    try:
        parsed = float(match.group(0))
    except ValueError:
        return None
    if math.isfinite(parsed) and 0.0 <= parsed <= 100.0:
        return round(parsed, 2)
    return None


def _extract_course_grade_items(
    response: Mapping[str, Any],
) -> list[dict[str, Any]]:
    usergrades = response.get("usergrades")
    if not isinstance(usergrades, list) or not usergrades:
        return []
    first_usergrade = usergrades[0]
    if not isinstance(first_usergrade, Mapping):
        return []
    items = first_usergrade.get("gradeitems")
    if not isinstance(items, list) or not items:
        return []

    result: list[dict[str, Any]] = []
    for index, item in enumerate(items):
        if not isinstance(item, Mapping):
            continue
        item_type = item.get("itemtype")
        if item_type in ("course", "category"):
            continue

        raw_name = item.get("itemname") or ""
        cleaned_name = decode_html_entities(str(raw_name))
        cleaned_name = re.sub(r"<[^>]*>", "", cleaned_name)
        cleaned_name = re.sub(r"\s+", " ", cleaned_name).strip()
        if not cleaned_name:
            continue

        raw_score = item.get("graderaw")
        score = (
            round(float(raw_score), 2) if _is_finite_number(raw_score) else None
        )

        raw_max = item.get("grademax")
        max_score = (
            round(float(raw_max), 2)
            if _is_finite_number(raw_max) and float(raw_max) > 0
            else None
        )

        percentage: float | None = None
        if score is not None and max_score is not None and max_score > 0:
            pct = max(0.0, min(100.0, (score / max_score) * 100.0))
            percentage = round(pct, 2)
        elif item.get("percentageformatted"):
            percentage = _parse_percentage_formatted(
                item.get("percentageformatted")
            )

        raw_id = item.get("id")
        # Moodle grade_items.iteminstance is the activity instance id for
        # mod items (assign/quiz/...). Capturing it gives assignments a
        # name-proof link to their grade item; absent for manual items.
        raw_instance = item.get("iteminstance")
        item_instance: str | None = None
        if isinstance(raw_instance, bool):
            item_instance = None
        elif isinstance(raw_instance, int):
            item_instance = str(raw_instance)
        elif isinstance(raw_instance, float) and math.isfinite(raw_instance):
            item_instance = (
                str(int(raw_instance)) if raw_instance.is_integer() else str(raw_instance)
            )
        elif isinstance(raw_instance, str) and raw_instance.strip():
            stripped_instance = raw_instance.strip()
            item_instance = (
                stripped_instance.lstrip("0") or "0"
                if stripped_instance.isdigit()
                else stripped_instance
            )
        item_module = item.get("itemmodule")
        module_val = (
            item_module.strip()
            if isinstance(item_module, str) and item_module.strip()
            else (
                item_type.strip()
                if isinstance(item_type, str) and item_type.strip()
                else None
            )
        )

        result.append(
            {
                "id": (
                    str(raw_id)
                    if raw_id is not None
                    else f"{item_type or 'item'}-{index}"
                ),
                "name": cleaned_name,
                "itemModule": module_val,
                "itemInstance": item_instance,
                "score": score,
                "maxScore": max_score,
                "percentage": percentage,
            }
        )

    return result


def _extract_course_numeric_score(
    response: Mapping[str, Any],
) -> float | None:
    usergrades = response.get("usergrades")
    if not isinstance(usergrades, list) or not usergrades:
        return None
    first_usergrade = usergrades[0]
    if not isinstance(first_usergrade, Mapping):
        return None
    items = first_usergrade.get("gradeitems")
    if not isinstance(items, list) or not items:
        return None

    course_total = next(
        (
            item
            for item in items
            if isinstance(item, Mapping) and item.get("itemtype") == "course"
        ),
        None,
    )
    if (
        course_total is not None
        and _is_finite_number(course_total.get("graderaw"))
        and _is_finite_number(course_total.get("grademax"))
        and float(course_total["grademax"]) > 0
    ):
        pct = (
            float(course_total["graderaw"]) / float(course_total["grademax"])
        ) * 100.0
        return round(max(0.0, min(100.0, pct)), 2)

    if course_total and course_total.get("percentageformatted"):
        parsed_pct = _parse_percentage_formatted(
            course_total.get("percentageformatted")
        )
        if parsed_pct is not None:
            return parsed_pct

    graded_items = [
        item
        for item in items
        if isinstance(item, Mapping)
        and item.get("itemtype") not in ("course", "category")
        and _is_finite_number(item.get("graderaw"))
        and _is_finite_number(item.get("grademax"))
        and float(item["grademax"]) > 0
    ]
    if not graded_items:
        return None

    avg_pct = sum(
        (float(item["graderaw"]) / float(item["grademax"])) * 100.0
        for item in graded_items
    ) / len(graded_items)
    return round(max(0.0, min(100.0, avg_pct)), 2)


def _unix_to_iso(seconds: Any) -> str | None:
    if (
        isinstance(seconds, (int, float))
        and not isinstance(seconds, bool)
        and seconds > 0
    ):
        return datetime.fromtimestamp(
            float(seconds), tz=timezone.utc
        ).strftime("%Y-%m-%dT%H:%M:%S.000Z")
    return None


async def _call_moodle_ws(
    base_url: str,
    token: str,
    wsfunction: str,
    params: Mapping[str, Any] | None = None,
    client: httpx.AsyncClient | None = None,
) -> Any:
    endpoint = f"{normalize_scele_base_url(base_url)}/webservice/rest/server.php"
    form_data: dict[str, str] = {
        "wstoken": token,
        "wsfunction": wsfunction,
        "moodlewsrestformat": "json",
        **flatten_moodle_params(params or {}),
    }

    try:
        if client is not None:
            response = await client.post(endpoint, data=form_data)
        else:
            async with httpx.AsyncClient(
                timeout=REQUEST_TIMEOUT_SECONDS
            ) as owned_client:
                response = await owned_client.post(endpoint, data=form_data)
    except Exception as err:
        raise RuntimeError(
            f"Gagal menghubungi server SCELE ({wsfunction}): {err}"
        ) from err

    if not response.is_success:
        raise RuntimeError(
            f"Server SCELE mengembalikan HTTP {response.status_code} pada {wsfunction}."
        )

    try:
        data = response.json()
    except Exception:
        data = None

    if data is None:
        raise RuntimeError(f"Respons SCELE tidak valid pada {wsfunction}.")

    if isinstance(data, Mapping) and (
        "exception" in data or "errorcode" in data
    ):
        error_code = str(data.get("errorcode") or "moodle_error")
        if error_code in AUTH_ERROR_CODES:
            raise SceleAuthError(
                "Token sesi SCELE kedaluwarsa atau tidak memiliki izin akses. Silakan login ulang.",
                error_code,
            )
        raise RuntimeError(
            str(
                data.get("message")
                or f"Permintaan Moodle {wsfunction} gagal ({error_code})."
            )
        )

    return data


def _parse_course_activities_from_html(
    html_text: str,
    base_url: str,
    course_id: int,
    course_name: str,
) -> list[dict[str, Any]]:
    """Extract assign/quiz links from a Moodle course HTML page as a fallback."""
    soup = BeautifulSoup(html_text, "html.parser")
    results: list[dict[str, Any]] = []
    seen_ids: set[str] = set()

    for link in soup.find_all("a", href=True):
        href = str(link["href"])
        assign_match = re.search(
            r"/mod/assign/view\.php\?[^#]*\bid=(\d+)", href
        )
        quiz_match = re.search(r"/mod/quiz/view\.php\?[^#]*\bid=(\d+)", href)
        if not assign_match and not quiz_match:
            continue

        cmid = assign_match.group(1) if assign_match else quiz_match.group(1)  # type: ignore[union-attr]
        prefix = "htmlassign" if assign_match else "htmlquiz"
        lms_assignment_id = f"{prefix}-{cmid}"
        if lms_assignment_id in seen_ids:
            continue

        instance_name_el = link.find(class_="instancename")
        raw_title = (
            instance_name_el.get_text(" ", strip=True)
            if instance_name_el
            else link.get_text(" ", strip=True)
        )
        fallback = "Tugas SCELE" if assign_match else "Kuis SCELE"
        title = clean_assignment_title(raw_title, fallback)
        if not title:
            continue

        seen_ids.add(lms_assignment_id)
        results.append(
            {
                "lmsAssignmentId": lms_assignment_id,
                "lmsCourseId": str(course_id),
                "courseName": course_name,
                "title": title,
                "dueAt": None,
                "status": "todo",
                "lmsUrl": urljoin(f"{base_url}/", href),
            }
        )

    return results


class SceleAdapter:
    """Async Moodle/SCELE adapter using httpx.AsyncClient and bounded concurrency."""

    provider = "moodle"

    async def _resolve_student_identity(
        self,
        base_url: str,
        token: str,
        site_info: Mapping[str, Any],
        client: httpx.AsyncClient | None = None,
    ) -> dict[str, str | None]:
        idnumber: str | None = None
        userid = site_info.get("userid")
        if userid:
            try:
                users = await _call_moodle_ws(
                    base_url,
                    token,
                    "core_user_get_users_by_field",
                    {"field": "id", "values": [str(userid)]},
                    client=client,
                )
                if isinstance(users, list) and users and isinstance(
                    users[0], Mapping
                ):
                    raw_idnum = users[0].get("idnumber")
                    if isinstance(raw_idnum, str):
                        idnumber = raw_idnum
            except Exception:
                # Non-fatal: site may restrict user lookup; fall back to siteInfo fields.
                pass

        return parse_scele_student_identity(site_info, idnumber)

    async def login(
        self,
        base_url: str,
        username: str,
        password: str,
    ) -> dict[str, Any]:
        """Authenticate with username/password via Moodle `/login/token.php`."""
        normalized_url = normalize_scele_base_url(base_url)
        async with httpx.AsyncClient(
            timeout=REQUEST_TIMEOUT_SECONDS
        ) as client:
            try:
                response = await client.post(
                    f"{normalized_url}/login/token.php",
                    data={
                        "username": username,
                        "password": password,
                        "service": MOODLE_MOBILE_SERVICE,
                    },
                )
            except Exception as err:
                raise RuntimeError(
                    f"Tidak dapat terhubung ke server SCELE di {normalized_url}: {err}"
                ) from err

            try:
                token_data = response.json()
            except Exception:
                token_data = None

            if not response.is_success or not isinstance(token_data, Mapping):
                raise RuntimeError(
                    f"Server login SCELE mengembalikan respons tidak valid (HTTP {response.status_code})."
                )

            if token_data.get("error") or not token_data.get("token"):
                code = str(token_data.get("errorcode") or "invalidlogin")
                if code == "invalidlogin":
                    raise SceleAuthError(
                        "Username atau password SCELE salah, atau akses ditolak.",
                        code,
                    )
                raise SceleAuthError(
                    str(
                        token_data.get("error")
                        or "Autentikasi SCELE gagal. Pastikan akun aktif dan Moodle Mobile Web Service tersedia."
                    ),
                    code,
                )

            token = str(token_data["token"])
            site_info = await _call_moodle_ws(
                normalized_url,
                token,
                "core_webservice_get_site_info",
                client=client,
            )

            if not isinstance(site_info, Mapping) or not site_info.get(
                "userid"
            ):
                raise SceleAuthError(
                    "Token berhasil dibuat tetapi profil pengguna SCELE gagal diverifikasi."
                )

            identity = await self._resolve_student_identity(
                normalized_url, token, site_info, client=client
            )
            clean_full_name = (
                identity["cleanFullName"]
                or str(site_info.get("fullname") or "")
                or str(site_info.get("username") or "")
                or username
            )

            return {
                "token": token,
                "userId": int(site_info["userid"]),
                "username": str(site_info.get("username") or username),
                "fullName": clean_full_name,
                "baseUrl": normalized_url,
                "npm": identity["npm"],
                "cleanFullName": clean_full_name,
            }

    async def login_with_token(
        self, base_url: str, token: str
    ) -> dict[str, Any]:
        """Verify an existing Moodle Web Services token via `core_webservice_get_site_info`."""
        normalized_url = normalize_scele_base_url(base_url)
        cleaned_token = token.strip()

        async with httpx.AsyncClient(
            timeout=REQUEST_TIMEOUT_SECONDS
        ) as client:
            site_info = await _call_moodle_ws(
                normalized_url,
                cleaned_token,
                "core_webservice_get_site_info",
                client=client,
            )
            if not isinstance(site_info, Mapping) or not site_info.get(
                "userid"
            ):
                raise SceleAuthError(
                    "Token SCELE tidak valid atau kedaluwarsa.",
                    "invalidtoken",
                )

            identity = await self._resolve_student_identity(
                normalized_url, cleaned_token, site_info, client=client
            )
            clean_full_name = (
                identity["cleanFullName"]
                or str(site_info.get("fullname") or "")
                or str(site_info.get("username") or "")
                or "Mahasiswa UI"
            )

            return {
                "token": cleaned_token,
                "userId": int(site_info["userid"]),
                "username": str(site_info.get("username") or "mahasiswa"),
                "fullName": clean_full_name,
                "baseUrl": normalized_url,
                "npm": identity["npm"],
                "cleanFullName": clean_full_name,
            }

    async def test_connection(
        self, base_url: str, token: str | None = None
    ) -> bool:
        """Check whether the given SCELE token is valid."""
        if not token:
            return False
        try:
            site_info = await _call_moodle_ws(
                base_url, token, "core_webservice_get_site_info"
            )
            return bool(
                isinstance(site_info, Mapping) and site_info.get("userid")
            )
        except Exception:
            return False

    async def _scrape_course_html_fallback(
        self,
        client: httpx.AsyncClient,
        base_url: str,
        course_id: int,
        course_name: str,
    ) -> list[dict[str, Any]]:
        try:
            res = await client.get(
                f"{base_url}/course/view.php?id={course_id}",
                follow_redirects=False,
            )
            if not res.is_success:
                return []
            return _parse_course_activities_from_html(
                res.text, base_url, course_id, course_name
            )
        except Exception:
            return []

    async def fetch_sync_data(
        self,
        base_url: str,
        token: str | None = None,
        user_id: int | None = None,
        entry_year: int | None = None,
    ) -> dict[str, Any]:
        """Fetch courses, assignments, quizzes, calendar events, and grades from SCELE."""
        if not token:
            raise SceleAuthError(
                "Token SCELE tidak ditemukan. Silakan hubungkan akun kembali.",
                "invalidtoken",
            )

        normalized_url = normalize_scele_base_url(base_url)

        async with httpx.AsyncClient(
            timeout=REQUEST_TIMEOUT_SECONDS
        ) as client:
            resolved_user_id = user_id
            if not resolved_user_id:
                site_info = await _call_moodle_ws(
                    normalized_url,
                    token,
                    "core_webservice_get_site_info",
                    client=client,
                )
                if not isinstance(site_info, Mapping) or not site_info.get(
                    "userid"
                ):
                    raise SceleAuthError(
                        "Gagal mendapatkan ID pengguna SCELE.",
                        "invalidtoken",
                    )
                resolved_user_id = int(site_info["userid"])

            async def _fetch_categories() -> list[Any]:
                try:
                    cats = await _call_moodle_ws(
                        normalized_url,
                        token,
                        "core_course_get_categories",
                        client=client,
                    )
                    return cats if isinstance(cats, list) else []
                except SceleAuthError:
                    raise
                except Exception:
                    return []

            raw_courses, raw_categories = await asyncio.gather(
                _call_moodle_ws(
                    normalized_url,
                    token,
                    "core_enrol_get_users_courses",
                    {"userid": resolved_user_id},
                    client=client,
                ),
                _fetch_categories(),
            )

            visible_courses = [
                course
                for course in (raw_courses if isinstance(raw_courses, list) else [])
                if isinstance(course, Mapping) and not course.get("hidden")
            ]

            category_map: dict[int, Mapping[str, Any]] = {}
            for category in raw_categories:
                if isinstance(category, Mapping) and category.get("id") is not None:
                    category_map[int(category["id"])] = category

            now_ms = int(time.time() * 1000)
            detected = detect_current_semester(
                visible_courses, category_map, now_ms
            )

            distinct_ranks = sorted(
                {
                    item["termRank"]
                    for item in detected["courses"]
                    if item["termRank"] is not None
                }
            )
            rank_to_semester_number = {
                rank: min(14, idx + 1)
                for idx, rank in enumerate(distinct_ranks)
            }

            resolved_courses: list[dict[str, Any]] = []
            for item in detected["courses"]:
                course = item["course"]
                semester = 1
                is_current_semester = bool(item["isCurrentSemester"])
                is_pre_entry_audit = False
                parsed_term = item["parsedTerm"]

                if isinstance(entry_year, int) and not isinstance(
                    entry_year, bool
                ):
                    if parsed_term:
                        if parsed_term["startYear"] < entry_year:
                            semester = 1
                            is_current_semester = False
                            is_pre_entry_audit = True
                        else:
                            if parsed_term["order"] == 1:
                                raw_sem = (
                                    parsed_term["startYear"] - entry_year
                                ) * 2 + 1
                            else:
                                raw_sem = (
                                    parsed_term["startYear"] - entry_year
                                ) * 2 + 2
                            semester = max(1, min(14, raw_sem))
                elif item["termRank"] is not None:
                    semester = rank_to_semester_number.get(
                        item["termRank"], 1
                    )

                cleaned_name = clean_course_name(course)
                extracted_code = extract_course_code(course)

                if not is_pre_entry_audit and is_pre_semester_non_credit_course(
                    cleaned_name, extracted_code
                ):
                    is_pre_entry_audit = True
                elif (
                    not is_pre_entry_audit
                    and semester == 1
                    and not is_standard_fasilkom_semester1_course(
                        cleaned_name, extracted_code
                    )
                ):
                    is_pre_entry_audit = True

                resolved_courses.append(
                    {
                        **item,
                        "cleanedName": cleaned_name,
                        "extractedCode": extracted_code,
                        "semester": semester,
                        "isCurrentSemester": is_current_semester,
                        "isPreEntryAudit": is_pre_entry_audit,
                    }
                )

            active_course_tags = [
                item
                for item in resolved_courses
                if item["isCurrentSemester"] and not item["isPreEntryAudit"]
            ]
            active_course_ids = [
                int(item["course"]["id"]) for item in active_course_tags
            ]

            course_by_id: dict[int, Mapping[str, Any]] = {
                int(item["course"]["id"]): item["course"]
                for item in resolved_courses
            }

            assignment_records: dict[str, dict[str, Any]] = {}
            assign_instance_ids: set[str] = set()
            quiz_instance_ids: set[str] = set()
            known_title_keys: set[str] = set()

            def add_known_title_key(
                course_id_val: Any, title_val: str
            ) -> None:
                if course_id_val is None:
                    return
                normalized = normalize_event_key(title_val)
                if not normalized:
                    return
                known_title_keys.add(f"{course_id_val}::{normalized}")

            assign_ids_to_check_status: list[dict[str, Any]] = []
            quiz_ids_to_check_status: list[dict[str, Any]] = []
            rest_activity_failed = False

            if active_course_ids:

                async def _fetch_assigns() -> dict[str, Any]:
                    nonlocal rest_activity_failed
                    try:
                        res = await _call_moodle_ws(
                            normalized_url,
                            token,
                            "mod_assign_get_assignments",
                            {"courseids": active_course_ids},
                            client=client,
                        )
                        return res if isinstance(res, dict) else {"courses": []}
                    except SceleAuthError:
                        raise
                    except Exception:
                        rest_activity_failed = True
                        return {"courses": []}

                async def _fetch_quizzes() -> dict[str, Any]:
                    nonlocal rest_activity_failed
                    try:
                        res = await _call_moodle_ws(
                            normalized_url,
                            token,
                            "mod_quiz_get_quizzes_by_courses",
                            {"courseids": active_course_ids},
                            client=client,
                        )
                        return res if isinstance(res, dict) else {"quizzes": []}
                    except SceleAuthError:
                        raise
                    except Exception:
                        rest_activity_failed = True
                        return {"quizzes": []}

                assign_res, quiz_res = await asyncio.gather(
                    _fetch_assigns(), _fetch_quizzes()
                )

                for assign_course in assign_res.get("courses") or []:
                    if not isinstance(assign_course, Mapping):
                        continue
                    cid = int(assign_course["id"])
                    matched_course = course_by_id.get(cid)
                    course_name = (
                        clean_course_name(matched_course)
                        if matched_course is not None
                        else clean_course_name(
                            {
                                "id": cid,
                                "fullname": assign_course.get("fullname"),
                                "shortname": assign_course.get("shortname"),
                            }
                        )
                    )

                    for assign in assign_course.get("assignments") or []:
                        if not isinstance(assign, Mapping):
                            continue
                        assign_id = int(assign["id"])
                        lms_assignment_id = str(assign_id)
                        title = clean_assignment_title(
                            assign.get("name"), "Tugas SCELE"
                        )
                        assign_instance_ids.add(lms_assignment_id)
                        assign_ids_to_check_status.append(
                            {
                                "assignId": assign_id,
                                "lmsAssignmentId": lms_assignment_id,
                            }
                        )
                        cmid = assign.get("cmid")
                        assignment_records[lms_assignment_id] = {
                            "lmsAssignmentId": lms_assignment_id,
                            "lmsCourseId": str(cid),
                            "courseName": course_name,
                            "title": title,
                            "dueAt": _unix_to_iso(assign.get("duedate")),
                            "status": "todo",
                            "lmsUrl": (
                                f"{normalized_url}/mod/assign/view.php?id={cmid}"
                                if cmid
                                else None
                            ),
                        }
                        add_known_title_key(cid, title)

                for quiz in quiz_res.get("quizzes") or []:
                    if not isinstance(quiz, Mapping):
                        continue
                    quiz_id = int(quiz["id"])
                    quiz_course_id = int(quiz["course"])
                    lms_assignment_id = f"quiz-{quiz_id}"
                    quiz_instance_ids.add(str(quiz_id))
                    quiz_ids_to_check_status.append(
                        {
                            "quizId": quiz_id,
                            "lmsAssignmentId": lms_assignment_id,
                        }
                    )

                    matched_course = course_by_id.get(quiz_course_id)
                    course_name = (
                        clean_course_name(matched_course)
                        if matched_course is not None
                        else clean_course_name({"id": quiz_course_id})
                    )
                    title = clean_assignment_title(
                        quiz.get("name"), "Kuis SCELE"
                    )
                    coursemodule = quiz.get("coursemodule")

                    assignment_records[lms_assignment_id] = {
                        "lmsAssignmentId": lms_assignment_id,
                        "lmsCourseId": str(quiz_course_id),
                        "courseName": course_name,
                        "title": title,
                        "dueAt": _unix_to_iso(quiz.get("timeclose")),
                        "status": "todo",
                        "lmsUrl": (
                            f"{normalized_url}/mod/quiz/view.php?id={coursemodule}"
                            if coursemodule
                            else None
                        ),
                    }
                    add_known_title_key(quiz_course_id, title)

            # Fetch upcoming action events within 30-day window
            now_sec = now_ms // 1000
            try:
                calendar_res = await _call_moodle_ws(
                    normalized_url,
                    token,
                    "core_calendar_get_action_events_by_timesort",
                    {
                        "timesortfrom": now_sec - 3600,
                        "timesortto": now_sec + 30 * 24 * 3600,
                        "limitnum": 50,
                    },
                    client=client,
                )
                if not isinstance(calendar_res, Mapping):
                    calendar_res = {"events": []}
            except SceleAuthError:
                raise
            except Exception:
                calendar_res = {"events": []}

            for event in calendar_res.get("events") or []:
                if not isinstance(event, Mapping):
                    continue
                modulename = event.get("modulename")
                is_assign_module = modulename == "assign"
                is_quiz_module = modulename == "quiz"
                instance_val = event.get("instance")
                instance_key = str(instance_val) if instance_val else ""

                if is_assign_module and instance_key in assign_instance_ids:
                    continue
                if is_quiz_module and instance_key in quiz_instance_ids:
                    continue

                clean_title = clean_assignment_title(
                    event.get("name"), "Agenda SCELE"
                )
                event_course = (
                    event.get("course")
                    if isinstance(event.get("course"), Mapping)
                    else None
                )
                event_course_id = (
                    event_course.get("id") if event_course else None
                )

                if event_course_id is not None:
                    normalized_title = normalize_event_key(clean_title)
                    if (
                        normalized_title
                        and f"{event_course_id}::{normalized_title}"
                        in known_title_keys
                    ):
                        continue

                if is_assign_module and instance_key:
                    lms_assignment_id = instance_key
                elif is_quiz_module and instance_key:
                    lms_assignment_id = f"quiz-{instance_key}"
                else:
                    lms_assignment_id = (
                        f"{modulename or 'event'}-{event.get('id')}"
                    )

                if lms_assignment_id in assignment_records:
                    continue

                matched_course = (
                    course_by_id.get(int(event_course_id))
                    if event_course_id
                    else None
                )
                if matched_course is not None:
                    course_name = clean_course_name(matched_course)
                elif event_course and (
                    event_course.get("fullname")
                    or event_course.get("shortname")
                ):
                    course_name = clean_course_name(
                        {
                            "id": event_course_id or 0,
                            "fullname": event_course.get("fullname"),
                            "shortname": event_course.get("shortname"),
                        }
                    )
                else:
                    course_name = "Mata Kuliah SCELE"

                assignment_records[lms_assignment_id] = {
                    "lmsAssignmentId": lms_assignment_id,
                    "lmsCourseId": (
                        str(event_course_id) if event_course_id else None
                    ),
                    "courseName": course_name[:160],
                    "title": clean_title,
                    "dueAt": _unix_to_iso(event.get("timesort")),
                    "status": "todo",
                    "lmsUrl": event.get("url"),
                }
                add_known_title_key(event_course_id, clean_title)

            # Bounded concurrency helper using asyncio.Semaphore(4)
            semaphore = asyncio.Semaphore(4)

            async def _check_assign_status(item: dict[str, Any]) -> None:
                async with semaphore:
                    try:
                        sub_status = await _call_moodle_ws(
                            normalized_url,
                            token,
                            "mod_assign_get_submission_status",
                            {"assignid": item["assignId"]},
                            client=client,
                        )
                        if isinstance(sub_status, Mapping):
                            last_attempt = sub_status.get("lastattempt")
                            if isinstance(last_attempt, Mapping):
                                submission = last_attempt.get("submission")
                                if (
                                    isinstance(submission, Mapping)
                                    and submission.get("status") == "submitted"
                                ):
                                    existing = assignment_records.get(
                                        item["lmsAssignmentId"]
                                    )
                                    if existing is not None:
                                        existing["status"] = "done"
                    except SceleAuthError:
                        raise
                    except Exception:
                        pass

            async def _check_quiz_attempts(item: dict[str, Any]) -> None:
                async with semaphore:
                    try:
                        attempts_res = await _call_moodle_ws(
                            normalized_url,
                            token,
                            "mod_quiz_get_user_attempts",
                            {
                                "quizid": item["quizId"],
                                "userid": resolved_user_id,
                                "status": "finished",
                            },
                            client=client,
                        )
                        if isinstance(attempts_res, Mapping):
                            attempts = attempts_res.get("attempts")
                            if isinstance(attempts, list) and any(
                                isinstance(a, Mapping)
                                and str(a.get("state") or "").lower()
                                == "finished"
                                for a in attempts
                            ):
                                existing = assignment_records.get(
                                    item["lmsAssignmentId"]
                                )
                                if existing is not None:
                                    existing["status"] = "done"
                    except SceleAuthError:
                        raise
                    except Exception:
                        pass

            if assign_ids_to_check_status:
                await asyncio.gather(
                    *(
                        _check_assign_status(item)
                        for item in assign_ids_to_check_status
                    )
                )

            if quiz_ids_to_check_status:
                await asyncio.gather(
                    *(
                        _check_quiz_attempts(item)
                        for item in quiz_ids_to_check_status
                    )
                )

            # Best-effort HTML scraping fallback if REST activity endpoints failed
            if rest_activity_failed and active_course_ids:

                async def _fallback_scrape(course_id: int) -> None:
                    async with semaphore:
                        matched = course_by_id.get(course_id)
                        cname = (
                            clean_course_name(matched)
                            if matched is not None
                            else clean_course_name({"id": course_id})
                        )
                        scraped = await self._scrape_course_html_fallback(
                            client, normalized_url, course_id, cname
                        )
                        for rec in scraped:
                            norm_title = normalize_event_key(rec["title"])
                            if (
                                norm_title
                                and f"{course_id}::{norm_title}"
                                in known_title_keys
                            ):
                                continue
                            if rec["lmsAssignmentId"] not in assignment_records:
                                assignment_records[rec["lmsAssignmentId"]] = rec
                                add_known_title_key(course_id, rec["title"])

                await asyncio.gather(
                    *(_fallback_scrape(cid) for cid in active_course_ids)
                )

            # Best-effort gradebook fetch per active course with bounded concurrency
            grade_data_by_course_id: dict[int, dict[str, Any]] = {}

            async def _fetch_grades(course_id: int) -> None:
                async with semaphore:
                    try:
                        grades_res = await _call_moodle_ws(
                            normalized_url,
                            token,
                            "gradereport_user_get_grade_items",
                            {
                                "courseid": course_id,
                                "userid": resolved_user_id,
                            },
                            client=client,
                        )
                        if isinstance(grades_res, Mapping):
                            grade_data_by_course_id[course_id] = {
                                "numericScore": _extract_course_numeric_score(
                                    grades_res
                                ),
                                "gradeItems": _extract_course_grade_items(
                                    grades_res
                                ),
                            }
                        else:
                            # Malformed/failed response: None (not []) so
                            # sync preserves the stored grade items instead
                            # of wiping them on a transient failure. A
                            # successful fetch with no items stays [].
                            grade_data_by_course_id[course_id] = {
                                "numericScore": None,
                                "gradeItems": None,
                            }
                    except SceleAuthError:
                        raise
                    except Exception:
                        grade_data_by_course_id[course_id] = {
                            "numericScore": None,
                            "gradeItems": None,
                        }

            if active_course_ids:
                await asyncio.gather(
                    *(_fetch_grades(cid) for cid in active_course_ids)
                )

            # Mirror each assignment's score from its matched grade item
            # (ID first, then normalized title within the same course),
            # upgrade completion status from the gradebook, and backfill
            # missing quiz items below.
            grade_items_by_lms_course_id: dict[str, list[dict[str, Any]]] = {
                str(course_id): list(grade_data["gradeItems"])
                for course_id, grade_data in grade_data_by_course_id.items()
                if isinstance(grade_data.get("gradeItems"), list)
            }

            represented_keys: set[str] = set()
            matched_grade_item_ids_by_course: dict[str, set[str]] = {}
            for record in assignment_records.values():
                matched_grade_item = find_matching_grade_item(
                    record["lmsAssignmentId"],
                    record["title"],
                    grade_items_by_lms_course_id.get(
                        str(record["lmsCourseId"]), []
                    )
                    if record["lmsCourseId"]
                    else [],
                )
                record["score"] = (
                    matched_grade_item.get("score")
                    if matched_grade_item is not None
                    else None
                )
                record["maxScore"] = (
                    matched_grade_item.get("maxScore")
                    if matched_grade_item is not None
                    else None
                )
                record["lmsGradeItemId"] = (
                    str(matched_grade_item.get("id"))
                    if matched_grade_item is not None
                    and matched_grade_item.get("id") is not None
                    else None
                )
                if matched_grade_item is not None and record["lmsCourseId"]:
                    matched_grade_item_ids_by_course.setdefault(
                        str(record["lmsCourseId"]), set()
                    ).add(str(matched_grade_item.get("id")))
                if (
                    matched_grade_item is not None
                    and matched_grade_item.get("score") is not None
                ):
                    record["status"] = "done"

                if not record["lmsCourseId"]:
                    continue
                norm_title = normalize_event_key(record["title"])
                if not norm_title:
                    continue
                represented_keys.add(f"{record['lmsCourseId']}::{norm_title}")

            for course_id, grade_data in grade_data_by_course_id.items():
                course_id_str = str(course_id)
                matched_course = course_by_id.get(course_id)
                course_name = (
                    clean_course_name(matched_course)
                    if matched_course is not None
                    else clean_course_name({"id": course_id})
                )

                for item in grade_data["gradeItems"] or []:
                    item_module = item.get("itemModule")
                    if not isinstance(item_module, str):
                        continue
                    module_lower = item_module.lower()
                    if module_lower not in ("quiz", "assign"):
                        continue
                    norm_title = normalize_event_key(item["name"])
                    if not norm_title:
                        continue

                    key = f"{course_id_str}::{norm_title}"
                    if key in represented_keys:
                        continue
                    if str(item["id"]) in matched_grade_item_ids_by_course.get(
                        course_id_str, set()
                    ):
                        continue

                    if module_lower == "quiz":
                        lms_assignment_id = f"gradequiz-{item['id']}"
                    elif item.get("itemInstance") is not None:
                        # Same id space as mod_assign records, so a later
                        # real assignment record dedupes onto this one.
                        lms_assignment_id = str(item["itemInstance"])
                    else:
                        lms_assignment_id = f"gradeassign-{item['id']}"
                    if lms_assignment_id in assignment_records:
                        continue

                    matched_grade_item = (
                        find_matching_grade_item(
                            lms_assignment_id,
                            item["name"],
                            grade_data["gradeItems"],
                        )
                        or item
                    )
                    assignment_records[lms_assignment_id] = {
                        "lmsAssignmentId": lms_assignment_id,
                        "lmsCourseId": course_id_str,
                        "courseName": course_name,
                        "title": clean_assignment_title(
                            item["name"],
                            "Kuis SCELE" if module_lower == "quiz" else "Tugas SCELE",
                        ),
                        "dueAt": None,
                        "status": (
                            "done" if item["score"] is not None else "todo"
                        ),
                        "lmsUrl": None,
                        "score": matched_grade_item.get("score"),
                        "maxScore": matched_grade_item.get("maxScore"),
                        "lmsGradeItemId": str(item["id"]),
                    }
                    represented_keys.add(key)

            synced_courses: list[dict[str, Any]] = []
            for item in resolved_courses:
                cid = int(item["course"]["id"])
                grade_data = grade_data_by_course_id.get(cid)
                synced_courses.append(
                    {
                        "lmsCourseId": str(cid),
                        "code": item["extractedCode"],
                        "name": item["cleanedName"],
                        "semester": item["semester"],
                        "semesterLabel": item["semesterLabel"],
                        "isCurrentSemester": item["isCurrentSemester"],
                        "isPreEntryAudit": item["isPreEntryAudit"],
                        "credits": infer_default_fasilkom_credits(
                            item["cleanedName"], item["extractedCode"]
                        ),
                        "numericScore": (
                            grade_data["numericScore"] if grade_data else None
                        ),
                        "lmsGradeItems": (
                            grade_data["gradeItems"] if grade_data else None
                        ),
                    }
                )

            return {
                "activeSemesterLabel": detected["activeSemesterLabel"],
                "courses": synced_courses,
                "assignments": list(assignment_records.values()),
                "syncedAt": int(time.time() * 1000),
            }


scele_adapter = SceleAdapter()
