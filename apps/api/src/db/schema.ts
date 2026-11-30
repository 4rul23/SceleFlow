import type { LetterGrade } from "@ddp/shared";
import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const courses = sqliteTable("courses", {
  id: text("id").primaryKey(),
  code: text("code").notNull().default(""),
  name: text("name").notNull(),
  semester: integer("semester").notNull().default(1),
  semesterLabel: text("semester_label"),
  isCurrentSemester: integer("is_current_semester", { mode: "boolean" })
    .notNull()
    .default(true),
  isExcluded: integer("is_excluded", { mode: "boolean" })
    .notNull()
    .default(false),
  credits: integer("credits").notNull(),
  numericScore: real("numeric_score"),
  letterGrade: text("letter_grade").$type<LetterGrade>(),
  gradePoint: real("grade_point"),
  source: text("source", { enum: ["manual", "lms"] })
    .notNull()
    .default("manual"),
  lmsCourseId: text("lms_course_id"),
  rubricJson: text("rubric_json"),
  lmsGradeItemsJson: text("lms_grade_items_json"),
  updatedAt: integer("updated_at").notNull(),
});

export const assignments = sqliteTable("assignments", {
  id: text("id").primaryKey(),
  courseId: text("course_id").references(() => courses.id, {
    onDelete: "set null",
  }),
  courseName: text("course_name").notNull(),
  title: text("title").notNull(),
  dueAt: text("due_at"),
  status: text("status", { enum: ["todo", "in_progress", "done"] })
    .notNull()
    .default("todo"),
  source: text("source", { enum: ["manual", "lms"] })
    .notNull()
    .default("manual"),
  lmsAssignmentId: text("lms_assignment_id"),
  lmsUrl: text("lms_url"),
  updatedAt: integer("updated_at").notNull(),
});

export const lmsConnections = sqliteTable("lms_connections", {
  id: text("id").primaryKey(),
  provider: text("provider", {
    enum: ["moodle", "canvas", "google_classroom", "custom"],
  }).notNull(),
  baseUrl: text("base_url").notNull(),
  username: text("username"),
  fullName: text("full_name"),
  lmsUserId: integer("lms_user_id"),
  token: text("token"),
  autoSyncIntervalMinutes: integer("auto_sync_interval_minutes")
    .notNull()
    .default(30),
  activeSemesterLabel: text("active_semester_label"),
  lastSyncedAt: integer("last_synced_at"),
  lastError: text("last_error"),
  status: text("status", { enum: ["disconnected", "connected", "error"] })
    .notNull()
    .default("disconnected"),
});

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  username: text("username").notNull().unique(),
  fullName: text("full_name").notNull(),
  npm: text("npm"),
  kdOrg: text("kd_org"),
  faculty: text("faculty"),
  studyProgram: text("study_program"),
  role: text("role").notNull().default("mahasiswa"),
  sceleToken: text("scele_token"),
  sceleUserId: integer("scele_user_id"),
  sceleBaseUrl: text("scele_base_url"),
  lastLoginAt: integer("last_login_at").notNull(),
  createdAt: integer("created_at").notNull(),
});

export const sessions = sqliteTable("sessions", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: integer("expires_at").notNull(),
  createdAt: integer("created_at").notNull(),
});
