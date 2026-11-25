import type { LetterGrade } from "@ddp/shared";
import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const courses = sqliteTable("courses", {
  id: text("id").primaryKey(),
  code: text("code").notNull().default(""),
  name: text("name").notNull(),
  semester: integer("semester").notNull().default(1),
  credits: integer("credits").notNull(),
  numericScore: real("numeric_score"),
  letterGrade: text("letter_grade").$type<LetterGrade>(),
  gradePoint: real("grade_point"),
  source: text("source", { enum: ["manual", "lms"] })
    .notNull()
    .default("manual"),
  lmsCourseId: text("lms_course_id"),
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
  lastSyncedAt: integer("last_synced_at"),
  status: text("status", { enum: ["disconnected", "connected", "error"] })
    .notNull()
    .default("disconnected"),
});
