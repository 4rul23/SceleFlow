"""SCELE sync orchestration and asyncio background auto-sync scheduler."""

from __future__ import annotations

import asyncio
import json
import logging
import math
import time
import uuid
from typing import Any

from app.db import db_session, ensure_db_schema_ready
from app.services.demo_account import DEMO_USER_ID
from app.services.gpa import resolve_course_grade
from app.services.rubric import (
    infer_default_fasilkom_credits,
    refresh_rubric_scores_from_grade_items,
    validate_course_rubric,
)
from app.services.scele_adapter import (
    SceleAuthError,
    find_matching_grade_item,
    parse_entry_year_from_npm,
    scele_adapter,
)

logger = logging.getLogger(__name__)

_in_flight_sync: asyncio.Task[dict[str, Any]] | None = None
_auto_sync_task: asyncio.Task[None] | None = None
_stale_check_task: asyncio.Task[None] | None = None


async def _run_scele_sync(user_id: str | None = None) -> dict[str, Any]:
    ensure_db_schema_ready()

    with db_session() as conn:
        connection = conn.execute(
            "SELECT * FROM lms_connections WHERE provider = 'moodle' LIMIT 1"
        ).fetchone()

        if (
            connection is None
            or not connection["token"]
            or connection["status"] == "disconnected"
        ):
            return {
                "ok": False,
                "code": "LMS_NOT_CONNECTED",
                "message": "Masuk dengan akun UI terlebih dahulu melalui halaman /login.",
            }

        connection_id = str(connection["id"])
        base_url = str(connection["base_url"])
        token = str(connection["token"])
        lms_user_id = connection["lms_user_id"]
        conn_username = connection["username"]

        matched_user = None
        if user_id:
            matched_user = conn.execute(
                "SELECT npm FROM users WHERE id = ? LIMIT 1",
                (user_id,),
            ).fetchone()
        if matched_user is None and conn_username:
            matched_user = conn.execute(
                "SELECT npm FROM users WHERE username = ? LIMIT 1",
                (conn_username,),
            ).fetchone()
        if matched_user is None:
            matched_user = conn.execute(
                "SELECT npm FROM users ORDER BY last_login_at DESC LIMIT 1"
            ).fetchone()

        entry_year = parse_entry_year_from_npm(
            matched_user["npm"] if matched_user is not None else None
        )

    try:
        sync_data = await scele_adapter.fetch_sync_data(
            base_url=base_url,
            token=token,
            user_id=lms_user_id,
            entry_year=entry_year,
        )

        now = int(time.time() * 1000)

        with db_session() as conn:
            existing_courses = conn.execute("SELECT * FROM courses").fetchall()
            # Demo-owned courses are isolated seed rows: never let LMS sync
            # match (and UPDATE) them, even if an lms_course_id collided in a
            # shared DB. Excluding them here means the UPDATE path below can
            # only target real (owner_id NULL) rows; a synced real course
            # simply inserts its own owner-null row instead.
            course_by_lms_id = {
                str(row["lms_course_id"]): row
                for row in existing_courses
                if row["lms_course_id"] and row["owner_id"] != DEMO_USER_ID
            }

            lms_to_local_course_id: dict[str, str] = {}
            graded_courses = 0

            for synced_course in sync_data["courses"]:
                if synced_course["numericScore"] is not None:
                    graded_courses += 1

                lms_course_id = str(synced_course["lmsCourseId"])
                existing = course_by_lms_id.get(lms_course_id)
                if existing is not None:
                    if synced_course["numericScore"] is not None:
                        grade = resolve_course_grade(
                            numeric_score=synced_course["numericScore"]
                        )
                    else:
                        grade = {
                            "numericScore": existing["numeric_score"],
                            "letterGrade": existing["letter_grade"],
                            "gradePoint": existing["grade_point"],
                        }

                    lms_grade_items_json = (
                        json.dumps(synced_course["lmsGradeItems"])
                        if synced_course.get("lmsGradeItems") is not None
                        else existing["lms_grade_items_json"]
                    )

                    # Refresh a stored rubric from the fresh grade items
                    # (linked sub-item scores, planned-slot adoption, exam
                    # component scores) so it does not go stale between
                    # edits. Malformed/absent rubric payloads stay untouched.
                    next_rubric_json = existing["rubric_json"]
                    if (
                        isinstance(synced_course.get("lmsGradeItems"), list)
                        and existing["rubric_json"]
                    ):
                        try:
                            refreshed_rubric = refresh_rubric_scores_from_grade_items(
                                json.loads(existing["rubric_json"]),
                                synced_course["lmsGradeItems"],
                            )
                            next_rubric_json = json.dumps(
                                validate_course_rubric(
                                    refreshed_rubric
                                ).model_dump(by_alias=True)
                            )
                        except Exception:
                            next_rubric_json = existing["rubric_json"]

                    conn.execute(
                        """
                        UPDATE courses
                        SET code = ?,
                            name = ?,
                            semester = ?,
                            semester_label = ?,
                            is_current_semester = ?,
                            numeric_score = ?,
                            letter_grade = ?,
                            grade_point = ?,
                            lms_grade_items_json = ?,
                            rubric_json = ?,
                            updated_at = ?
                        WHERE id = ?
                        """,
                        (
                            synced_course["code"],
                            synced_course["name"],
                            synced_course["semester"],
                            synced_course["semesterLabel"],
                            1 if synced_course["isCurrentSemester"] else 0,
                            grade["numericScore"],
                            grade["letterGrade"],
                            grade["gradePoint"],
                            lms_grade_items_json,
                            next_rubric_json,
                            now,
                            existing["id"],
                        ),
                    )
                    lms_to_local_course_id[lms_course_id] = str(existing["id"])
                else:
                    course_id = str(uuid.uuid4())
                    grade = resolve_course_grade(
                        numeric_score=synced_course["numericScore"]
                    )
                    credits = synced_course[
                        "credits"
                    ] or infer_default_fasilkom_credits(
                        synced_course["name"], synced_course["code"]
                    )
                    conn.execute(
                        """
                        INSERT INTO courses (
                            id, code, name, semester, semester_label,
                            is_current_semester, is_excluded, credits,
                            numeric_score, letter_grade, grade_point,
                            source, lms_course_id, rubric_json,
                            lms_grade_items_json, updated_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            course_id,
                            synced_course["code"],
                            synced_course["name"],
                            synced_course["semester"],
                            synced_course["semesterLabel"],
                            1 if synced_course["isCurrentSemester"] else 0,
                            1 if synced_course.get("isPreEntryAudit") else 0,
                            credits,
                            grade["numericScore"],
                            grade["letterGrade"],
                            grade["gradePoint"],
                            "lms",
                            lms_course_id,
                            None,
                            json.dumps(synced_course.get("lmsGradeItems") or []),
                            now,
                        ),
                    )
                    lms_to_local_course_id[lms_course_id] = course_id

            # Grade items keyed by LMS course id: the single source an
            # assignment's score mirror is matched against at persist time
            # when the producer did not already attach it (e.g. mocked
            # fetch_sync_data). The adapter attaches score/maxScore itself
            # using the same find_matching_grade_item helper.
            grade_items_by_lms_course_id: dict[str, list[Any]] = {}
            for synced_course in sync_data["courses"]:
                synced_grade_items = synced_course.get("lmsGradeItems")
                if isinstance(synced_grade_items, list):
                    grade_items_by_lms_course_id[
                        str(synced_course["lmsCourseId"])
                    ] = synced_grade_items

            existing_assignments = conn.execute(
                "SELECT * FROM assignments"
            ).fetchall()
            # Demo manual assignments have lms_assignment_id NULL, so they
            # are never in this map; exclude demo-owned rows defensively too
            # so sync can never UPDATE an isolated demo assignment.
            assignment_by_lms_id = {
                str(row["lms_assignment_id"]): row
                for row in existing_assignments
                if row["lms_assignment_id"] and row["owner_id"] != DEMO_USER_ID
            }

            for synced_assignment in sync_data["assignments"]:
                lms_cid = synced_assignment.get("lmsCourseId")
                local_course_id = (
                    lms_to_local_course_id.get(str(lms_cid))
                    if lms_cid
                    else None
                )
                lms_assignment_id = str(synced_assignment["lmsAssignmentId"])
                existing = assignment_by_lms_id.get(lms_assignment_id)

                # Score mirror: trust the adapter-attached values when the
                # producer supplied them; otherwise match against this
                # course's synced grade items now. ``.get`` keeps producers
                # that omit the keys entirely safe (no match -> NULL). The
                # matched grade item id is persisted as the stable link so
                # later resolvers do not depend on the title staying equal.
                course_grade_items = (
                    grade_items_by_lms_course_id.get(str(lms_cid), [])
                    if lms_cid
                    else []
                )
                if "score" in synced_assignment or "maxScore" in synced_assignment:
                    mirror_score = synced_assignment.get("score")
                    mirror_max_score = synced_assignment.get("maxScore")
                    mirror_grade_item_id = synced_assignment.get("lmsGradeItemId")
                    if not mirror_grade_item_id and course_grade_items:
                        matched_grade_item = find_matching_grade_item(
                            lms_assignment_id,
                            synced_assignment.get("title"),
                            course_grade_items,
                        )
                        if matched_grade_item is not None:
                            mirror_grade_item_id = matched_grade_item.get("id")
                else:
                    matched_grade_item = find_matching_grade_item(
                        lms_assignment_id,
                        synced_assignment.get("title"),
                        course_grade_items,
                        lms_grade_item_id=synced_assignment.get("lmsGradeItemId"),
                    )
                    mirror_score = (
                        matched_grade_item.get("score")
                        if matched_grade_item is not None
                        else None
                    )
                    mirror_max_score = (
                        matched_grade_item.get("maxScore")
                        if matched_grade_item is not None
                        else None
                    )
                    mirror_grade_item_id = (
                        matched_grade_item.get("id")
                        if matched_grade_item is not None
                        else synced_assignment.get("lmsGradeItemId")
                    )
                mirror_grade_item_id = (
                    str(mirror_grade_item_id)
                    if mirror_grade_item_id is not None
                    else None
                )

                if existing is not None:
                    next_course_id = (
                        local_course_id
                        if local_course_id is not None
                        else existing["course_id"]
                    )
                    next_status = (
                        "done"
                        if synced_assignment["status"] == "done"
                        else existing["status"]
                    )
                    conn.execute(
                        """
                        UPDATE assignments
                        SET course_id = ?,
                            course_name = ?,
                            title = ?,
                            due_at = ?,
                            status = ?,
                            lms_url = ?,
                            score = ?,
                            max_score = ?,
                            lms_grade_item_id = ?,
                            updated_at = ?
                        WHERE id = ?
                        """,
                        (
                            next_course_id,
                            synced_assignment["courseName"],
                            synced_assignment["title"],
                            synced_assignment["dueAt"],
                            next_status,
                            synced_assignment["lmsUrl"],
                            mirror_score,
                            mirror_max_score,
                            mirror_grade_item_id,
                            now,
                            existing["id"],
                        ),
                    )
                else:
                    conn.execute(
                        """
                        INSERT INTO assignments (
                            id, course_id, course_name, title, due_at,
                            status, source, lms_assignment_id, lms_url,
                            score, max_score, lms_grade_item_id, updated_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            str(uuid.uuid4()),
                            local_course_id,
                            synced_assignment["courseName"],
                            synced_assignment["title"],
                            synced_assignment["dueAt"],
                            synced_assignment["status"],
                            "lms",
                            lms_assignment_id,
                            synced_assignment["lmsUrl"],
                            mirror_score,
                            mirror_max_score,
                            mirror_grade_item_id,
                            now,
                        ),
                    )

            conn.execute(
                """
                UPDATE lms_connections
                SET status = 'connected',
                    last_synced_at = ?,
                    active_semester_label = ?,
                    last_error = NULL
                WHERE id = ?
                """,
                (
                    sync_data["syncedAt"],
                    sync_data["activeSemesterLabel"],
                    connection_id,
                ),
            )

        return {
            "ok": True,
            "message": (
                f"Sinkronisasi berhasil: {len(sync_data['courses'])} mata kuliah "
                f"dan {len(sync_data['assignments'])} tugas diperbarui."
            ),
            "activeSemesterLabel": sync_data["activeSemesterLabel"],
            "syncedCourses": len(sync_data["courses"]),
            "syncedAssignments": len(sync_data["assignments"]),
            "gradedCourses": graded_courses,
            "syncedAt": sync_data["syncedAt"],
        }
    except Exception as err:
        code = err.code if isinstance(err, SceleAuthError) else "SCELE_SYNC_FAILED"
        message = (
            str(err)
            or "Sinkronisasi SCELE gagal karena kesalahan tidak diketahui."
        )

        with db_session() as conn:
            conn.execute(
                """
                UPDATE lms_connections
                SET status = 'error',
                    last_error = ?
                WHERE id = ?
                """,
                (message, connection_id),
            )

        return {
            "ok": False,
            "code": code,
            "message": message,
        }


def _clear_in_flight_sync(done_task: asyncio.Task[dict[str, Any]]) -> None:
    global _in_flight_sync
    if _in_flight_sync is done_task:
        _in_flight_sync = None


async def sync_scele_now(user_id: str | None = None) -> dict[str, Any]:
    """Run or join an in-flight SCELE synchronization."""
    global _in_flight_sync
    if _in_flight_sync is not None and not _in_flight_sync.done():
        return await asyncio.shield(_in_flight_sync)

    task = asyncio.create_task(_run_scele_sync(user_id=user_id))
    _in_flight_sync = task
    task.add_done_callback(_clear_in_flight_sync)
    return await asyncio.shield(task)


def stop_auto_sync_scheduler() -> None:
    """Stop any running background auto-sync scheduler task."""
    global _auto_sync_task
    if _auto_sync_task is not None:
        if not _auto_sync_task.done():
            _auto_sync_task.cancel()
        _auto_sync_task = None


async def _auto_sync_loop(interval_seconds: float) -> None:
    try:
        while True:
            await asyncio.sleep(interval_seconds)
            try:
                await sync_scele_now()
            except asyncio.CancelledError:
                raise
            except Exception as err:
                logger.error("Scheduled SCELE auto-sync failed: %s", err)
    except asyncio.CancelledError:
        return


def reschedule_auto_sync(minutes: int | float | None = None) -> None:
    """Restart the background auto-sync timer with the configured minute interval."""
    global _auto_sync_task
    stop_auto_sync_scheduler()

    effective_minutes = minutes
    if effective_minutes is None:
        ensure_db_schema_ready()
        with db_session() as conn:
            connection = conn.execute(
                "SELECT auto_sync_interval_minutes, status, token FROM lms_connections WHERE provider = 'moodle' LIMIT 1"
            ).fetchone()
        if (
            connection is None
            or not connection["token"]
            or connection["status"] == "disconnected"
        ):
            return
        effective_minutes = connection["auto_sync_interval_minutes"]

    if (
        effective_minutes is None
        or isinstance(effective_minutes, bool)
        or not isinstance(effective_minutes, (int, float))
        or not math.isfinite(effective_minutes)
        or effective_minutes <= 0
    ):
        return

    try:
        loop = asyncio.get_running_loop()
    except RuntimeError:
        return

    _auto_sync_task = loop.create_task(
        _auto_sync_loop(float(effective_minutes) * 60.0)
    )


async def start_auto_sync_scheduler() -> None:
    """Initialize schema and start background auto-sync if a connection is active."""
    ensure_db_schema_ready()
    with db_session() as conn:
        connection = conn.execute(
            "SELECT * FROM lms_connections WHERE provider = 'moodle' LIMIT 1"
        ).fetchone()

    if (
        connection is not None
        and connection["token"]
        and connection["status"] != "disconnected"
        and (connection["auto_sync_interval_minutes"] or 0) > 0
    ):
        reschedule_auto_sync(connection["auto_sync_interval_minutes"])


async def _check_and_sync_if_stale(stale_ms: int) -> None:
    try:
        ensure_db_schema_ready()
        with db_session() as conn:
            connection = conn.execute(
                "SELECT * FROM lms_connections WHERE provider = 'moodle' LIMIT 1"
            ).fetchone()

        if (
            connection is None
            or not connection["token"]
            or connection["status"] == "disconnected"
        ):
            return

        last_synced = connection["last_synced_at"] or 0
        now_ms = int(time.time() * 1000)
        if now_ms - last_synced >= stale_ms:
            await sync_scele_now()
    except asyncio.CancelledError:
        return
    except Exception as err:
        logger.error("Background auto-sync check failed: %s", err)


def trigger_auto_sync_if_stale(stale_ms: int = 5 * 60 * 1000) -> None:
    """Trigger a non-blocking background sync if last_synced_at exceeds stale_ms."""
    global _stale_check_task
    if _in_flight_sync is not None and not _in_flight_sync.done():
        return

    try:
        loop = asyncio.get_running_loop()
    except RuntimeError:
        return

    _stale_check_task = loop.create_task(_check_and_sync_if_stale(stale_ms))
