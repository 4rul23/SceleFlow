"""Course CRUD, rubric serialization, and GPA summary/prediction routes."""

from __future__ import annotations

import json
import sqlite3
import time
import uuid
from typing import Any

from fastapi import APIRouter, Query, Request
from fastapi.responses import JSONResponse
from pydantic import Field

from app.db import db_session, ensure_db_schema_ready
from app.schemas import CamelModel, CreateCourseInput, UpdateCourseInput
from app.services.demo_account import (
    DEMO_SEMESTER_LABEL,
    resolve_active_demo_owner,
)
from app.services.gpa import (
    calculate_gpa,
    predict_required_gpa,
    resolve_course_grade,
)
from app.services.rubric import (
    evaluate_course_rubric,
    validate_course_rubric,
    validate_lms_grade_items,
)
from app.services.sync_service import trigger_auto_sync_if_stale

router = APIRouter(prefix="/api/courses", tags=["courses"])


class PredictGpaInput(CamelModel):
    current_gpa: float = Field(alias="currentGpa")
    completed_credits: float = Field(alias="completedCredits")
    target_gpa: float = Field(alias="targetGpa")
    upcoming_credits: float = Field(alias="upcomingCredits")


def _to_course_dto(row: sqlite3.Row) -> dict[str, Any]:
    rubric: dict[str, Any] | None = None
    if row["rubric_json"]:
        try:
            raw_rubric = json.loads(row["rubric_json"])
            rubric = validate_course_rubric(raw_rubric).model_dump(by_alias=True)
        except Exception:
            rubric = None

    lms_grade_items: list[dict[str, Any]] = []
    if row["lms_grade_items_json"]:
        try:
            raw_items = json.loads(row["lms_grade_items_json"])
            lms_grade_items = [
                item.model_dump(by_alias=True)
                for item in validate_lms_grade_items(raw_items)
            ]
        except Exception:
            lms_grade_items = []

    return {
        "id": row["id"],
        "code": row["code"],
        "name": row["name"],
        "semester": row["semester"],
        "semesterLabel": row["semester_label"],
        "isCurrentSemester": bool(row["is_current_semester"]),
        "isExcluded": bool(row["is_excluded"]),
        "credits": row["credits"],
        "numericScore": row["numeric_score"],
        "letterGrade": row["letter_grade"],
        "gradePoint": row["grade_point"],
        "source": row["source"],
        "lmsCourseId": row["lms_course_id"],
        "updatedAt": row["updated_at"],
        "rubric": rubric,
        "lmsGradeItems": lms_grade_items,
    }


@router.get("")
@router.get("/", include_in_schema=False)
async def list_courses(
    request: Request,
    scope: str | None = Query(default=None),
    include_excluded: str | None = Query(default=None, alias="includeExcluded"),
) -> Any:
    ensure_db_schema_ready()
    owner_id = resolve_active_demo_owner(request)
    if owner_id is None:
        trigger_auto_sync_if_stale()

    if scope is not None and scope != "" and scope not in ("current", "all"):
        return JSONResponse(
            status_code=400,
            content={"error": "Parameter scope harus 'current' atau 'all'"},
        )

    effective_scope = "current" if scope == "current" else "all"
    show_excluded = str(include_excluded or "").lower() == "true"

    with db_session() as conn:
        if owner_id is not None:
            all_rows = conn.execute(
                "SELECT * FROM courses WHERE owner_id = ? ORDER BY semester ASC, updated_at DESC",
                (owner_id,),
            ).fetchall()
            connection_row = None
        else:
            all_rows = conn.execute(
                "SELECT * FROM courses WHERE owner_id IS NULL ORDER BY semester ASC, updated_at DESC"
            ).fetchall()
            connection_row = conn.execute(
                "SELECT active_semester_label FROM lms_connections LIMIT 1"
            ).fetchone()

    included_rows = [r for r in all_rows if not bool(r["is_excluded"])]
    excluded_count = len(all_rows) - len(included_rows)
    current_included_rows = [
        r for r in included_rows if bool(r["is_current_semester"])
    ]
    current_scope_semester: int | None = None
    if not current_included_rows and included_rows:
        current_scope_semester = max(int(r["semester"]) for r in included_rows)
        current_included_rows = [
            r
            for r in included_rows
            if int(r["semester"]) == current_scope_semester
        ]

    current_semester_summary = calculate_gpa(current_included_rows)
    all_time_summary = calculate_gpa(included_rows)

    active_semester_label: str | None = (
        DEMO_SEMESTER_LABEL
        if owner_id is not None
        else (
            connection_row["active_semester_label"]
            if connection_row is not None and connection_row["active_semester_label"]
            else next(
                (r["semester_label"] for r in current_included_rows if r["semester_label"]),
                None,
            )
        )
    )

    pool = all_rows if show_excluded else included_rows
    if effective_scope == "current":
        if current_scope_semester is not None:
            visible_rows = [
                r
                for r in pool
                if int(r["semester"]) == current_scope_semester
            ]
        else:
            visible_rows = [r for r in pool if bool(r["is_current_semester"])]
    else:
        visible_rows = pool

    return {
        "courses": [_to_course_dto(r) for r in visible_rows],
        "summary": (
            current_semester_summary
            if effective_scope == "current"
            else all_time_summary
        ),
        "activeSemesterLabel": active_semester_label,
        "currentSemesterSummary": current_semester_summary,
        "allTimeSummary": all_time_summary,
        "excludedCount": excluded_count,
    }


@router.post("")
@router.post("/", include_in_schema=False)
async def create_course(body: CreateCourseInput, request: Request) -> JSONResponse:
    ensure_db_schema_ready()
    owner_id = resolve_active_demo_owner(request)

    has_explicit_grade = (
        body.numeric_score is not None or body.letter_grade is not None
    )
    grade = resolve_course_grade(
        numeric_score=body.numeric_score,
        letter_grade=body.letter_grade,
    )

    if (
        not has_explicit_grade
        and body.rubric is not None
        and body.rubric.grade_mode != "manual"
    ):
        evaluated = evaluate_course_rubric(body.rubric)
        grade = (
            {"numericScore": None, "letterGrade": None, "gradePoint": None}
            if evaluated["gradedWeight"] == 0
            else resolve_course_grade(numeric_score=evaluated["effectiveScore"])
        )

    course_id = str(uuid.uuid4())
    now = int(time.time() * 1000)
    rubric_json = (
        json.dumps(body.rubric.model_dump(by_alias=True))
        if body.rubric is not None
        else None
    )

    with db_session() as conn:
        conn.execute(
            """
            INSERT INTO courses (
                id, owner_id, code, name, semester, semester_label,
                is_current_semester, is_excluded, credits,
                numeric_score, letter_grade, grade_point,
                source, lms_course_id, rubric_json,
                lms_grade_items_json, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'manual', NULL, ?, '[]', ?)
            """,
            (
                course_id,
                owner_id,
                body.code,
                body.name,
                body.semester,
                body.semester_label,
                1 if body.is_current_semester else 0,
                1 if body.is_excluded else 0,
                body.credits,
                grade["numericScore"],
                grade["letterGrade"],
                grade["gradePoint"],
                rubric_json,
                now,
            ),
        )
        created = conn.execute(
            "SELECT * FROM courses WHERE id = ? LIMIT 1", (course_id,)
        ).fetchone()

    assert created is not None
    return JSONResponse(
        status_code=201,
        content={"course": _to_course_dto(created)},
    )


@router.patch("/{course_id}")
@router.put("/{course_id}")
async def update_course(
    course_id: str, body: UpdateCourseInput, request: Request
) -> Any:
    ensure_db_schema_ready()
    owner_id = resolve_active_demo_owner(request)

    with db_session() as conn:
        existing = (
            conn.execute(
                "SELECT * FROM courses WHERE id = ? AND owner_id = ? LIMIT 1",
                (course_id, owner_id),
            ).fetchone()
            if owner_id is not None
            else conn.execute(
                "SELECT * FROM courses WHERE id = ? AND owner_id IS NULL LIMIT 1",
                (course_id,),
            ).fetchone()
        )
        if existing is None:
            return JSONResponse(
                status_code=404,
                content={"error": "Mata kuliah tidak ditemukan"},
            )

        fields_set = body.model_fields_set
        has_grade_override = (
            "numeric_score" in fields_set or "letter_grade" in fields_set
        )
        has_rubric_update = "rubric" in fields_set

        grade: dict[str, Any] = {
            "numericScore": existing["numeric_score"],
            "letterGrade": existing["letter_grade"],
            "gradePoint": existing["grade_point"],
        }

        if has_grade_override:
            grade = resolve_course_grade(
                numeric_score=body.numeric_score,
                letter_grade=body.letter_grade,
            )
        elif (
            has_rubric_update
            and body.rubric is not None
            and body.rubric.grade_mode != "manual"
        ):
            evaluated = evaluate_course_rubric(body.rubric)
            grade = (
                {"numericScore": None, "letterGrade": None, "gradePoint": None}
                if evaluated["gradedWeight"] == 0
                else resolve_course_grade(
                    numeric_score=evaluated["effectiveScore"]
                )
            )

        if "rubric" not in fields_set:
            next_rubric_json = existing["rubric_json"]
        elif body.rubric is None:
            next_rubric_json = None
        else:
            next_rubric_json = json.dumps(body.rubric.model_dump(by_alias=True))

        next_code = body.code if body.code is not None else existing["code"]
        next_name = body.name if body.name is not None else existing["name"]
        next_semester = (
            body.semester if body.semester is not None else existing["semester"]
        )
        next_semester_label = (
            body.semester_label
            if "semester_label" in fields_set
            else existing["semester_label"]
        )
        next_is_current = (
            (1 if body.is_current_semester else 0)
            if body.is_current_semester is not None
            else existing["is_current_semester"]
        )
        next_is_excluded = (
            (1 if body.is_excluded else 0)
            if body.is_excluded is not None
            else existing["is_excluded"]
        )
        next_credits = (
            body.credits if body.credits is not None else existing["credits"]
        )
        now = int(time.time() * 1000)

        conn.execute(
            """
            UPDATE courses
            SET code = ?,
                name = ?,
                semester = ?,
                semester_label = ?,
                is_current_semester = ?,
                is_excluded = ?,
                credits = ?,
                numeric_score = ?,
                letter_grade = ?,
                grade_point = ?,
                rubric_json = ?,
                updated_at = ?
            WHERE id = ?
            """,
            (
                next_code,
                next_name,
                next_semester,
                next_semester_label,
                next_is_current,
                next_is_excluded,
                next_credits,
                grade["numericScore"],
                grade["letterGrade"],
                grade["gradePoint"],
                next_rubric_json,
                now,
                course_id,
            ),
        )
        updated = conn.execute(
            "SELECT * FROM courses WHERE id = ? LIMIT 1", (course_id,)
        ).fetchone()

    assert updated is not None
    return {"course": _to_course_dto(updated)}


@router.delete("/{course_id}")
async def delete_course(course_id: str, request: Request) -> Any:
    ensure_db_schema_ready()
    owner_id = resolve_active_demo_owner(request)

    with db_session() as conn:
        existing = (
            conn.execute(
                "SELECT id FROM courses WHERE id = ? AND owner_id = ? LIMIT 1",
                (course_id, owner_id),
            ).fetchone()
            if owner_id is not None
            else conn.execute(
                "SELECT id FROM courses WHERE id = ? AND owner_id IS NULL LIMIT 1",
                (course_id,),
            ).fetchone()
        )
        if existing is None:
            return JSONResponse(
                status_code=404,
                content={"error": "Mata kuliah tidak ditemukan"},
            )
        conn.execute("DELETE FROM courses WHERE id = ?", (course_id,))

    return {"deleted": True, "id": course_id}


@router.post("/gpa/predict")
async def predict_gpa(body: PredictGpaInput) -> Any:
    required = predict_required_gpa(
        current_gpa=body.current_gpa,
        completed_credits=body.completed_credits,
        target_gpa=body.target_gpa,
        upcoming_credits=body.upcoming_credits,
    )
    if required is None:
        return JSONResponse(
            status_code=400,
            content={"error": "Parameter prediksi IPK tidak valid"},
        )
    return {"requiredGpa": required}
