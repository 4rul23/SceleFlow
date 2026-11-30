import type { AssignmentStatus, LmsGradeItem, LmsProvider } from "@ddp/shared";

export interface SyncedCourseRecord {
  lmsCourseId: string;
  code: string;
  name: string;
  semester: number;
  semesterLabel: string | null;
  isCurrentSemester: boolean;
  isPreEntryAudit?: boolean;
  credits: number;
  numericScore: number | null;
  lmsGradeItems?: LmsGradeItem[];
}

export interface SyncedAssignmentRecord {
  lmsAssignmentId: string;
  lmsCourseId: string | null;
  courseName: string;
  title: string;
  dueAt: string | null;
  status: AssignmentStatus;
  lmsUrl: string | null;
}

export interface LmsSyncResult {
  activeSemesterLabel: string | null;
  courses: SyncedCourseRecord[];
  assignments: SyncedAssignmentRecord[];
  syncedAt: number;
}

/**
 * Contract for campus LMS integrations (Moodle Web Services, Canvas REST API,
 * Google Classroom API, or a custom campus scraper/proxy adapter).
 */
export interface LmsAdapter {
  readonly provider: LmsProvider;
  testConnection(config: { baseUrl: string; token?: string }): Promise<boolean>;
  fetchSyncData(config: {
    baseUrl: string;
    token?: string;
    userId?: number;
    entryYear?: number | null;
  }): Promise<LmsSyncResult>;
}
