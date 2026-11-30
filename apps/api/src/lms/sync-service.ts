import crypto from "node:crypto";
import {
  inferDefaultFasilkomCredits,
  resolveCourseGrade,
  type LmsSyncResponse,
} from "@ddp/shared";
import { desc, eq } from "drizzle-orm";
import { db, ensureDbSchemaReady } from "../db";
import { assignments, courses, lmsConnections, users } from "../db/schema";
import {
  SceleAuthError,
  parseEntryYearFromNpm,
  sceleAdapter,
} from "./scele-adapter";

let inFlightSync: Promise<LmsSyncResponse> | null = null;
let autoSyncTimer: ReturnType<typeof setInterval> | null = null;

async function runSceleSync(): Promise<LmsSyncResponse> {
  await ensureDbSchemaReady();
  const [connection] = await db
    .select()
    .from(lmsConnections)
    .where(eq(lmsConnections.provider, "moodle"))
    .limit(1);

  if (!connection || !connection.token || connection.status === "disconnected") {
    return {
      ok: false,
      code: "LMS_NOT_CONNECTED",
      message: "Masuk dengan akun UI terlebih dahulu melalui halaman /login.",
    };
  }

  try {
    const matchedUser = connection.username
      ? (
          await db
            .select({ npm: users.npm })
            .from(users)
            .where(eq(users.username, connection.username))
            .limit(1)
        )[0]
      : undefined;
    const fallbackUser =
      matchedUser ??
      (
        await db
          .select({ npm: users.npm })
          .from(users)
          .orderBy(desc(users.lastLoginAt))
          .limit(1)
      )[0];
    const entryYear = parseEntryYearFromNpm(fallbackUser?.npm);

    const syncData = await sceleAdapter.fetchSyncData({
      baseUrl: connection.baseUrl,
      token: connection.token,
      userId: connection.lmsUserId ?? undefined,
      entryYear,
    });

    const now = Date.now();
    const existingCourses = await db.select().from(courses);
    const courseByLmsId = new Map(
      existingCourses
        .filter((row) => row.lmsCourseId)
        .map((row) => [row.lmsCourseId as string, row])
    );

    const lmsToLocalCourseId = new Map<string, string>();
    let gradedCourses = 0;

    for (const syncedCourse of syncData.courses) {
      if (syncedCourse.numericScore !== null) {
        gradedCourses += 1;
      }

      const existing = courseByLmsId.get(syncedCourse.lmsCourseId);
      if (existing) {
        const grade =
          syncedCourse.numericScore !== null
            ? resolveCourseGrade({ numericScore: syncedCourse.numericScore })
            : {
                numericScore: existing.numericScore,
                letterGrade: existing.letterGrade,
                gradePoint: existing.gradePoint,
              };

        await db
          .update(courses)
          .set({
            code: syncedCourse.code,
            name: syncedCourse.name,
            semester: syncedCourse.semester,
            semesterLabel: syncedCourse.semesterLabel,
            isCurrentSemester: syncedCourse.isCurrentSemester,
            numericScore: grade.numericScore,
            letterGrade: grade.letterGrade,
            gradePoint: grade.gradePoint,
            lmsGradeItemsJson:
              syncedCourse.lmsGradeItems !== undefined
                ? JSON.stringify(syncedCourse.lmsGradeItems)
                : existing.lmsGradeItemsJson,
            updatedAt: now,
          })
          .where(eq(courses.id, existing.id));

        lmsToLocalCourseId.set(syncedCourse.lmsCourseId, existing.id);
      } else {
        const id = crypto.randomUUID();
        const grade = resolveCourseGrade({
          numericScore: syncedCourse.numericScore,
        });

        await db.insert(courses).values({
          id,
          code: syncedCourse.code,
          name: syncedCourse.name,
          semester: syncedCourse.semester,
          semesterLabel: syncedCourse.semesterLabel,
          isCurrentSemester: syncedCourse.isCurrentSemester,
          isExcluded: Boolean(syncedCourse.isPreEntryAudit),
          credits:
            syncedCourse.credits ||
            inferDefaultFasilkomCredits(syncedCourse.name, syncedCourse.code),
          numericScore: grade.numericScore,
          letterGrade: grade.letterGrade,
          gradePoint: grade.gradePoint,
          source: "lms",
          lmsCourseId: syncedCourse.lmsCourseId,
          rubricJson: null,
          lmsGradeItemsJson: JSON.stringify(syncedCourse.lmsGradeItems ?? []),
          updatedAt: now,
        });

        lmsToLocalCourseId.set(syncedCourse.lmsCourseId, id);
      }
    }

    const existingAssignments = await db.select().from(assignments);
    const assignmentByLmsId = new Map(
      existingAssignments
        .filter((row) => row.lmsAssignmentId)
        .map((row) => [row.lmsAssignmentId as string, row])
    );

    for (const syncedAssignment of syncData.assignments) {
      const localCourseId = syncedAssignment.lmsCourseId
        ? (lmsToLocalCourseId.get(syncedAssignment.lmsCourseId) ?? null)
        : null;
      const existing = assignmentByLmsId.get(syncedAssignment.lmsAssignmentId);

      if (existing) {
        await db
          .update(assignments)
          .set({
            courseId: localCourseId ?? existing.courseId,
            courseName: syncedAssignment.courseName,
            title: syncedAssignment.title,
            dueAt: syncedAssignment.dueAt,
            status:
              syncedAssignment.status === "done" ? "done" : existing.status,
            lmsUrl: syncedAssignment.lmsUrl,
            updatedAt: now,
          })
          .where(eq(assignments.id, existing.id));
      } else {
        await db.insert(assignments).values({
          id: crypto.randomUUID(),
          courseId: localCourseId,
          courseName: syncedAssignment.courseName,
          title: syncedAssignment.title,
          dueAt: syncedAssignment.dueAt,
          status: syncedAssignment.status,
          source: "lms",
          lmsAssignmentId: syncedAssignment.lmsAssignmentId,
          lmsUrl: syncedAssignment.lmsUrl,
          updatedAt: now,
        });
      }
    }

    await db
      .update(lmsConnections)
      .set({
        status: "connected",
        lastSyncedAt: syncData.syncedAt,
        activeSemesterLabel: syncData.activeSemesterLabel,
        lastError: null,
      })
      .where(eq(lmsConnections.id, connection.id));

    return {
      ok: true,
      message: `Sinkronisasi berhasil: ${syncData.courses.length} mata kuliah dan ${syncData.assignments.length} tugas diperbarui.`,
      activeSemesterLabel: syncData.activeSemesterLabel,
      syncedCourses: syncData.courses.length,
      syncedAssignments: syncData.assignments.length,
      gradedCourses,
      syncedAt: syncData.syncedAt,
    };
  } catch (err) {
    const code = err instanceof SceleAuthError ? err.code : "SCELE_SYNC_FAILED";
    const message =
      err instanceof Error
        ? err.message
        : "Sinkronisasi SCELE gagal karena kesalahan tidak diketahui.";

    await db
      .update(lmsConnections)
      .set({
        status: "error",
        lastError: message,
      })
      .where(eq(lmsConnections.id, connection.id));

    return {
      ok: false,
      code,
      message,
    };
  }
}

export function syncSceleNow(): Promise<LmsSyncResponse> {
  if (inFlightSync) {
    return inFlightSync;
  }
  inFlightSync = runSceleSync().finally(() => {
    inFlightSync = null;
  });
  return inFlightSync;
}

export function stopAutoSyncScheduler(): void {
  if (autoSyncTimer) {
    clearInterval(autoSyncTimer);
    autoSyncTimer = null;
  }
}

export function rescheduleAutoSync(minutes: number): void {
  stopAutoSyncScheduler();
  if (!Number.isFinite(minutes) || minutes <= 0) {
    return;
  }
  autoSyncTimer = setInterval(() => {
    void syncSceleNow();
  }, minutes * 60_000);
  autoSyncTimer.unref?.();
}

export async function startAutoSyncScheduler(): Promise<void> {
  await ensureDbSchemaReady();
  const [connection] = await db
    .select()
    .from(lmsConnections)
    .where(eq(lmsConnections.provider, "moodle"))
    .limit(1);

  if (
    connection &&
    connection.token &&
    connection.status !== "disconnected" &&
    connection.autoSyncIntervalMinutes > 0
  ) {
    rescheduleAutoSync(connection.autoSyncIntervalMinutes);
  }
}

export function triggerAutoSyncIfStale(staleMs = 5 * 60 * 1000): void {
  if (inFlightSync) {
    return;
  }

  void (async () => {
    await ensureDbSchemaReady();
    const [connection] = await db
      .select()
      .from(lmsConnections)
      .where(eq(lmsConnections.provider, "moodle"))
      .limit(1);

    if (!connection || !connection.token || connection.status === "disconnected") {
      return;
    }

    const lastSynced = connection.lastSyncedAt ?? 0;
    if (Date.now() - lastSynced >= staleMs) {
      await syncSceleNow();
    }
  })().catch((err) => {
    console.error("Background auto-sync check failed:", err);
  });
}
