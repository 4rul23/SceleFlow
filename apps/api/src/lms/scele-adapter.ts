import type { AssignmentStatus } from "@ddp/shared";
import type {
  LmsAdapter,
  LmsSyncResult,
  SyncedAssignmentRecord,
  SyncedCourseRecord,
} from "./adapter";

const MOODLE_MOBILE_SERVICE = "moodle_mobile_app";
const REQUEST_TIMEOUT_MS = 20_000;
const AUTH_ERROR_CODES = new Set([
  "invalidtoken",
  "invalidtokenexpired",
  "accessexception",
  "servicenotavailable",
]);

export class SceleAuthError extends Error {
  readonly code: string;

  constructor(message: string, code = "SCELE_AUTH_ERROR") {
    super(message);
    this.name = "SceleAuthError";
    this.code = code;
  }
}

export interface SceleLoginResult {
  token: string;
  userId: number;
  username: string;
  fullName: string;
  baseUrl: string;
}

export interface MoodleCourseRaw {
  id: number;
  shortname?: string;
  fullname?: string;
  displayname?: string;
  categoryid?: number;
  category?: number;
  startdate?: number;
  enddate?: number;
  hidden?: boolean | number;
  visible?: number;
}

export interface MoodleCategoryRaw {
  id: number;
  name: string;
  parent?: number;
  path?: string;
}

interface MoodleSiteInfoRaw {
  userid?: number;
  username?: string;
  fullname?: string;
  sitename?: string;
  exception?: string;
  errorcode?: string;
  message?: string;
}

interface MoodleAssignmentsResponse {
  courses?: Array<{
    id: number;
    fullname?: string;
    shortname?: string;
    assignments?: Array<{
      id: number;
      cmid?: number;
      course?: number;
      name?: string;
      duedate?: number;
    }>;
  }>;
}

interface MoodleCalendarEventsResponse {
  events?: Array<{
    id: number;
    name?: string;
    modulename?: string;
    instance?: number;
    timesort?: number;
    url?: string;
    course?: {
      id?: number;
      fullname?: string;
      shortname?: string;
    };
  }>;
}

interface MoodleSubmissionStatusResponse {
  lastattempt?: {
    submission?: {
      status?: string;
    };
  };
}

interface MoodleGradeItemsResponse {
  usergrades?: Array<{
    courseid?: number;
    gradeitems?: Array<{
      itemtype?: string;
      graderaw?: number | null;
      grademin?: number | null;
      grademax?: number | null;
      percentageformatted?: string | null;
    }>;
  }>;
}

export function normalizeSceleBaseUrl(baseUrl: string): string {
  return baseUrl.trim().replace(/\/+$/, "");
}

/**
 * Converts nested objects and arrays into Moodle REST form keys, e.g.
 * `{ courseids: [10, 20], options: [{ active: true }] }` ->
 * `{ "courseids[0]": "10", "courseids[1]": "20", "options[0][active]": "1" }`.
 */
export function flattenMoodleParams(
  params: unknown,
  prefix = "",
  target: Record<string, string> = {}
): Record<string, string> {
  if (params === null || params === undefined) {
    return target;
  }

  if (Array.isArray(params)) {
    for (let index = 0; index < params.length; index += 1) {
      const nextPrefix = prefix ? `${prefix}[${index}]` : String(index);
      flattenMoodleParams(params[index], nextPrefix, target);
    }
    return target;
  }

  if (typeof params === "object") {
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || value === null) continue;
      const nextPrefix = prefix ? `${prefix}[${key}]` : key;
      flattenMoodleParams(value, nextPrefix, target);
    }
    return target;
  }

  if (prefix) {
    target[prefix] =
      typeof params === "boolean" ? (params ? "1" : "0") : String(params);
  }

  return target;
}

interface ParsedAcademicTerm {
  label: string;
  startYear: number;
  order: number;
  sortRank: number;
}

const TERM_ORDER: Record<string, { canonical: string; order: number }> = {
  gasal: { canonical: "Gasal", order: 1 },
  ganjil: { canonical: "Gasal", order: 1 },
  genap: { canonical: "Genap", order: 2 },
  pendek: { canonical: "Pendek", order: 3 },
};

function parseAcademicTerm(text: string): ParsedAcademicTerm | null {
  const normalized = text.trim();
  if (!normalized) return null;

  const termFirst = normalized.match(
    /(?:Semester\s+)?(Gasal|Ganjil|Genap|Pendek)\s+(\d{4}(?:\s*\/\s*\d{4})?)/i
  );
  const yearFirst = normalized.match(
    /(\d{4}(?:\s*\/\s*\d{4})?)\s*[-–/]?\s*(?:Semester\s+)?(Gasal|Ganjil|Genap|Pendek)/i
  );

  const rawTerm = termFirst?.[1] ?? yearFirst?.[2];
  const rawYear = termFirst?.[2] ?? yearFirst?.[1];
  if (!rawTerm || !rawYear) return null;

  const meta = TERM_ORDER[rawTerm.toLowerCase()];
  if (!meta) return null;

  const cleanYear = rawYear.replace(/\s+/g, "");
  const startYear = Number.parseInt(cleanYear.slice(0, 4), 10);
  if (!Number.isFinite(startYear)) return null;

  return {
    label: `${meta.canonical} ${cleanYear}`,
    startYear,
    order: meta.order,
    sortRank: startYear * 10 + meta.order,
  };
}

function getCategoryEntry(
  categoryMap:
    | Map<number, MoodleCategoryRaw | string>
    | Record<string | number, MoodleCategoryRaw | string>,
  categoryId: number
): MoodleCategoryRaw | string | undefined {
  if (categoryMap instanceof Map) {
    return categoryMap.get(categoryId);
  }
  return categoryMap[categoryId] ?? categoryMap[String(categoryId)];
}

function collectCategoryNames(
  categoryId: number | undefined,
  categoryMap:
    | Map<number, MoodleCategoryRaw | string>
    | Record<string | number, MoodleCategoryRaw | string>
): string[] {
  if (!categoryId) return [];
  const names: string[] = [];
  const visited = new Set<number>();
  let currentId: number | undefined = categoryId;

  while (currentId && !visited.has(currentId)) {
    visited.add(currentId);
    const entry = getCategoryEntry(categoryMap, currentId);
    if (!entry) break;

    if (typeof entry === "string") {
      names.push(entry);
      break;
    }

    if (entry.name) {
      names.push(entry.name);
    }

    if (entry.parent && entry.parent > 0) {
      currentId = entry.parent;
      continue;
    }

    if (entry.path) {
      const ancestorIds = entry.path
        .split("/")
        .map((part) => Number.parseInt(part, 10))
        .filter((id) => Number.isFinite(id) && id > 0 && !visited.has(id))
        .reverse();
      for (const ancestorId of ancestorIds) {
        visited.add(ancestorId);
        const ancestor = getCategoryEntry(categoryMap, ancestorId);
        if (typeof ancestor === "string") {
          names.push(ancestor);
        } else if (ancestor?.name) {
          names.push(ancestor.name);
        }
      }
    }
    break;
  }

  return names;
}

function isWithinDateWindow(
  course: MoodleCourseRaw,
  nowMs: number
): boolean {
  const startSec = course.startdate ?? 0;
  const endSec = course.enddate ?? 0;
  if (startSec <= 0) return false;
  const startMs = startSec * 1000;
  const endMs = endSec > 0 ? endSec * 1000 : Number.POSITIVE_INFINITY;
  return startMs <= nowMs && nowMs <= endMs;
}

export interface TaggedSemesterCourse<T extends MoodleCourseRaw = MoodleCourseRaw> {
  course: T;
  semesterLabel: string | null;
  isCurrentSemester: boolean;
  termRank: number | null;
}

export function detectCurrentSemester<T extends MoodleCourseRaw>(
  courses: ReadonlyArray<T>,
  categoryMap:
    | Map<number, MoodleCategoryRaw | string>
    | Record<string | number, MoodleCategoryRaw | string>,
  nowMs = Date.now()
): {
  activeSemesterLabel: string | null;
  courses: Array<TaggedSemesterCourse<T>>;
} {
  if (courses.length === 0) {
    return { activeSemesterLabel: null, courses: [] };
  }

  const parsedItems = courses.map((course) => {
    const categoryId = course.categoryid ?? course.category;
    const categoryNames = collectCategoryNames(categoryId, categoryMap);

    let parsedTerm: ParsedAcademicTerm | null = null;
    for (const catName of categoryNames) {
      parsedTerm = parseAcademicTerm(catName);
      if (parsedTerm) break;
    }

    if (!parsedTerm) {
      for (const fallbackText of [
        course.fullname ?? "",
        course.displayname ?? "",
        course.shortname ?? "",
      ]) {
        parsedTerm = parseAcademicTerm(fallbackText);
        if (parsedTerm) break;
      }
    }

    const fallbackCategory = categoryNames[0]?.trim() || null;

    return {
      course,
      parsedTerm,
      semesterLabel: parsedTerm?.label ?? fallbackCategory,
      activeByWindow: isWithinDateWindow(course, nowMs),
    };
  });

  const recognizedTerms = parsedItems.filter((item) => item.parsedTerm !== null);

  if (recognizedTerms.length > 0) {
    const activeWindowTerms = recognizedTerms.filter(
      (item) => item.activeByWindow
    );
    const pool =
      activeWindowTerms.length > 0 ? activeWindowTerms : recognizedTerms;

    let bestTerm = pool[0].parsedTerm!;
    for (const item of pool) {
      if (item.parsedTerm && item.parsedTerm.sortRank > bestTerm.sortRank) {
        bestTerm = item.parsedTerm;
      }
    }

    return {
      activeSemesterLabel: bestTerm.label,
      courses: parsedItems.map((item) => ({
        course: item.course,
        semesterLabel: item.semesterLabel,
        isCurrentSemester: item.parsedTerm?.label === bestTerm.label,
        termRank: item.parsedTerm?.sortRank ?? null,
      })),
    };
  }

  const activeWindowItems = parsedItems.filter((item) => item.activeByWindow);
  if (activeWindowItems.length > 0) {
    const activeIds = new Set(activeWindowItems.map((item) => item.course.id));
    return {
      activeSemesterLabel: activeWindowItems[0].semesterLabel ?? null,
      courses: parsedItems.map((item) => ({
        course: item.course,
        semesterLabel: item.semesterLabel,
        isCurrentSemester: activeIds.has(item.course.id),
        termRank: null,
      })),
    };
  }

  const maxStart = Math.max(
    0,
    ...parsedItems.map((item) => item.course.startdate ?? 0)
  );
  const newestIds = new Set(
    parsedItems
      .filter((item) =>
        maxStart > 0 ? (item.course.startdate ?? 0) === maxStart : true
      )
      .map((item) => item.course.id)
  );

  return {
    activeSemesterLabel: null,
    courses: parsedItems.map((item) => ({
      course: item.course,
      semesterLabel: item.semesterLabel,
      isCurrentSemester: newestIds.has(item.course.id),
      termRank: null,
    })),
  };
}

function extractCourseCode(course: MoodleCourseRaw): string {
  const sources = [
    course.shortname ?? "",
    course.fullname ?? "",
    course.displayname ?? "",
  ];
  for (const text of sources) {
    const match = text.match(/\b([A-Z]{2,6}\d{4,6})\b/);
    if (match?.[1]) {
      return match[1].slice(0, 32);
    }
  }
  return (course.shortname ?? "").trim().slice(0, 32);
}

function cleanCourseName(course: MoodleCourseRaw): string {
  const raw = (course.fullname || course.displayname || course.shortname || "")
    .replace(/\s+/g, " ")
    .trim();
  return (raw || `Course ${course.id}`).slice(0, 160);
}

function extractCourseNumericScore(
  response: MoodleGradeItemsResponse
): number | null {
  const items = response.usergrades?.[0]?.gradeitems;
  if (!items || items.length === 0) return null;

  const courseTotal = items.find((item) => item.itemtype === "course");
  if (
    courseTotal &&
    typeof courseTotal.graderaw === "number" &&
    Number.isFinite(courseTotal.graderaw) &&
    typeof courseTotal.grademax === "number" &&
    courseTotal.grademax > 0
  ) {
    const pct = (courseTotal.graderaw / courseTotal.grademax) * 100;
    return Number(Math.max(0, Math.min(100, pct)).toFixed(2));
  }

  if (courseTotal?.percentageformatted) {
    const parsed = Number.parseFloat(
      courseTotal.percentageformatted.replace(/[^\d.,-]/g, "").replace(",", ".")
    );
    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 100) {
      return Number(parsed.toFixed(2));
    }
  }

  const gradedItems = items.filter(
    (item) =>
      item.itemtype !== "course" &&
      item.itemtype !== "category" &&
      typeof item.graderaw === "number" &&
      Number.isFinite(item.graderaw) &&
      typeof item.grademax === "number" &&
      item.grademax > 0
  );

  if (gradedItems.length === 0) return null;

  const avgPct =
    gradedItems.reduce(
      (sum, item) => sum + ((item.graderaw ?? 0) / (item.grademax ?? 100)) * 100,
      0
    ) / gradedItems.length;

  return Number(Math.max(0, Math.min(100, avgPct)).toFixed(2));
}

async function runWithConcurrency<T>(
  items: ReadonlyArray<T>,
  limit: number,
  worker: (item: T) => Promise<void>
): Promise<void> {
  if (items.length === 0) return;
  let nextIndex = 0;
  const workerCount = Math.min(limit, items.length);
  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (nextIndex < items.length) {
        const current = nextIndex;
        nextIndex += 1;
        await worker(items[current]);
      }
    })
  );
}

async function callMoodleWs<T>(
  baseUrl: string,
  token: string,
  wsfunction: string,
  params: Record<string, unknown> = {}
): Promise<T> {
  const endpoint = `${normalizeSceleBaseUrl(baseUrl)}/webservice/rest/server.php`;
  const formBody = new URLSearchParams({
    wstoken: token,
    wsfunction,
    moodlewsrestformat: "json",
    ...flattenMoodleParams(params),
  });

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: formBody.toString(),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (err) {
    throw new Error(
      `Gagal menghubungi server SCELE (${wsfunction}): ${
        err instanceof Error ? err.message : "koneksi terputus"
      }`
    );
  }

  if (!response.ok) {
    throw new Error(
      `Server SCELE mengembalikan HTTP ${response.status} pada ${wsfunction}.`
    );
  }

  const data = (await response.json().catch(() => null)) as
    | (T & { exception?: string; errorcode?: string; message?: string })
    | null;

  if (!data) {
    throw new Error(`Respons SCELE tidak valid pada ${wsfunction}.`);
  }

  if (typeof data === "object" && ("exception" in data || "errorcode" in data)) {
    const errorCode = data.errorcode ?? "moodle_error";
    if (AUTH_ERROR_CODES.has(errorCode)) {
      throw new SceleAuthError(
        "Token sesi SCELE kedaluwarsa atau tidak memiliki izin akses. Silakan login ulang.",
        errorCode
      );
    }
    throw new Error(
      data.message || `Permintaan Moodle ${wsfunction} gagal (${errorCode}).`
    );
  }

  return data;
}

export class SceleAdapter implements LmsAdapter {
  readonly provider = "moodle" as const;

  async login(input: {
    baseUrl: string;
    username: string;
    password: string;
  }): Promise<SceleLoginResult> {
    const baseUrl = normalizeSceleBaseUrl(input.baseUrl);
    const body = new URLSearchParams({
      username: input.username,
      password: input.password,
      service: MOODLE_MOBILE_SERVICE,
    });

    let response: Response;
    try {
      response = await fetch(`${baseUrl}/login/token.php`, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: body.toString(),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (err) {
      throw new Error(
        `Tidak dapat terhubung ke server SCELE di ${baseUrl}: ${
          err instanceof Error ? err.message : "koneksi gagal"
        }`
      );
    }

    const tokenData = (await response.json().catch(() => null)) as {
      token?: string;
      error?: string;
      errorcode?: string;
    } | null;

    if (!response.ok || !tokenData) {
      throw new Error(
        `Server login SCELE mengembalikan respons tidak valid (HTTP ${response.status}).`
      );
    }

    if (tokenData.error || !tokenData.token) {
      const code = tokenData.errorcode ?? "invalidlogin";
      if (code === "invalidlogin") {
        throw new SceleAuthError(
          "Username atau password SCELE salah, atau akses ditolak.",
          code
        );
      }
      throw new SceleAuthError(
        tokenData.error ||
          "Autentikasi SCELE gagal. Pastikan akun aktif dan Moodle Mobile Web Service tersedia.",
        code
      );
    }

    const siteInfo = await callMoodleWs<MoodleSiteInfoRaw>(
      baseUrl,
      tokenData.token,
      "core_webservice_get_site_info"
    );

    if (!siteInfo.userid) {
      throw new SceleAuthError(
        "Token berhasil dibuat tetapi profil pengguna SCELE gagal diverifikasi."
      );
    }

    return {
      token: tokenData.token,
      userId: siteInfo.userid,
      username: siteInfo.username || input.username,
      fullName: siteInfo.fullname || siteInfo.username || input.username,
      baseUrl,
    };
  }

  async testConnection(config: {
    baseUrl: string;
    token?: string;
  }): Promise<boolean> {
    if (!config.token) return false;
    try {
      const siteInfo = await callMoodleWs<MoodleSiteInfoRaw>(
        config.baseUrl,
        config.token,
        "core_webservice_get_site_info"
      );
      return Boolean(siteInfo.userid);
    } catch {
      return false;
    }
  }

  async fetchSyncData(config: {
    baseUrl: string;
    token?: string;
    userId?: number;
  }): Promise<LmsSyncResult> {
    if (!config.token) {
      throw new SceleAuthError(
        "Token SCELE tidak ditemukan. Silakan hubungkan akun kembali.",
        "invalidtoken"
      );
    }

    const baseUrl = normalizeSceleBaseUrl(config.baseUrl);
    const token = config.token;

    let userId = config.userId;
    if (!userId) {
      const siteInfo = await callMoodleWs<MoodleSiteInfoRaw>(
        baseUrl,
        token,
        "core_webservice_get_site_info"
      );
      if (!siteInfo.userid) {
        throw new SceleAuthError(
          "Gagal mendapatkan ID pengguna SCELE.",
          "invalidtoken"
        );
      }
      userId = siteInfo.userid;
    }

    const [rawCourses, rawCategories] = await Promise.all([
      callMoodleWs<MoodleCourseRaw[]>(
        baseUrl,
        token,
        "core_enrol_get_users_courses",
        { userid: userId }
      ),
      callMoodleWs<MoodleCategoryRaw[]>(
        baseUrl,
        token,
        "core_course_get_categories"
      ).catch((err) => {
        if (err instanceof SceleAuthError) throw err;
        return [] as MoodleCategoryRaw[];
      }),
    ]);

    const visibleCourses = (Array.isArray(rawCourses) ? rawCourses : []).filter(
      (course) => !course.hidden
    );

    const categoryMap = new Map<number, MoodleCategoryRaw>();
    if (Array.isArray(rawCategories)) {
      for (const category of rawCategories) {
        categoryMap.set(category.id, category);
      }
    }

    const nowMs = Date.now();
    const detected = detectCurrentSemester(visibleCourses, categoryMap, nowMs);

    // Assign sequential 1..14 semester numbers chronologically across detected terms
    const distinctRanks = Array.from(
      new Set(
        detected.courses
          .map((item) => item.termRank)
          .filter((rank): rank is number => rank !== null)
      )
    ).sort((a, b) => a - b);

    const rankToSemesterNumber = new Map<number, number>();
    distinctRanks.forEach((rank, idx) => {
      rankToSemesterNumber.set(rank, Math.min(14, idx + 1));
    });

    const activeCourseTags = detected.courses.filter(
      (item) => item.isCurrentSemester
    );
    const activeCourseIds = activeCourseTags.map((item) => item.course.id);

    const courseById = new Map<number, MoodleCourseRaw>();
    for (const item of detected.courses) {
      courseById.set(item.course.id, item.course);
    }

    // Fetch assignments for active semester courses
    const assignmentRecords = new Map<string, SyncedAssignmentRecord>();
    const assignInstanceIds = new Set<string>();
    const assignIdsToCheckStatus: Array<{
      assignId: number;
      lmsAssignmentId: string;
    }> = [];

    if (activeCourseIds.length > 0) {
      const assignRes = await callMoodleWs<MoodleAssignmentsResponse>(
        baseUrl,
        token,
        "mod_assign_get_assignments",
        { courseids: activeCourseIds }
      ).catch((err) => {
        if (err instanceof SceleAuthError) throw err;
        return { courses: [] } as MoodleAssignmentsResponse;
      });

      for (const assignCourse of assignRes.courses ?? []) {
        const matchedCourse = courseById.get(assignCourse.id);
        const courseName = matchedCourse
          ? cleanCourseName(matchedCourse)
          : (assignCourse.fullname || assignCourse.shortname || "Mata Kuliah").trim();

        for (const assign of assignCourse.assignments ?? []) {
          const lmsAssignmentId = String(assign.id);
          assignInstanceIds.add(lmsAssignmentId);
          assignIdsToCheckStatus.push({
            assignId: assign.id,
            lmsAssignmentId,
          });

          assignmentRecords.set(lmsAssignmentId, {
            lmsAssignmentId,
            lmsCourseId: String(assignCourse.id),
            courseName,
            title: (assign.name || "Tugas SCELE").trim().slice(0, 200),
            dueAt:
              assign.duedate && assign.duedate > 0
                ? new Date(assign.duedate * 1000).toISOString()
                : null,
            status: "todo",
            lmsUrl: assign.cmid
              ? `${baseUrl}/mod/assign/view.php?id=${assign.cmid}`
              : null,
          });
        }
      }
    }

    // Fetch upcoming action events (quizzes, etc.) within 30-day window
    const nowSec = Math.floor(nowMs / 1000);
    const calendarRes = await callMoodleWs<MoodleCalendarEventsResponse>(
      baseUrl,
      token,
      "core_calendar_get_action_events_by_timesort",
      {
        timesortfrom: nowSec - 3600,
        timesortto: nowSec + 30 * 24 * 3600,
        limitnum: 50,
      }
    ).catch((err) => {
      if (err instanceof SceleAuthError) throw err;
      return { events: [] } as MoodleCalendarEventsResponse;
    });

    for (const event of calendarRes.events ?? []) {
      const isAssignModule = event.modulename === "assign";
      const instanceKey = event.instance ? String(event.instance) : "";
      if (isAssignModule && instanceKey && assignInstanceIds.has(instanceKey)) {
        continue;
      }

      const lmsAssignmentId = isAssignModule && instanceKey
        ? instanceKey
        : `${event.modulename ?? "event"}-${event.id}`;

      if (assignmentRecords.has(lmsAssignmentId)) {
        continue;
      }

      const eventCourseId = event.course?.id;
      const matchedCourse = eventCourseId
        ? courseById.get(eventCourseId)
        : undefined;
      const courseName = matchedCourse
        ? cleanCourseName(matchedCourse)
        : (
            event.course?.fullname ||
            event.course?.shortname ||
            "Mata Kuliah SCELE"
          ).trim();

      assignmentRecords.set(lmsAssignmentId, {
        lmsAssignmentId,
        lmsCourseId: eventCourseId ? String(eventCourseId) : null,
        courseName: courseName.slice(0, 160),
        title: (event.name || "Agenda SCELE").trim().slice(0, 200),
        dueAt:
          event.timesort && event.timesort > 0
            ? new Date(event.timesort * 1000).toISOString()
            : null,
        status: "todo",
        lmsUrl: event.url ?? null,
      });
    }

    // Best-effort submission status check with bounded concurrency
    await runWithConcurrency(assignIdsToCheckStatus, 4, async (item) => {
      try {
        const subStatus = await callMoodleWs<MoodleSubmissionStatusResponse>(
          baseUrl,
          token,
          "mod_assign_get_submission_status",
          { assignid: item.assignId }
        );
        if (subStatus.lastattempt?.submission?.status === "submitted") {
          const existing = assignmentRecords.get(item.lmsAssignmentId);
          if (existing) {
            existing.status = "done" as AssignmentStatus;
          }
        }
      } catch (err) {
        if (err instanceof SceleAuthError) throw err;
      }
    });

    // Best-effort gradebook fetch per active course with bounded concurrency
    const scoreByCourseId = new Map<number, number | null>();
    await runWithConcurrency(activeCourseIds, 4, async (courseId) => {
      try {
        const gradesRes = await callMoodleWs<MoodleGradeItemsResponse>(
          baseUrl,
          token,
          "gradereport_user_get_grade_items",
          { courseid: courseId, userid: userId }
        );
        scoreByCourseId.set(courseId, extractCourseNumericScore(gradesRes));
      } catch (err) {
        if (err instanceof SceleAuthError) throw err;
        scoreByCourseId.set(courseId, null);
      }
    });

    const syncedCourses: SyncedCourseRecord[] = detected.courses.map((item) => ({
      lmsCourseId: String(item.course.id),
      code: extractCourseCode(item.course),
      name: cleanCourseName(item.course),
      semester:
        item.termRank !== null
          ? (rankToSemesterNumber.get(item.termRank) ?? 1)
          : 1,
      semesterLabel: item.semesterLabel,
      isCurrentSemester: item.isCurrentSemester,
      credits: 3,
      numericScore: scoreByCourseId.get(item.course.id) ?? null,
    }));

    return {
      activeSemesterLabel: detected.activeSemesterLabel,
      courses: syncedCourses,
      assignments: Array.from(assignmentRecords.values()),
      syncedAt: Date.now(),
    };
  }
}

export const sceleAdapter = new SceleAdapter();
