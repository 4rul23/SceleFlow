import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

const client = createClient({
  url: process.env.DATABASE_URL ?? "file:local.db",
});

export const db = drizzle(client, { schema });

const REQUIRED_USER_COLUMNS: ReadonlyArray<{ name: string; sqlType: string }> = [
  { name: "scele_token", sqlType: "TEXT" },
  { name: "scele_user_id", sqlType: "INTEGER" },
  { name: "scele_base_url", sqlType: "TEXT" },
];

let authSchemaReadyPromise: Promise<void> | null = null;

async function initializeAuthSchema(): Promise<void> {
  const usersTableInfo = await client.execute("PRAGMA table_info(users)");
  const existingCols = new Set(
    usersTableInfo.rows
      .map((row) => (typeof row.name === "string" ? row.name : null))
      .filter((name): name is string => name !== null)
  );

  if (existingCols.size === 0) {
    return;
  }

  for (const column of REQUIRED_USER_COLUMNS) {
    if (!existingCols.has(column.name)) {
      await client.execute(
        `ALTER TABLE users ADD COLUMN ${column.name} ${column.sqlType}`
      );
    }
  }

  const lmsTableInfo = await client.execute(
    "PRAGMA table_info(lms_connections)"
  );
  if (lmsTableInfo.rows.length === 0) {
    return;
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

export function ensureAuthSchemaReady(): Promise<void> {
  if (!authSchemaReadyPromise) {
    authSchemaReadyPromise = initializeAuthSchema().catch((err) => {
      authSchemaReadyPromise = null;
      throw err;
    });
  }
  return authSchemaReadyPromise;
}

void ensureAuthSchemaReady().catch((err) => {
  console.error("Failed to initialize auth schema:", err);
});
