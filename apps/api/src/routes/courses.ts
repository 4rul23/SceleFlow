import crypto from "node:crypto";
import {
  calculateGpa,
  createCourseSchema,
  resolveCourseGrade,
  updateCourseSchema,
} from "@ddp/shared";
import { zValidator } from "@hono/zod-validator";
import { asc, desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { db } from "../db";
import { courses, lmsConnections } from "../db/schema";
import { triggerAutoSyncIfStale } from "../lms/sync-service";

export const coursesRoute = new Hono()
  .get("/", async (c) => {
    triggerAutoSyncIfStale();
    const rawScope = c.req.query("scope");
    if (rawScope && rawScope !== "current" && rawScope !== "all") {
      return c.json({ error: "Parameter scope harus 'current' atau 'all'" }, 400);
    }
    const scope = rawScope === "current" ? "current" : "all";
    const includeExcluded = c.req.query("includeExcluded") === "true";

    const [allRows, connectionRows] = await Promise.all([
      db
        .select()
        .from(courses)
        .orderBy(asc(courses.semester), desc(courses.updatedAt)),
      db.select().from(lmsConnections).limit(1),
    ]);

    const includedRows = allRows.filter((row) => !row.isExcluded);
    const excludedCount = allRows.length - includedRows.length;
    const currentIncludedRows = includedRows.filter(
      (row) => row.isCurrentSemester
    );
    const currentSemesterSummary = calculateGpa(currentIncludedRows);
    const allTimeSummary = calculateGpa(includedRows);

    const activeSemesterLabel =
      connectionRows[0]?.activeSemesterLabel ??
      currentIncludedRows.find((row) => row.semesterLabel)?.semesterLabel ??
      null;

    const pool = includeExcluded ? allRows : includedRows;
    const visibleCourses =
      scope === "current"
        ? pool.filter((row) => row.isCurrentSemester)
        : pool;

    return c.json({
      courses: visibleCourses,
      summary: scope === "current" ? currentSemesterSummary : allTimeSummary,
      activeSemesterLabel,
      currentSemesterSummary,
      allTimeSummary,
      excludedCount,
    });
  })
  .post("/", zValidator("json", createCourseSchema), async (c) => {
    const body = c.req.valid("json");
    const grade = resolveCourseGrade({
      numericScore: body.numericScore,
      letterGrade: body.letterGrade,
    });

    const [created] = await db
      .insert(courses)
      .values({
        id: crypto.randomUUID(),
        code: body.code,
        name: body.name,
        semester: body.semester,
        semesterLabel: body.semesterLabel ?? null,
        isCurrentSemester: body.isCurrentSemester ?? true,
        isExcluded: body.isExcluded ?? false,
        credits: body.credits,
        numericScore: grade.numericScore,
        letterGrade: grade.letterGrade,
        gradePoint: grade.gradePoint,
        source: "manual",
        lmsCourseId: null,
        updatedAt: Date.now(),
      })
      .returning();

    return c.json({ course: created }, 201);
  })
  .patch("/:id", zValidator("json", updateCourseSchema), async (c) => {
    const id = c.req.param("id");
    const body = c.req.valid("json");

    const [existing] = await db
      .select()
      .from(courses)
      .where(eq(courses.id, id))
      .limit(1);

    if (!existing) {
      return c.json({ error: "Mata kuliah tidak ditemukan" }, 404);
    }

    const hasGradeUpdate =
      body.numericScore !== undefined || body.letterGrade !== undefined;

    const grade = hasGradeUpdate
      ? resolveCourseGrade({
          numericScore: body.numericScore,
          letterGrade: body.letterGrade,
        })
      : {
          numericScore: existing.numericScore,
          letterGrade: existing.letterGrade,
          gradePoint: existing.gradePoint,
        };

    const [updated] = await db
      .update(courses)
      .set({
        code: body.code ?? existing.code,
        name: body.name ?? existing.name,
        semester: body.semester ?? existing.semester,
        semesterLabel:
          body.semesterLabel !== undefined
            ? body.semesterLabel
            : existing.semesterLabel,
        isCurrentSemester:
          body.isCurrentSemester ?? existing.isCurrentSemester,
        isExcluded: body.isExcluded ?? existing.isExcluded,
        credits: body.credits ?? existing.credits,
        numericScore: grade.numericScore,
        letterGrade: grade.letterGrade,
        gradePoint: grade.gradePoint,
        updatedAt: Date.now(),
      })
      .where(eq(courses.id, id))
      .returning();

    return c.json({ course: updated });
  })
  .delete("/:id", async (c) => {
    const id = c.req.param("id");
    const [deleted] = await db
      .delete(courses)
      .where(eq(courses.id, id))
      .returning();

    if (!deleted) {
      return c.json({ error: "Mata kuliah tidak ditemukan" }, 404);
    }

    return c.json({ deleted: true, id: deleted.id });
  });
