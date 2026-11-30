import crypto from "node:crypto";
import {
  assignmentStatusSchema,
  createAssignmentSchema,
  updateAssignmentSchema,
} from "@ddp/shared";
import { zValidator } from "@hono/zod-validator";
import { and, asc, desc, eq, isNull, or, sql } from "drizzle-orm";
import { Hono } from "hono";
import { db, ensureDbSchemaReady } from "../db";
import { assignments, courses } from "../db/schema";
import { triggerAutoSyncIfStale } from "../lms/sync-service";

export const assignmentsRoute = new Hono()
  .get("/", async (c) => {
    await ensureDbSchemaReady();
    triggerAutoSyncIfStale();
    const rawStatus = c.req.query("status");
    const parsedStatus = rawStatus
      ? assignmentStatusSchema.safeParse(rawStatus)
      : null;

    if (parsedStatus && !parsedStatus.success) {
      return c.json({ error: "Filter status tidak valid" }, 400);
    }

    const notExcludedCondition = or(
      isNull(assignments.courseId),
      isNull(courses.id),
      eq(courses.isExcluded, false),
      isNull(courses.isExcluded)
    );
    const whereClause = parsedStatus
      ? and(eq(assignments.status, parsedStatus.data), notExcludedCondition)
      : notExcludedCondition;

    const rows = await db
      .select({ assignment: assignments })
      .from(assignments)
      .leftJoin(courses, eq(assignments.courseId, courses.id))
      .where(whereClause)
      .orderBy(
        sql`case when ${assignments.dueAt} is null then 1 else 0 end asc`,
        asc(assignments.dueAt),
        desc(assignments.updatedAt)
      );

    return c.json({ assignments: rows.map((row) => row.assignment) });
  })
  .post("/", zValidator("json", createAssignmentSchema), async (c) => {
    await ensureDbSchemaReady();
    const body = c.req.valid("json");

    if (body.courseId) {
      const [course] = await db
        .select({ id: courses.id })
        .from(courses)
        .where(eq(courses.id, body.courseId))
        .limit(1);

      if (!course) {
        return c.json({ error: "Mata kuliah referensi tidak ditemukan" }, 400);
      }
    }

    const [created] = await db
      .insert(assignments)
      .values({
        id: crypto.randomUUID(),
        courseId: body.courseId || null,
        courseName: body.courseName,
        title: body.title,
        dueAt: body.dueAt || null,
        status: body.status,
        source: "manual",
        lmsAssignmentId: null,
        lmsUrl: null,
        updatedAt: Date.now(),
      })
      .returning();

    return c.json({ assignment: created }, 201);
  })
  .patch("/:id", zValidator("json", updateAssignmentSchema), async (c) => {
    await ensureDbSchemaReady();
    const id = c.req.param("id");
    const body = c.req.valid("json");

    const [existing] = await db
      .select()
      .from(assignments)
      .where(eq(assignments.id, id))
      .limit(1);

    if (!existing) {
      return c.json({ error: "Tugas tidak ditemukan" }, 404);
    }

    if (body.courseId) {
      const [course] = await db
        .select({ id: courses.id })
        .from(courses)
        .where(eq(courses.id, body.courseId))
        .limit(1);

      if (!course) {
        return c.json({ error: "Mata kuliah referensi tidak ditemukan" }, 400);
      }
    }

    const [updated] = await db
      .update(assignments)
      .set({
        courseId:
          body.courseId !== undefined ? body.courseId || null : existing.courseId,
        courseName: body.courseName ?? existing.courseName,
        title: body.title ?? existing.title,
        dueAt: body.dueAt !== undefined ? body.dueAt || null : existing.dueAt,
        status: body.status ?? existing.status,
        updatedAt: Date.now(),
      })
      .where(eq(assignments.id, id))
      .returning();

    return c.json({ assignment: updated });
  })
  .delete("/:id", async (c) => {
    await ensureDbSchemaReady();
    const id = c.req.param("id");
    const [deleted] = await db
      .delete(assignments)
      .where(eq(assignments.id, id))
      .returning();

    if (!deleted) {
      return c.json({ error: "Tugas tidak ditemukan" }, 404);
    }

    return c.json({ deleted: true, id: deleted.id });
  });
