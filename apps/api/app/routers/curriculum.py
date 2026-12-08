"""Curriculum plan persistence routes backed by SQLite."""

from __future__ import annotations

import json
import sqlite3
import time
from typing import Any

from fastapi import APIRouter, Query, Request
from fastapi.responses import JSONResponse

from app.db import db_session, ensure_db_schema_ready
from app.routers.lms import find_authenticated_user
from app.schemas import CurriculumPlanInput
from app.services.sso_ui import SSO_SESSION_COOKIE_NAME

router = APIRouter(prefix="/api/curriculum", tags=["curriculum"])

_VALID_PROGRAMS = frozenset({"ilkom", "si", "ai"})


def _dedupe_ids(raw_ids: list[str]) -> list[str]:
    seen: set[str] = set()
    result: list[str] = []
    for raw in raw_ids:
        cleaned = raw.strip()
        if not cleaned or cleaned in seen:
            continue
        seen.add(cleaned)
        result.append(cleaned)
    return result


def _parse_id_list(raw_json: str | None) -> list[str]:
    if not raw_json:
        return []
    try:
        parsed = json.loads(raw_json)
    except Exception:
        return []
    if not isinstance(parsed, list):
        return []
    return _dedupe_ids([item for item in parsed if isinstance(item, str)])


def _to_plan_dto(row: sqlite3.Row | None, program_key: str) -> dict[str, Any]:
    if row is None:
        return {
            "programKey": program_key,
            "currentSemester": None,
            "manualCompletedIds": [],
            "plannedSodokIds": [],
            "deferredCompulsoryIds": [],
            "updatedAt": None,
        }
    return {
        "programKey": row["program_key"],
        "currentSemester": row["current_semester"],
        "manualCompletedIds": _parse_id_list(row["manual_completed_json"]),
        "plannedSodokIds": _parse_id_list(row["planned_sodok_json"]),
        "deferredCompulsoryIds": _parse_id_list(row["deferred_compulsory_json"]),
        "updatedAt": row["updated_at"],
    }


@router.get("/plan")
async def get_curriculum_plan(
    request: Request,
    program: str = Query(default="ilkom"),
) -> Any:
    ensure_db_schema_ready()
    cleaned_program = program.strip().lower()
    if cleaned_program not in _VALID_PROGRAMS:
        return JSONResponse(
            status_code=400,
            content={"error": "Parameter program harus 'ilkom', 'si', atau 'ai'"},
        )

    session_token = request.cookies.get(SSO_SESSION_COOKIE_NAME)
    with db_session() as conn:
        user = find_authenticated_user(conn, session_token)
        if user is None:
            return JSONResponse(
                status_code=401,
                content={"error": "Autentikasi diperlukan untuk memuat rencana kurikulum"},
            )
        row = conn.execute(
            """
            SELECT *
            FROM curriculum_plans
            WHERE user_id = ? AND program_key = ?
            LIMIT 1
            """,
            (user["id"], cleaned_program),
        ).fetchone()

    return _to_plan_dto(row, cleaned_program)


@router.put("/plan")
async def save_curriculum_plan(
    request: Request,
    body: CurriculumPlanInput,
) -> Any:
    ensure_db_schema_ready()
    session_token = request.cookies.get(SSO_SESSION_COOKIE_NAME)
    manual_ids = _dedupe_ids(body.manual_completed_ids)
    planned_ids = _dedupe_ids(body.planned_sodok_ids)
    deferred_ids = _dedupe_ids(body.deferred_compulsory_ids)
    now = int(time.time() * 1000)

    with db_session() as conn:
        user = find_authenticated_user(conn, session_token)
        if user is None:
            return JSONResponse(
                status_code=401,
                content={"error": "Autentikasi diperlukan untuk menyimpan rencana kurikulum"},
            )
        conn.execute(
            """
            INSERT INTO curriculum_plans (
                user_id, program_key, current_semester,
                manual_completed_json, planned_sodok_json, deferred_compulsory_json,
                updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(user_id, program_key) DO UPDATE SET
                current_semester = excluded.current_semester,
                manual_completed_json = excluded.manual_completed_json,
                planned_sodok_json = excluded.planned_sodok_json,
                deferred_compulsory_json = excluded.deferred_compulsory_json,
                updated_at = excluded.updated_at
            """,
            (
                user["id"],
                body.program_key,
                body.current_semester,
                json.dumps(manual_ids),
                json.dumps(planned_ids),
                json.dumps(deferred_ids),
                now,
            ),
        )

    return {
        "programKey": body.program_key,
        "currentSemester": body.current_semester,
        "manualCompletedIds": manual_ids,
        "plannedSodokIds": planned_ids,
        "deferredCompulsoryIds": deferred_ids,
        "updatedAt": now,
    }
