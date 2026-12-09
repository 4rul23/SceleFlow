import { z } from "zod";
import { LETTER_GRADES } from "./gpa";
import { courseRubricSchema, lmsGradeItemSchema } from "./rubric";

export const letterGradeSchema = z.enum(LETTER_GRADES);
export const dataSourceSchema = z.enum(["manual", "lms"]);
export const assignmentStatusSchema = z.enum(["todo", "in_progress", "done"]);
export const lmsProviderSchema = z.enum([
  "moodle",
  "canvas",
  "google_classroom",
  "custom",
]);
export const lmsConnectionStatusSchema = z.enum([
  "disconnected",
  "connected",
  "error",
]);

export type DataSource = z.infer<typeof dataSourceSchema>;
export type AssignmentStatus = z.infer<typeof assignmentStatusSchema>;
export type LmsProvider = z.infer<typeof lmsProviderSchema>;
export type LmsConnectionStatus = z.infer<typeof lmsConnectionStatusSchema>;

export const courseSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  semester: z.number().int(),
  semesterLabel: z.string().nullable(),
  isCurrentSemester: z.boolean(),
  isExcluded: z.boolean().default(false),
  credits: z.number().int(),
  numericScore: z.number().nullable(),
  letterGrade: letterGradeSchema.nullable(),
  gradePoint: z.number().nullable(),
  source: dataSourceSchema,
  lmsCourseId: z.string().nullable(),
  updatedAt: z.number().int(),
  rubric: courseRubricSchema.nullable().default(null),
  lmsGradeItems: z.array(lmsGradeItemSchema).default([]),
});

export type Course = z.infer<typeof courseSchema>;

const courseBaseFields = {
  code: z.string().trim().max(32),
  name: z.string().trim().min(1, "Nama mata kuliah wajib diisi").max(160),
  semester: z.coerce.number().int().min(1).max(14),
  semesterLabel: z.string().trim().max(80).nullable(),
  isCurrentSemester: z.boolean(),
  isExcluded: z.boolean(),
  // 0 credits is allowed for non-course items.
  credits: z.coerce.number().int().min(0).max(12),
  numericScore: z.union([z.null(), z.coerce.number().min(0).max(100)]),
  letterGrade: letterGradeSchema.nullable(),
  rubric: courseRubricSchema.nullable(),
};

export const createCourseSchema = z.object({
  code: courseBaseFields.code.optional().default(""),
  name: courseBaseFields.name,
  semester: courseBaseFields.semester.optional().default(1),
  semesterLabel: courseBaseFields.semesterLabel.optional().default(null),
  isCurrentSemester: courseBaseFields.isCurrentSemester.optional().default(true),
  isExcluded: courseBaseFields.isExcluded.optional().default(false),
  credits: courseBaseFields.credits,
  numericScore: courseBaseFields.numericScore.optional().default(null),
  letterGrade: courseBaseFields.letterGrade.optional().default(null),
  rubric: courseBaseFields.rubric.optional(),
});

export type CreateCourseInput = z.input<typeof createCourseSchema>;

export const updateCourseSchema = z.object({
  code: courseBaseFields.code.optional(),
  name: courseBaseFields.name.optional(),
  semester: courseBaseFields.semester.optional(),
  semesterLabel: courseBaseFields.semesterLabel.optional(),
  isCurrentSemester: courseBaseFields.isCurrentSemester.optional(),
  isExcluded: courseBaseFields.isExcluded.optional(),
  credits: courseBaseFields.credits.optional(),
  numericScore: courseBaseFields.numericScore.optional(),
  letterGrade: courseBaseFields.letterGrade.optional(),
  rubric: courseBaseFields.rubric.optional(),
});

export type UpdateCourseInput = z.input<typeof updateCourseSchema>;

export const assignmentSchema = z.object({
  id: z.string(),
  courseId: z.string().nullable(),
  courseName: z.string(),
  title: z.string(),
  dueAt: z.string().nullable(),
  status: assignmentStatusSchema,
  source: dataSourceSchema,
  lmsAssignmentId: z.string().nullable(),
  // Persisted link to the matched grade item (see backend DTO).
  lmsGradeItemId: z.string().nullable().optional(),
  lmsUrl: z.string().nullable(),
  // Read-only mirror of the matched SCELE grade item (same source that
  // feeds the course rubric/IPK) — never an independent input.
  score: z.number().nullable().default(null),
  maxScore: z.number().nullable().default(null),
  updatedAt: z.number().int(),
});

export type Assignment = z.infer<typeof assignmentSchema>;

const assignmentBaseFields = {
  courseId: z.string().trim().nullable(),
  courseName: z.string().trim().min(1, "Nama mata kuliah wajib diisi").max(160),
  title: z.string().trim().min(1, "Judul tugas wajib diisi").max(200),
  dueAt: z.string().trim().nullable(),
  status: assignmentStatusSchema,
  // Manual assignments only: entered score (mirror-synced to the course
  // rubric/IPK by the backend). Ignored for LMS-synced assignments.
  score: z.coerce.number().min(0).nullable(),
  maxScore: z.coerce.number().positive().nullable(),
};

export const createAssignmentSchema = z.object({
  courseId: assignmentBaseFields.courseId.optional().default(null),
  courseName: assignmentBaseFields.courseName,
  title: assignmentBaseFields.title,
  dueAt: assignmentBaseFields.dueAt.optional().default(null),
  status: assignmentBaseFields.status.optional().default("todo"),
  score: assignmentBaseFields.score.optional().default(null),
  maxScore: assignmentBaseFields.maxScore.optional().default(null),
});

export type CreateAssignmentInput = z.input<typeof createAssignmentSchema>;

export const updateAssignmentSchema = z.object({
  courseId: assignmentBaseFields.courseId.optional(),
  courseName: assignmentBaseFields.courseName.optional(),
  title: assignmentBaseFields.title.optional(),
  dueAt: assignmentBaseFields.dueAt.optional(),
  status: assignmentBaseFields.status.optional(),
  score: assignmentBaseFields.score.optional(),
  maxScore: assignmentBaseFields.maxScore.optional(),
});

export type UpdateAssignmentInput = z.input<typeof updateAssignmentSchema>;

export const sceleLoginSchema = z.object({
  username: z.string().trim().min(1, "Username SCELE wajib diisi"),
  password: z.string().min(1, "Password SCELE wajib diisi"),
  baseUrl: z
    .string()
    .trim()
    .url("URL SCELE tidak valid")
    .optional()
    .default("https://scele.cs.ui.ac.id"),
  autoSyncIntervalMinutes: z.coerce
    .number()
    .int()
    .min(0)
    .max(360)
    .optional()
    .default(30),
});

export type SceleLoginInput = z.input<typeof sceleLoginSchema>;

export const sceleTokenSchema = z.object({
  baseUrl: z.string().trim().url().default("https://scele.cs.ui.ac.id"),
  token: z.string().trim().min(8).max(256),
  autoSyncIntervalMinutes: z.number().int().min(0).max(1440).default(30),
});

export type SceleTokenInput = z.infer<typeof sceleTokenSchema>;

export const lmsSettingsSchema = z.object({
  autoSyncIntervalMinutes: z.union([
    z.literal(0),
    z.literal(15),
    z.literal(30),
    z.literal(60),
  ]),
});

export type LmsSettingsInput = z.input<typeof lmsSettingsSchema>;

export interface GpaSummary {
  gpa: number;
  totalCredits: number;
  gradedCredits: number;
}

export interface CoursesListResponse {
  courses: Course[];
  summary: GpaSummary;
  activeSemesterLabel: string | null;
  currentSemesterSummary: GpaSummary;
  allTimeSummary: GpaSummary;
  excludedCount?: number;
}

export interface SupportedLmsProviderInfo {
  id: LmsProvider;
  label: string;
  description: string;
}

export interface LmsStatusResponse {
  connected: boolean;
  provider: LmsProvider | null;
  baseUrl: string | null;
  username: string | null;
  fullName: string | null;
  activeSemesterLabel: string | null;
  autoSyncIntervalMinutes: number;
  status: LmsConnectionStatus;
  lastSyncedAt: number | null;
  lastError: string | null;
  supportedProviders: SupportedLmsProviderInfo[];
  note: string;
}

export interface LmsSyncResponse {
  ok: boolean;
  code?: string;
  message: string;
  activeSemesterLabel?: string | null;
  syncedCourses?: number;
  syncedAssignments?: number;
  gradedCourses?: number;
  syncedAt?: number;
}

export const ssoUserSchema = z.object({
  id: z.string(),
  username: z.string(),
  fullName: z.string(),
  npm: z.string().nullable(),
  kdOrg: z.string().nullable(),
  faculty: z.string().nullable(),
  studyProgram: z.string().nullable(),
  role: z.string(),
  initials: z.string(),
  lastLoginAt: z.number().int(),
});

export type SsoUser = z.infer<typeof ssoUserSchema>;

export interface AuthMeResponse {
  authenticated: boolean;
  user: SsoUser | null;
  ssoLoginUrl: string;
  casBaseUrl: string;
}

export interface AuthLogoutResponse {
  ok: boolean;
  ssoLogoutUrl: string;
}
