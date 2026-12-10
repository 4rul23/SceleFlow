"""FastAPI application entrypoint for SceleFlow API."""

from __future__ import annotations

import logging
import os
import time
from contextlib import asynccontextmanager
from typing import Any, AsyncIterator

from fastapi import FastAPI, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.db import ensure_db_schema_ready
from app.routers import (
    assignments_router,
    auth_router,
    courses_router,
    curriculum_router,
    lms_router,
)
from app.services.sync_service import (
    start_auto_sync_scheduler,
    stop_auto_sync_scheduler,
)

# Load repo-root .env (see .env.example) without overriding real env vars.
try:
    from dotenv import find_dotenv, load_dotenv

    load_dotenv(find_dotenv(usecwd=False) or None, override=False)
except ImportError:  # pragma: no cover - dotenv is a declared dependency
    pass

logger = logging.getLogger(__name__)


def _resolve_cors_origins() -> list[str]:
    origins: list[str] = []
    for env_key in ("CORS_ORIGIN", "WEB_URL", "APP_ORIGIN"):
        raw = os.environ.get(env_key, "").strip()
        if raw:
            for item in raw.split(","):
                cleaned = item.strip().rstrip("/")
                if cleaned and cleaned not in origins:
                    origins.append(cleaned)

    for default_origin in (
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ):
        if default_origin not in origins:
            origins.append(default_origin)
    return origins


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    """Initialize SQLite schema and manage the SCELE auto-sync scheduler."""
    ensure_db_schema_ready()
    await start_auto_sync_scheduler()
    try:
        yield
    finally:
        stop_auto_sync_scheduler()


app = FastAPI(
    title="Sceleflow API",
    version="0.1.0",
    redirect_slashes=False,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=_resolve_cors_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def ensure_schema_middleware(request: Request, call_next: Any) -> Any:
    """Ensure SQLite schema is initialized before serving API requests."""
    if request.url.path.startswith("/api"):
        ensure_db_schema_ready()
    return await call_next(request)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(
    _request: Request, exc: RequestValidationError
) -> JSONResponse:
    """Return HTTP 400 with `{ error }` shape matching frontend expectations."""
    errors = jsonable_encoder(exc.errors())
    first_message = "Input tidak valid"
    if errors:
        first = errors[0]
        msg = first.get("msg")
        if isinstance(msg, str) and msg:
            first_message = msg
    return JSONResponse(
        status_code=400,
        content={"error": first_message, "details": errors},
    )


@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(
    _request: Request, exc: StarletteHTTPException
) -> JSONResponse:
    """Normalize HTTP errors (including 404) into `{ error }` JSON responses."""
    if exc.status_code == 404 and exc.detail == "Not Found":
        return JSONResponse(
            status_code=404,
            content={"error": "Endpoint tidak ditemukan"},
        )
    if isinstance(exc.detail, dict):
        return JSONResponse(status_code=exc.status_code, content=exc.detail)
    return JSONResponse(
        status_code=exc.status_code,
        content={"error": str(exc.detail or "Terjadi kesalahan")},
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(
    _request: Request, exc: Exception
) -> JSONResponse:
    """Log unhandled exceptions and return HTTP 500 JSON `{ error }`."""
    logger.exception("Unhandled API error: %s", exc)
    return JSONResponse(
        status_code=500,
        content={"error": str(exc) or "Terjadi kesalahan pada server"},
    )


@app.get("/api/health")
async def health() -> dict[str, Any]:
    return {
        "ok": True,
        "service": "api",
        "runtime": "python-fastapi",
        "timestamp": int(time.time() * 1000),
    }


app.include_router(auth_router)
app.include_router(courses_router)
app.include_router(curriculum_router)
app.include_router(assignments_router)
app.include_router(lms_router)
