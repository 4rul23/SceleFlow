import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { ensureDbSchemaReady } from "./db";
import { assignmentsRoute } from "./routes/assignments";
import { authRoute } from "./routes/auth";
import { coursesRoute } from "./routes/courses";
import { lmsRoute } from "./routes/lms";

export const app = new Hono();

app.use("*", logger());
app.use(
  "/api/*",
  cors({
    origin: process.env.CORS_ORIGIN ?? "http://localhost:5173",
    credentials: true,
  })
);
app.use("/api/*", async (_c, next) => {
  await ensureDbSchemaReady();
  await next();
});

app.get("/api/health", (c) => {
  return c.json({
    ok: true,
    service: "ddp-api",
    timestamp: Date.now(),
  });
});

app.route("/api/auth", authRoute);
app.route("/api/courses", coursesRoute);
app.route("/api/assignments", assignmentsRoute);
app.route("/api/lms", lmsRoute);

app.notFound((c) => {
  return c.json({ error: "Endpoint tidak ditemukan" }, 404);
});

app.onError((err, c) => {
  const cause = (err as { cause?: unknown }).cause;
  console.error("Unhandled API error:", err);
  if (cause !== undefined) {
    console.error("Error cause:", cause);
  }

  const causeMessage =
    cause instanceof Error
      ? cause.message
      : typeof cause === "string"
        ? cause
        : undefined;

  return c.json(
    {
      error: err.message || "Terjadi kesalahan pada server",
      ...(causeMessage ? { detail: causeMessage } : {}),
    },
    500
  );
});
