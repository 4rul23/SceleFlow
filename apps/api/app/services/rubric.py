"""Course rubric presets, LMS grade item hydration, and evaluation helpers."""

from __future__ import annotations

import copy
import math
import re
import sqlite3
from typing import Any, Mapping, Sequence

from pydantic import TypeAdapter

from app.schemas import CourseRubric, LmsGradeItem
from app.services.gpa import resolve_course_grade

_LMS_GRADE_ITEMS_ADAPTER = TypeAdapter(list[LmsGradeItem])

RUBRIC_PRESETS: dict[str, dict[str, Any]] = {
    "ddp1": {
        "templateKey": "ddp1",
        "maxScoreCap": 100,
        "gradeMode": "projected",
        "components": [
            {
                "id": "ddp1-lab",
                "name": "Praktikum Lab",
                "category": "praktikum",
                "weight": 10,
                "frequencyNote": "10x",
                "score": None,
                "items": [],
            },
            {
                "id": "ddp1-kuis",
                "name": "Kuis",
                "category": "kuis",
                "weight": 10,
                "frequencyNote": "Kebijakan kelas",
                "score": None,
                "items": [],
            },
            {
                "id": "ddp1-tp",
                "name": "Tugas Proyek Akhir",
                "category": "kelompok",
                "weight": 15,
                "frequencyNote": "1x \u00b7 Kelompok",
                "score": None,
                "items": [],
            },
            {
                "id": "ddp1-uts",
                "name": "UTS",
                "category": "uts",
                "weight": 30,
                "frequencyNote": "1x",
                "score": None,
                "items": [],
            },
            {
                "id": "ddp1-uas",
                "name": "UAS",
                "category": "uas",
                "weight": 40,
                "frequencyNote": "1x",
                "score": None,
                "items": [],
            },
        ],
    },
    "matdis1": {
        "templateKey": "matdis1",
        "maxScoreCap": 100,
        "gradeMode": "projected",
        "components": [
            {
                "id": "matdis1-prequiz",
                "name": "Pre-Class Quiz",
                "category": "kuis",
                "weight": 12,
                "frequencyNote": "12x",
                "score": None,
                "items": [],
            },
            {
                "id": "matdis1-inclass",
                "name": "Partisipasi & In/Post-Class Quiz",
                "category": "partisipasi",
                "weight": 28,
                "frequencyNote": "7x",
                "score": None,
                "items": [],
            },
            {
                "id": "matdis1-uts",
                "name": "UTS",
                "category": "uts",
                "weight": 30,
                "frequencyNote": "1x",
                "score": None,
                "items": [],
            },
            {
                "id": "matdis1-uas",
                "name": "UAS",
                "category": "uas",
                "weight": 30,
                "frequencyNote": "1x",
                "score": None,
                "items": [],
            },
        ],
    },
    "kalkulus1": {
        "templateKey": "kalkulus1",
        "maxScoreCap": 100,
        "gradeMode": "projected",
        "components": [
            {
                "id": "kalkulus1-tugas-ind",
                "name": "Tugas Individu",
                "category": "tugas",
                "weight": 15,
                "frequencyNote": "4x",
                "score": None,
                "items": [],
            },
            {
                "id": "kalkulus1-tugas-kel",
                "name": "Tugas Kelompok",
                "category": "kelompok",
                "weight": 10,
                "frequencyNote": "2x",
                "score": None,
                "items": [],
            },
            {
                "id": "kalkulus1-kuis",
                "name": "Kuis / Latihan Kelas",
                "category": "kuis",
                "weight": 15,
                "frequencyNote": "Kebijakan kelas",
                "score": None,
                "items": [],
            },
            {
                "id": "kalkulus1-uts",
                "name": "UTS",
                "category": "uts",
                "weight": 30,
                "frequencyNote": "1x",
                "score": None,
                "items": [],
            },
            {
                "id": "kalkulus1-uas",
                "name": "UAS",
                "category": "uas",
                "weight": 30,
                "frequencyNote": "1x",
                "score": None,
                "items": [],
            },
        ],
    },
    "psd": {
        "templateKey": "psd",
        "maxScoreCap": 100,
        "gradeMode": "projected",
        "components": [
            {
                "id": "psd-lab",
                "name": "Praktikum Lab",
                "category": "praktikum",
                "weight": 15,
                "frequencyNote": "8x",
                "score": None,
                "items": [],
            },
            {
                "id": "psd-tugas",
                "name": "Tugas Mandiri",
                "category": "tugas",
                "weight": 10,
                "frequencyNote": "8x",
                "score": None,
                "items": [],
            },
            {
                "id": "psd-kuis",
                "name": "Kuis",
                "category": "kuis",
                "weight": 10,
                "frequencyNote": "7x",
                "score": None,
                "items": [],
            },
            {
                "id": "psd-proyek",
                "name": "Proyek Akhir Kelompok",
                "category": "kelompok",
                "weight": 15,
                "frequencyNote": "1x",
                "score": None,
                "items": [],
            },
            {
                "id": "psd-uts",
                "name": "UTS",
                "category": "uts",
                "weight": 25,
                "frequencyNote": "1x",
                "score": None,
                "items": [],
            },
            {
                "id": "psd-uas",
                "name": "UAS",
                "category": "uas",
                "weight": 25,
                "frequencyNote": "1x",
                "score": None,
                "items": [],
            },
        ],
    },
    "mpkt": {
        "templateKey": "mpkt",
        "maxScoreCap": 100,
        "gradeMode": "projected",
        "components": [
            {
                "id": "mpkt-kelompok",
                "name": "Tugas Kelompok / Proyek",
                "category": "kelompok",
                "weight": 35,
                "frequencyNote": "Kelompok",
                "score": None,
                "items": [],
            },
            {
                "id": "mpkt-esai",
                "name": "Esai & Tugas Individu",
                "category": "tugas",
                "weight": 25,
                "frequencyNote": "Individu",
                "score": None,
                "items": [],
            },
            {
                "id": "mpkt-partisipasi",
                "name": "Partisipasi & Diskusi",
                "category": "partisipasi",
                "weight": 15,
                "frequencyNote": "Mingguan",
                "score": None,
                "items": [],
            },
            {
                "id": "mpkt-evaluasi",
                "name": "Evaluasi / Ujian",
                "category": "uas",
                "weight": 25,
                "frequencyNote": "1x",
                "score": None,
                "items": [],
            },
        ],
    },
    "bing": {
        "templateKey": "bing",
        "maxScoreCap": 100,
        "gradeMode": "projected",
        "components": [
            {
                "id": "bing-tugas",
                "name": "Tugas & Esai",
                "category": "tugas",
                "weight": 30,
                "frequencyNote": "Berkala",
                "score": None,
                "items": [],
            },
            {
                "id": "bing-presentasi",
                "name": "Presentasi Kelompok",
                "category": "kelompok",
                "weight": 20,
                "frequencyNote": "1x",
                "score": None,
                "items": [],
            },
            {
                "id": "bing-uts",
                "name": "UTS",
                "category": "uts",
                "weight": 25,
                "frequencyNote": "1x",
                "score": None,
                "items": [],
            },
            {
                "id": "bing-uas",
                "name": "UAS",
                "category": "uas",
                "weight": 25,
                "frequencyNote": "1x",
                "score": None,
                "items": [],
            },
        ],
    },
    "exam-task": {
        "templateKey": "exam-task",
        "maxScoreCap": 100,
        "gradeMode": "projected",
        "components": [
            {
                "id": "exam-task-tugas",
                "name": "Tugas & Kuis",
                "category": "tugas",
                "weight": 40,
                "frequencyNote": "Berkala",
                "score": None,
                "items": [],
            },
            {
                "id": "exam-task-uts",
                "name": "UTS",
                "category": "uts",
                "weight": 30,
                "frequencyNote": "1x",
                "score": None,
                "items": [],
            },
            {
                "id": "exam-task-uas",
                "name": "UAS",
                "category": "uas",
                "weight": 30,
                "frequencyNote": "1x",
                "score": None,
                "items": [],
            },
        ],
    },
    "project-lab": {
        "templateKey": "project-lab",
        "maxScoreCap": 100,
        "gradeMode": "projected",
        "components": [
            {
                "id": "project-lab-praktikum",
                "name": "Praktikum & Lab",
                "category": "praktikum",
                "weight": 25,
                "frequencyNote": "Berkala",
                "score": None,
                "items": [],
            },
            {
                "id": "project-lab-proyek",
                "name": "Proyek Kelompok",
                "category": "kelompok",
                "weight": 35,
                "frequencyNote": "Kelompok",
                "score": None,
                "items": [],
            },
            {
                "id": "project-lab-uts",
                "name": "UTS",
                "category": "uts",
                "weight": 20,
                "frequencyNote": "1x",
                "score": None,
                "items": [],
            },
            {
                "id": "project-lab-uas",
                "name": "UAS",
                "category": "uas",
                "weight": 20,
                "frequencyNote": "1x",
                "score": None,
                "items": [],
            },
        ],
    },
}

RUBRIC_PRESET_LABELS: dict[str, str] = {
    "ddp1": "BRP DDP 1 (105%)",
    "matdis1": "BRP Matdis 1",
    "kalkulus1": "BRP Kalkulus 1",
    "psd": "BRP PSD",
    "mpkt": "BRP MPKT",
    "bing": "BRP B. Inggris",
    "exam-task": "Ujian & Tugas",
    "project-lab": "Proyek & Praktikum",
}

_FOUR_CREDIT_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(
        r"dasar[- ]?dasar\s+pemrograman\s*[12]\b|\bddp\s*[12]\b|\bCSGE60102[01]\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"pengantar\s+sistem\s+di[gj]ital|\bsistem\s+di[gj]ital|\bpsd\b|\bCSCM601150\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\bmpkt\b|pengembangan\s+karakter|\bUIGE600001\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"struktur\s+data\s*(?:&|dan)\s*algoritma|\bsda\b|\bCSGE602040\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"basis\s+data|\bbasdat\b|\bCSGE602070\b|\bCSCM602223\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"sistem\s+operasi|operating\s+systems?|\bCSGE602055\b|\bCSCM602250\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"pengantar\s+organisasi\s+komputer|\bpok\b|\bCSCM602151\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"pemrograman\s+berbasis\s+platform|\bpbp\b|\bCSGE602022\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"jaringan\s+komputer|\bjarkom\b|\bCSCM602251\b",
        re.IGNORECASE,
    ),
)

_TWO_CREDIT_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(
        r"bahasa\s+inggris|academic\s+english|\bUIGE60000[23]\b",
        re.IGNORECASE,
    ),
)

_NON_ASSESSMENT_LMS_MODULES: frozenset[str] = frozenset(
    {"hvp", "scorm", "lesson", "page", "url", "forum", "resource"}
)

_TARGET_GRADE_THRESHOLDS: tuple[tuple[str, int], ...] = (
    ("A", 85),
    ("A-", 80),
    ("B+", 75),
    ("B", 70),
)


def _to_dict(obj: Any) -> dict[str, Any]:
    if isinstance(obj, CourseRubric):
        return obj.model_dump(by_alias=True)
    if hasattr(obj, "model_dump"):
        return obj.model_dump(by_alias=True)
    if isinstance(obj, sqlite3.Row):
        return dict(obj)
    if isinstance(obj, Mapping):
        return dict(obj)
    raise TypeError(f"Unsupported object type: {type(obj).__name__}")


def _get_attr_or_key(obj: Any, camel: str, snake: str, default: Any = None) -> Any:
    if isinstance(obj, sqlite3.Row):
        keys = obj.keys()
        if camel in keys:
            return obj[camel]
        if snake in keys:
            return obj[snake]
        return default
    if isinstance(obj, Mapping):
        if camel in obj:
            return obj[camel]
        if snake in obj:
            return obj[snake]
        return default
    if hasattr(obj, snake):
        return getattr(obj, snake)
    return getattr(obj, camel, default)


def validate_course_rubric(data: Any) -> CourseRubric:
    """Validate raw rubric payload against CourseRubric Pydantic schema."""
    return CourseRubric.model_validate(data)


def validate_lms_grade_items(data: Any) -> list[LmsGradeItem]:
    """Validate raw LMS grade items list against LmsGradeItem Pydantic schema."""
    return _LMS_GRADE_ITEMS_ADAPTER.validate_python(data)


def clone_rubric(rubric: CourseRubric | Mapping[str, Any]) -> dict[str, Any]:
    """Deep-clone a rubric into a camelCase dictionary."""
    raw = _to_dict(rubric)
    cloned = copy.deepcopy(raw)
    for component in cloned.get("components", []):
        if "items" not in component or component["items"] is None:
            component["items"] = []
    return cloned


def infer_default_fasilkom_credits(course_name: str, course_code: str = "") -> int:
    """Infer standard Fasilkom UI SKS credits from course name and code."""
    combined = f"{course_code} {course_name}".strip()
    if any(pattern.search(combined) for pattern in _FOUR_CREDIT_PATTERNS):
        return 4
    if any(pattern.search(combined) for pattern in _TWO_CREDIT_PATTERNS):
        return 2
    return 3


def get_default_course_rubric(course_name: str, course_code: str = "") -> dict[str, Any]:
    """Return a fresh clone of the best-matching BRP preset rubric or 'exam-task'."""
    combined = f"{course_code} {course_name}".strip()

    if re.search(
        r"dasar[- ]?dasar\s+pemrograman\s*1\b|\bddp\s*1\b|\bCSGE601020\b",
        combined,
        re.IGNORECASE,
    ):
        return clone_rubric(RUBRIC_PRESETS["ddp1"])
    if re.search(
        r"matematika\s+diskr[ei]t\s*1\b|\bmatdis\s*1\b|\bmd\s*1\b|\bCSGE601010\b",
        combined,
        re.IGNORECASE,
    ):
        return clone_rubric(RUBRIC_PRESETS["matdis1"])
    if re.search(r"\bkalkulus\s*1\b|\bCSGE601011\b", combined, re.IGNORECASE):
        return clone_rubric(RUBRIC_PRESETS["kalkulus1"])
    if re.search(
        r"pengantar\s+sistem\s+di[gj]ital|\bsistem\s+di[gj]ital|\bpsd\b|\bCSCM601150\b",
        combined,
        re.IGNORECASE,
    ):
        return clone_rubric(RUBRIC_PRESETS["psd"])
    if re.search(
        r"\bmpkt\b|pengembangan\s+karakter|\bUIGE600001\b",
        combined,
        re.IGNORECASE,
    ):
        return clone_rubric(RUBRIC_PRESETS["mpkt"])
    if re.search(
        r"bahasa\s+inggris|academic\s+english|\bUIGE600002\b",
        combined,
        re.IGNORECASE,
    ):
        return clone_rubric(RUBRIC_PRESETS["bing"])

    return clone_rubric(RUBRIC_PRESETS["exam-task"])


def parse_planned_item_count(frequency_note: str) -> int | None:
    match = re.search(r"(\d+)\s*x\b", frequency_note, re.IGNORECASE)
    if not match:
        return None
    try:
        parsed = int(match.group(1))
    except ValueError:
        return None
    if parsed < 2 or parsed > 30:
        return None
    return parsed


def _derive_sub_item_prefix(component: Mapping[str, Any]) -> str:
    name = str(component.get("name", "")).strip()
    category = str(component.get("category", ""))

    if re.search(r"pre[- ]?class", name, re.IGNORECASE):
        return "Pre-Class Quiz"
    if category == "kuis" or re.search(r"kuis|quiz", name, re.IGNORECASE):
        return "Kuis"
    if category == "praktikum" or re.search(r"lab|praktikum", name, re.IGNORECASE):
        return "Lab"
    if re.search(r"individu", name, re.IGNORECASE):
        return "Tugas Individu"
    if re.search(r"mandiri", name, re.IGNORECASE):
        return "Tugas Mandiri"
    if category == "kelompok":
        return "Tugas Kelompok"
    if re.search(r"refleksi", name, re.IGNORECASE):
        return "Refleksi"
    if category == "tugas":
        return "Tugas"

    stripped = re.sub(r"\s*\([^)]*\)\s*", " ", name)
    stripped = re.sub(r"[-\u2013:/]+$", "", stripped)
    stripped = re.sub(r"\s+", " ", stripped).strip()[:100]
    return stripped or "Item"


def generate_default_sub_items(
    component: Any,
    count: int | None = None,
) -> list[dict[str, Any]]:
    comp_dict = _to_dict(component) if not isinstance(component, Mapping) else dict(component)
    frequency_note = str(comp_dict.get("frequencyNote") or comp_dict.get("frequency_note") or "")
    raw_count = count if count is not None else parse_planned_item_count(frequency_note)
    if raw_count is None:
        raw_count = 5
    n = max(1, min(30, int(raw_count)))
    prefix = _derive_sub_item_prefix(comp_dict)
    comp_id = str(comp_dict.get("id", ""))

    return [
        {
            "id": f"{comp_id}-item-{idx}",
            "name": f"{prefix} {idx}",
            "score": None,
            "lmsGradeItemId": None,
        }
        for idx in range(1, n + 1)
    ]


# Hard noise: dropped even when the LMS item carries a score (latihan /
# past-year exam copies are deliberately excluded from the rubric).
_HARD_PRACTICE_OR_NOISE_TITLE_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(
        r"\b(latihan|pemanasan|try\s*out|tryout|simulasi|mock|contoh|belajar\s+mandiri|exercise|practice)\b",
        re.IGNORECASE,
    ),
    re.compile(r"from\s+slide", re.IGNORECASE),
    re.compile(r"\[kelas\s+[a-z]{1,2}\]", re.IGNORECASE),
    re.compile(r"\bkelas\s+[a-h]\b.*\b(?:latihan|due)\b", re.IGNORECASE),
    re.compile(r"\b(?:uts|uas)\s+(?:(?:gasal|genap)\s+)?202[0-5]\b", re.IGNORECASE),
    re.compile(r"^quiz\s+[12]\s*[:\u2013\u2014-]\s*.*feb\s+2026", re.IGNORECASE),
)

# Soft noise: name shapes that usually denote per-student/practice copies
# ("Lab 09-Tito", "Lab 09 - Andi"). Dropped only while ungraded; a graded
# lab item with such a name is a real score and must survive.
_SOFT_PRACTICE_OR_NOISE_TITLE_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(r"tito(\s+harland)?", re.IGNORECASE),
    re.compile(r"\blab\s*0?\d+\s*[-\u2013\u2014]\s*[a-z]{3,}", re.IGNORECASE),
)

_PRACTICE_OR_NOISE_TITLE_PATTERNS: tuple[re.Pattern[str], ...] = (
    _HARD_PRACTICE_OR_NOISE_TITLE_PATTERNS + _SOFT_PRACTICE_OR_NOISE_TITLE_PATTERNS
)


def _matches_hard_practice_title_pattern(name: str) -> bool:
    return any(
        pattern.search(name) for pattern in _HARD_PRACTICE_OR_NOISE_TITLE_PATTERNS
    )


def _matches_soft_practice_title_pattern(name: str) -> bool:
    return any(
        pattern.search(name) for pattern in _SOFT_PRACTICE_OR_NOISE_TITLE_PATTERNS
    )


def _matches_practice_title_pattern(name: str) -> bool:
    return any(pattern.search(name) for pattern in _PRACTICE_OR_NOISE_TITLE_PATTERNS)


def is_practice_or_non_graded_item(
    name: str,
    item_module: str | None = None,
    has_score: bool = False,
) -> bool:
    """Return True for practice, ungraded module, section-specific, or past-year noise items.

    Hard patterns always count as practice. Soft patterns (lab items with
    a name suffix) only count while the item has no score -- a graded lab
    is a real grade regardless of its display name.
    """
    mod = (item_module or "").strip().lower()
    if mod and mod in _NON_ASSESSMENT_LMS_MODULES:
        return True
    if _matches_hard_practice_title_pattern(name):
        return True
    return _matches_soft_practice_title_pattern(name) and not has_score


def is_single_item_exam_component(component: Any) -> bool:
    """Return True when a rubric component represents a single-sitting UTS or UAS exam."""
    category = str(_get_attr_or_key(component, "category", "category", "")).strip().lower()
    return category in {"uts", "uas"}


def _is_ungraded_lms_item(item: Mapping[str, Any]) -> bool:
    return item.get("score") is None and item.get("percentage") is None


def _normalize_grade_item_stem(name: str) -> str:
    trimmed = re.sub(r"\s+", " ", name).strip().lower()
    exam_part_match = re.match(r"^(uts|uas)\s+bag\.?\s*([ab])\b", trimmed, re.IGNORECASE)
    if exam_part_match:
        return f"{exam_part_match.group(1)} bag {exam_part_match.group(2)}"
    cleaned = re.sub(
        r"\s*[-\u2013\u2014]\s*(?:senin|selasa|rabu|kamis|jumat|sabtu|minggu)\b.*$",
        "",
        trimmed,
        flags=re.IGNORECASE,
    )
    return re.sub(r"\s+", " ", cleaned).strip()


def filter_meaningful_lms_grade_items(
    lms_grade_items: Sequence[Any],
) -> list[dict[str, Any]]:
    items = [_to_dict(item) for item in lms_grade_items]
    filtered: list[dict[str, Any]] = []

    for item in items:
        name = str(item.get("name", ""))
        if _matches_hard_practice_title_pattern(name):
            continue
        if _matches_soft_practice_title_pattern(name) and _is_ungraded_lms_item(item):
            continue

        if _is_ungraded_lms_item(item):
            mod = str(item.get("itemModule") or "").strip().lower()
            if mod in _NON_ASSESSMENT_LMS_MODULES:
                continue

        filtered.append(item)

    graded_stems = {
        _normalize_grade_item_stem(str(item.get("name", "")))
        for item in filtered
        if not _is_ungraded_lms_item(item)
    }

    return [
        item
        for item in filtered
        if not _is_ungraded_lms_item(item)
        or _normalize_grade_item_stem(str(item.get("name", ""))) not in graded_stems
    ]


def _find_best_matching_component(
    components: Sequence[dict[str, Any]],
    item: Mapping[str, Any],
) -> dict[str, Any] | None:
    name = str(item.get("name", ""))
    mod = str(item.get("itemModule") or "").strip().lower()

    if re.search(r"\buts\b|ujian\s+tengah", name, re.IGNORECASE):
        return next(
            (c for c in components if c.get("category") == "uts"),
            next(
                (
                    c
                    for c in components
                    if re.search(r"\buts\b|ujian\s+tengah", str(c.get("name", "")), re.IGNORECASE)
                ),
                None,
            ),
        )

    if re.search(r"\buas\b|ujian\s+akhir", name, re.IGNORECASE):
        return next(
            (c for c in components if c.get("category") == "uas"),
            next(
                (
                    c
                    for c in components
                    if re.search(r"\buas\b|ujian\s+akhir", str(c.get("name", "")), re.IGNORECASE)
                ),
                None,
            ),
        )

    if re.search(r"\blab\d*\b|praktikum", name, re.IGNORECASE):
        return next(
            (c for c in components if c.get("category") == "praktikum"),
            next(
                (
                    c
                    for c in components
                    if re.search(r"\blab\d*\b|praktikum", str(c.get("name", "")), re.IGNORECASE)
                ),
                None,
            ),
        )

    if re.search(r"\b(?:quiz|kuis)\d*\b", name, re.IGNORECASE):
        if re.search(r"pre[- ]?class|preclass", name, re.IGNORECASE):
            pre_class = next(
                (
                    c
                    for c in components
                    if re.search(r"pre[- ]?class|preclass", str(c.get("name", "")), re.IGNORECASE)
                ),
                None,
            )
            if pre_class is not None:
                return pre_class
        elif re.search(r"post[- ]?class|in[- ]?class|partisipasi", name, re.IGNORECASE):
            in_post = next(
                (
                    c
                    for c in components
                    if re.search(r"in/?post|partisipasi", str(c.get("name", "")), re.IGNORECASE)
                ),
                None,
            )
            if in_post is not None:
                return in_post

        return next(
            (c for c in components if c.get("category") == "kuis"),
            next(
                (
                    c
                    for c in components
                    if re.search(r"kuis|quiz", str(c.get("name", "")), re.IGNORECASE)
                ),
                None,
            ),
        )

    if re.search(r"kelompok|proyek", name, re.IGNORECASE):
        return next(
            (c for c in components if c.get("category") == "kelompok"),
            next(
                (
                    c
                    for c in components
                    if re.search(r"kelompok|proyek", str(c.get("name", "")), re.IGNORECASE)
                ),
                None,
            ),
        )

    if re.search(r"refleksi", name, re.IGNORECASE):
        return next(
            (
                c
                for c in components
                if re.search(r"refleksi", str(c.get("name", "")), re.IGNORECASE)
            ),
            None,
        )

    if re.search(r"tugas|\btm\s*\d+|\bpr\b|esai", name, re.IGNORECASE) or mod == "assign":
        if re.search(r"individu", name, re.IGNORECASE):
            ind = next(
                (
                    c
                    for c in components
                    if c.get("category") == "tugas"
                    and re.search(r"individu", str(c.get("name", "")), re.IGNORECASE)
                ),
                next(
                    (
                        c
                        for c in components
                        if re.search(r"individu", str(c.get("name", "")), re.IGNORECASE)
                    ),
                    None,
                ),
            )
            if ind is not None:
                return ind
        return next(
            (
                c
                for c in components
                if c.get("category") == "tugas"
                and re.search(r"individu", str(c.get("name", "")), re.IGNORECASE)
            ),
            next((c for c in components if c.get("category") == "tugas"), None),
        )

    return None


def match_lms_grade_items_to_components(
    components: Sequence[Any],
    lms_grade_items: Sequence[Any],
) -> dict[str, list[dict[str, Any]]]:
    comp_dicts = [_to_dict(c) for c in components]
    matched: dict[str, list[dict[str, Any]]] = {
        str(c["id"]): [] for c in comp_dicts
    }
    meaningful = filter_meaningful_lms_grade_items(lms_grade_items)
    for item in meaningful:
        target = _find_best_matching_component(comp_dicts, item)
        if target is not None:
            matched[str(target["id"])].append(item)
    return matched


def _extract_lms_pct(item: Mapping[str, Any]) -> float | None:
    percentage = item.get("percentage")
    if (
        percentage is not None
        and not isinstance(percentage, bool)
        and isinstance(percentage, (int, float))
        and math.isfinite(percentage)
    ):
        return round(max(0.0, min(100.0, float(percentage))), 2)

    score = item.get("score")
    max_score = item.get("maxScore")
    if (
        score is not None
        and max_score is not None
        and not isinstance(score, bool)
        and not isinstance(max_score, bool)
        and isinstance(score, (int, float))
        and isinstance(max_score, (int, float))
        and math.isfinite(score)
        and math.isfinite(max_score)
        and max_score > 0
    ):
        return round(max(0.0, min(100.0, (float(score) / float(max_score)) * 100.0)), 2)

    return None


def _resolve_combined_exam_score(
    matched: Sequence[Mapping[str, Any]],
    fallback_score: Any,
) -> float | None:
    graded: list[tuple[Mapping[str, Any], float]] = []
    for item in matched:
        pct = _extract_lms_pct(item)
        if pct is not None:
            graded.append((item, pct))

    if not graded:
        return (
            float(fallback_score)
            if isinstance(fallback_score, (int, float))
            and not isinstance(fallback_score, bool)
            and math.isfinite(fallback_score)
            else None
        )

    if len(graded) == 1:
        return graded[0][1]

    with_raw_scores: list[tuple[float, float]] = []
    for item, _ in graded:
        score = item.get("score")
        max_score = item.get("maxScore")
        if (
            score is not None
            and max_score is not None
            and not isinstance(score, bool)
            and not isinstance(max_score, bool)
            and isinstance(score, (int, float))
            and isinstance(max_score, (int, float))
            and math.isfinite(score)
            and math.isfinite(max_score)
            and max_score > 0
        ):
            with_raw_scores.append((float(score), float(max_score)))

    if len(with_raw_scores) == len(graded):
        total_score = sum(s for s, _ in with_raw_scores)
        total_max = sum(m for _, m in with_raw_scores)
        if total_max > 0:
            return round(max(0.0, min(100.0, (total_score / total_max) * 100.0)), 2)

    return round(sum(pct for _, pct in graded) / len(graded), 2)


def hydrate_rubric_with_lms_items(
    rubric: CourseRubric | Mapping[str, Any],
    lms_grade_items: Sequence[Any],
) -> dict[str, Any]:
    cloned = clone_rubric(rubric)
    matched_map = match_lms_grade_items_to_components(
        cloned["components"],
        lms_grade_items,
    )

    updated_components: list[dict[str, Any]] = []
    for component in cloned["components"]:
        planned = parse_planned_item_count(str(component.get("frequencyNote", "")))
        matched = matched_map.get(str(component["id"]), [])

        if is_single_item_exam_component(component):
            updated_components.append(
                {
                    **component,
                    "frequencyNote": "1x",
                    "items": [],
                    "score": _resolve_combined_exam_score(matched, component.get("score")),
                }
            )
            continue

        if len(matched) >= 2 or (planned is not None and planned >= 2):
            sub_items: list[dict[str, Any]] = [
                {
                    "id": f"lms-{item['id']}",
                    "name": str(item.get("name", "")).strip()[:120] or "Item",
                    "score": _extract_lms_pct(item),
                    "lmsGradeItemId": str(item["id"]),
                }
                for item in matched[:30]
            ]

            if planned is not None and len(sub_items) < planned:
                target_count = min(30, planned)
                prefix = _derive_sub_item_prefix(component)
                for idx in range(len(sub_items) + 1, target_count + 1):
                    sub_items.append(
                        {
                            "id": f"{component['id']}-item-{idx}",
                            "name": f"{prefix} {idx}",
                            "score": None,
                            "lmsGradeItemId": None,
                        }
                    )

            clamped_sub_items = sub_items[:30]
            graded = [s for s in clamped_sub_items if s.get("score") is not None]
            avg = (
                round(sum(float(s["score"]) for s in graded) / len(graded), 2)
                if graded
                else None
            )
            updated_components.append(
                {
                    **component,
                    "items": clamped_sub_items,
                    "score": avg,
                }
            )
            continue

        if len(matched) == 1:
            updated_components.append(
                {
                    **component,
                    "items": [],
                    "score": _extract_lms_pct(matched[0]),
                }
            )
            continue

        updated_components.append(
            {
                **component,
                "items": [dict(s) for s in (component.get("items") or [])],
            }
        )

    return {
        **cloned,
        "components": updated_components,
    }


def _refresh_name_key(raw: str) -> str:
    lowered = re.sub(r"(?:[^\w\s]|_)+", " ", raw.lower())
    return re.sub(r"\s+", " ", lowered).strip()


def _refresh_stem_key(name_key: str) -> tuple[str, int] | None:
    match = re.search(
        r"\b(pre class quiz|tugas individu|tugas kelompok|tugas mandiri|lab|kuis|quiz|tugas|tm|pr)\s*(\d+)\b",
        name_key,
    )
    if match is None:
        return None
    kind = match.group(1)
    if kind == "quiz":
        kind = "kuis"
    return (kind, int(match.group(2)))


def refresh_rubric_scores_from_grade_items(
    rubric: CourseRubric | Mapping[str, Any],
    lms_grade_items: Sequence[Any],
) -> dict[str, Any]:
    """Refresh a *stored* rubric's scores from current LMS grade items.

    Stored rubrics are otherwise frozen: sync updates grade items but not
    ``rubric_json``, so newly graded labs never appear and removed grades
    linger. This overlay keeps the stored structure (including manual
    sub-items) while:

    - updating every sub-item already linked via ``lmsGradeItemId`` to the
      grade item's current percentage (``None`` when now ungraded),
    - linking still-unlinked planned slots to a matched grade item in the
      same component by exact normalized name or kind+number stem, and
    - recomputing single-exam (UTS/UAS) component scores from their
      matched grade items.

    Manual gradeMode rubrics are returned unchanged (their scores are the
    source of truth by definition).
    """
    cloned = clone_rubric(rubric)
    if cloned.get("gradeMode") == "manual":
        return cloned
    grade_items = [_to_dict(item) for item in lms_grade_items]
    if not grade_items:
        return cloned

    pct_by_id: dict[str, float | None] = {}
    for item in grade_items:
        item_id = item.get("id")
        if item_id is None:
            continue
        key = str(item_id)
        pct = _extract_lms_pct(item)
        if key not in pct_by_id or (pct_by_id[key] is None and pct is not None):
            pct_by_id[key] = pct

    matched_map = match_lms_grade_items_to_components(
        cloned["components"], grade_items
    )
    linked_ids = {
        str(sub.get("lmsGradeItemId"))
        for component in cloned["components"]
        for sub in (component.get("items") or [])
        if sub.get("lmsGradeItemId")
    }

    for component in cloned["components"]:
        matched = matched_map.get(str(component["id"]), [])
        if is_single_item_exam_component(component):
            component["score"] = _resolve_combined_exam_score(
                matched, component.get("score")
            )
            continue
        for sub in component.get("items") or []:
            linked_id = sub.get("lmsGradeItemId")
            if linked_id:
                if str(linked_id) in pct_by_id:
                    sub["score"] = pct_by_id[str(linked_id)]
                continue
            # Unlinked planned slot: try to adopt a matched grade item from
            # this component by exact name, then kind+number stem.
            sub_key = _refresh_name_key(str(sub.get("name") or ""))
            sub_stem = _refresh_stem_key(sub_key)
            adopted: dict[str, Any] | None = None
            for item in matched:
                item_id = str(item.get("id"))
                if item_id in linked_ids:
                    continue
                item_key = _refresh_name_key(str(item.get("name") or ""))
                if item_key == sub_key:
                    adopted = item
                    break
                if adopted is None and sub_stem is not None and (
                    _refresh_stem_key(item_key) == sub_stem
                ):
                    adopted = item
            if adopted is not None:
                adopted_id = str(adopted.get("id"))
                sub["lmsGradeItemId"] = adopted_id
                sub["score"] = _extract_lms_pct(adopted)
                linked_ids.add(adopted_id)
    return cloned


def resolve_effective_rubric(course: Any) -> dict[str, Any]:
    rubric = _get_attr_or_key(course, "rubric", "rubric")
    if rubric is not None:
        cloned = clone_rubric(rubric)
        stored_items = (
            _get_attr_or_key(course, "lmsGradeItems", "lms_grade_items", None) or []
        )
        if stored_items:
            return refresh_rubric_scores_from_grade_items(cloned, stored_items)
        return cloned
    name = str(_get_attr_or_key(course, "name", "name", ""))
    code = str(_get_attr_or_key(course, "code", "code", ""))
    lms_grade_items = _get_attr_or_key(course, "lmsGradeItems", "lms_grade_items", []) or []
    return hydrate_rubric_with_lms_items(
        get_default_course_rubric(name, code),
        lms_grade_items,
    )


def get_component_effective_evaluation(component: Any) -> dict[str, Any]:
    raw_weight = _get_attr_or_key(component, "weight", "weight", 0)
    weight = (
        max(0.0, float(raw_weight))
        if isinstance(raw_weight, (int, float))
        and not isinstance(raw_weight, bool)
        and math.isfinite(raw_weight)
        else 0.0
    )
    sub_items = _get_attr_or_key(component, "items", "items", []) or []

    if len(sub_items) > 0:
        total_count = len(sub_items)
        graded_scores: list[float] = []
        for item in sub_items:
            score = _get_attr_or_key(item, "score", "score")
            if (
                score is not None
                and not isinstance(score, bool)
                and isinstance(score, (int, float))
                and math.isfinite(score)
            ):
                graded_scores.append(max(0.0, min(100.0, float(score))))

        graded_count = len(graded_scores)
        total_score = sum(graded_scores)
        average_score = round(total_score / graded_count, 2) if graded_count > 0 else None
        graded_weight = (
            round(weight * (graded_count / total_count), 4) if graded_count > 0 else 0
        )
        contribution = (
            round((total_score / total_count) * (weight / 100.0), 2)
            if graded_count > 0
            else None
        )
        return {
            "hasSubItems": True,
            "totalCount": total_count,
            "gradedCount": graded_count,
            "averageScore": average_score,
            "gradedWeight": graded_weight,
            "contribution": contribution,
        }

    comp_score = _get_attr_or_key(component, "score", "score")
    has_score = (
        comp_score is not None
        and not isinstance(comp_score, bool)
        and isinstance(comp_score, (int, float))
        and math.isfinite(comp_score)
    )
    clamped_score = max(0.0, min(100.0, float(comp_score))) if has_score else None

    return {
        "hasSubItems": False,
        "totalCount": 0,
        "gradedCount": 1 if has_score else 0,
        "averageScore": clamped_score,
        "gradedWeight": weight if has_score else 0,
        "contribution": (
            round((clamped_score * weight) / 100.0, 2)
            if clamped_score is not None
            else None
        ),
    }


def evaluate_course_rubric(rubric: CourseRubric | Mapping[str, Any]) -> dict[str, Any]:
    """Evaluate a course rubric using sub-items, weights, cap, and gradeMode."""
    raw_cap = _get_attr_or_key(rubric, "maxScoreCap", "max_score_cap", 100)
    cap = (
        max(1.0, min(100.0, float(raw_cap)))
        if isinstance(raw_cap, (int, float))
        and not isinstance(raw_cap, bool)
        and math.isfinite(raw_cap)
        else 100.0
    )
    grade_mode = str(_get_attr_or_key(rubric, "gradeMode", "grade_mode", "projected"))
    components = _get_attr_or_key(rubric, "components", "components", []) or []

    total_weight = 0.0
    graded_weight = 0.0
    raw_accumulated = 0.0
    remaining_components: list[dict[str, Any]] = []

    for component in components:
        raw_weight = _get_attr_or_key(component, "weight", "weight", 0)
        weight = (
            max(0.0, float(raw_weight))
            if isinstance(raw_weight, (int, float))
            and not isinstance(raw_weight, bool)
            and math.isfinite(raw_weight)
            else 0.0
        )
        total_weight += weight

        comp_eval = get_component_effective_evaluation(component)
        remaining_weight = round(
            weight - float(comp_eval["gradedWeight"]), 2
        )
        if remaining_weight > 0:
            remaining_components.append(
                {
                    "componentId": str(
                        _get_attr_or_key(component, "id", "id", "") or ""
                    ),
                    "componentName": str(
                        _get_attr_or_key(component, "name", "name", "") or ""
                    ),
                    "category": str(
                        _get_attr_or_key(component, "category", "category", "")
                        or ""
                    ),
                    "remainingWeight": remaining_weight,
                }
            )
        if comp_eval["hasSubItems"]:
            if comp_eval["gradedCount"] > 0:
                sub_items = _get_attr_or_key(component, "items", "items", []) or []
                sub_sum = 0.0
                for item in sub_items:
                    item_score = _get_attr_or_key(item, "score", "score")
                    if (
                        item_score is not None
                        and not isinstance(item_score, bool)
                        and isinstance(item_score, (int, float))
                        and math.isfinite(item_score)
                    ):
                        sub_sum += max(0.0, min(100.0, float(item_score)))
                graded_weight += comp_eval["gradedWeight"]
                raw_accumulated += (sub_sum / comp_eval["totalCount"]) * (weight / 100.0)
        elif comp_eval["averageScore"] is not None:
            graded_weight += comp_eval["gradedWeight"]
            raw_accumulated += (comp_eval["averageScore"] * weight) / 100.0

    rounded_total_weight = round(total_weight, 2)
    rounded_graded_weight = round(graded_weight, 2)
    ungraded_weight = round(max(0.0, rounded_total_weight - rounded_graded_weight), 2)
    rounded_raw_accumulated = round(raw_accumulated, 2)
    accumulated_score = round(min(cap, raw_accumulated), 2)

    projected_score = (
        round(
            min(cap, (raw_accumulated / graded_weight) * min(total_weight, cap)),
            2,
        )
        if graded_weight > 0
        else None
    )

    effective_score = (
        accumulated_score if grade_mode == "accumulated" else projected_score
    )

    resolved_grade = resolve_course_grade(
        numeric_score=effective_score if graded_weight > 0 else None
    )

    required_remaining_for: list[dict[str, Any]] = []
    for letter, target_min in _TARGET_GRADE_THRESHOLDS:
        if raw_accumulated >= target_min:
            required_remaining_for.append(
                {
                    "letter": letter,
                    "targetMin": target_min,
                    "status": "secured",
                    "requiredAvg": 0,
                }
            )
        elif ungraded_weight <= 0:
            required_remaining_for.append(
                {
                    "letter": letter,
                    "targetMin": target_min,
                    "status": "complete",
                    "requiredAvg": None,
                }
            )
        else:
            raw_required = ((target_min - raw_accumulated) / ungraded_weight) * 100.0
            if raw_required <= 100:
                required_remaining_for.append(
                    {
                        "letter": letter,
                        "targetMin": target_min,
                        "status": "reachable",
                        "requiredAvg": round(max(0.0, min(100.0, raw_required)), 1),
                    }
                )
            else:
                required_remaining_for.append(
                    {
                        "letter": letter,
                        "targetMin": target_min,
                        "status": "unreachable",
                        "requiredAvg": None,
                    }
                )

    # Per-component required scores, using the ROUNDED accumulated /
    # graded / ungraded weights so the result matches the displayed
    # numbers and the TS mirror exactly. Assumes every other remaining
    # component scores at the current graded average; when nothing is
    # graded yet, falls back to the pooled average needed for the
    # target (self-consistent: every component then needs that average).
    required_per_component: list[dict[str, Any]] = []
    if ungraded_weight > 0:
        raw = rounded_raw_accumulated
        others_avg: float | None = (
            (raw / rounded_graded_weight) * 100.0
            if rounded_graded_weight > 0
            else None
        )
        assumed_others_avg = (
            round(others_avg, 1) if others_avg is not None else None
        )
        for letter, target_min in _TARGET_GRADE_THRESHOLDS:
            pooled = ((target_min - raw) / ungraded_weight) * 100.0
            effective_others = others_avg if others_avg is not None else pooled
            for remaining in remaining_components:
                remaining_w = remaining["remainingWeight"]
                if raw >= target_min:
                    status = "secured"
                    required_score: float | int | None = 0
                else:
                    x = (
                        (
                            (target_min - raw)
                            - effective_others * (ungraded_weight - remaining_w) / 100.0
                        )
                        * 100.0
                        / remaining_w
                    )
                    if x <= 0:
                        status = "secured"
                        required_score = 0
                    elif x <= 100:
                        status = "reachable"
                        required_score = round(max(0.0, x), 1)
                    else:
                        status = "unreachable"
                        required_score = None
                required_per_component.append(
                    {
                        "letter": letter,
                        "targetMin": target_min,
                        "componentId": remaining["componentId"],
                        "componentName": remaining["componentName"],
                        "category": remaining["category"],
                        "remainingWeight": remaining_w,
                        "assumedOthersAvg": assumed_others_avg,
                        "requiredScore": required_score,
                        "status": status,
                    }
                )

    return {
        "totalWeight": rounded_total_weight,
        "gradedWeight": rounded_graded_weight,
        "ungradedWeight": ungraded_weight,
        "rawAccumulated": rounded_raw_accumulated,
        "accumulatedScore": accumulated_score,
        "projectedScore": projected_score,
        "effectiveScore": effective_score,
        "letterGrade": resolved_grade["letterGrade"],
        "gradePoint": resolved_grade["gradePoint"],
        "requiredRemainingFor": required_remaining_for,
        "requiredPerComponent": required_per_component,
    }
