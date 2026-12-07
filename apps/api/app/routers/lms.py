"""LMS integration routes for SCELE Moodle Web Services."""

from __future__ import annotations

import sqlite3
import time
from typing import Any

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

from app.db import db_session, ensure_auth_schema_ready
from app.schemas import LmsSettingsInput, SceleLoginInput, SceleTokenInput
from app.services.demo_account import (
    DEMO_FULL_NAME,
    DEMO_SEMESTER_LABEL,
    DEMO_USERNAME,
    resolve_active_demo_owner,
)
from app.services.scele_adapter import SceleAuthError, scele_adapter
from app.services.sso_ui import SSO_SESSION_COOKIE_NAME
from app.services.sync_service import (
    reschedule_auto_sync,
    stop_auto_sync_scheduler,
    sync_scele_now,
    trigger_auto_sync_if_stale,
)

SCELE_CONNECTION_ID = "scele-primary"
DEFAULT_SCELE_URL = "https://scele.cs.ui.ac.id"

SUPPORTED_PROVIDERS: list[dict[str, str]] = [
    {
        "id": "moodle",
        "label": "SCELE Fasilkom UI (Moodle Web Services)",
        "description": (
            "Integrasi langsung dengan SCELE (scele.cs.ui.ac.id) "
            "menggunakan Moodle Mobile Web Services."
        ),
    },
    {
        "id": "canvas",
        "label": "Canvas LMS",
        "description": (
            "Mengambil daftar tugas, tenggat waktu, dan nilai lewat "
            "Canvas REST API."
        ),
    },
    {
        "id": "google_classroom",
        "label": "Google Classroom",
        "description": (
            "Integrasi tugas dan penilaian menggunakan OAuth "
            "Google Classroom API."
        ),
    },
    {
        "id": "custom",
        "label": "Portal Kampus / SIAKAD Custom",
        "description": (
            "Adapter khusus atau integrasi sesi browser untuk portal kampus "
            "tanpa API publik."
        ),
    },
]

router = APIRouter(prefix="/api/lms", tags=["lms"])


def build_lms_status(connection: sqlite3.Row | None) -> dict[str, Any]:
    """Serialize an lms_connections row (or None) into LmsStatusResponse."""
    status = str(connection["status"]) if connection is not None else "disconnected"
    token = connection["token"] if connection is not None else None
    is_connected = status == "connected" and bool(token)

    auto_sync_interval = (
        int(connection["auto_sync_interval_minutes"])
        if connection is not None
        and connection["auto_sync_interval_minutes"] is not None
        else 30
    )

    note = (
        "Hubungkan akun SCELE Fasilkom UI untuk menyinkronkan mata kuliah "
        "semester aktif, tenggat tugas, status pengumpulan, dan nilai secara otomatis."
    )

    if is_connected and connection is not None:
        interval_text = (
            f"Auto-sync aktif setiap {auto_sync_interval} menit."
            if auto_sync_interval > 0
            else "Mode sinkronisasi manual aktif."
        )
        display_name = (
            connection["full_name"] or connection["username"] or "Mahasiswa"
        )
        note = f"Terhubung ke SCELE sebagai {display_name}. {interval_text}"
    elif (
        status == "error"
        and connection is not None
        and connection["last_error"]
    ):
        note = f"Koneksi SCELE bermasalah: {connection['last_error']}"

    return {
        "connected": is_connected,
        "provider": connection["provider"] if connection is not None else None,
        "baseUrl": connection["base_url"] if connection is not None else None,
        "username": connection["username"] if connection is not None else None,
        "fullName": connection["full_name"] if connection is not None else None,
        "activeSemesterLabel": (
            connection["active_semester_label"]
            if connection is not None
            else None
        ),
        "autoSyncIntervalMinutes": auto_sync_interval,
        "status": status,
        "lastSyncedAt": (
            connection["last_synced_at"] if connection is not None else None
        ),
        "lastError": (
            connection["last_error"] if connection is not None else None
        ),
        "supportedProviders": SUPPORTED_PROVIDERS,
        "note": note,
    }


def find_authenticated_user(
    conn: sqlite3.Connection, session_token: str | None
) -> sqlite3.Row | None:
    """Return the active user row for a valid session cookie, or None."""
    if not session_token:
        return None
    now_ms = int(time.time() * 1000)
    return conn.execute(
        """
        SELECT u.*
        FROM sessions s
        INNER JOIN users u ON s.user_id = u.id
        WHERE s.id = ? AND s.expires_at > ?
        LIMIT 1
        """,
        (session_token, now_ms),
    ).fetchone()


def upsert_scele_connection(
    conn: sqlite3.Connection,
    *,
    base_url: str,
    username: str,
    full_name: str,
    lms_user_id: int | None,
    token: str,
    auto_sync_interval_minutes: int,
) -> None:
    """Insert or update the primary SCELE Moodle connection row."""
    conn.execute(
        """
        INSERT INTO lms_connections (
            id, provider, base_url, username, full_name, lms_user_id,
            token, auto_sync_interval_minutes, active_semester_label,
            last_synced_at, last_error, status
        ) VALUES (?, 'moodle', ?, ?, ?, ?, ?, ?, NULL, NULL, NULL, 'connected')
        ON CONFLICT(id) DO UPDATE SET
            provider = 'moodle',
            base_url = excluded.base_url,
            username = excluded.username,
            full_name = excluded.full_name,
            lms_user_id = excluded.lms_user_id,
            token = excluded.token,
            auto_sync_interval_minutes = excluded.auto_sync_interval_minutes,
            last_error = NULL,
            status = 'connected'
        """,
        (
            SCELE_CONNECTION_ID,
            base_url,
            username,
            full_name,
            lms_user_id,
            token,
            auto_sync_interval_minutes,
        ),
    )


def maybe_hydrate_connection_from_user(
    conn: sqlite3.Connection, session_token: str | None
) -> sqlite3.Row | None:
    """Hydrate lms_connections from authenticated user's persisted scele_token if missing."""
    existing = conn.execute(
        "SELECT * FROM lms_connections LIMIT 1"
    ).fetchone()
    if existing is not None:
        return existing

    user = find_authenticated_user(conn, session_token)
    if user is None or not user["scele_token"]:
        return None

    upsert_scele_connection(
        conn,
        base_url=str(user["scele_base_url"] or DEFAULT_SCELE_URL),
        username=str(user["username"]),
        full_name=str(user["full_name"]),
        lms_user_id=user["scele_user_id"],
        token=str(user["scele_token"]),
        auto_sync_interval_minutes=30,
    )
    return conn.execute(
        "SELECT * FROM lms_connections WHERE id = ? LIMIT 1",
        (SCELE_CONNECTION_ID,),
    ).fetchone()


async def persist_scele_connection_and_sync(
    login_result: dict[str, Any],
    auto_sync_interval_minutes: int,
    session_token: str | None = None,
) -> dict[str, Any]:
    """Save SCELE credentials to users + lms_connections and run initial sync."""
    with db_session() as conn:
        matched_user = find_authenticated_user(conn, session_token)
        if matched_user is None:
            matched_user = conn.execute(
                "SELECT * FROM users WHERE LOWER(username) = LOWER(?) LIMIT 1",
                (login_result["username"],),
            ).fetchone()

        if matched_user is not None:
            next_npm = (
                login_result.get("npm")
                if matched_user["npm"] is None and login_result.get("npm")
                else matched_user["npm"]
            )
            conn.execute(
                """
                UPDATE users
                SET scele_token = ?,
                    scele_user_id = ?,
                    scele_base_url = ?,
                    npm = ?
                WHERE id = ?
                """,
                (
                    login_result["token"],
                    login_result["userId"],
                    login_result["baseUrl"],
                    next_npm,
                    matched_user["id"],
                ),
            )

        upsert_scele_connection(
            conn,
            base_url=str(login_result["baseUrl"]),
            username=str(login_result["username"]),
            full_name=str(login_result["fullName"]),
            lms_user_id=login_result["userId"],
            token=str(login_result["token"]),
            auto_sync_interval_minutes=auto_sync_interval_minutes,
        )

    reschedule_auto_sync(auto_sync_interval_minutes)
    sync = await sync_scele_now()

    with db_session() as conn:
        updated = conn.execute(
            "SELECT * FROM lms_connections WHERE id = ? LIMIT 1",
            (SCELE_CONNECTION_ID,),
        ).fetchone()

    return {
        "ok": True,
        "status": build_lms_status(updated),
        "sync": sync,
    }


async def connect_with_scele_token(
    body: SceleTokenInput, session_token: str | None
) -> dict[str, Any] | JSONResponse:
    """Verify a SCELE Web Services token, persist connection, and trigger sync."""
    ensure_auth_schema_ready()
    try:
        login_result = await scele_adapter.login_with_token(
            base_url=body.base_url,
            token=body.token,
        )
    except SceleAuthError as err:
        return JSONResponse(
            status_code=401,
            content={"ok": False, "code": err.code, "message": err.message},
        )
    except Exception as err:
        return JSONResponse(
            status_code=502,
            content={
                "ok": False,
                "code": "SCELE_LOGIN_FAILED",
                "message": str(err) or "Gagal memverifikasi token SCELE.",
            },
        )

    return await persist_scele_connection_and_sync(
        login_result,
        body.auto_sync_interval_minutes,
        session_token,
    )


async def disconnect_lms_connection(session_token: str | None) -> dict[str, Any]:
    """Clear stored SCELE tokens, stop auto-sync, and delete lms_connections."""
    ensure_auth_schema_ready()
    with db_session() as conn:
        session_user = find_authenticated_user(conn, session_token)
        if session_user is not None:
            conn.execute(
                "UPDATE users SET scele_token = NULL, scele_user_id = NULL WHERE id = ?",
                (session_user["id"],),
            )
        else:
            current_conn = conn.execute(
                "SELECT username FROM lms_connections LIMIT 1"
            ).fetchone()
            if current_conn is not None and current_conn["username"]:
                conn.execute(
                    "UPDATE users SET scele_token = NULL, scele_user_id = NULL WHERE LOWER(username) = LOWER(?)",
                    (current_conn["username"],),
                )

        stop_auto_sync_scheduler()
        conn.execute("DELETE FROM lms_connections")

    return {"ok": True, "status": build_lms_status(None)}


@router.get("/status")
async def get_lms_status(request: Request) -> dict[str, Any]:
    ensure_auth_schema_ready()
    if resolve_active_demo_owner(request) is not None:
        now = int(time.time() * 1000)
        return {
            "connected": True,
            "provider": "custom",
            "baseUrl": DEFAULT_SCELE_URL,
            "username": DEMO_USERNAME,
            "fullName": DEMO_FULL_NAME,
            "activeSemesterLabel": DEMO_SEMESTER_LABEL,
            "autoSyncIntervalMinutes": 30,
            "status": "connected",
            "lastSyncedAt": now,
            "lastError": None,
            "supportedProviders": SUPPORTED_PROVIDERS,
            "note": (
                f"Mode demo aktif sebagai {DEMO_FULL_NAME} "
                "(S1 Ilmu Komputer · Sem 1 selesai · IP 3.73)."
            ),
        }

    session_token = request.cookies.get(SSO_SESSION_COOKIE_NAME)
    with db_session() as conn:
        connection = maybe_hydrate_connection_from_user(conn, session_token)
    if (
        connection is not None
        and connection["status"] == "connected"
        and connection["token"]
    ):
        trigger_auto_sync_if_stale()
    return build_lms_status(connection)


@router.post("/scele/login")
@router.post("/login")
async def login_scele(
    body: SceleLoginInput, request: Request
) -> Any:
    ensure_auth_schema_ready()
    session_token = request.cookies.get(SSO_SESSION_COOKIE_NAME)

    try:
        login_result = await scele_adapter.login(
            base_url=body.base_url,
            username=body.username,
            password=body.password,
        )
    except SceleAuthError as err:
        return JSONResponse(
            status_code=401,
            content={"ok": False, "code": err.code, "message": err.message},
        )
    except Exception as err:
        return JSONResponse(
            status_code=502,
            content={
                "ok": False,
                "code": "SCELE_LOGIN_FAILED",
                "message": str(err) or "Gagal masuk ke akun SCELE.",
            },
        )

    return await persist_scele_connection_and_sync(
        login_result,
        body.auto_sync_interval_minutes,
        session_token,
    )


@router.post("/scele/token")
async def login_scele_with_token(
    body: SceleTokenInput, request: Request
) -> Any:
    session_token = request.cookies.get(SSO_SESSION_COOKIE_NAME)
    return await connect_with_scele_token(body, session_token)


@router.post("/sync")
async def sync_lms(request: Request) -> Any:
    ensure_auth_schema_ready()
    if resolve_active_demo_owner(request) is not None:
        now = int(time.time() * 1000)
        return {
            "ok": True,
            "syncedCourses": 6,
            "syncedAssignments": 18,
            "lastSyncedAt": now,
            "isDemo": True,
        }

    session_token = request.cookies.get(SSO_SESSION_COOKIE_NAME)

    with db_session() as conn:
        maybe_hydrate_connection_from_user(conn, session_token)
        connection = conn.execute(
            "SELECT * FROM lms_connections WHERE provider = 'moodle' LIMIT 1"
        ).fetchone()

    if (
        connection is None
        or not connection["token"]
        or connection["status"] == "disconnected"
    ):
        return JSONResponse(
            status_code=400,
            content={
                "ok": False,
                "code": "LMS_NOT_CONNECTED",
                "message": (
                    "Hubungkan akun SCELE terlebih dahulu di halaman Integrasi LMS."
                ),
            },
        )

    sync = await sync_scele_now()
    if not sync.get("ok"):
        http_status = 400 if sync.get("code") == "LMS_NOT_CONNECTED" else 502
        return JSONResponse(status_code=http_status, content=sync)

    return sync


@router.patch("/settings")
@router.put("/settings")
async def update_lms_settings(body: LmsSettingsInput) -> dict[str, Any]:
    ensure_auth_schema_ready()
    with db_session() as conn:
        existing = conn.execute(
            "SELECT * FROM lms_connections WHERE provider = 'moodle' LIMIT 1"
        ).fetchone()

        if existing is not None:
            conn.execute(
                "UPDATE lms_connections SET auto_sync_interval_minutes = ? WHERE id = ?",
                (body.auto_sync_interval_minutes, existing["id"]),
            )
            if existing["status"] == "connected" and existing["token"]:
                reschedule_auto_sync(body.auto_sync_interval_minutes)
        else:
            conn.execute(
                """
                INSERT INTO lms_connections (
                    id, provider, base_url, auto_sync_interval_minutes, status
                ) VALUES (?, 'moodle', ?, ?, 'disconnected')
                """,
                (
                    SCELE_CONNECTION_ID,
                    DEFAULT_SCELE_URL,
                    body.auto_sync_interval_minutes,
                ),
            )

        updated = conn.execute(
            "SELECT * FROM lms_connections LIMIT 1"
        ).fetchone()

    return {
        "ok": True,
        "status": build_lms_status(updated),
    }


@router.post("/disconnect")
@router.delete("/disconnect")
async def disconnect_lms(request: Request) -> dict[str, Any]:
    session_token = request.cookies.get(SSO_SESSION_COOKIE_NAME)
    return await disconnect_lms_connection(session_token)
