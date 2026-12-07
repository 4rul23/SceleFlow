"""Assignment CRUD and filtering routes."""

from __future__ import annotations

import sqlite3
import time
import uuid
from typing import Any

from fastapi import APIRouter, Query, Request
from fastapi.responses import JSONResponse

from app.db import db_session, ensure_db_schema_ready
from app.schemas import CreateAssignmentInput, UpdateAssignmentInput
from app.services.demo_account import resolve_active_demo_owner
from app.services.sync_service import trigger_auto_sync_if_stale

router = APIRouter(prefix="/api/assignments", tags=["assignments"])

_VALID_STATUSES = frozenset({"todo", "in_progress", "done"})


def _to_assignment_dto(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "courseId": row["course_id"],
        "courseName": row["course_name"],
        "title": row["title"],
        "dueAt": row["due_at"],
        "status": row["status"],
        "source": row["source"],
        "lmsAssignmentId": row["lms_assignment_id"],
        "lmsUrl": row["lms_url"],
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
        SELECT a.*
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
        conn.execute(
            """
            INSERT INTO assignments (
                id, owner_id, course_id, course_name, title, due_at, status,
                source, lms_assignment_id, lms_url, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 'manual', NULL, NULL, ?)
            """,
            (
                assignment_id,
                owner_id,
                body.course_id or None,
                body.course_name,
                body.title,
                body.due_at or None,
                body.status,
                now,
            ),
        )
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
        now = int(time.time() * 1000)

        conn.execute(
            """
            UPDATE assignments
            SET course_id = ?,
                course_name = ?,
                title = ?,
                due_at = ?,
                status = ?,
                updated_at = ?
            WHERE id = ?
            """,
            (
                next_course_id,
                next_course_name,
                next_title,
                next_due_at,
                next_status,
                now,
                assignment_id,
            ),
        )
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
                "SELECT id FROM assignments WHERE id = ? AND owner_id = ? LIMIT 1",
                (assignment_id, owner_id),
            ).fetchone()
            if owner_id is not None
            else conn.execute(
                "SELECT id FROM assignments WHERE id = ? AND owner_id IS NULL LIMIT 1",
                (assignment_id,),
            ).fetchone()
        )
        if existing is None:
            return JSONResponse(
                status_code=404,
                content={"error": "Tugas tidak ditemukan"},
            )
        conn.execute("DELETE FROM assignments WHERE id = ?", (assignment_id,))

    return {"deleted": True, "id": assignment_id}
