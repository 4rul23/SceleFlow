"""SQLite database connection, path resolution, and schema initialization."""

from __future__ import annotations

import os
import sqlite3
import threading
from contextlib import contextmanager
from pathlib import Path
from typing import Iterator
from urllib.parse import unquote, urlparse

API_DIR = Path(__file__).resolve().parent.parent
DEFAULT_DB_PATH = API_DIR / "local.db"

_CREATE_TABLE_STATEMENTS: tuple[str, ...] = (
    """CREATE TABLE IF NOT EXISTS courses (
        id TEXT PRIMARY KEY NOT NULL,
        owner_id TEXT,
        code TEXT NOT NULL DEFAULT '',
        name TEXT NOT NULL,
        semester INTEGER NOT NULL DEFAULT 1,
        semester_label TEXT,
        is_current_semester INTEGER NOT NULL DEFAULT 1,
        is_excluded INTEGER NOT NULL DEFAULT 0,
        credits INTEGER NOT NULL,
        numeric_score REAL,
        letter_grade TEXT,
        grade_point REAL,
        source TEXT NOT NULL DEFAULT 'manual',
        lms_course_id TEXT,
        rubric_json TEXT,
        lms_grade_items_json TEXT,
        updated_at INTEGER NOT NULL
    )""",
    """CREATE TABLE IF NOT EXISTS assignments (
        id TEXT PRIMARY KEY NOT NULL,
        owner_id TEXT,
        course_id TEXT REFERENCES courses(id) ON DELETE SET NULL,
        course_name TEXT NOT NULL,
        title TEXT NOT NULL,
        due_at TEXT,
        status TEXT NOT NULL DEFAULT 'todo',
        source TEXT NOT NULL DEFAULT 'manual',
        lms_assignment_id TEXT,
        lms_grade_item_id TEXT,
        lms_url TEXT,
        score REAL,
        max_score REAL,
        updated_at INTEGER NOT NULL
    )""",
    """CREATE TABLE IF NOT EXISTS lms_connections (
        id TEXT PRIMARY KEY NOT NULL,
        provider TEXT NOT NULL,
        base_url TEXT NOT NULL,
        username TEXT,
        full_name TEXT,
        lms_user_id INTEGER,
        token TEXT,
        auto_sync_interval_minutes INTEGER NOT NULL DEFAULT 30,
        active_semester_label TEXT,
        last_synced_at INTEGER,
        last_error TEXT,
        status TEXT NOT NULL DEFAULT 'disconnected'
    )""",
    """CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY NOT NULL,
        username TEXT NOT NULL,
        full_name TEXT NOT NULL,
        npm TEXT,
        kd_org TEXT,
        faculty TEXT,
        study_program TEXT,
        role TEXT NOT NULL DEFAULT 'mahasiswa',
        scele_token TEXT,
        scele_user_id INTEGER,
        scele_base_url TEXT,
        last_login_at INTEGER NOT NULL,
        created_at INTEGER NOT NULL
    )""",
    "CREATE UNIQUE INDEX IF NOT EXISTS users_username_unique ON users (username)",
    """CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY NOT NULL,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at INTEGER NOT NULL,
        created_at INTEGER NOT NULL
    )""",
    """CREATE TABLE IF NOT EXISTS curriculum_plans (
        user_id TEXT NOT NULL,
        program_key TEXT NOT NULL,
        current_semester INTEGER,
        manual_completed_json TEXT NOT NULL DEFAULT '[]',
        planned_sodok_json TEXT NOT NULL DEFAULT '[]',
        deferred_compulsory_json TEXT NOT NULL DEFAULT '[]',
        updated_at INTEGER NOT NULL,
        PRIMARY KEY (user_id, program_key)
    )""",
)

_TABLE_COLUMN_MIGRATIONS: tuple[tuple[str, tuple[tuple[str, str], ...]], ...] = (
    (
        "courses",
        (
            ("owner_id", "TEXT"),
            ("code", "TEXT NOT NULL DEFAULT ''"),
            ("semester", "INTEGER NOT NULL DEFAULT 1"),
            ("semester_label", "TEXT"),
            ("is_current_semester", "INTEGER NOT NULL DEFAULT 1"),
            ("is_excluded", "INTEGER NOT NULL DEFAULT 0"),
            ("credits", "INTEGER NOT NULL DEFAULT 0"),
            ("numeric_score", "REAL"),
            ("letter_grade", "TEXT"),
            ("grade_point", "REAL"),
            ("source", "TEXT NOT NULL DEFAULT 'manual'"),
            ("lms_course_id", "TEXT"),
            ("rubric_json", "TEXT"),
            ("lms_grade_items_json", "TEXT"),
            ("updated_at", "INTEGER NOT NULL DEFAULT 0"),
        ),
    ),
    (
        "assignments",
        (
            ("owner_id", "TEXT"),
            ("course_id", "TEXT"),
            ("course_name", "TEXT NOT NULL DEFAULT ''"),
            ("title", "TEXT NOT NULL DEFAULT ''"),
            ("due_at", "TEXT"),
            ("status", "TEXT NOT NULL DEFAULT 'todo'"),
            ("source", "TEXT NOT NULL DEFAULT 'manual'"),
            ("lms_assignment_id", "TEXT"),
            ("lms_grade_item_id", "TEXT"),
            ("lms_url", "TEXT"),
            ("score", "REAL"),
            ("max_score", "REAL"),
            ("updated_at", "INTEGER NOT NULL DEFAULT 0"),
        ),
    ),
    (
        "lms_connections",
        (
            ("provider", "TEXT NOT NULL DEFAULT 'moodle'"),
            ("base_url", "TEXT NOT NULL DEFAULT 'https://scele.cs.ui.ac.id'"),
            ("username", "TEXT"),
            ("full_name", "TEXT"),
            ("lms_user_id", "INTEGER"),
            ("token", "TEXT"),
            ("auto_sync_interval_minutes", "INTEGER NOT NULL DEFAULT 30"),
            ("active_semester_label", "TEXT"),
            ("last_synced_at", "INTEGER"),
            ("last_error", "TEXT"),
            ("status", "TEXT NOT NULL DEFAULT 'disconnected'"),
        ),
    ),
    (
        "users",
        (
            ("npm", "TEXT"),
            ("kd_org", "TEXT"),
            ("faculty", "TEXT"),
            ("study_program", "TEXT"),
            ("role", "TEXT NOT NULL DEFAULT 'mahasiswa'"),
            ("scele_token", "TEXT"),
            ("scele_user_id", "INTEGER"),
            ("scele_base_url", "TEXT"),
            ("last_login_at", "INTEGER NOT NULL DEFAULT 0"),
            ("created_at", "INTEGER NOT NULL DEFAULT 0"),
        ),
    ),
    (
        "sessions",
        (
            ("user_id", "TEXT NOT NULL DEFAULT ''"),
            ("expires_at", "INTEGER NOT NULL DEFAULT 0"),
            ("created_at", "INTEGER NOT NULL DEFAULT 0"),
        ),
    ),
    (
        "curriculum_plans",
        (
            ("current_semester", "INTEGER"),
            ("manual_completed_json", "TEXT NOT NULL DEFAULT '[]'"),
            ("planned_sodok_json", "TEXT NOT NULL DEFAULT '[]'"),
            ("deferred_compulsory_json", "TEXT NOT NULL DEFAULT '[]'"),
            ("updated_at", "INTEGER NOT NULL DEFAULT 0"),
        ),
    ),
)

_BACKFILL_USERS_SQL = """
UPDATE users
SET
  scele_token = (
    SELECT lc.token
    FROM lms_connections lc
    WHERE LOWER(lc.username) = LOWER(users.username)
      AND lc.token IS NOT NULL
    LIMIT 1
  ),
  scele_user_id = COALESCE(
    scele_user_id,
    (
      SELECT lc.lms_user_id
      FROM lms_connections lc
      WHERE LOWER(lc.username) = LOWER(users.username)
        AND lc.token IS NOT NULL
      LIMIT 1
    )
  ),
  scele_base_url = COALESCE(
    scele_base_url,
    (
      SELECT lc.base_url
      FROM lms_connections lc
      WHERE LOWER(lc.username) = LOWER(users.username)
        AND lc.token IS NOT NULL
      LIMIT 1
    )
  )
WHERE scele_token IS NULL
  AND EXISTS (
    SELECT 1
    FROM lms_connections lc
    WHERE LOWER(lc.username) = LOWER(users.username)
      AND lc.token IS NOT NULL
  )
"""

_schema_lock = threading.Lock()
_initialized_db_paths: set[str] = set()


def resolve_database_path(database_url: str | None = None) -> Path:
    """Resolve SQLite file path from DATABASE_URL or default apps/api/local.db."""
    raw = (
        database_url if database_url is not None else os.environ.get("DATABASE_URL")
    )
    cleaned = raw.strip() if raw else ""
    if not cleaned:
        return DEFAULT_DB_PATH.resolve()

    if cleaned.startswith("file://"):
        parsed = urlparse(cleaned)
        path_part = unquote(parsed.path or "")
        if parsed.netloc and parsed.netloc.lower() != "localhost":
            combined = f"{parsed.netloc}{path_part}"
            return Path(combined).expanduser().resolve()
        # Handle Windows drive letter URLs like file:///C:/path/to/db
        if (
            len(path_part) >= 3
            and path_part[0] == "/"
            and path_part[1].isalpha()
            and path_part[2] == ":"
        ):
            path_part = path_part[1:]
        return Path(path_part).expanduser().resolve()

    if cleaned.startswith("file:"):
        path_part = unquote(cleaned[len("file:") :])
        return Path(path_part).expanduser().resolve()

    return Path(cleaned).expanduser().resolve()


def get_connection() -> sqlite3.Connection:
    """Open a configured SQLite connection for the resolved database path."""
    db_path = resolve_database_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(
        str(db_path),
        timeout=15.0,
        check_same_thread=False,
    )
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA busy_timeout = 15000")
    return conn


@contextmanager
def db_session() -> Iterator[sqlite3.Connection]:
    """Context manager yielding a SQLite connection with commit/rollback/close."""
    conn = get_connection()
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def _ensure_table_columns(
    conn: sqlite3.Connection,
    table: str,
    columns: tuple[tuple[str, str], ...],
) -> None:
    rows = conn.execute(f"PRAGMA table_info({table})").fetchall()
    existing_cols = {
        row["name"] for row in rows if isinstance(row["name"], str)
    }
    for col_name, sql_def in columns:
        if col_name not in existing_cols:
            conn.execute(f"ALTER TABLE {table} ADD COLUMN {col_name} {sql_def}")
            existing_cols.add(col_name)


def _initialize_db_schema() -> None:
    with db_session() as conn:
        for statement in _CREATE_TABLE_STATEMENTS:
            conn.execute(statement)
        for table, columns in _TABLE_COLUMN_MIGRATIONS:
            _ensure_table_columns(conn, table, columns)
        conn.execute(_BACKFILL_USERS_SQL)


def ensure_db_schema_ready() -> None:
    """Ensure SQLite schema and column migrations exist for the active DB path."""
    db_key = str(resolve_database_path())
    if db_key in _initialized_db_paths:
        return
    with _schema_lock:
        if db_key in _initialized_db_paths:
            return
        _initialize_db_schema()
        _initialized_db_paths.add(db_key)


ensure_auth_schema_ready = ensure_db_schema_ready


def reset_schema_cache() -> None:
    """Clear the cached schema-ready set (useful for tests switching DB paths)."""
    with _schema_lock:
        _initialized_db_paths.clear()
