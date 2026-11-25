import { z } from "zod";
import { LETTER_GRADES } from "./gpa";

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
  credits: z.number().int(),
  numericScore: z.number().nullable(),
  letterGrade: letterGradeSchema.nullable(),
  gradePoint: z.number().nullable(),
  source: dataSourceSchema,
  lmsCourseId: z.string().nullable(),
  updatedAt: z.number().int(),
});

export type Course = z.infer<typeof courseSchema>;

const courseBaseFields = {
  code: z.string().trim().max(32),
  name: z.string().trim().min(1, "Nama mata kuliah wajib diisi").max(160),
  semester: z.coerce.number().int().min(1).max(14),
  credits: z.coerce.number().int().min(1).max(12),
  numericScore: z.union([z.null(), z.coerce.number().min(0).max(100)]),
  letterGrade: letterGradeSchema.nullable(),
};

export const createCourseSchema = z.object({
  code: courseBaseFields.code.optional().default(""),
  name: courseBaseFields.name,
  semester: courseBaseFields.semester.optional().default(1),
  credits: courseBaseFields.credits,
  numericScore: courseBaseFields.numericScore.optional().default(null),
  letterGrade: courseBaseFields.letterGrade.optional().default(null),
});

export type CreateCourseInput = z.input<typeof createCourseSchema>;

export const updateCourseSchema = z.object({
  code: courseBaseFields.code.optional(),
  name: courseBaseFields.name.optional(),
  semester: courseBaseFields.semester.optional(),
  credits: courseBaseFields.credits.optional(),
  numericScore: courseBaseFields.numericScore.optional(),
  letterGrade: courseBaseFields.letterGrade.optional(),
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
  lmsUrl: z.string().nullable(),
  updatedAt: z.number().int(),
});

export type Assignment = z.infer<typeof assignmentSchema>;

const assignmentBaseFields = {
  courseId: z.string().trim().nullable(),
  courseName: z.string().trim().min(1, "Nama mata kuliah wajib diisi").max(160),
  title: z.string().trim().min(1, "Judul tugas wajib diisi").max(200),
  dueAt: z.string().trim().nullable(),
  status: assignmentStatusSchema,
};

export const createAssignmentSchema = z.object({
  courseId: assignmentBaseFields.courseId.optional().default(null),
  courseName: assignmentBaseFields.courseName,
  title: assignmentBaseFields.title,
  dueAt: assignmentBaseFields.dueAt.optional().default(null),
  status: assignmentBaseFields.status.optional().default("todo"),
});

export type CreateAssignmentInput = z.input<typeof createAssignmentSchema>;

export const updateAssignmentSchema = z.object({
  courseId: assignmentBaseFields.courseId.optional(),
  courseName: assignmentBaseFields.courseName.optional(),
  title: assignmentBaseFields.title.optional(),
  dueAt: assignmentBaseFields.dueAt.optional(),
  status: assignmentBaseFields.status.optional(),
});

export type UpdateAssignmentInput = z.input<typeof updateAssignmentSchema>;

export interface GpaSummary {
  gpa: number;
  totalCredits: number;
  gradedCredits: number;
}

export interface CoursesListResponse {
  courses: Course[];
  summary: GpaSummary;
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
  status: LmsConnectionStatus;
  lastSyncedAt: number | null;
  supportedProviders: SupportedLmsProviderInfo[];
  note: string;
}
