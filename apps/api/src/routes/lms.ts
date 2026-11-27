import {
  lmsSettingsSchema,
  sceleLoginSchema,
  sceleTokenSchema,
  type LmsStatusResponse,
  type SupportedLmsProviderInfo,
} from "@ddp/shared";
import { zValidator } from "@hono/zod-validator";
import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { db } from "../db";
import { lmsConnections } from "../db/schema";
import {
  SceleAuthError,
  sceleAdapter,
  type SceleLoginResult,
} from "../lms/scele-adapter";
import {
  rescheduleAutoSync,
  stopAutoSyncScheduler,
  syncSceleNow,
} from "../lms/sync-service";

const SCELE_CONNECTION_ID = "scele-primary";
const DEFAULT_SCELE_URL = "https://scele.cs.ui.ac.id";

const SUPPORTED_PROVIDERS: SupportedLmsProviderInfo[] = [
  {
    id: "moodle",
    label: "SCELE Fasilkom UI (Moodle Web Services)",
    description:
      "Integrasi langsung dengan SCELE (scele.cs.ui.ac.id) menggunakan Moodle Mobile Web Services.",
  },
  {
    id: "canvas",
    label: "Canvas LMS",
    description:
      "Mengambil daftar tugas, tenggat waktu, dan nilai lewat Canvas REST API.",
  },
  {
    id: "google_classroom",
    label: "Google Classroom",
    description:
      "Integrasi tugas dan penilaian menggunakan OAuth Google Classroom API.",
  },
  {
    id: "custom",
    label: "Portal Kampus / SIAKAD Custom",
    description:
      "Adapter khusus atau integrasi sesi browser untuk portal kampus tanpa API publik.",
  },
];

function buildLmsStatus(
  connection: typeof lmsConnections.$inferSelect | undefined
): LmsStatusResponse {
  const isConnected =
    connection?.status === "connected" && Boolean(connection.token);
  const status = connection?.status ?? "disconnected";

  let note =
    "Hubungkan akun SCELE Fasilkom UI untuk menyinkronkan mata kuliah semester aktif, tenggat tugas, status pengumpulan, dan nilai secara otomatis.";

  if (isConnected) {
    const intervalText =
      connection.autoSyncIntervalMinutes > 0
        ? `Auto-sync aktif setiap ${connection.autoSyncIntervalMinutes} menit.`
        : "Mode sinkronisasi manual aktif.";
    note = `Terhubung ke SCELE sebagai ${connection.fullName ?? connection.username ?? "Mahasiswa"}. ${intervalText}`;
  } else if (status === "error" && connection?.lastError) {
    note = `Koneksi SCELE bermasalah: ${connection.lastError}`;
  }

  return {
    connected: isConnected,
    provider: connection?.provider ?? null,
    baseUrl: connection?.baseUrl ?? null,
    username: connection?.username ?? null,
    fullName: connection?.fullName ?? null,
    activeSemesterLabel: connection?.activeSemesterLabel ?? null,
    autoSyncIntervalMinutes: connection?.autoSyncIntervalMinutes ?? 30,
    status,
    lastSyncedAt: connection?.lastSyncedAt ?? null,
    lastError: connection?.lastError ?? null,
    supportedProviders: SUPPORTED_PROVIDERS,
    note,
  };
}

async function persistSceleConnectionAndSync(
  loginResult: SceleLoginResult,
  autoSyncIntervalMinutes: number
) {
  await db
    .insert(lmsConnections)
    .values({
      id: SCELE_CONNECTION_ID,
      provider: "moodle",
      baseUrl: loginResult.baseUrl,
      username: loginResult.username,
      fullName: loginResult.fullName,
      lmsUserId: loginResult.userId,
      token: loginResult.token,
      autoSyncIntervalMinutes,
      activeSemesterLabel: null,
      lastSyncedAt: null,
      lastError: null,
      status: "connected",
    })
    .onConflictDoUpdate({
      target: lmsConnections.id,
      set: {
        provider: "moodle",
        baseUrl: loginResult.baseUrl,
        username: loginResult.username,
        fullName: loginResult.fullName,
        lmsUserId: loginResult.userId,
        token: loginResult.token,
        autoSyncIntervalMinutes,
        lastError: null,
        status: "connected",
      },
    });

  rescheduleAutoSync(autoSyncIntervalMinutes);
  const sync = await syncSceleNow();

  const [updated] = await db
    .select()
    .from(lmsConnections)
    .where(eq(lmsConnections.id, SCELE_CONNECTION_ID))
    .limit(1);

  return {
    ok: true as const,
    status: buildLmsStatus(updated),
    sync,
  };
}

export const lmsRoute = new Hono()
  .get("/status", async (c) => {
    const [connection] = await db.select().from(lmsConnections).limit(1);
    return c.json(buildLmsStatus(connection));
  })
  .post("/scele/login", zValidator("json", sceleLoginSchema), async (c) => {
    const body = c.req.valid("json");

    let loginResult: SceleLoginResult;
    try {
      loginResult = await sceleAdapter.login({
        baseUrl: body.baseUrl,
        username: body.username,
        password: body.password,
      });
    } catch (err) {
      const statusCode = err instanceof SceleAuthError ? 401 : 502;
      return c.json(
        {
          ok: false,
          code: err instanceof SceleAuthError ? err.code : "SCELE_LOGIN_FAILED",
          message:
            err instanceof Error
              ? err.message
              : "Gagal masuk ke akun SCELE.",
        },
        statusCode
      );
    }

    const result = await persistSceleConnectionAndSync(
      loginResult,
      body.autoSyncIntervalMinutes
    );
    return c.json(result);
  })
  .post("/scele/token", zValidator("json", sceleTokenSchema), async (c) => {
    const body = c.req.valid("json");

    let loginResult: SceleLoginResult;
    try {
      loginResult = await sceleAdapter.loginWithToken({
        baseUrl: body.baseUrl,
        token: body.token,
      });
    } catch (err) {
      const statusCode = err instanceof SceleAuthError ? 401 : 502;
      return c.json(
        {
          ok: false,
          code: err instanceof SceleAuthError ? err.code : "SCELE_LOGIN_FAILED",
          message:
            err instanceof Error
              ? err.message
              : "Gagal memverifikasi token SCELE.",
        },
        statusCode
      );
    }

    const result = await persistSceleConnectionAndSync(
      loginResult,
      body.autoSyncIntervalMinutes
    );
    return c.json(result);
  })
  .post("/sync", async (c) => {
    const [connection] = await db
      .select()
      .from(lmsConnections)
      .where(eq(lmsConnections.provider, "moodle"))
      .limit(1);

    if (!connection || !connection.token || connection.status === "disconnected") {
      return c.json(
        {
          ok: false,
          code: "LMS_NOT_CONNECTED",
          message:
            "Hubungkan akun SCELE terlebih dahulu di halaman Integrasi LMS.",
        },
        400
      );
    }

    const sync = await syncSceleNow();
    if (!sync.ok) {
      const httpStatus = sync.code === "LMS_NOT_CONNECTED" ? 400 : 502;
      return c.json(sync, httpStatus);
    }

    return c.json(sync);
  })
  .patch("/settings", zValidator("json", lmsSettingsSchema), async (c) => {
    const body = c.req.valid("json");
    const [existing] = await db
      .select()
      .from(lmsConnections)
      .where(eq(lmsConnections.provider, "moodle"))
      .limit(1);

    if (existing) {
      await db
        .update(lmsConnections)
        .set({ autoSyncIntervalMinutes: body.autoSyncIntervalMinutes })
        .where(eq(lmsConnections.id, existing.id));

      if (existing.status === "connected" && existing.token) {
        rescheduleAutoSync(body.autoSyncIntervalMinutes);
      }
    } else {
      await db.insert(lmsConnections).values({
        id: SCELE_CONNECTION_ID,
        provider: "moodle",
        baseUrl: DEFAULT_SCELE_URL,
        autoSyncIntervalMinutes: body.autoSyncIntervalMinutes,
        status: "disconnected",
      });
    }

    const [updated] = await db.select().from(lmsConnections).limit(1);
    return c.json({
      ok: true,
      status: buildLmsStatus(updated),
    });
  })
  .post("/disconnect", async (c) => {
    stopAutoSyncScheduler();
    await db.delete(lmsConnections);
    return c.json({
      ok: true,
      status: buildLmsStatus(undefined),
    });
  });
