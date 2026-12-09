"""Isolated Semester 1 Ilmu Komputer demo account seeding and session scope."""

from __future__ import annotations

import json
import sqlite3
import time
from typing import Any

from fastapi import Request

from app.services.gpa import GRADE_SCALE, resolve_course_grade
from app.services.rubric import evaluate_course_rubric, validate_course_rubric
from app.services.scele_adapter import normalize_task_title_key
from app.services.sso_ui import SSO_SESSION_COOKIE_NAME

DEMO_USER_ID = "demo-ilkom-sem1"
DEMO_USERNAME = "demo.ilkom"
DEMO_PASSWORD = "demo123"
DEMO_FULL_NAME = "Raka Pratama"
DEMO_NPM = "2506000001"
DEMO_FACULTY = "Fakultas Ilmu Komputer"
DEMO_STUDY_PROGRAM = "S1 Ilmu Komputer"
DEMO_SEMESTER_LABEL = "Gasal 2025/2026"
DEMO_SEED_VERSION = "demo-v5"

_DEMO_COURSES: tuple[dict[str, Any], ...] = (
    {
        "id": "demo-sem1-ddp1",
        "code": "CSGE601020",
        "name": "Dasar-Dasar Pemrograman 1",
        "credits": 4,
        "template_key": "ddp1",
        "components": (
            {
                "id": "ddp1-lab",
                "name": "Praktikum Lab",
                "category": "praktikum",
                "weight": 15,
                "frequencyNote": "10x",
                "item_module": "assign",
                "items": (
                    ("Lab 00", 95.0),
                    ("Lab 01", 92.0),
                    ("Lab 02", 90.0),
                    ("Lab 03", 94.0),
                    ("Lab 04", 88.0),
                    ("Lab 05", 91.0),
                    ("Lab 06", 89.0),
                    ("Lab 07", 93.0),
                    ("Lab 08", 90.0),
                    ("Lab 09", 92.0),
                ),
            },
            {
                "id": "ddp1-kuis",
                "name": "Kuis",
                "category": "kuis",
                "weight": 10,
                "frequencyNote": "4x",
                "item_module": "quiz",
                "items": (
                    ("Kuis 1", 88.0),
                    ("Kuis 2", 84.0),
                    ("Kuis 3", 90.0),
                    ("Kuis 4", 86.0),
                ),
            },
            {
                "id": "ddp1-tp",
                "name": "Tugas Pemrograman & Proyek",
                "category": "kelompok",
                "weight": 15,
                "frequencyNote": "4x",
                "item_module": "assign",
                "items": (
                    ("TP 1", 92.0),
                    ("TP 2", 88.0),
                    ("TP 3", 90.0),
                    ("TP 4 (Proyek Akhir)", 94.0),
                ),
            },
            {
                "id": "ddp1-uts",
                "name": "UTS",
                "category": "uts",
                "weight": 25,
                "frequencyNote": "1x",
                "item_module": "quiz",
                "items": (("UTS", 86.0),),
            },
            {
                "id": "ddp1-uas",
                "name": "UAS",
                "category": "uas",
                "weight": 30,
                "frequencyNote": "1x",
                "item_module": "quiz",
                "items": (("UAS", 85.0),),
            },
            {
                "id": "ddp1-keaktifan",
                "name": "Keaktifan",
                "category": "partisipasi",
                "weight": 5,
                "frequencyNote": "1x",
                "item_module": "attendance",
                "items": (("Keaktifan Kelas & Diskusi", 94.0),),
            },
        ),
        "assignments": (
            ("Lab 00 - 09 Lengkap (Python Dasar & Rekursi)", "2025-11-28T17:00:00Z"),
            ("Kuis 1 DDP 1 (Kontrol Alur & Fungsi)", "2025-10-08T10:00:00Z"),
            ("UTS Dasar-Dasar Pemrograman 1", "2025-10-22T09:00:00Z"),
            ("UAS Dasar-Dasar Pemrograman 1", "2025-12-12T09:00:00Z"),
        ),
    },
    {
        "id": "demo-sem1-kalkulus1",
        "code": "CSGE601012",
        "name": "Kalkulus 1",
        "credits": 3,
        "template_key": "kalkulus1",
        "components": (
            {
                "id": "kalkulus1-tugas-ind",
                "name": "Tugas Individu",
                "category": "tugas",
                "weight": 15,
                "frequencyNote": "4x",
                "item_module": "assign",
                "items": (
                    ("Tugas Individu 1", 82.0),
                    ("Tugas Individu 2", 78.0),
                    ("Tugas Individu 3", 84.0),
                    ("Tugas Individu 4", 80.0),
                ),
            },
            {
                "id": "kalkulus1-tugas-kel",
                "name": "Tugas Kelompok",
                "category": "kelompok",
                "weight": 10,
                "frequencyNote": "2x",
                "item_module": "assign",
                "items": (
                    ("Tugas Kelompok 1", 80.0),
                    ("Tugas Kelompok 2", 76.0),
                ),
            },
            {
                "id": "kalkulus1-kuis",
                "name": "Kuis / Latihan Kelas",
                "category": "kuis",
                "weight": 15,
                "frequencyNote": "4x",
                "item_module": "quiz",
                "items": (
                    ("Kuis 1", 74.0),
                    ("Kuis 2", 78.0),
                    ("Kuis 3", 72.0),
                    ("Kuis 4", 80.0),
                ),
            },
            {
                "id": "kalkulus1-uts",
                "name": "UTS",
                "category": "uts",
                "weight": 25,
                "frequencyNote": "1x",
                "item_module": "quiz",
                "items": (("UTS", 76.0),),
            },
            {
                "id": "kalkulus1-uas",
                "name": "UAS",
                "category": "uas",
                "weight": 30,
                "frequencyNote": "1x",
                "item_module": "quiz",
                "items": (("UAS", 77.0),),
            },
            {
                "id": "kalkulus1-keaktifan",
                "name": "Keaktifan",
                "category": "partisipasi",
                "weight": 5,
                "frequencyNote": "1x",
                "item_module": "attendance",
                "items": (("Keaktifan Kelas & Diskusi", 85.0),),
            },
        ),
        "assignments": (
            ("Tugas Individu 1 - 4 (Limit, Turunan & Integral)", "2025-11-25T23:59:00Z"),
            ("Kuis 1 Kalkulus 1 (Limit & Kekontinuan)", "2025-10-06T10:00:00Z"),
            ("UTS Kalkulus 1", "2025-10-24T09:00:00Z"),
            ("UAS Kalkulus 1", "2025-12-14T09:00:00Z"),
        ),
    },
    {
        "id": "demo-sem1-matdis1",
        "code": "CSGE601010",
        "name": "Matematika Diskret 1",
        "credits": 3,
        "template_key": "matdis1",
        "components": (
            {
                "id": "matdis1-prequiz",
                "name": "Pre-Class Quiz",
                "category": "kuis",
                "weight": 15,
                "frequencyNote": "8x",
                "item_module": "quiz",
                "items": (
                    ("Pre-Class Quiz 1", 90.0),
                    ("Pre-Class Quiz 2", 88.0),
                    ("Pre-Class Quiz 3", 86.0),
                    ("Pre-Class Quiz 4", 92.0),
                    ("Pre-Class Quiz 5", 84.0),
                    ("Pre-Class Quiz 6", 88.0),
                    ("Pre-Class Quiz 7", 90.0),
                    ("Pre-Class Quiz 8", 86.0),
                ),
            },
            {
                "id": "matdis1-kuis",
                "name": "Kuis & In-Class Quiz",
                "category": "kuis",
                "weight": 20,
                "frequencyNote": "4x",
                "item_module": "quiz",
                "items": (
                    ("Kuis 1", 82.0),
                    ("Kuis 2", 86.0),
                    ("Kuis 3", 80.0),
                    ("Kuis 4", 84.0),
                ),
            },
            {
                "id": "matdis1-uts",
                "name": "UTS",
                "category": "uts",
                "weight": 30,
                "frequencyNote": "1x",
                "item_module": "quiz",
                "items": (("UTS", 80.0),),
            },
            {
                "id": "matdis1-uas",
                "name": "UAS",
                "category": "uas",
                "weight": 30,
                "frequencyNote": "1x",
                "item_module": "quiz",
                "items": (("UAS", 81.0),),
            },
            {
                "id": "matdis1-keaktifan",
                "name": "Keaktifan",
                "category": "partisipasi",
                "weight": 5,
                "frequencyNote": "1x",
                "item_module": "attendance",
                "items": (("Keaktifan Kelas & Diskusi", 88.0),),
            },
        ),
        "assignments": (
            ("Pre-Class Quiz 1 - 8 Lengkap", "2025-11-27T21:00:00Z"),
            ("Kuis 2 Matematika Diskret 1 (Induksi & Relasi)", "2025-11-10T13:00:00Z"),
            ("UTS Matematika Diskret 1", "2025-10-21T13:00:00Z"),
            ("UAS Matematika Diskret 1", "2025-12-11T13:00:00Z"),
        ),
    },
    {
        "id": "demo-sem1-psd",
        "code": "CSCM601150",
        "name": "Pengantar Sistem Digital",
        "credits": 4,
        "template_key": "psd",
        "components": (
            {
                "id": "psd-lab",
                "name": "Praktikum Lab",
                "category": "praktikum",
                "weight": 15,
                "frequencyNote": "6x",
                "item_module": "assign",
                "items": (
                    ("Lab 1", 86.0),
                    ("Lab 2", 84.0),
                    ("Lab 3", 88.0),
                    ("Lab 4", 82.0),
                    ("Lab 5", 85.0),
                    ("Lab 6", 87.0),
                ),
            },
            {
                "id": "psd-tugas",
                "name": "Tugas Mandiri",
                "category": "tugas",
                "weight": 10,
                "frequencyNote": "4x",
                "item_module": "assign",
                "items": (
                    ("Tugas Mandiri 1", 84.0),
                    ("Tugas Mandiri 2", 82.0),
                    ("Tugas Mandiri 3", 86.0),
                    ("Tugas Mandiri 4", 84.0),
                ),
            },
            {
                "id": "psd-kuis",
                "name": "Kuis",
                "category": "kuis",
                "weight": 10,
                "frequencyNote": "4x",
                "item_module": "quiz",
                "items": (
                    ("Kuis 1", 78.0),
                    ("Kuis 2", 82.0),
                    ("Kuis 3", 80.0),
                    ("Kuis 4", 84.0),
                ),
            },
            {
                "id": "psd-proyek",
                "name": "Proyek Akhir Kelompok",
                "category": "kelompok",
                "weight": 10,
                "frequencyNote": "2x",
                "item_module": "assign",
                "items": (
                    ("Proposal Proyek Digital", 84.0),
                    ("Demo Proyek Akhir", 86.0),
                ),
            },
            {
                "id": "psd-uts",
                "name": "UTS",
                "category": "uts",
                "weight": 25,
                "frequencyNote": "1x",
                "item_module": "quiz",
                "items": (("UTS", 79.0),),
            },
            {
                "id": "psd-uas",
                "name": "UAS",
                "category": "uas",
                "weight": 25,
                "frequencyNote": "1x",
                "item_module": "quiz",
                "items": (("UAS", 80.0),),
            },
            {
                "id": "psd-keaktifan",
                "name": "Keaktifan",
                "category": "partisipasi",
                "weight": 5,
                "frequencyNote": "1x",
                "item_module": "attendance",
                "items": (("Keaktifan Kelas & Diskusi", 88.0),),
            },
        ),
        "assignments": (
            ("Praktikum Lab 1 - 6 & Tugas Mandiri 1 - 4", "2025-11-29T23:59:00Z"),
            ("Kuis 1 Pengantar Sistem Digital (Gerbang Logika)", "2025-10-09T09:00:00Z"),
            ("UTS Pengantar Sistem Digital", "2025-10-23T09:00:00Z"),
            ("UAS Pengantar Sistem Digital", "2025-12-13T09:00:00Z"),
        ),
    },
    {
        "id": "demo-sem1-agama",
        "code": "UIGE600004",
        "name": "MPK Agama",
        "credits": 2,
        "template_key": "exam-task",
        "components": (
            {
                "id": "agama-tugas",
                "name": "Tugas & Kuis",
                "category": "tugas",
                "weight": 25,
                "frequencyNote": "4x",
                "item_module": "assign",
                "items": (
                    ("Kuis 1", 90.0),
                    ("Kuis 2", 88.0),
                    ("Esai Refleksi 1", 92.0),
                    ("Esai Refleksi 2", 90.0),
                ),
            },
            {
                "id": "agama-kelompok",
                "name": "Proyek & Diskusi Kelompok",
                "category": "kelompok",
                "weight": 15,
                "frequencyNote": "2x",
                "item_module": "assign",
                "items": (
                    ("Makalah Kelompok", 88.0),
                    ("Presentasi Studi Kasus", 92.0),
                ),
            },
            {
                "id": "agama-uts",
                "name": "UTS",
                "category": "uts",
                "weight": 25,
                "frequencyNote": "1x",
                "item_module": "quiz",
                "items": (("UTS", 88.0),),
            },
            {
                "id": "agama-uas",
                "name": "UAS",
                "category": "uas",
                "weight": 30,
                "frequencyNote": "1x",
                "item_module": "quiz",
                "items": (("UAS", 89.0),),
            },
            {
                "id": "agama-keaktifan",
                "name": "Keaktifan",
                "category": "partisipasi",
                "weight": 5,
                "frequencyNote": "1x",
                "item_module": "attendance",
                "items": (("Keaktifan Kelas & Diskusi", 94.0),),
            },
        ),
        "assignments": (
            ("Esai Refleksi 1 - 2 (Etika & Keberagaman)", "2025-11-20T23:59:00Z"),
            ("Kuis 2 MPK Agama (Nilai Ketuhanan & Sosial)", "2025-11-05T10:00:00Z"),
            ("UTS MPK Agama", "2025-10-20T10:00:00Z"),
            ("UAS MPK Agama", "2025-12-10T10:00:00Z"),
        ),
    },
    {
        # EPT replaces MPK Bahasa Inggris: not a regular course, 2 SKS,
        # no rubric/numeric scores — done/not-done with a direct letter grade.
        "id": "demo-sem1-ept",
        "code": "EPT",
        "name": "EPT (English Proficiency Test)",
        "credits": 2,
        "template_key": "ept",
        "is_ept": True,
        "letter_grade": "A-",
        "components": (),
        "assignments": (),
    },
)


def _build_demo_rubric_and_grade_items(
    seed: dict[str, Any],
) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    components: list[dict[str, Any]] = []
    lms_grade_items: list[dict[str, Any]] = []
    course_id = str(seed["id"])

    for comp_spec in seed["components"]:
        comp_id = str(comp_spec["id"])
        item_module = str(comp_spec["item_module"])
        sub_items: list[dict[str, Any]] = []
        scores: list[float] = []

        for idx, (item_name, raw_score) in enumerate(comp_spec["items"], start=1):
            score = round(float(raw_score), 2)
            grade_item_id = f"{course_id}:{comp_id}:gi-{idx}"
            sub_items.append(
                {
                    "id": f"{comp_id}-item-{idx}",
                    "name": item_name,
                    "score": score,
                    "lmsGradeItemId": grade_item_id,
                }
            )
            lms_grade_items.append(
                {
                    "id": grade_item_id,
                    "name": item_name,
                    "itemModule": item_module,
                    "score": score,
                    "maxScore": 100.0,
                    "percentage": score,
                }
            )
            scores.append(score)

        avg_score = round(sum(scores) / len(scores), 2) if scores else None
        components.append(
            {
                "id": comp_id,
                "name": comp_spec["name"],
                "category": comp_spec["category"],
                "weight": comp_spec["weight"],
                "frequencyNote": comp_spec["frequencyNote"],
                "score": avg_score,
                "items": sub_items,
            }
        )

    rubric_dict: dict[str, Any] = {
        "templateKey": seed["template_key"],
        "maxScoreCap": 100,
        "gradeMode": "projected",
        "components": components,
    }
    return rubric_dict, lms_grade_items


def _insert_demo_courses(conn: sqlite3.Connection, now: int) -> None:
    for offset, seed in enumerate(_DEMO_COURSES):
        lms_course_id = f"{DEMO_SEED_VERSION}:{seed['id']}"
        if seed.get("is_ept"):
            # EPT: direct letter grade only — no rubric, no numeric score.
            letter_grade = str(seed.get("letter_grade") or "")
            conn.execute(
                """
                INSERT INTO courses (
                    id, owner_id, code, name, semester, semester_label,
                    is_current_semester, is_excluded, credits,
                    numeric_score, letter_grade, grade_point,
                    source, lms_course_id, rubric_json,
                    lms_grade_items_json, updated_at
                ) VALUES (?, ?, ?, ?, 1, ?, 0, 0, ?, NULL, ?, ?, 'manual', ?, NULL, '[]', ?)
                """,
                (
                    seed["id"],
                    DEMO_USER_ID,
                    seed["code"],
                    seed["name"],
                    DEMO_SEMESTER_LABEL,
                    seed["credits"],
                    letter_grade or None,
                    GRADE_SCALE.get(letter_grade) if letter_grade else None,
                    lms_course_id,
                    now - offset * 1000,
                ),
            )
            continue
        rubric_dict, lms_grade_items = _build_demo_rubric_and_grade_items(seed)
        validated_rubric = validate_course_rubric(rubric_dict)
        evaluated = evaluate_course_rubric(validated_rubric)
        grade = resolve_course_grade(numeric_score=evaluated["effectiveScore"])

        conn.execute(
            """
            INSERT INTO courses (
                id, owner_id, code, name, semester, semester_label,
                is_current_semester, is_excluded, credits,
                numeric_score, letter_grade, grade_point,
                source, lms_course_id, rubric_json,
                lms_grade_items_json, updated_at
            ) VALUES (?, ?, ?, ?, 1, ?, 0, 0, ?, ?, ?, ?, 'manual', ?, ?, ?, ?)
            """,
            (
                seed["id"],
                DEMO_USER_ID,
                seed["code"],
                seed["name"],
                DEMO_SEMESTER_LABEL,
                seed["credits"],
                grade["numericScore"],
                grade["letterGrade"],
                grade["gradePoint"],
                lms_course_id,
                json.dumps(validated_rubric.model_dump(by_alias=True)),
                json.dumps(lms_grade_items),
                now - offset * 1000,
            ),
        )


def _match_demo_grade_item(
    title: str, grade_items: list[dict[str, Any]]
) -> dict[str, Any] | None:
    """Match a demo assignment title to one of its course's grade items.

    Demo assignment titles are long/portable (e.g. ``"Kuis 1 DDP 1 (...)"``,
    ``"UTS Dasar-Dasar Pemrograman 1"``) while grade-item names are short
    (``"Kuis 1"``, ``"UTS"``), so an exact-title join misses. Deterministic
    rule on ``normalize_task_title_key`` keys: (a) exact normalized
    equality wins; (b) otherwise the longest grade-item name that is a
    word-boundary prefix of the assignment title (``title == name`` or
    ``title.startswith(name + " ")``). Within a tier graded items
    (``score is not None``) win ties; (c) no candidate -> ``None``.
    """
    title_key = normalize_task_title_key(title)
    if not title_key:
        return None

    exact: dict[str, Any] | None = None
    prefix: dict[str, Any] | None = None
    prefix_key_len = -1
    for item in grade_items:
        name_key = normalize_task_title_key(str(item.get("name") or ""))
        if not name_key:
            continue
        if name_key == title_key:
            if exact is None or (
                exact.get("score") is None and item.get("score") is not None
            ):
                exact = item
        elif title_key.startswith(name_key + " "):
            if len(name_key) > prefix_key_len or (
                len(name_key) == prefix_key_len
                and prefix is not None
                and prefix.get("score") is None
                and item.get("score") is not None
            ):
                prefix = item
                prefix_key_len = len(name_key)
    return exact if exact is not None else prefix


def _insert_demo_assignments(conn: sqlite3.Connection, now: int) -> None:
    idx = 0
    for seed in _DEMO_COURSES:
        if seed.get("is_ept"):
            grade_items: list[dict[str, Any]] = []
        else:
            _, grade_items = _build_demo_rubric_and_grade_items(seed)
        for title, due_at in seed["assignments"]:
            idx += 1
            matched = _match_demo_grade_item(title, grade_items)
            conn.execute(
                """
                INSERT INTO assignments (
                    id, owner_id, course_id, course_name, title, due_at, status,
                    source, lms_assignment_id, lms_url, score, max_score, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, 'done', 'manual', NULL, NULL, ?, ?, ?)
                """,
                (
                    f"demo-sem1-asgn-{idx:02d}",
                    DEMO_USER_ID,
                    seed["id"],
                    seed["name"],
                    title,
                    due_at,
                    matched.get("score") if matched is not None else None,
                    matched.get("maxScore") if matched is not None else None,
                    now - idx * 1000,
                ),
            )


def is_demo_credentials(username: str, password: str) -> bool:
    """Return True when login body matches the built-in Sem 1 demo account."""
    return (
        username.strip().lower() == DEMO_USERNAME
        and password == DEMO_PASSWORD
    )


def resolve_active_demo_owner(request: Request) -> str | None:
    """Return DEMO_USER_ID if the incoming session cookie belongs to the demo account."""
    from app.db import db_session

    session_token = request.cookies.get(SSO_SESSION_COOKIE_NAME)
    if not session_token:
        return None

    now = int(time.time() * 1000)
    with db_session() as conn:
        row = conn.execute(
            "SELECT user_id FROM sessions WHERE id = ? AND expires_at > ? LIMIT 1",
            (session_token, now),
        ).fetchone()

    if row is not None and row["user_id"] == DEMO_USER_ID:
        return DEMO_USER_ID
    return None


def ensure_demo_account_seeded(
    conn: sqlite3.Connection, now: int
) -> sqlite3.Row:
    """Ensure the isolated Semester 1 Ilkom demo user, 5 courses + EPT (18 SKS), and 20 done assignments exist."""
    existing_user = conn.execute(
        "SELECT id FROM users WHERE id = ? LIMIT 1",
        (DEMO_USER_ID,),
    ).fetchone()

    if existing_user is not None:
        conn.execute(
            """
            UPDATE users
            SET username = ?,
                full_name = ?,
                npm = ?,
                kd_org = '01.00.12.01',
                faculty = ?,
                study_program = ?,
                role = 'mahasiswa',
                last_login_at = ?
            WHERE id = ?
            """,
            (
                DEMO_USERNAME,
                DEMO_FULL_NAME,
                DEMO_NPM,
                DEMO_FACULTY,
                DEMO_STUDY_PROGRAM,
                now,
                DEMO_USER_ID,
            ),
        )
    else:
        conn.execute(
            """
            INSERT INTO users (
                id, username, full_name, npm, kd_org, faculty,
                study_program, role, scele_token, scele_user_id,
                scele_base_url, last_login_at, created_at
            ) VALUES (?, ?, ?, ?, '01.00.12.01', ?, ?, 'mahasiswa', NULL, NULL, NULL, ?, ?)
            """,
            (
                DEMO_USER_ID,
                DEMO_USERNAME,
                DEMO_FULL_NAME,
                DEMO_NPM,
                DEMO_FACULTY,
                DEMO_STUDY_PROGRAM,
                now,
                now,
            ),
        )

    course_stats = conn.execute(
        """
        SELECT
            COUNT(*) AS total_cnt,
            COALESCE(SUM(CASE WHEN lms_course_id LIKE ? THEN 1 ELSE 0 END), 0) AS v2_cnt
        FROM courses
        WHERE owner_id = ?
        """,
        (f"{DEMO_SEED_VERSION}:%", DEMO_USER_ID),
    ).fetchone()

    total_courses = int(course_stats["total_cnt"]) if course_stats is not None else 0
    v2_courses = int(course_stats["v2_cnt"]) if course_stats is not None else 0
    needs_reseed = total_courses == 0 or v2_courses != len(_DEMO_COURSES)

    if needs_reseed:
        conn.execute("DELETE FROM assignments WHERE owner_id = ?", (DEMO_USER_ID,))
        conn.execute("DELETE FROM courses WHERE owner_id = ?", (DEMO_USER_ID,))
        _insert_demo_courses(conn, now)
        _insert_demo_assignments(conn, now)
    else:
        assignment_count_row = conn.execute(
            "SELECT COUNT(*) AS cnt FROM assignments WHERE owner_id = ?",
            (DEMO_USER_ID,),
        ).fetchone()
        if assignment_count_row is None or int(assignment_count_row["cnt"]) == 0:
            _insert_demo_assignments(conn, now)

    row = conn.execute(
        "SELECT * FROM users WHERE id = ? LIMIT 1",
        (DEMO_USER_ID,),
    ).fetchone()
    assert row is not None
    return row
