"""Authentication routes for SSO UI CAS 2.0 and SCELE credentials."""

from __future__ import annotations

import asyncio
import secrets
import sqlite3
import time
import uuid
from typing import Any
from urllib.parse import parse_qsl, urlencode, urljoin, urlparse, urlunparse

from fastapi import APIRouter, Query, Request
from fastapi.responses import JSONResponse, RedirectResponse

from app.db import db_session, ensure_auth_schema_ready
from app.routers.lms import (
    DEFAULT_SCELE_URL,
    connect_with_scele_token,
    disconnect_lms_connection,
    upsert_scele_connection,
)
from app.schemas import SceleLoginInput, SceleTokenInput
from app.services.demo_account import (
    DEMO_USER_ID,
    ensure_demo_account_seeded,
    is_demo_credentials,
)
from app.services.scele_adapter import SceleAuthError, scele_adapter
from app.services.sso_ui import (
    SSO_SESSION_COOKIE_NAME,
    SSO_SESSION_TTL_MS,
    authenticate_sso_ui_credentials,
    build_service_url,
    build_sso_login_url,
    build_sso_logout_url,
    get_initials,
    get_sso_config,
    sanitize_next_path,
    validate_cas_ticket,
)
from app.services.sync_service import (
    reschedule_auto_sync,
    stop_auto_sync_scheduler,
    sync_scele_now,
    trigger_auto_sync_if_stale,
)
from app.services.ui_org_map import resolve_ui_org

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _resolve_next_url(app_origin: str, next_path: str) -> str:
    base = f"{app_origin.rstrip('/')}/"
    cleaned = next_path.lstrip("/")
    return urljoin(base, cleaned) if cleaned else base


def _append_error_redirect(
    app_origin: str, next_path: str, error_code: str
) -> str:
    target = _resolve_next_url(app_origin, next_path)
    parsed = urlparse(target)
    params = dict(parse_qsl(parsed.query, keep_blank_values=True))
    params["sso_error"] = error_code
    return urlunparse(parsed._replace(query=urlencode(params)))


def _to_sso_user_dto(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "username": row["username"],
        "fullName": row["full_name"],
        "npm": row["npm"],
        "kdOrg": row["kd_org"],
        "faculty": row["faculty"],
        "studyProgram": row["study_program"],
        "role": row["role"],
        "initials": get_initials(str(row["full_name"]), str(row["username"])),
        "lastLoginAt": row["last_login_at"],
    }


def _set_session_cookie(
    response: JSONResponse | RedirectResponse,
    session_token: str,
    app_origin: str,
) -> None:
    response.set_cookie(
        key=SSO_SESSION_COOKIE_NAME,
        value=session_token,
        httponly=True,
        samesite="lax",
        path="/",
        max_age=SSO_SESSION_TTL_MS // 1000,
        secure=app_origin.startswith("https://"),
    )


def _clear_session_cookie(response: JSONResponse) -> None:
    response.delete_cookie(key=SSO_SESSION_COOKIE_NAME, path="/")


def _find_user_by_username_insensitive(
    conn: sqlite3.Connection, username: str
) -> sqlite3.Row | None:
    return conn.execute(
        "SELECT * FROM users WHERE LOWER(username) = LOWER(?) LIMIT 1",
        (username,),
    ).fetchone()


def _create_demo_login_response(app_origin: str) -> JSONResponse:
    now = int(time.time() * 1000)
    with db_session() as conn:
        demo_user = ensure_demo_account_seeded(conn, now)
        session_token = secrets.token_hex(32)
        conn.execute(
            """
            INSERT INTO sessions (id, user_id, expires_at, created_at)
            VALUES (?, ?, ?, ?)
            """,
            (
                session_token,
                DEMO_USER_ID,
                now + SSO_SESSION_TTL_MS,
                now,
            ),
        )

    response = JSONResponse(
        content={
            "ok": True,
            "authenticated": True,
            "user": _to_sso_user_dto(demo_user),
            "isDemo": True,
        }
    )
    _set_session_cookie(response, session_token, app_origin)
    return response


@router.post("/demo")
async def login_demo() -> JSONResponse:
    ensure_auth_schema_ready()
    app_origin = get_sso_config()["appOrigin"]
    return _create_demo_login_response(app_origin)


@router.post("/login")
@router.post("/sso/credentials")
async def login_with_credentials(body: SceleLoginInput) -> Any:
    ensure_auth_schema_ready()
    config = get_sso_config()
    app_origin = config["appOrigin"]
    callback_url = config["callbackUrl"]

    if is_demo_credentials(body.username, body.password):
        return _create_demo_login_response(app_origin)

    cas_settled, scele_settled = await asyncio.gather(
        authenticate_sso_ui_credentials(
            body.username,
            body.password,
            build_service_url(callback_url, "/"),
        ),
        scele_adapter.login(
            base_url=body.base_url,
            username=body.username,
            password=body.password,
        ),
        return_exceptions=True,
    )

    cas_result = (
        cas_settled
        if isinstance(cas_settled, dict)
        else None
    )
    login_result = (
        scele_settled
        if isinstance(scele_settled, dict)
        else None
    )
    scele_error = (
        scele_settled
        if isinstance(scele_settled, BaseException)
        else None
    )

    if login_result is None and (
        cas_result is None or cas_result.get("ok") is not True
    ):
        is_auth_error = isinstance(scele_error, SceleAuthError) or (
            cas_result is not None and cas_result.get("ok") is False
        )
        status_code = 401 if is_auth_error else 502

        if isinstance(scele_error, SceleAuthError):
            code = scele_error.code
            message = scele_error.message
        elif cas_result is not None and cas_result.get("ok") is False:
            code = str(cas_result.get("code") or "INVALID_CREDENTIALS")
            message = str(
                cas_result.get("message") or "Username atau password SSO UI salah."
            )
        else:
            code = "SCELE_LOGIN_FAILED"
            message = (
                str(scele_error)
                if scele_error is not None and str(scele_error)
                else "Gagal masuk dengan akun UI."
            )

        return JSONResponse(
            status_code=status_code,
            content={"ok": False, "code": code, "message": message},
        )

    now = int(time.time() * 1000)
    cas_ok = cas_result is not None and cas_result.get("ok") is True
    target_username = str(
        cas_result["user"] if cas_ok else login_result["username"]  # type: ignore[index]
    )

    cas_org_info = (
        resolve_ui_org(cas_result.get("kdOrg")) if cas_ok else None  # type: ignore[union-attr]
    )

    with db_session() as conn:
        existing_user = _find_user_by_username_insensitive(conn, target_username)

        if cas_ok and cas_result is not None:
            full_name = (
                cas_result.get("nama")
                or (login_result.get("cleanFullName") if login_result else None)
                or (login_result.get("fullName") if login_result else None)
                or (existing_user["full_name"] if existing_user else None)
                or cas_result["user"]
            )
            npm = (
                cas_result.get("npm")
                or (login_result.get("npm") if login_result else None)
                or (existing_user["npm"] if existing_user else None)
            )
            kd_org = cas_result.get("kdOrg") or (
                existing_user["kd_org"] if existing_user else None
            )
            faculty = (
                cas_result.get("faculty")
                or (cas_org_info.get("faculty") if cas_org_info else None)
                or (existing_user["faculty"] if existing_user else None)
            )
            study_program = (
                cas_result.get("studyProgram")
                or (cas_org_info.get("studyProgram") if cas_org_info else None)
                or (existing_user["study_program"] if existing_user else None)
            )
            role = (
                cas_result.get("role")
                or (existing_user["role"] if existing_user else None)
                or "mahasiswa"
            )
        else:
            assert login_result is not None
            full_name = (
                login_result.get("cleanFullName")
                or login_result.get("fullName")
                or (existing_user["full_name"] if existing_user else None)
                or login_result["username"]
            )
            npm = login_result.get("npm") or (
                existing_user["npm"] if existing_user else None
            )
            kd_org = existing_user["kd_org"] if existing_user else None
            faculty = (
                existing_user["faculty"]
                if existing_user and existing_user["faculty"] is not None
                else "Fakultas Ilmu Komputer"
            )
            study_program = (
                existing_user["study_program"] if existing_user else None
            )
            role = (
                existing_user["role"]
                if existing_user and existing_user["role"]
                else "mahasiswa"
            )

        scele_token = (
            login_result["token"]
            if login_result is not None
            else (existing_user["scele_token"] if existing_user else None)
        )
        scele_user_id = (
            login_result["userId"]
            if login_result is not None
            else (existing_user["scele_user_id"] if existing_user else None)
        )
        scele_base_url = (
            login_result["baseUrl"]
            if login_result is not None
            else (existing_user["scele_base_url"] if existing_user else None)
        )

        if existing_user is not None:
            conn.execute(
                """
                UPDATE users
                SET full_name = ?,
                    npm = ?,
                    kd_org = ?,
                    faculty = ?,
                    study_program = ?,
                    role = ?,
                    scele_token = ?,
                    scele_user_id = ?,
                    scele_base_url = ?,
                    last_login_at = ?
                WHERE id = ?
                """,
                (
                    full_name,
                    npm,
                    kd_org,
                    faculty,
                    study_program,
                    role,
                    scele_token,
                    scele_user_id,
                    scele_base_url,
                    now,
                    existing_user["id"],
                ),
            )
            saved_user = conn.execute(
                "SELECT * FROM users WHERE id = ? LIMIT 1",
                (existing_user["id"],),
            ).fetchone()
        else:
            user_id = str(uuid.uuid4())
            conn.execute(
                """
                INSERT INTO users (
                    id, username, full_name, npm, kd_org, faculty,
                    study_program, role, scele_token, scele_user_id,
                    scele_base_url, last_login_at, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    user_id,
                    target_username,
                    full_name,
                    npm,
                    kd_org,
                    faculty,
                    study_program,
                    role,
                    scele_token,
                    scele_user_id,
                    scele_base_url,
                    now,
                    now,
                ),
            )
            saved_user = conn.execute(
                "SELECT * FROM users WHERE id = ? LIMIT 1", (user_id,)
            ).fetchone()

        assert saved_user is not None
        session_token = secrets.token_hex(32)
        conn.execute(
            """
            INSERT INTO sessions (id, user_id, expires_at, created_at)
            VALUES (?, ?, ?, ?)
            """,
            (
                session_token,
                saved_user["id"],
                now + SSO_SESSION_TTL_MS,
                now,
            ),
        )

        if login_result is not None:
            upsert_scele_connection(
                conn,
                base_url=str(login_result["baseUrl"]),
                username=str(login_result["username"]),
                full_name=str(login_result["fullName"]),
                lms_user_id=login_result["userId"],
                token=str(login_result["token"]),
                auto_sync_interval_minutes=body.auto_sync_interval_minutes,
            )
        elif saved_user["scele_token"]:
            upsert_scele_connection(
                conn,
                base_url=str(
                    saved_user["scele_base_url"]
                    or body.base_url
                    or DEFAULT_SCELE_URL
                ),
                username=str(saved_user["username"]),
                full_name=str(saved_user["full_name"]),
                lms_user_id=saved_user["scele_user_id"],
                token=str(saved_user["scele_token"]),
                auto_sync_interval_minutes=body.auto_sync_interval_minutes,
            )
        else:
            stop_auto_sync_scheduler()
            conn.execute("DELETE FROM lms_connections")

    user_dto = _to_sso_user_dto(saved_user)

    if login_result is not None or saved_user["scele_token"]:
        reschedule_auto_sync(body.auto_sync_interval_minutes)
        sync = await sync_scele_now()
    else:
        sync = {
            "ok": False,
            "code": "SCELE_NOT_CONNECTED",
            "message": (
                "Login SSO UI berhasil, namun koneksi SCELE belum aktif. "
                "Hubungkan SCELE melalui halaman Integrasi LMS."
            ),
        }

    response = JSONResponse(
        content={
            "ok": True,
            "user": user_dto,
            "sync": sync,
        }
    )
    _set_session_cookie(response, session_token, app_origin)
    return response


@router.get("/sso/login")
async def sso_login(next: str | None = Query(default=None)) -> RedirectResponse:
    next_path = sanitize_next_path(next)
    callback_url = get_sso_config()["callbackUrl"]
    service_url = build_service_url(callback_url, next_path)
    return RedirectResponse(url=build_sso_login_url(service_url), status_code=302)


@router.get("/sso/callback")
async def sso_callback(
    ticket: str | None = Query(default=None),
    next: str | None = Query(default=None),
) -> RedirectResponse:
    ensure_auth_schema_ready()
    cleaned_ticket = ticket.strip() if ticket else ""
    next_path = sanitize_next_path(next)
    config = get_sso_config()
    app_origin = config["appOrigin"]
    callback_url = config["callbackUrl"]

    if not cleaned_ticket:
        return RedirectResponse(
            url=_append_error_redirect(app_origin, next_path, "missing_ticket"),
            status_code=302,
        )

    service_url = build_service_url(callback_url, next_path)

    try:
        validation = await validate_cas_ticket(cleaned_ticket, service_url)
    except Exception:
        return RedirectResponse(
            url=_append_error_redirect(
                app_origin, next_path, "cas_unreachable"
            ),
            status_code=302,
        )

    if not validation.get("ok"):
        return RedirectResponse(
            url=_append_error_redirect(
                app_origin, next_path, "validation_failed"
            ),
            status_code=302,
        )

    now = int(time.time() * 1000)
    cas_username = str(validation["user"])
    org_info = resolve_ui_org(validation.get("kdOrg"))

    with db_session() as conn:
        existing_user = _find_user_by_username_insensitive(conn, cas_username)
        full_name = (
            validation.get("nama")
            or (existing_user["full_name"] if existing_user else None)
            or cas_username
        )
        npm = validation.get("npm") or (
            existing_user["npm"] if existing_user else None
        )
        kd_org = validation.get("kdOrg") or (
            existing_user["kd_org"] if existing_user else None
        )
        faculty = (
            validation.get("faculty")
            or org_info.get("faculty")
            or (existing_user["faculty"] if existing_user else None)
        )
        study_program = (
            validation.get("studyProgram")
            or org_info.get("studyProgram")
            or (existing_user["study_program"] if existing_user else None)
        )
        role = (
            validation.get("role")
            or (existing_user["role"] if existing_user else None)
            or "mahasiswa"
        )

        if existing_user is not None:
            conn.execute(
                """
                UPDATE users
                SET full_name = ?,
                    npm = ?,
                    kd_org = ?,
                    faculty = ?,
                    study_program = ?,
                    role = ?,
                    last_login_at = ?
                WHERE id = ?
                """,
                (
                    full_name,
                    npm,
                    kd_org,
                    faculty,
                    study_program,
                    role,
                    now,
                    existing_user["id"],
                ),
            )
            saved_user = conn.execute(
                "SELECT * FROM users WHERE id = ? LIMIT 1",
                (existing_user["id"],),
            ).fetchone()
        else:
            user_id = str(uuid.uuid4())
            conn.execute(
                """
                INSERT INTO users (
                    id, username, full_name, npm, kd_org, faculty,
                    study_program, role, last_login_at, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    user_id,
                    cas_username,
                    full_name,
                    npm,
                    kd_org,
                    faculty,
                    study_program,
                    role,
                    now,
                    now,
                ),
            )
            saved_user = conn.execute(
                "SELECT * FROM users WHERE id = ? LIMIT 1", (user_id,)
            ).fetchone()

        assert saved_user is not None
        scele_token = saved_user["scele_token"]
        scele_user_id = saved_user["scele_user_id"]
        scele_base_url = saved_user["scele_base_url"]

        if not scele_token:
            matching_conn = conn.execute(
                "SELECT * FROM lms_connections WHERE LOWER(username) = LOWER(?) LIMIT 1",
                (saved_user["username"],),
            ).fetchone()
            if matching_conn is not None and matching_conn["token"]:
                scele_token = matching_conn["token"]
                scele_user_id = scele_user_id or matching_conn["lms_user_id"]
                scele_base_url = scele_base_url or matching_conn["base_url"]
                conn.execute(
                    """
                    UPDATE users
                    SET scele_token = ?, scele_user_id = ?, scele_base_url = ?
                    WHERE id = ?
                    """,
                    (
                        scele_token,
                        scele_user_id,
                        scele_base_url,
                        saved_user["id"],
                    ),
                )

        session_token = secrets.token_hex(32)
        conn.execute(
            """
            INSERT INTO sessions (id, user_id, expires_at, created_at)
            VALUES (?, ?, ?, ?)
            """,
            (
                session_token,
                saved_user["id"],
                now + SSO_SESSION_TTL_MS,
                now,
            ),
        )

        if scele_token:
            upsert_scele_connection(
                conn,
                base_url=str(scele_base_url or DEFAULT_SCELE_URL),
                username=str(saved_user["username"]),
                full_name=str(saved_user["full_name"]),
                lms_user_id=scele_user_id,
                token=str(scele_token),
                auto_sync_interval_minutes=30,
            )
        else:
            current_conn = conn.execute(
                "SELECT username FROM lms_connections LIMIT 1"
            ).fetchone()
            if (
                current_conn is not None
                and (current_conn["username"] or "").lower()
                != str(saved_user["username"]).lower()
            ):
                stop_auto_sync_scheduler()
                conn.execute("DELETE FROM lms_connections")

    if scele_token:
        reschedule_auto_sync(30)
        trigger_auto_sync_if_stale(0)

    redirect = RedirectResponse(
        url=_resolve_next_url(app_origin, next_path), status_code=302
    )
    _set_session_cookie(redirect, session_token, app_origin)
    return redirect


@router.get("/me")
async def get_auth_me(request: Request) -> Any:
    ensure_auth_schema_ready()
    cas_base_url = get_sso_config()["casBaseUrl"]
    session_token = request.cookies.get(SSO_SESSION_COOKIE_NAME)

    if not session_token:
        return {
            "authenticated": False,
            "user": None,
            "ssoLoginUrl": "/api/auth/sso/login",
            "casBaseUrl": cas_base_url,
        }

    now = int(time.time() * 1000)
    with db_session() as conn:
        row = conn.execute(
            """
            SELECT u.*
            FROM sessions s
            INNER JOIN users u ON s.user_id = u.id
            WHERE s.id = ? AND s.expires_at > ?
            LIMIT 1
            """,
            (session_token, now),
        ).fetchone()

        if row is None:
            conn.execute("DELETE FROM sessions WHERE id = ?", (session_token,))

    if row is None:
        response = JSONResponse(
            content={
                "authenticated": False,
                "user": None,
                "ssoLoginUrl": "/api/auth/sso/login",
                "casBaseUrl": cas_base_url,
            }
        )
        _clear_session_cookie(response)
        return response

    return {
        "authenticated": True,
        "user": _to_sso_user_dto(row),
        "ssoLoginUrl": "/api/auth/sso/login",
        "casBaseUrl": cas_base_url,
    }


@router.post("/logout")
@router.get("/logout")
async def logout(request: Request) -> JSONResponse:
    ensure_auth_schema_ready()
    app_origin = get_sso_config()["appOrigin"]
    session_token = request.cookies.get(SSO_SESSION_COOKIE_NAME)

    with db_session() as conn:
        deleted_owner_id: str | None = None
        if session_token:
            sess_row = conn.execute(
                "SELECT user_id FROM sessions WHERE id = ? LIMIT 1",
                (session_token,),
            ).fetchone()
            deleted_owner_id = str(sess_row["user_id"]) if sess_row else None
            conn.execute("DELETE FROM sessions WHERE id = ?", (session_token,))
        if deleted_owner_id != DEMO_USER_ID:
            stop_auto_sync_scheduler()
            conn.execute("DELETE FROM lms_connections")

    response = JSONResponse(
        content={
            "ok": True,
            "ssoLogoutUrl": build_sso_logout_url(app_origin),
        }
    )
    _clear_session_cookie(response)
    return response


@router.post("/scele/token")
async def connect_scele_token_alias(
    body: SceleTokenInput, request: Request
) -> Any:
    session_token = request.cookies.get(SSO_SESSION_COOKIE_NAME)
    return await connect_with_scele_token(body, session_token)


@router.delete("/scele/token")
async def disconnect_scele_token_alias(request: Request) -> dict[str, Any]:
    session_token = request.cookies.get(SSO_SESSION_COOKIE_NAME)
    return await disconnect_lms_connection(session_token)
