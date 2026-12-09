"""Course CRUD, rubric serialization, and GPA summary/prediction routes."""

from __future__ import annotations

import copy
import json
import math
import re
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
    _matches_hard_practice_title_pattern,
    evaluate_course_rubric,
    is_single_item_exam_component,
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


def _parse_lms_grade_items_json(
    raw: str | None,
) -> list[dict[str, Any]] | None:
    """Parse + validate stored grade items; ``None`` when malformed.

    Returning ``None`` (instead of ``[]``) lets callers keep the stored
    JSON untouched rather than clobbering a payload they could not parse.
    """
    if not raw:
        return []
    try:
        parsed = json.loads(raw)
        return [
            item.model_dump(by_alias=True)
            for item in validate_lms_grade_items(parsed)
        ]
    except Exception:
        return None


def _sync_rubric_scores_to_grade_items(
    rubric: Any, grade_items: list[dict[str, Any]]
) -> list[dict[str, Any]]:
    """Write rubric sub-item scores back into their LMS grade items.

    Rubric sub-item scores are percentages (0-100, see
    ``_extract_lms_pct`` during hydration), while grade items store the
    raw graderaw/grademax pair. For every sub-item whose
    ``lmsGradeItemId`` matches a grade item id:

    * ``pct`` is a number -> ``score = round(pct / 100 * maxScore, 2)``
      when the grade item has a positive ``maxScore``, else the raw
      score is the percentage itself; ``percentage = pct`` either way.
    * ``pct is None`` -> core ``score``/``percentage`` become ``None``
      (rubric cleared the sub-item, so the task is ungraded again).

    ``maxScore`` itself is never changed. Returns a new list; the input
    is not mutated.

    Single-item exam components (UTS/UAS) carry their score on
    ``component.score`` with ``items == []`` and no per-item LMS link, so
    their matched grade items (same exam kind in the name, excluding hard
    practice/past-year noise) each receive that percentage -- setting the
    same pct on every bag keeps their raw-weighted combination equal to
    the component score. The next LMS sync overwrites these from Moodle,
    which remains the source of truth.
    """
    synced = copy.deepcopy(grade_items)
    if not synced:
        return synced

    rubric_dict = (
        rubric.model_dump(by_alias=True)
        if hasattr(rubric, "model_dump")
        else rubric
    )
    if not isinstance(rubric_dict, dict):
        return synced

    for component in rubric_dict.get("components") or []:
        if not isinstance(component, dict):
            continue
        if is_single_item_exam_component(component):
            category = str(component.get("category") or "").strip().lower()
            exam_pattern = (
                r"\buts\b|ujian\s+tengah"
                if category == "uts"
                else r"\buas\b|ujian\s+akhir"
            )
            comp_score = component.get("score")
            matched_targets = [
                target
                for target in synced
                if isinstance(target, dict)
                and re.search(
                    exam_pattern, str(target.get("name") or ""), re.IGNORECASE
                )
                and not _matches_hard_practice_title_pattern(
                    str(target.get("name") or "")
                )
            ]
            if isinstance(comp_score, (int, float)) and not isinstance(
                comp_score, bool
            ):
                # Skip when the component score is just the current
                # combination of the bag items (unrelated rubric edits
                # must not flatten per-bag percentages).
                graded_raw = [
                    (
                        float(t.get("score")),
                        float(t.get("maxScore", t.get("max_score"))),
                    )
                    for t in matched_targets
                    if isinstance(t.get("score"), (int, float))
                    and isinstance(
                        t.get("maxScore", t.get("max_score")), (int, float)
                    )
                    and float(t.get("maxScore", t.get("max_score"))) > 0
                ]
                graded_pcts = [
                    float(t.get("percentage"))
                    for t in matched_targets
                    if isinstance(t.get("percentage"), (int, float))
                ]
                current_combined: float | None = None
                if graded_raw and len(graded_raw) == len(
                    [
                        t
                        for t in matched_targets
                        if isinstance(t.get("score"), (int, float))
                    ]
                ):
                    total_max = sum(m for _, m in graded_raw)
                    if total_max > 0:
                        current_combined = (
                            sum(s for s, _ in graded_raw) / total_max * 100.0
                        )
                elif graded_pcts:
                    current_combined = sum(graded_pcts) / len(graded_pcts)
                if current_combined is not None and (
                    abs(float(comp_score) - current_combined) < 0.011
                ):
                    continue
            for target in matched_targets:
                if comp_score is None:
                    target["score"] = None
                    target["percentage"] = None
                    continue
                if isinstance(comp_score, bool) or not isinstance(
                    comp_score, (int, float)
                ):
                    continue
                pct_value = float(comp_score)
                max_score = target.get("maxScore", target.get("max_score"))
                if (
                    isinstance(max_score, (int, float))
                    and not isinstance(max_score, bool)
                    and math.isfinite(max_score)
                    and max_score > 0
                ):
                    target["score"] = round(pct_value / 100.0 * float(max_score), 2)
                else:
                    target["score"] = pct_value
                target["percentage"] = pct_value
            continue
        for sub_item in component.get("items") or []:
            if not isinstance(sub_item, dict):
                continue
            linked_id = sub_item.get("lmsGradeItemId")
            if linked_id is None:
                linked_id = sub_item.get("lms_grade_item_id")
            if linked_id is None or str(linked_id).strip() == "":
                continue
            linked_id_str = str(linked_id).strip()
            target = next(
                (
                    item
                    for item in synced
                    if isinstance(item, dict)
                    and item.get("id") is not None
                    and str(item.get("id")) == linked_id_str
                ),
                None,
            )
            if target is None:
                continue

            pct = sub_item.get("score")
            if pct is None:
                target["score"] = None
                target["percentage"] = None
                continue
            if (
                isinstance(pct, bool)
                or not isinstance(pct, (int, float))
                or not math.isfinite(pct)
            ):
                continue
            pct_value = float(pct)
            max_score = target.get("maxScore", target.get("max_score"))
            if (
                isinstance(max_score, (int, float))
                and not isinstance(max_score, bool)
                and math.isfinite(max_score)
                and max_score > 0
            ):
                target["score"] = round(
                    pct_value / 100.0 * float(max_score), 2
                )
            else:
                target["score"] = pct_value
            target["percentage"] = pct_value

    return synced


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
    # Parity with update_course: a fresh course has no synced grade items
    # yet (CreateCourseInput accepts none), so sync-back is a no-op here
    # today, but routing through the same helper keeps the flows aligned.
    initial_grade_items_json = (
        json.dumps(_sync_rubric_scores_to_grade_items(body.rubric, []))
        if body.rubric is not None and body.rubric.grade_mode != "manual"
        else "[]"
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
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'manual', NULL, ?, ?, ?)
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
                initial_grade_items_json,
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

        # Rubric sync-back: sub-item scores are the source of truth for
        # their linked LMS grade items (one-source rule for tugas <->
        # Nilai & Simulasi IPK). Manual mode drives the course-level
        # grade only, so it never rewrites grade items. Malformed stored
        # JSON keeps the existing payload untouched.
        next_lms_grade_items_json = existing["lms_grade_items_json"]
        if (
            has_rubric_update
            and body.rubric is not None
            and body.rubric.grade_mode != "manual"
        ):
            parsed_grade_items = _parse_lms_grade_items_json(
                existing["lms_grade_items_json"]
            )
            if parsed_grade_items is not None:
                next_lms_grade_items_json = json.dumps(
                    _sync_rubric_scores_to_grade_items(
                        body.rubric, parsed_grade_items
                    )
                )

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
                lms_grade_items_json = ?,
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
                next_lms_grade_items_json,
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
