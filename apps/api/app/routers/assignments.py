"""Assignment CRUD and filtering routes."""

from __future__ import annotations

import json
import sqlite3
import time
import uuid
from typing import Any

from fastapi import APIRouter, Query, Request
from fastapi.responses import JSONResponse

from app.db import db_session, ensure_db_schema_ready
from app.schemas import CreateAssignmentInput, UpdateAssignmentInput
from app.services.demo_account import resolve_active_demo_owner
from app.services.gpa import resolve_course_grade
from app.services.rubric import (
    evaluate_course_rubric,
    is_single_item_exam_component,
    resolve_effective_rubric,
    validate_course_rubric,
)
from app.services.scele_adapter import (
    find_matching_grade_item,
    normalize_task_title_key,
)
from app.services.sync_service import trigger_auto_sync_if_stale

router = APIRouter(prefix="/api/assignments", tags=["assignments"])

_VALID_STATUSES = frozenset({"todo", "in_progress", "done"})


def _parse_course_grade_items(raw: Any) -> list[dict[str, Any]] | None:
    """Parse joined ``lms_grade_items_json``; ``None`` when malformed.

    Callers fall back to the stored snapshot on ``None`` so a corrupt
    course payload can never 500 the assignment list.
    """
    if raw is None or raw == "":
        return []
    try:
        parsed = json.loads(raw)
    except Exception:
        return None
    if not isinstance(parsed, list):
        return None
    return [dict(item) for item in parsed if isinstance(item, dict)]


# ---------------------------------------------------------------------------
# Manual assignment score propagation into the course rubric / grade.
#
# A manual (non-SCELE) assignment with a score contributes to its course via
# a synthetic grade item ``manual:<assignment_id>`` stored in the course's
# ``lms_grade_items_json`` (the display source), plus a rubric sub-item score
# (percent, capped at 100; the raw score/maxScore stays on the grade item).
# Propagation always runs inside the caller's ``db_session`` transaction,
# after the assignment row itself has been saved, and only for
# ``source == "manual"`` rows with a course. Course rubric/grade persistence
# only happens when something actually changed, so score-less manual
# assignments leave their course completely untouched.
# ---------------------------------------------------------------------------


def _fetch_scoped(
    conn: sqlite3.Connection, table: str, row_id: str, owner_id: str | None
) -> sqlite3.Row | None:
    """Fetch one row by id respecting the demo-owner scoping convention."""
    if owner_id is not None:
        return conn.execute(
            f"SELECT * FROM {table} WHERE id = ? AND owner_id = ? LIMIT 1",
            (row_id, owner_id),
        ).fetchone()
    return conn.execute(
        f"SELECT * FROM {table} WHERE id = ? AND owner_id IS NULL LIMIT 1",
        (row_id,),
    ).fetchone()


def _parse_grade_items_for_propagation(raw: Any) -> list[dict[str, Any]]:
    """Parse ``lms_grade_items_json`` for mutation; malformed -> ``[]``."""
    if raw is None or raw == "":
        return []
    try:
        parsed = json.loads(raw)
    except Exception:
        return []
    if not isinstance(parsed, list):
        return []
    return [dict(item) for item in parsed if isinstance(item, dict)]


def _row_value(row: sqlite3.Row, key: str) -> Any:
    return row[key] if key in row.keys() else None


def _infer_item_module(title: str) -> str:
    lowered = title.lower()
    if any(token in lowered for token in ("kuis", "quiz", "preclass", "pre-class", "pre class")):
        return "quiz"
    if any(token in lowered for token in ("lab", "praktikum")):
        return "assign"
    if any(token in lowered for token in ("uts", "uas", "ujian")):
        return "quiz"
    return "assign"


def _infer_component_category(title: str) -> str:
    lowered = title.lower()
    if "uts" in lowered or "ujian tengah" in lowered:
        return "uts"
    if "uas" in lowered or "ujian akhir" in lowered:
        return "uas"
    if "kuis" in lowered or "quiz" in lowered:
        return "kuis"
    if "lab" in lowered or "praktikum" in lowered:
        return "praktikum"
    if any(token in lowered for token in ("presentasi", "kelompok", "proyek")):
        return "kelompok"
    if any(token in lowered for token in ("keaktifan", "presensi")):
        return "partisipasi"
    return "tugas"


def _rubric_item_name(title: str) -> str:
    # CourseRubricSubItem.name is capped at 120 chars while assignment
    # titles allow 200; truncate rubric copies so validation cannot fail.
    return title[:120]


def _load_stored_rubric(course: sqlite3.Row) -> dict[str, Any] | None:
    """Validated stored rubric as a camelCase dict; ``None`` if absent/bad."""
    raw = _row_value(course, "rubric_json")
    if not raw:
        return None
    try:
        return validate_course_rubric(json.loads(raw)).model_dump(by_alias=True)
    except Exception:
        return None


def _resolve_rubric_for_propagation(
    course: sqlite3.Row,
    stored_rubric: dict[str, Any] | None,
    grade_items: list[dict[str, Any]],
) -> dict[str, Any] | None:
    """Stored rubric, or the effective (preset/hydrated) one when absent."""
    if stored_rubric is not None:
        return stored_rubric
    try:
        effective = resolve_effective_rubric(
            {
                "name": _row_value(course, "name") or "",
                "code": _row_value(course, "code") or "",
                "rubric": None,
                "lmsGradeItems": grade_items,
            }
        )
        return validate_course_rubric(effective).model_dump(by_alias=True)
    except Exception:
        return None


def _find_inferred_component(
    components: list[dict[str, Any]], title: str
) -> dict[str, Any] | None:
    """First category-inferred component, else first tugas, else first."""
    category = _infer_component_category(title)
    for component in components:
        if component.get("category") == category:
            return component
    for component in components:
        if component.get("category") == "tugas":
            return component
    return components[0] if components else None


def _apply_manual_link(
    conn: sqlite3.Connection,
    *,
    course_id: str,
    assignment_id: str,
    owner_id: str | None,
    now: int,
    title: str,
    mode: str,
    score: float | None = None,
    max_score: float | None = None,
) -> None:
    """Apply one manual-assignment state (upsert/clear/remove) to a course.

    ``mode="upsert"`` upserts the synthetic grade item and links/scores a
    rubric sub-item (or single-exam component score). ``"clear"`` removes
    the synthetic grade item and unscores + unlinks the rubric sub-item
    (the planned slot row stays). ``"remove"`` (assignment deleted / moved
    away) additionally drops synthetic-created (``manual-<id>``) sub-items
    while planned slots are merely reset + unlinked. Manual gradeMode
    courses -- and rubric-less courses carrying an explicit letter/numeric
    grade -- only ever get the grade-item change; their course grade is
    never recomputed here.
    """
    course = _fetch_scoped(conn, "courses", course_id, owner_id)
    if course is None:
        return

    synthetic_id = f"manual:{assignment_id}"
    synthetic_subitem_id = f"manual-{assignment_id}"
    grade_items = _parse_grade_items_for_propagation(
        _row_value(course, "lms_grade_items_json")
    )
    synthetic_existed = any(
        str(item.get("id")) == synthetic_id for item in grade_items
    )

    # --- (c) synthetic grade item -------------------------------------
    pct: float | None = None
    changed = False
    if mode == "upsert" and score is not None:
        effective_max = float(max_score) if max_score else 100.0
        pct = round(min(100.0, float(score) / effective_max * 100.0), 2)
        synthetic_item = {
            "id": synthetic_id,
            "name": title,
            "itemModule": _infer_item_module(title),
            "score": float(score),
            "maxScore": effective_max,
            "percentage": pct,
        }
        for index, item in enumerate(grade_items):
            if str(item.get("id")) == synthetic_id:
                grade_items[index] = synthetic_item
                break
        else:
            grade_items.append(synthetic_item)
        changed = True
    elif synthetic_existed:
        grade_items = [
            item for item in grade_items if str(item.get("id")) != synthetic_id
        ]
        changed = True

    def _persist_grade_items_only() -> None:
        conn.execute(
            """
            UPDATE courses
            SET lms_grade_items_json = ?, updated_at = ?
            WHERE id = ?
            """,
            (json.dumps(grade_items), now, course_id),
        )

    # --- (d) manual-gradeMode / explicit-grade courses -----------------
    stored_rubric = _load_stored_rubric(course)
    explicit_grade = (
        _row_value(course, "letter_grade") is not None
        or _row_value(course, "numeric_score") is not None
    )
    if (stored_rubric is not None and stored_rubric.get("gradeMode") == "manual") or (
        stored_rubric is None and explicit_grade
    ):
        if changed:
            _persist_grade_items_only()
        return

    rubric = _resolve_rubric_for_propagation(course, stored_rubric, grade_items)
    if rubric is None:
        if changed:
            _persist_grade_items_only()
        return

    components = rubric.get("components") or []
    if not components:
        # Zero-component rubric: nothing to propagate into.
        if changed:
            _persist_grade_items_only()
        return

    # --- rubric mutation ------------------------------------------------
    rubric_changed = False
    title_key = normalize_task_title_key(title)

    def _find_linked_item() -> tuple[dict[str, Any], list[dict[str, Any]]] | None:
        for component in components:
            items = component.get("items") or []
            for item in items:
                if item.get("lmsGradeItemId") == synthetic_id:
                    return item, items
        return None

    def _reset_single_exam_component() -> bool:
        """Clear an exam component score previously set from this card."""
        if not synthetic_existed:
            return False
        target = _find_inferred_component(components, title)
        if (
            target is not None
            and is_single_item_exam_component(target)
            and target.get("score") is not None
        ):
            target["score"] = None
            return True
        return False

    try:
        if mode == "upsert" and pct is not None:
            linked = _find_linked_item()
            if linked is not None:
                item, _items = linked
                item["score"] = pct
                item["name"] = _rubric_item_name(title)
                rubric_changed = True
            else:
                planned: dict[str, Any] | None = None
                if title_key:
                    for component in components:
                        for item in component.get("items") or []:
                            if not item.get("lmsGradeItemId") and (
                                normalize_task_title_key(str(item.get("name") or ""))
                                == title_key
                            ):
                                planned = item
                                break
                        if planned is not None:
                            break
                if planned is not None:
                    planned["score"] = pct
                    planned["name"] = _rubric_item_name(title)
                    planned["lmsGradeItemId"] = synthetic_id
                    rubric_changed = True
                else:
                    target = _find_inferred_component(components, title)
                    if target is not None:
                        if is_single_item_exam_component(target):
                            target["score"] = pct
                            rubric_changed = True
                        else:
                            items = target.get("items")
                            if items is None:
                                items = []
                                target["items"] = items
                            if len(items) < 30:
                                items.append(
                                    {
                                        "id": synthetic_subitem_id,
                                        "name": _rubric_item_name(title),
                                        "score": pct,
                                        "lmsGradeItemId": synthetic_id,
                                    }
                                )
                                rubric_changed = True
        elif mode == "clear":
            linked = _find_linked_item()
            if linked is not None:
                item, _items = linked
                item["score"] = None
                item["name"] = _rubric_item_name(title)
                item["lmsGradeItemId"] = None
                rubric_changed = True
            elif not _reset_single_exam_component():
                rubric_changed = False
            else:
                rubric_changed = True
        elif mode == "remove":
            linked = _find_linked_item()
            if linked is not None:
                item, items = linked
                if str(item.get("id") or "").startswith("manual-"):
                    items.remove(item)
                else:
                    item["score"] = None
                    item["lmsGradeItemId"] = None
                rubric_changed = True
            # Orphan synthetic-created rows left unlinked by an earlier
            # clear are removed as well; planned slots are never dropped.
            for component in components:
                items = component.get("items") or []
                orphans = [
                    item
                    for item in items
                    if item.get("id") == synthetic_subitem_id
                ]
                for orphan in orphans:
                    items.remove(orphan)
                    rubric_changed = True
            if linked is None and _reset_single_exam_component():
                rubric_changed = True
    except Exception:
        # Propagation must never fail the assignment save itself.
        if changed:
            _persist_grade_items_only()
        return

    if not changed and not rubric_changed:
        return

    # --- validate, evaluate, persist ------------------------------------
    try:
        validated_rubric = validate_course_rubric(rubric).model_dump(by_alias=True)
        evaluated = evaluate_course_rubric(validated_rubric)
    except Exception:
        if changed:
            _persist_grade_items_only()
        return

    grade: dict[str, Any] = (
        {"numericScore": None, "letterGrade": None, "gradePoint": None}
        if evaluated.get("gradedWeight", 0) == 0
        else resolve_course_grade(numeric_score=evaluated.get("effectiveScore"))
    )
    conn.execute(
        """
        UPDATE courses
        SET rubric_json = ?,
            lms_grade_items_json = ?,
            numeric_score = ?,
            letter_grade = ?,
            grade_point = ?,
            updated_at = ?
        WHERE id = ?
        """,
        (
            json.dumps(validated_rubric),
            json.dumps(grade_items),
            grade["numericScore"],
            grade["letterGrade"],
            grade["gradePoint"],
            now,
            course_id,
        ),
    )


def _propagate_manual_assignment_score(
    conn: sqlite3.Connection,
    assignment_id: str,
    owner_id: str | None,
    now: int,
) -> None:
    """Re-apply a saved manual assignment's score to its course (if any)."""
    assignment = _fetch_scoped(conn, "assignments", assignment_id, owner_id)
    if assignment is None:
        return
    if assignment["source"] != "manual" or not assignment["course_id"]:
        return
    score = _row_value(assignment, "score")
    _apply_manual_link(
        conn,
        course_id=assignment["course_id"],
        assignment_id=assignment_id,
        owner_id=owner_id,
        now=now,
        title=assignment["title"] or "",
        mode="upsert" if score is not None else "clear",
        score=float(score) if score is not None else None,
        max_score=_row_value(assignment, "max_score"),
    )
    # Persist the synthetic grade-item link (or its removal) on the
    # assignment row so resolvers reconnect by id, not by title.
    synthetic_id = f"manual:{assignment_id}"
    if score is not None and (
        _fetch_scoped(conn, "courses", str(assignment["course_id"]), owner_id)
        is not None
    ):
        conn.execute(
            "UPDATE assignments SET lms_grade_item_id = ? WHERE id = ?",
            (synthetic_id, assignment_id),
        )
    elif _row_value(assignment, "lms_grade_item_id") == synthetic_id:
        conn.execute(
            "UPDATE assignments SET lms_grade_item_id = NULL WHERE id = ?",
            (assignment_id,),
        )


def _remove_manual_link(
    conn: sqlite3.Connection,
    course_id: str,
    assignment_id: str,
    owner_id: str | None,
    now: int,
    title: str | None = None,
) -> None:
    """Remove a manual assignment's synthetic link from a specific course."""
    if title is None:
        assignment = _fetch_scoped(conn, "assignments", assignment_id, owner_id)
        title = (assignment["title"] if assignment else "") or ""
    _apply_manual_link(
        conn,
        course_id=course_id,
        assignment_id=assignment_id,
        owner_id=owner_id,
        now=now,
        title=title,
        mode="remove",
    )
    # Drop the synthetic link owned by this assignment (course-change
    # callers re-propagate afterwards, which re-sets it when scored).
    conn.execute(
        """
        UPDATE assignments SET lms_grade_item_id = NULL
        WHERE id = ? AND lms_grade_item_id = ?
        """,
        (assignment_id, f"manual:{assignment_id}"),
    )


def _to_assignment_dto(row: sqlite3.Row) -> dict[str, Any]:
    # ``score``/``max_score`` are the read-only mirror of the matched SCELE
    # grade item; guard for rows from a not-yet-migrated schema.
    row_keys = row.keys()
    score = row["score"] if "score" in row_keys else None
    max_score = row["max_score"] if "max_score" in row_keys else None
    lms_grade_item_id = (
        row["lms_grade_item_id"] if "lms_grade_item_id" in row_keys else None
    )

    # Live resolution (list endpoint only): when the joined course grade
    # items contain a match for this assignment, the live grade item wins
    # over the stored snapshot -- including a cleared (null) score after
    # a rubric sync-back. Single-row responses carry no joined column and
    # keep snapshot behavior; manual/unmatched assignments likewise fall
    # back to the snapshot (usually null).
    if "course_lms_grade_items_json" in row_keys:
        grade_items = _parse_course_grade_items(
            row["course_lms_grade_items_json"]
        )
        if grade_items is not None:
            matched = find_matching_grade_item(
                row["lms_assignment_id"],
                row["title"],
                grade_items,
                lms_grade_item_id=lms_grade_item_id,
            )
            if matched is not None:
                score = matched.get("score")
                max_score = matched.get(
                    "maxScore", matched.get("max_score")
                )
                if matched.get("id") is not None:
                    lms_grade_item_id = str(matched.get("id"))

    return {
        "id": row["id"],
        "courseId": row["course_id"],
        "courseName": row["course_name"],
        "title": row["title"],
        "dueAt": row["due_at"],
        "status": row["status"],
        "source": row["source"],
        "lmsAssignmentId": row["lms_assignment_id"],
        "lmsGradeItemId": lms_grade_item_id,
        "lmsUrl": row["lms_url"],
        "score": score,
        "maxScore": max_score,
        "updatedAt": row["updated_at"],
    }


@router.get("")
@router.get("/", include_in_schema=False)
async def list_assignments(
    request: Request,
    status: str | None = Query(default=None),
    course_id: str | None = Query(default=None, alias="courseId"),
    assignment_type: str | None = Query(default=None, alias="type"),
) -> Any:
    ensure_db_schema_ready()
    owner_id = resolve_active_demo_owner(request)
    if owner_id is None:
        trigger_auto_sync_if_stale()

    if status is not None and status != "" and status not in _VALID_STATUSES:
        return JSONResponse(
            status_code=400,
            content={"error": "Filter status tidak valid"},
        )

    clauses = [
        "(a.course_id IS NULL OR c.id IS NULL OR c.is_excluded = 0 OR c.is_excluded IS NULL)"
    ]
    params: list[Any] = []
    if owner_id is not None:
        clauses.append("a.owner_id = ?")
        params.append(owner_id)
    else:
        clauses.append("a.owner_id IS NULL")

    if status:
        clauses.append("a.status = ?")
        params.append(status)

    if course_id:
        clauses.append("a.course_id = ?")
        params.append(course_id)

    if assignment_type:
        cleaned_type = assignment_type.strip().lower()
        if cleaned_type in ("manual", "lms"):
            clauses.append("a.source = ?")
            params.append(cleaned_type)
        elif cleaned_type:
            clauses.append(
                "LOWER(COALESCE(a.lms_assignment_id, '')) LIKE ?"
            )
            params.append(f"{cleaned_type}-%")

    where_sql = " AND ".join(clauses)
    query = f"""
        SELECT a.*, c.lms_grade_items_json AS course_lms_grade_items_json
        FROM assignments a
        LEFT JOIN courses c ON a.course_id = c.id
        WHERE {where_sql}
        ORDER BY
            CASE WHEN a.due_at IS NULL THEN 1 ELSE 0 END ASC,
            a.due_at ASC,
            a.updated_at DESC
    """

    with db_session() as conn:
        rows = conn.execute(query, params).fetchall()

    return {"assignments": [_to_assignment_dto(r) for r in rows]}


@router.post("")
@router.post("/", include_in_schema=False)
async def create_assignment(
    body: CreateAssignmentInput, request: Request
) -> Any:
    ensure_db_schema_ready()
    owner_id = resolve_active_demo_owner(request)

    with db_session() as conn:
        if body.course_id:
            course = (
                conn.execute(
                    "SELECT id FROM courses WHERE id = ? AND owner_id = ? LIMIT 1",
                    (body.course_id, owner_id),
                ).fetchone()
                if owner_id is not None
                else conn.execute(
                    "SELECT id FROM courses WHERE id = ? AND owner_id IS NULL LIMIT 1",
                    (body.course_id,),
                ).fetchone()
            )
            if course is None:
                return JSONResponse(
                    status_code=400,
                    content={"error": "Mata kuliah referensi tidak ditemukan"},
                )

        assignment_id = str(uuid.uuid4())
        now = int(time.time() * 1000)
        stored_score = body.score
        stored_max_score = body.max_score
        if stored_score is not None and stored_max_score is None:
            stored_max_score = 100.0
        conn.execute(
            """
            INSERT INTO assignments (
                id, owner_id, course_id, course_name, title, due_at, status,
                source, lms_assignment_id, lms_url, score, max_score, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 'manual', NULL, NULL, ?, ?, ?)
            """,
            (
                assignment_id,
                owner_id,
                body.course_id or None,
                body.course_name,
                body.title,
                body.due_at or None,
                body.status,
                stored_score,
                stored_max_score,
                now,
            ),
        )
        _propagate_manual_assignment_score(conn, assignment_id, owner_id, now)
        created = conn.execute(
            "SELECT * FROM assignments WHERE id = ? LIMIT 1", (assignment_id,)
        ).fetchone()

    assert created is not None
    return JSONResponse(
        status_code=201,
        content={"assignment": _to_assignment_dto(created)},
    )


@router.patch("/{assignment_id}")
@router.put("/{assignment_id}")
async def update_assignment(
    assignment_id: str, body: UpdateAssignmentInput, request: Request
) -> Any:
    ensure_db_schema_ready()
    owner_id = resolve_active_demo_owner(request)

    with db_session() as conn:
        existing = (
            conn.execute(
                "SELECT * FROM assignments WHERE id = ? AND owner_id = ? LIMIT 1",
                (assignment_id, owner_id),
            ).fetchone()
            if owner_id is not None
            else conn.execute(
                "SELECT * FROM assignments WHERE id = ? AND owner_id IS NULL LIMIT 1",
                (assignment_id,),
            ).fetchone()
        )
        if existing is None:
            return JSONResponse(
                status_code=404,
                content={"error": "Tugas tidak ditemukan"},
            )

        if body.course_id:
            course = (
                conn.execute(
                    "SELECT id FROM courses WHERE id = ? AND owner_id = ? LIMIT 1",
                    (body.course_id, owner_id),
                ).fetchone()
                if owner_id is not None
                else conn.execute(
                    "SELECT id FROM courses WHERE id = ? AND owner_id IS NULL LIMIT 1",
                    (body.course_id,),
                ).fetchone()
            )
            if course is None:
                return JSONResponse(
                    status_code=400,
                    content={"error": "Mata kuliah referensi tidak ditemukan"},
                )

        fields_set = body.model_fields_set
        next_course_id = (
            (body.course_id or None)
            if "course_id" in fields_set
            else existing["course_id"]
        )
        next_course_name = (
            body.course_name
            if body.course_name is not None
            else existing["course_name"]
        )
        next_title = body.title if body.title is not None else existing["title"]
        next_due_at = (
            (body.due_at or None)
            if "due_at" in fields_set
            else existing["due_at"]
        )
        next_status = (
            body.status if body.status is not None else existing["status"]
        )

        # Score mirror: only manual assignments accept a payload score.
        # LMS rows keep their stored mirror untouched (never an error);
        # for manual rows an absent field keeps the stored value while an
        # explicit null clears the score.
        is_manual = existing["source"] == "manual"
        existing_score = _row_value(existing, "score")
        existing_max_score = _row_value(existing, "max_score")
        if is_manual:
            next_score = (
                body.score if "score" in fields_set else existing_score
            )
            next_max_score = (
                body.max_score
                if "max_score" in fields_set
                else existing_max_score
            )
            if next_score is not None and next_max_score is None:
                next_max_score = 100.0
        else:
            next_score = existing_score
            next_max_score = existing_max_score

        now = int(time.time() * 1000)

        course_changed = (
            "course_id" in fields_set
            and next_course_id != existing["course_id"]
        )
        if is_manual and course_changed and existing["course_id"]:
            _remove_manual_link(
                conn,
                existing["course_id"],
                assignment_id,
                owner_id,
                now,
                title=existing["title"] or "",
            )

        conn.execute(
            """
            UPDATE assignments
            SET course_id = ?,
                course_name = ?,
                title = ?,
                due_at = ?,
                status = ?,
                score = ?,
                max_score = ?,
                updated_at = ?
            WHERE id = ?
            """,
            (
                next_course_id,
                next_course_name,
                next_title,
                next_due_at,
                next_status,
                next_score,
                next_max_score,
                now,
                assignment_id,
            ),
        )
        if is_manual and next_course_id and (
            "score" in fields_set
            or "max_score" in fields_set
            or "title" in fields_set
            or "course_id" in fields_set
        ):
            _propagate_manual_assignment_score(conn, assignment_id, owner_id, now)
        updated = conn.execute(
            "SELECT * FROM assignments WHERE id = ? LIMIT 1", (assignment_id,)
        ).fetchone()

    assert updated is not None
    return {"assignment": _to_assignment_dto(updated)}


@router.delete("/{assignment_id}")
async def delete_assignment(assignment_id: str, request: Request) -> Any:
    ensure_db_schema_ready()
    owner_id = resolve_active_demo_owner(request)

    with db_session() as conn:
        existing = (
            conn.execute(
                "SELECT * FROM assignments WHERE id = ? AND owner_id = ? LIMIT 1",
                (assignment_id, owner_id),
            ).fetchone()
            if owner_id is not None
            else conn.execute(
                "SELECT * FROM assignments WHERE id = ? AND owner_id IS NULL LIMIT 1",
                (assignment_id,),
            ).fetchone()
        )
        if existing is None:
            return JSONResponse(
                status_code=404,
                content={"error": "Tugas tidak ditemukan"},
            )
        if existing["source"] == "manual" and existing["course_id"]:
            _remove_manual_link(
                conn,
                existing["course_id"],
                assignment_id,
                owner_id,
                int(time.time() * 1000),
                title=existing["title"] or "",
            )
        conn.execute("DELETE FROM assignments WHERE id = ?", (assignment_id,))

    return {"deleted": True, "id": assignment_id}
