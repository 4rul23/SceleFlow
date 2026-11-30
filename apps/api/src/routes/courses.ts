import crypto from "node:crypto";
import {
  calculateGpa,
  courseRubricSchema,
  createCourseSchema,
  evaluateCourseRubric,
  lmsGradeItemSchema,
  resolveCourseGrade,
  updateCourseSchema,
  type Course,
  type CourseRubric,
  type LmsGradeItem,
} from "@ddp/shared";
import { zValidator } from "@hono/zod-validator";
import { asc, desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { db, ensureDbSchemaReady } from "../db";
import { courses, lmsConnections } from "../db/schema";
import { triggerAutoSyncIfStale } from "../lms/sync-service";

function toCourseDto(row: typeof courses.$inferSelect): Course {
  let rubric: CourseRubric | null = null;
  if (row.rubricJson) {
    try {
      const parsed = courseRubricSchema.safeParse(JSON.parse(row.rubricJson));
      if (parsed.success) {
        rubric = parsed.data;
      }
    } catch {
      rubric = null;
    }
  }

  let lmsGradeItems: LmsGradeItem[] = [];
  if (row.lmsGradeItemsJson) {
    try {
      const parsed = lmsGradeItemSchema
        .array()
        .safeParse(JSON.parse(row.lmsGradeItemsJson));
      if (parsed.success) {
        lmsGradeItems = parsed.data;
      }
    } catch {
      lmsGradeItems = [];
    }
  }

  return {
    id: row.id,
    code: row.code,
    name: row.name,
    semester: row.semester,
    semesterLabel: row.semesterLabel,
    isCurrentSemester: row.isCurrentSemester,
    isExcluded: row.isExcluded,
    credits: row.credits,
    numericScore: row.numericScore,
    letterGrade: row.letterGrade,
    gradePoint: row.gradePoint,
    source: row.source,
    lmsCourseId: row.lmsCourseId,
    updatedAt: row.updatedAt,
    rubric,
    lmsGradeItems,
  };
}

export const coursesRoute = new Hono()
  .get("/", async (c) => {
    await ensureDbSchemaReady();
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
      courses: visibleCourses.map(toCourseDto),
      summary: scope === "current" ? currentSemesterSummary : allTimeSummary,
      activeSemesterLabel,
      currentSemesterSummary,
      allTimeSummary,
      excludedCount,
    });
  })
  .post("/", zValidator("json", createCourseSchema), async (c) => {
    await ensureDbSchemaReady();
    const body = c.req.valid("json");
    const hasExplicitGrade =
      body.numericScore !== null || body.letterGrade !== null;

    let grade = resolveCourseGrade({
      numericScore: body.numericScore,
      letterGrade: body.letterGrade,
    });

    if (
      !hasExplicitGrade &&
      body.rubric &&
      body.rubric.gradeMode !== "manual"
    ) {
      const evaluated = evaluateCourseRubric(body.rubric);
      grade =
        evaluated.gradedWeight === 0
          ? { numericScore: null, letterGrade: null, gradePoint: null }
          : resolveCourseGrade({ numericScore: evaluated.effectiveScore });
    }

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
        rubricJson: body.rubric ? JSON.stringify(body.rubric) : null,
        lmsGradeItemsJson: "[]",
        updatedAt: Date.now(),
      })
      .returning();

    return c.json({ course: toCourseDto(created) }, 201);
  })
  .patch("/:id", zValidator("json", updateCourseSchema), async (c) => {
    await ensureDbSchemaReady();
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

    const hasGradeOverride =
      body.numericScore !== undefined || body.letterGrade !== undefined;
    const hasRubricUpdate = body.rubric !== undefined;

    let grade = {
      numericScore: existing.numericScore,
      letterGrade: existing.letterGrade,
      gradePoint: existing.gradePoint,
    };

    if (hasGradeOverride) {
      grade = resolveCourseGrade({
        numericScore: body.numericScore,
        letterGrade: body.letterGrade,
      });
    } else if (
      hasRubricUpdate &&
      body.rubric &&
      body.rubric.gradeMode !== "manual"
    ) {
      const evaluated = evaluateCourseRubric(body.rubric);
      grade =
        evaluated.gradedWeight === 0
          ? { numericScore: null, letterGrade: null, gradePoint: null }
          : resolveCourseGrade({ numericScore: evaluated.effectiveScore });
    }

    const nextRubricJson =
      body.rubric === undefined
        ? existing.rubricJson
        : body.rubric === null
          ? null
          : JSON.stringify(body.rubric);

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
        rubricJson: nextRubricJson,
        updatedAt: Date.now(),
      })
      .where(eq(courses.id, id))
      .returning();

    return c.json({ course: toCourseDto(updated) });
  })
  .delete("/:id", async (c) => {
    await ensureDbSchemaReady();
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
