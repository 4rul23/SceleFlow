"""Isolated Semester 1 Ilmu Komputer demo account seeding and session scope."""

from __future__ import annotations

import copy
import json
import sqlite3
import time
from typing import Any

from fastapi import Request

from app.services.gpa import resolve_course_grade
from app.services.rubric import RUBRIC_PRESETS
from app.services.sso_ui import SSO_SESSION_COOKIE_NAME

DEMO_USER_ID = "demo-ilkom-sem1"
DEMO_USERNAME = "demo.ilkom"
DEMO_PASSWORD = "demo123"
DEMO_FULL_NAME = "Raka Pratama"
DEMO_NPM = "2506000001"
DEMO_FACULTY = "Fakultas Ilmu Komputer"
DEMO_STUDY_PROGRAM = "S1 Ilmu Komputer"
DEMO_SEMESTER_LABEL = "Gasal 2025/2026"

_DEMO_COURSES: tuple[dict[str, Any], ...] = (
    {
        "id": "demo-sem1-ddp1",
        "code": "CSGE601020",
        "name": "Dasar-Dasar Pemrograman 1",
        "credits": 4,
        "numeric_score": 88.3,
        "preset": "ddp1",
        "component_scores": (90.0, 85.0, 88.0, 84.0, 81.0),
        "assignments": (
            ("Lab 01 - 10 Lengkap (Python Dasar & Rekursi)", "2025-11-28T17:00:00Z"),
            ("UTS Dasar-Dasar Pemrograman 1", "2025-10-22T09:00:00Z"),
            ("UAS Dasar-Dasar Pemrograman 1", "2025-12-12T09:00:00Z"),
        ),
    },
    {
        "id": "demo-sem1-kalkulus1",
        "code": "CSGE601012",
        "name": "Kalkulus 1",
        "credits": 3,
        "numeric_score": 77.4,
        "preset": "kalkulus1",
        "component_scores": (80.0, 78.0, 76.0, 77.0, 77.0),
        "assignments": (
            ("Tugas Individu 1 - 4 (Limit, Turunan & Integral)", "2025-11-25T23:59:00Z"),
            ("UTS Kalkulus 1", "2025-10-24T09:00:00Z"),
            ("UAS Kalkulus 1", "2025-12-14T09:00:00Z"),
        ),
    },
    {
        "id": "demo-sem1-matdis1",
        "code": "CSGE601010",
        "name": "Matematika Diskret 1",
        "credits": 3,
        "numeric_score": 82.4,
        "preset": "matdis1",
        "component_scores": (88.0, 84.0, 80.0, 81.0),
        "assignments": (
            ("Pre-Class Quiz W1 - W12 Lengkap", "2025-11-27T21:00:00Z"),
            ("UTS Matematika Diskret 1", "2025-10-21T13:00:00Z"),
            ("UAS Matematika Diskret 1", "2025-12-11T13:00:00Z"),
        ),
    },
    {
        "id": "demo-sem1-psd",
        "code": "CSCM601150",
        "name": "Pengantar Sistem Digital",
        "credits": 4,
        "numeric_score": 81.6,
        "preset": "psd",
        "component_scores": (86.0, 84.0, 80.0, 85.0, 78.0, 80.0),
        "assignments": (
            ("Praktikum Lab & Proyek Akhir Digital", "2025-11-29T23:59:00Z"),
            ("UTS Pengantar Sistem Digital", "2025-10-23T09:00:00Z"),
            ("UAS Pengantar Sistem Digital", "2025-12-13T09:00:00Z"),
        ),
    },
    {
        "id": "demo-sem1-agama",
        "code": "UIGE600004",
        "name": "MPK Agama",
        "credits": 2,
        "numeric_score": 89.1,
        "preset": "exam-task",
        "component_scores": (90.0, 88.0, 89.0),
        "assignments": (
            ("Esai Refleksi Etika & Keberagaman", "2025-11-20T23:59:00Z"),
            ("UTS MPK Agama", "2025-10-20T10:00:00Z"),
            ("UAS MPK Agama", "2025-12-10T10:00:00Z"),
        ),
    },
    {
        "id": "demo-sem1-bing",
        "code": "UIGE600003",
        "name": "MPK Bahasa Inggris",
        "credits": 2,
        "numeric_score": 83.1,
        "preset": "bing",
        "component_scores": (85.0, 84.0, 81.0, 82.0),
        "assignments": (
            ("Academic Reading Summary & Presentation", "2025-11-21T23:59:00Z"),
            ("UTS Bahasa Inggris", "2025-10-19T10:00:00Z"),
            ("UAS Bahasa Inggris", "2025-12-09T10:00:00Z"),
        ),
    },
)


def _build_graded_rubric_json(
    preset_key: str, scores: tuple[float, ...]
) -> str:
    rubric = copy.deepcopy(RUBRIC_PRESETS[preset_key])
    for idx, comp in enumerate(rubric["components"]):
        if idx < len(scores):
            comp["score"] = scores[idx]
    return json.dumps(rubric)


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
    """Ensure the isolated Semester 1 Ilkom demo user, 6 courses (IP 3.73), and 18 done assignments exist."""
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

    course_count_row = conn.execute(
        "SELECT COUNT(*) AS cnt FROM courses WHERE owner_id = ?",
        (DEMO_USER_ID,),
    ).fetchone()
    if course_count_row is None or int(course_count_row["cnt"]) == 0:
        for offset, seed in enumerate(_DEMO_COURSES):
            grade = resolve_course_grade(numeric_score=float(seed["numeric_score"]))
            rubric_json = _build_graded_rubric_json(
                str(seed["preset"]),
                tuple(seed["component_scores"]),
            )
            conn.execute(
                """
                INSERT INTO courses (
                    id, owner_id, code, name, semester, semester_label,
                    is_current_semester, is_excluded, credits,
                    numeric_score, letter_grade, grade_point,
                    source, lms_course_id, rubric_json,
                    lms_grade_items_json, updated_at
                ) VALUES (?, ?, ?, ?, 1, ?, 0, 0, ?, ?, ?, ?, 'manual', NULL, ?, '[]', ?)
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
                    rubric_json,
                    now - offset * 1000,
                ),
            )

    assignment_count_row = conn.execute(
        "SELECT COUNT(*) AS cnt FROM assignments WHERE owner_id = ?",
        (DEMO_USER_ID,),
    ).fetchone()
    if assignment_count_row is None or int(assignment_count_row["cnt"]) == 0:
        idx = 0
        for seed in _DEMO_COURSES:
            for title, due_at in seed["assignments"]:
                idx += 1
                conn.execute(
                    """
                    INSERT INTO assignments (
                        id, owner_id, course_id, course_name, title, due_at, status,
                        source, lms_assignment_id, lms_url, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, 'done', 'manual', NULL, NULL, ?)
                    """,
                    (
                        f"demo-sem1-asgn-{idx:02d}",
                        DEMO_USER_ID,
                        seed["id"],
                        seed["name"],
                        title,
                        due_at,
                        now - idx * 1000,
                    ),
                )

    row = conn.execute(
        "SELECT * FROM users WHERE id = ? LIMIT 1",
        (DEMO_USER_ID,),
    ).fetchone()
    assert row is not None
    return row
