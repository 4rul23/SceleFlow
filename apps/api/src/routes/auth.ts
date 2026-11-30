import crypto from "node:crypto";
import {
  sceleLoginSchema,
  type AuthLogoutResponse,
  type AuthMeResponse,
  type SsoUser,
} from "@ddp/shared";
import { zValidator } from "@hono/zod-validator";
import { and, eq, gt, sql } from "drizzle-orm";
import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import {
  authenticateSsoUiCredentials,
  buildServiceUrl,
  buildSsoLoginUrl,
  buildSsoLogoutUrl,
  getInitials,
  getSsoConfig,
  sanitizeNextPath,
  SSO_SESSION_COOKIE_NAME,
  SSO_SESSION_TTL_MS,
  validateCasTicket,
} from "../auth/sso-ui";
import { resolveUiOrg } from "../auth/ui-org-map";
import { db, ensureAuthSchemaReady } from "../db";
import { lmsConnections, sessions, users } from "../db/schema";
import { SceleAuthError, sceleAdapter } from "../lms/scele-adapter";
import {
  rescheduleAutoSync,
  stopAutoSyncScheduler,
  syncSceleNow,
  triggerAutoSyncIfStale,
} from "../lms/sync-service";

const SCELE_CONNECTION_ID = "scele-primary";
const DEFAULT_SCELE_URL = "https://scele.cs.ui.ac.id";

function appendErrorRedirect(
  appOrigin: string,
  nextPath: string,
  errorCode: string
): string {
  const url = new URL(nextPath, appOrigin);
  url.searchParams.set("sso_error", errorCode);
  return url.toString();
}

function toSsoUserDto(row: typeof users.$inferSelect): SsoUser {
  return {
    id: row.id,
    username: row.username,
    fullName: row.fullName,
    npm: row.npm,
    kdOrg: row.kdOrg,
    faculty: row.faculty,
    studyProgram: row.studyProgram,
    role: row.role,
    initials: getInitials(row.fullName, row.username),
    lastLoginAt: row.lastLoginAt,
  };
}

async function upsertSceleConnection(params: {
  baseUrl: string;
  username: string;
  fullName: string;
  lmsUserId: number | null;
  token: string;
  autoSyncIntervalMinutes: number;
}) {
  await db
    .insert(lmsConnections)
    .values({
      id: SCELE_CONNECTION_ID,
      provider: "moodle",
      baseUrl: params.baseUrl,
      username: params.username,
      fullName: params.fullName,
      lmsUserId: params.lmsUserId,
      token: params.token,
      autoSyncIntervalMinutes: params.autoSyncIntervalMinutes,
      activeSemesterLabel: null,
      lastSyncedAt: null,
      lastError: null,
      status: "connected",
    })
    .onConflictDoUpdate({
      target: lmsConnections.id,
      set: {
        provider: "moodle",
        baseUrl: params.baseUrl,
        username: params.username,
        fullName: params.fullName,
        lmsUserId: params.lmsUserId,
        token: params.token,
        autoSyncIntervalMinutes: params.autoSyncIntervalMinutes,
        lastError: null,
        status: "connected",
      },
    });
}

async function findUserByUsernameInsensitive(username: string) {
  const [user] = await db
    .select()
    .from(users)
    .where(sql`LOWER(${users.username}) = LOWER(${username})`)
    .limit(1);
  return user;
}

export const authRoute = new Hono()
  .post("/login", zValidator("json", sceleLoginSchema), async (c) => {
    await ensureAuthSchemaReady();
    const body = c.req.valid("json");
    const { appOrigin, callbackUrl } = getSsoConfig();

    const [casSettled, sceleSettled] = await Promise.allSettled([
      authenticateSsoUiCredentials(
        body.username,
        body.password,
        buildServiceUrl(callbackUrl, "/")
      ),
      sceleAdapter.login({
        baseUrl: body.baseUrl,
        username: body.username,
        password: body.password,
      }),
    ]);

    const casResult =
      casSettled.status === "fulfilled" ? casSettled.value : null;
    const loginResult =
      sceleSettled.status === "fulfilled" ? sceleSettled.value : null;
    const sceleError =
      sceleSettled.status === "rejected" ? sceleSettled.reason : null;

    if (!loginResult && casResult?.ok !== true) {
      const isAuthError =
        sceleError instanceof SceleAuthError || casResult?.ok === false;
      const statusCode = isAuthError ? 401 : 502;
      const code =
        sceleError instanceof SceleAuthError
          ? sceleError.code
          : casResult?.ok === false
            ? casResult.code
            : "SCELE_LOGIN_FAILED";
      const message =
        sceleError instanceof SceleAuthError
          ? sceleError.message
          : casResult?.ok === false
            ? casResult.message
            : sceleError instanceof Error
              ? sceleError.message
              : "Gagal masuk dengan akun UI.";

      return c.json({ ok: false, code, message }, statusCode);
    }

    const now = Date.now();
    const targetUsername =
      casResult?.ok === true ? casResult.user : loginResult!.username;
    const existingUser = await findUserByUsernameInsensitive(targetUsername);

    const casOrgInfo =
      casResult?.ok === true ? resolveUiOrg(casResult.kdOrg) : null;

    const fullName =
      casResult?.ok === true
        ? casResult.nama ||
          loginResult?.cleanFullName ||
          loginResult?.fullName ||
          existingUser?.fullName ||
          casResult.user
        : loginResult!.cleanFullName ||
          loginResult!.fullName ||
          existingUser?.fullName ||
          loginResult!.username;

    const npm =
      casResult?.ok === true
        ? (casResult.npm ?? loginResult?.npm ?? existingUser?.npm ?? null)
        : (loginResult!.npm ?? existingUser?.npm ?? null);

    const kdOrg =
      casResult?.ok === true
        ? (casResult.kdOrg ?? existingUser?.kdOrg ?? null)
        : (existingUser?.kdOrg ?? null);

    const faculty =
      casResult?.ok === true
        ? (casResult.faculty ??
          casOrgInfo?.faculty ??
          existingUser?.faculty ??
          null)
        : (existingUser?.faculty ?? "Fakultas Ilmu Komputer");

    const studyProgram =
      casResult?.ok === true
        ? (casResult.studyProgram ??
          casOrgInfo?.studyProgram ??
          existingUser?.studyProgram ??
          null)
        : (existingUser?.studyProgram ?? null);

    const role =
      casResult?.ok === true
        ? casResult.role || existingUser?.role || "mahasiswa"
        : existingUser?.role || "mahasiswa";

    const sceleToken = loginResult
      ? loginResult.token
      : (existingUser?.sceleToken ?? null);
    const sceleUserId = loginResult
      ? loginResult.userId
      : (existingUser?.sceleUserId ?? null);
    const sceleBaseUrl = loginResult
      ? loginResult.baseUrl
      : (existingUser?.sceleBaseUrl ?? null);

    const [savedUser] = existingUser
      ? await db
          .update(users)
          .set({
            fullName,
            npm,
            kdOrg,
            faculty,
            studyProgram,
            role,
            sceleToken,
            sceleUserId,
            sceleBaseUrl,
            lastLoginAt: now,
          })
          .where(eq(users.id, existingUser.id))
          .returning()
      : await db
          .insert(users)
          .values({
            id: crypto.randomUUID(),
            username: targetUsername,
            fullName,
            npm,
            kdOrg,
            faculty,
            studyProgram,
            role,
            sceleToken,
            sceleUserId,
            sceleBaseUrl,
            lastLoginAt: now,
            createdAt: now,
          })
          .returning();

    const sessionToken = crypto.randomBytes(32).toString("hex");
    await db.insert(sessions).values({
      id: sessionToken,
      userId: savedUser.id,
      expiresAt: now + SSO_SESSION_TTL_MS,
      createdAt: now,
    });

    setCookie(c, SSO_SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      sameSite: "Lax",
      path: "/",
      maxAge: Math.floor(SSO_SESSION_TTL_MS / 1000),
      secure: appOrigin.startsWith("https://"),
    });

    if (loginResult) {
      await upsertSceleConnection({
        baseUrl: loginResult.baseUrl,
        username: loginResult.username,
        fullName: loginResult.fullName,
        lmsUserId: loginResult.userId,
        token: loginResult.token,
        autoSyncIntervalMinutes: body.autoSyncIntervalMinutes,
      });

      rescheduleAutoSync(body.autoSyncIntervalMinutes);
      const sync = await syncSceleNow();

      return c.json({
        ok: true,
        user: toSsoUserDto(savedUser),
        sync,
      });
    }

    if (savedUser.sceleToken) {
      await upsertSceleConnection({
        baseUrl: savedUser.sceleBaseUrl ?? body.baseUrl ?? DEFAULT_SCELE_URL,
        username: savedUser.username,
        fullName: savedUser.fullName,
        lmsUserId: savedUser.sceleUserId,
        token: savedUser.sceleToken,
        autoSyncIntervalMinutes: body.autoSyncIntervalMinutes,
      });

      rescheduleAutoSync(body.autoSyncIntervalMinutes);
      const sync = await syncSceleNow();

      return c.json({
        ok: true,
        user: toSsoUserDto(savedUser),
        sync,
      });
    }

    stopAutoSyncScheduler();
    await db.delete(lmsConnections);

    return c.json({
      ok: true,
      user: toSsoUserDto(savedUser),
      sync: {
        ok: false,
        code: "SCELE_NOT_CONNECTED",
        message:
          "Login SSO UI berhasil, namun koneksi SCELE belum aktif. Hubungkan SCELE melalui halaman Integrasi LMS.",
      },
    });
  })
  .get("/sso/login", (c) => {
    const nextPath = sanitizeNextPath(c.req.query("next"));
    const { callbackUrl } = getSsoConfig();
    const serviceUrl = buildServiceUrl(callbackUrl, nextPath);
    return c.redirect(buildSsoLoginUrl(serviceUrl), 302);
  })
  .get("/sso/callback", async (c) => {
    await ensureAuthSchemaReady();
    const ticket = c.req.query("ticket")?.trim();
    const nextPath = sanitizeNextPath(c.req.query("next"));
    const { appOrigin, callbackUrl } = getSsoConfig();

    if (!ticket) {
      return c.redirect(
        appendErrorRedirect(appOrigin, nextPath, "missing_ticket"),
        302
      );
    }

    const serviceUrl = buildServiceUrl(callbackUrl, nextPath);

    let validation;
    try {
      validation = await validateCasTicket(ticket, serviceUrl);
    } catch (error) {
      console.error("SSO UI CAS validation error:", error);
      return c.redirect(
        appendErrorRedirect(appOrigin, nextPath, "cas_unreachable"),
        302
      );
    }

    if (!validation.ok) {
      return c.redirect(
        appendErrorRedirect(appOrigin, nextPath, "validation_failed"),
        302
      );
    }

    const now = Date.now();
    const existingUser = await findUserByUsernameInsensitive(validation.user);
    const orgInfo = resolveUiOrg(validation.kdOrg);
    const fullName =
      validation.nama || existingUser?.fullName || validation.user;
    const npm = validation.npm ?? existingUser?.npm ?? null;
    const kdOrg = validation.kdOrg ?? existingUser?.kdOrg ?? null;
    const faculty =
      validation.faculty ?? orgInfo.faculty ?? existingUser?.faculty ?? null;
    const studyProgram =
      validation.studyProgram ??
      orgInfo.studyProgram ??
      existingUser?.studyProgram ??
      null;
    const role = validation.role || existingUser?.role || "mahasiswa";

    let [savedUser] = existingUser
      ? await db
          .update(users)
          .set({
            fullName,
            npm,
            kdOrg,
            faculty,
            studyProgram,
            role,
            lastLoginAt: now,
          })
          .where(eq(users.id, existingUser.id))
          .returning()
      : await db
          .insert(users)
          .values({
            id: crypto.randomUUID(),
            username: validation.user,
            fullName,
            npm,
            kdOrg,
            faculty,
            studyProgram,
            role,
            lastLoginAt: now,
            createdAt: now,
          })
          .returning();

    let sceleToken = savedUser.sceleToken;
    let sceleUserId = savedUser.sceleUserId;
    let sceleBaseUrl = savedUser.sceleBaseUrl;

    if (!sceleToken) {
      const [matchingConn] = await db
        .select()
        .from(lmsConnections)
        .where(
          sql`LOWER(${lmsConnections.username}) = LOWER(${savedUser.username})`
        )
        .limit(1);

      if (matchingConn?.token) {
        sceleToken = matchingConn.token;
        sceleUserId = sceleUserId ?? matchingConn.lmsUserId;
        sceleBaseUrl = sceleBaseUrl ?? matchingConn.baseUrl;
        [savedUser] = await db
          .update(users)
          .set({
            sceleToken,
            sceleUserId,
            sceleBaseUrl,
          })
          .where(eq(users.id, savedUser.id))
          .returning();
      }
    }

    const sessionToken = crypto.randomBytes(32).toString("hex");
    await db.insert(sessions).values({
      id: sessionToken,
      userId: savedUser.id,
      expiresAt: now + SSO_SESSION_TTL_MS,
      createdAt: now,
    });

    setCookie(c, SSO_SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      sameSite: "Lax",
      path: "/",
      maxAge: Math.floor(SSO_SESSION_TTL_MS / 1000),
      secure: appOrigin.startsWith("https://"),
    });

    if (sceleToken) {
      await upsertSceleConnection({
        baseUrl: sceleBaseUrl ?? DEFAULT_SCELE_URL,
        username: savedUser.username,
        fullName: savedUser.fullName,
        lmsUserId: sceleUserId,
        token: sceleToken,
        autoSyncIntervalMinutes: 30,
      });
      rescheduleAutoSync(30);
      triggerAutoSyncIfStale(0);
    } else {
      const [currentConn] = await db.select().from(lmsConnections).limit(1);
      if (
        currentConn &&
        currentConn.username?.toLowerCase() !== savedUser.username.toLowerCase()
      ) {
        stopAutoSyncScheduler();
        await db.delete(lmsConnections);
      }
    }

    return c.redirect(new URL(nextPath, appOrigin).toString(), 302);
  })
  .get("/me", async (c) => {
    await ensureAuthSchemaReady();
    const { casBaseUrl } = getSsoConfig();
    const sessionToken = getCookie(c, SSO_SESSION_COOKIE_NAME);

    if (!sessionToken) {
      const payload: AuthMeResponse = {
        authenticated: false,
        user: null,
        ssoLoginUrl: "/api/auth/sso/login",
        casBaseUrl,
      };
      return c.json(payload);
    }

    const now = Date.now();
    const [row] = await db
      .select({
        sessionId: sessions.id,
        expiresAt: sessions.expiresAt,
        user: users,
      })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(and(eq(sessions.id, sessionToken), gt(sessions.expiresAt, now)))
      .limit(1);

    if (!row) {
      await db.delete(sessions).where(eq(sessions.id, sessionToken));
      deleteCookie(c, SSO_SESSION_COOKIE_NAME, { path: "/" });
      const payload: AuthMeResponse = {
        authenticated: false,
        user: null,
        ssoLoginUrl: "/api/auth/sso/login",
        casBaseUrl,
      };
      return c.json(payload);
    }

    const payload: AuthMeResponse = {
      authenticated: true,
      user: toSsoUserDto(row.user),
      ssoLoginUrl: "/api/auth/sso/login",
      casBaseUrl,
    };
    return c.json(payload);
  })
  .post("/logout", async (c) => {
    await ensureAuthSchemaReady();
    const { appOrigin } = getSsoConfig();
    const sessionToken = getCookie(c, SSO_SESSION_COOKIE_NAME);

    if (sessionToken) {
      await db.delete(sessions).where(eq(sessions.id, sessionToken));
    }

    stopAutoSyncScheduler();
    await db.delete(lmsConnections);

    deleteCookie(c, SSO_SESSION_COOKIE_NAME, { path: "/" });

    const payload: AuthLogoutResponse = {
      ok: true,
      ssoLogoutUrl: buildSsoLogoutUrl(appOrigin),
    };
    return c.json(payload);
  });
