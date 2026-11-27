import crypto from "node:crypto";
import {
  sceleLoginSchema,
  type AuthLogoutResponse,
  type AuthMeResponse,
  type SsoUser,
} from "@ddp/shared";
import { zValidator } from "@hono/zod-validator";
import { and, eq, gt } from "drizzle-orm";
import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import {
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
import { db } from "../db";
import { lmsConnections, sessions, users } from "../db/schema";
import { SceleAuthError, sceleAdapter } from "../lms/scele-adapter";
import {
  rescheduleAutoSync,
  stopAutoSyncScheduler,
  syncSceleNow,
  triggerAutoSyncIfStale,
} from "../lms/sync-service";

const SCELE_CONNECTION_ID = "scele-primary";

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

export const authRoute = new Hono()
  .post("/login", zValidator("json", sceleLoginSchema), async (c) => {
    const body = c.req.valid("json");
    const { appOrigin } = getSsoConfig();

    let loginResult;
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
              : "Gagal masuk dengan akun UI.",
        },
        statusCode
      );
    }

    const now = Date.now();
    const fullName = loginResult.fullName || loginResult.username;

    const [savedUser] = await db
      .insert(users)
      .values({
        id: crypto.randomUUID(),
        username: loginResult.username,
        fullName,
        npm: null,
        kdOrg: null,
        faculty: "Fakultas Ilmu Komputer",
        studyProgram: null,
        role: "mahasiswa",
        lastLoginAt: now,
        createdAt: now,
      })
      .onConflictDoUpdate({
        target: users.username,
        set: {
          fullName,
          lastLoginAt: now,
        },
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
        autoSyncIntervalMinutes: 30,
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
          autoSyncIntervalMinutes: 30,
          lastError: null,
          status: "connected",
        },
      });

    rescheduleAutoSync(30);
    const sync = await syncSceleNow();

    return c.json({
      ok: true,
      user: toSsoUserDto(savedUser),
      sync,
    });
  })
  .get("/sso/login", (c) => {
    const nextPath = sanitizeNextPath(c.req.query("next"));
    const { callbackUrl } = getSsoConfig();
    const serviceUrl = buildServiceUrl(callbackUrl, nextPath);
    return c.redirect(buildSsoLoginUrl(serviceUrl), 302);
  })
  .get("/sso/callback", async (c) => {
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
    const orgInfo = resolveUiOrg(validation.kdOrg);
    const fullName = validation.nama || validation.user;
    const faculty = validation.faculty ?? orgInfo.faculty;
    const studyProgram = validation.studyProgram ?? orgInfo.studyProgram;
    const role = validation.role || "mahasiswa";

    const [savedUser] = await db
      .insert(users)
      .values({
        id: crypto.randomUUID(),
        username: validation.user,
        fullName,
        npm: validation.npm,
        kdOrg: validation.kdOrg,
        faculty,
        studyProgram,
        role,
        lastLoginAt: now,
        createdAt: now,
      })
      .onConflictDoUpdate({
        target: users.username,
        set: {
          fullName,
          npm: validation.npm,
          kdOrg: validation.kdOrg,
          faculty,
          studyProgram,
          role,
          lastLoginAt: now,
        },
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

    triggerAutoSyncIfStale(0);

    return c.redirect(new URL(nextPath, appOrigin).toString(), 302);
  })
  .get("/me", async (c) => {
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
