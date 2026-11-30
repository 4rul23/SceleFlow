import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

const defaultDbPath = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../local.db"
);
const databaseUrl =
  process.env.DATABASE_URL?.trim() || pathToFileURL(defaultDbPath).href;

const client = createClient({
  url: databaseUrl,
});

export const db = drizzle(client, { schema });

interface ColumnMigration {
  name: string;
  sqlDef: string;
}

const CREATE_TABLE_STATEMENTS: ReadonlyArray<string> = [
  `CREATE TABLE IF NOT EXISTS courses (
    id TEXT PRIMARY KEY NOT NULL,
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
  )`,
  `CREATE TABLE IF NOT EXISTS assignments (
    id TEXT PRIMARY KEY NOT NULL,
    course_id TEXT REFERENCES courses(id) ON DELETE SET NULL,
    course_name TEXT NOT NULL,
    title TEXT NOT NULL,
    due_at TEXT,
    status TEXT NOT NULL DEFAULT 'todo',
    source TEXT NOT NULL DEFAULT 'manual',
    lms_assignment_id TEXT,
    lms_url TEXT,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS lms_connections (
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
  )`,
  `CREATE TABLE IF NOT EXISTS users (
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
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS users_username_unique ON users (username)`,
  `CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY NOT NULL,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  )`,
];

const TABLE_COLUMN_MIGRATIONS: ReadonlyArray<{
  table: "courses" | "assignments" | "lms_connections" | "users" | "sessions";
  columns: ReadonlyArray<ColumnMigration>;
}> = [
  {
    table: "courses",
    columns: [
      { name: "code", sqlDef: "TEXT NOT NULL DEFAULT ''" },
      { name: "semester", sqlDef: "INTEGER NOT NULL DEFAULT 1" },
      { name: "semester_label", sqlDef: "TEXT" },
      { name: "is_current_semester", sqlDef: "INTEGER NOT NULL DEFAULT 1" },
      { name: "is_excluded", sqlDef: "INTEGER NOT NULL DEFAULT 0" },
      { name: "credits", sqlDef: "INTEGER NOT NULL DEFAULT 0" },
      { name: "numeric_score", sqlDef: "REAL" },
      { name: "letter_grade", sqlDef: "TEXT" },
      { name: "grade_point", sqlDef: "REAL" },
      { name: "source", sqlDef: "TEXT NOT NULL DEFAULT 'manual'" },
      { name: "lms_course_id", sqlDef: "TEXT" },
      { name: "rubric_json", sqlDef: "TEXT" },
      { name: "lms_grade_items_json", sqlDef: "TEXT" },
      { name: "updated_at", sqlDef: "INTEGER NOT NULL DEFAULT 0" },
    ],
  },
  {
    table: "assignments",
    columns: [
      { name: "course_id", sqlDef: "TEXT" },
      { name: "course_name", sqlDef: "TEXT NOT NULL DEFAULT ''" },
      { name: "title", sqlDef: "TEXT NOT NULL DEFAULT ''" },
      { name: "due_at", sqlDef: "TEXT" },
      { name: "status", sqlDef: "TEXT NOT NULL DEFAULT 'todo'" },
      { name: "source", sqlDef: "TEXT NOT NULL DEFAULT 'manual'" },
      { name: "lms_assignment_id", sqlDef: "TEXT" },
      { name: "lms_url", sqlDef: "TEXT" },
      { name: "updated_at", sqlDef: "INTEGER NOT NULL DEFAULT 0" },
    ],
  },
  {
    table: "lms_connections",
    columns: [
      { name: "provider", sqlDef: "TEXT NOT NULL DEFAULT 'moodle'" },
      {
        name: "base_url",
        sqlDef: "TEXT NOT NULL DEFAULT 'https://scele.cs.ui.ac.id'",
      },
      { name: "username", sqlDef: "TEXT" },
      { name: "full_name", sqlDef: "TEXT" },
      { name: "lms_user_id", sqlDef: "INTEGER" },
      { name: "token", sqlDef: "TEXT" },
      {
        name: "auto_sync_interval_minutes",
        sqlDef: "INTEGER NOT NULL DEFAULT 30",
      },
      { name: "active_semester_label", sqlDef: "TEXT" },
      { name: "last_synced_at", sqlDef: "INTEGER" },
      { name: "last_error", sqlDef: "TEXT" },
      { name: "status", sqlDef: "TEXT NOT NULL DEFAULT 'disconnected'" },
    ],
  },
  {
    table: "users",
    columns: [
      { name: "npm", sqlDef: "TEXT" },
      { name: "kd_org", sqlDef: "TEXT" },
      { name: "faculty", sqlDef: "TEXT" },
      { name: "study_program", sqlDef: "TEXT" },
      { name: "role", sqlDef: "TEXT NOT NULL DEFAULT 'mahasiswa'" },
      { name: "scele_token", sqlDef: "TEXT" },
      { name: "scele_user_id", sqlDef: "INTEGER" },
      { name: "scele_base_url", sqlDef: "TEXT" },
      { name: "last_login_at", sqlDef: "INTEGER NOT NULL DEFAULT 0" },
      { name: "created_at", sqlDef: "INTEGER NOT NULL DEFAULT 0" },
    ],
  },
  {
    table: "sessions",
    columns: [
      { name: "user_id", sqlDef: "TEXT NOT NULL DEFAULT ''" },
      { name: "expires_at", sqlDef: "INTEGER NOT NULL DEFAULT 0" },
      { name: "created_at", sqlDef: "INTEGER NOT NULL DEFAULT 0" },
    ],
  },
];

let dbSchemaReadyPromise: Promise<void> | null = null;

async function ensureTableColumns(
  table: "courses" | "assignments" | "lms_connections" | "users" | "sessions",
  columns: ReadonlyArray<ColumnMigration>
): Promise<void> {
  const tableInfo = await client.execute(`PRAGMA table_info(${table})`);
  const existingCols = new Set(
    tableInfo.rows
      .map((row) => (typeof row.name === "string" ? row.name : null))
      .filter((name): name is string => name !== null)
  );

  for (const column of columns) {
    if (!existingCols.has(column.name)) {
      await client.execute(
        `ALTER TABLE ${table} ADD COLUMN ${column.name} ${column.sqlDef}`
      );
      existingCols.add(column.name);
    }
  }
}

async function initializeDbSchema(): Promise<void> {
  for (const statement of CREATE_TABLE_STATEMENTS) {
    await client.execute(statement);
  }

  for (const migration of TABLE_COLUMN_MIGRATIONS) {
    await ensureTableColumns(migration.table, migration.columns);
  }

  await client.execute(`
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
  `);
}

export function ensureDbSchemaReady(): Promise<void> {
  if (!dbSchemaReadyPromise) {
    dbSchemaReadyPromise = initializeDbSchema().catch((err) => {
      dbSchemaReadyPromise = null;
      throw err;
    });
  }
  return dbSchemaReadyPromise;
}

export const ensureAuthSchemaReady = ensureDbSchemaReady;

void ensureDbSchemaReady().catch((err) => {
  console.error("Failed to initialize database schema:", err);
});
