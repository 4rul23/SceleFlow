import {
  inferDefaultFasilkomCredits,
  type AssignmentStatus,
  type LmsGradeItem,
} from "@ddp/shared";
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
  npm?: string | null;
  cleanFullName?: string;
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
  firstname?: string;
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

interface MoodleGradeItemRaw {
  id?: number;
  itemname?: string | null;
  itemtype?: string;
  itemmodule?: string | null;
  graderaw?: number | null;
  grademin?: number | null;
  grademax?: number | null;
  percentageformatted?: string | null;
}

interface MoodleGradeItemsResponse {
  usergrades?: Array<{
    courseid?: number;
    gradeitems?: MoodleGradeItemRaw[];
  }>;
}

export function normalizeSceleBaseUrl(baseUrl: string): string {
  return baseUrl.trim().replace(/\/+$/, "");
}

export function parseSceleStudentIdentity(
  siteInfo: { fullname?: string; firstname?: string; username?: string },
  idnumber?: string | null
): { npm: string | null; cleanFullName: string } {
  const trimmedId = idnumber?.trim();
  const npm =
    trimmedId && /^\d{10}$/.test(trimmedId)
      ? trimmedId
      : (siteInfo.firstname?.match(/\b(\d{10})\b/)?.[1] ??
        siteInfo.fullname?.match(/\b(\d{10})\b/)?.[1] ??
        null);

  let cleanFullName = "";
  for (const candidate of [siteInfo.fullname, siteInfo.firstname]) {
    if (!candidate) continue;
    const stripped = candidate
      .replace(/\s*-\s*\d{10}\b.*$/, "")
      .replace(/\s+/g, " ")
      .trim();
    if (stripped) {
      cleanFullName = stripped;
      break;
    }
  }

  if (!cleanFullName) {
    cleanFullName =
      siteInfo.fullname?.trim() ||
      siteInfo.firstname?.trim() ||
      siteInfo.username?.trim() ||
      "";
  }

  return { npm, cleanFullName };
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

export interface ParsedAcademicTerm {
  label: string;
  startYear: number;
  order: number;
  sortRank: number;
}

export function parseEntryYearFromNpm(
  npm: string | null | undefined
): number | null {
  if (!npm) return null;
  const match = npm.trim().match(/^(\d{2})\d{8}$/);
  if (!match?.[1]) return null;
  const year = 2000 + Number(match[1]);
  return year >= 2005 && year <= 2040 ? year : null;
}

const PRE_SEMESTER_PATTERNS: ReadonlyArray<RegExp> = [
  /\bmath\s*101\b/i,
  /\bmatrikulasi\b/i,
  /\bpra[- ]?(kuliah|semester|kalkulus)\b/i,
  /\b(psaf|okk|pmb|orientasi)\b/i,
  /\bddp\s*0\b/i,
];

const STANDARD_FASILKOM_SEM1_CODE_PATTERN =
  /^(CSGE601020|CSGE601010|CSCM601150|CSGE601011|CSGE601012|CSIM601100|UIGE6000\d{2})$/i;

const STANDARD_FASILKOM_SEM1_NAME_PATTERNS: ReadonlyArray<RegExp> = [
  /dasar[- ]?dasar\s+pemrograman\s*1\b|\bddp\s*1\b/i,
  /matematika\s+diskr[ei]t\s*1\b|\bmatdis\s*1\b|\bmd\s*1\b/i,
  /pengantar\s+sistem\s+di[gj]ital\b|\bpsd\b/i,
  /\bkalkulus\s*1\b/i,
  /\bmpkt\b|pengembangan\s+karakter|bahasa\s+inggris|bahasa\s+indonesia|\bagama\b|pancasila|kewarganegaraan|academic\s+english/i,
  /pengantar\s+sistem\s+informasi|dasar[- ]?dasar\s+sistem\s+informasi|manajemen\s*(?:&|dan)\s*bisnis|pengantar\s+bisnis/i,
];

export function isPreSemesterNonCreditCourse(
  name: string,
  code: string
): boolean {
  const combined = `${code} ${name}`.trim();
  return PRE_SEMESTER_PATTERNS.some((pattern) => pattern.test(combined));
}

export function isStandardFasilkomSemester1Course(
  name: string,
  code: string
): boolean {
  const trimmedCode = code.trim();
  if (
    trimmedCode.toUpperCase() === "PSD" ||
    STANDARD_FASILKOM_SEM1_CODE_PATTERN.test(trimmedCode)
  ) {
    return true;
  }
  return STANDARD_FASILKOM_SEM1_NAME_PATTERNS.some((pattern) =>
    pattern.test(name)
  );
}

const TERM_ORDER: Record<string, { canonical: string; order: number }> = {
  gasal: { canonical: "Gasal", order: 1 },
  ganjil: { canonical: "Gasal", order: 1 },
  genap: { canonical: "Genap", order: 2 },
  pendek: { canonical: "Pendek", order: 3 },
};

export function parseAcademicTerm(text: string): ParsedAcademicTerm | null {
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
  parsedTerm: ParsedAcademicTerm | null;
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
        parsedTerm: item.parsedTerm,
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
        parsedTerm: item.parsedTerm,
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
      parsedTerm: item.parsedTerm,
    })),
  };
}

const TERM_CODE_PATTERN = /^(GSL|GNP|PDK|SEM)\d{4}$/i;
const SHORTNAME_COURSE_CODE_PATTERN =
  /^\d{4}-(?:GSL|GNP|PDK)-([A-Z0-9_-]+)$/i;

export function extractCourseCode(course: MoodleCourseRaw): string {
  const shortname = (course.shortname ?? "").trim();
  if (shortname) {
    const shortMatch = shortname.match(SHORTNAME_COURSE_CODE_PATTERN);
    if (shortMatch?.[1]) {
      return shortMatch[1].toUpperCase().slice(0, 32);
    }
  }

  const sources = [
    shortname,
    course.fullname ?? "",
    course.displayname ?? "",
  ];
  for (const text of sources) {
    for (const match of text.matchAll(/\b([A-Z]{2,6}\d{4,6})\b/g)) {
      const candidate = match[1];
      if (candidate && !TERM_CODE_PATTERN.test(candidate)) {
        return candidate.slice(0, 32);
      }
    }
  }
  return "";
}

export function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&nbsp;/gi, " ");
}

export function cleanAssignmentTitle(
  raw: string | null | undefined,
  fallback = "Tugas SCELE"
): string {
  const cleaned = decodeHtmlEntities(raw || "")
    .replace(/\s+/g, " ")
    .trim();
  return (cleaned || fallback).slice(0, 200);
}

export function cleanCourseName(course: MoodleCourseRaw): string {
  const rawSource =
    course.fullname || course.displayname || course.shortname || "";
  const decoded = decodeHtmlEntities(rawSource)
    .replace(/^\s*(?:\[(?:Reg|KI|Par|Ext)\]\s*)+/i, "")
    .replace(
      /(?:^|\s)\d{4}(?:\s*[-–/]\s*\d{4})?\s*[-–/]?\s*(?:Semester\s+)?(?:Gasal|Ganjil|Genap|Pendek)\b/gi,
      " "
    )
    .replace(
      /(?:^|\s)(?:Semester\s+)?(?:Gasal|Ganjil|Genap|Pendek)\s+\d{4}(?:\s*[-–/]\s*\d{4})?\b/gi,
      " "
    )
    .replace(/\s+/g, " ")
    .trim();

  return (decoded || `Course ${course.id}`).slice(0, 160);
}

function extractCourseGradeItems(
  response: MoodleGradeItemsResponse
): LmsGradeItem[] {
  const items = response.usergrades?.[0]?.gradeitems;
  if (!items || items.length === 0) return [];

  const result: LmsGradeItem[] = [];
  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    if (!item) continue;
    if (item.itemtype === "course" || item.itemtype === "category") {
      continue;
    }

    const cleanedName = decodeHtmlEntities(item.itemname ?? "")
      .replace(/<[^>]*>/g, "")
      .replace(/\s+/g, " ")
      .trim();

    if (!cleanedName) {
      continue;
    }

    const score =
      typeof item.graderaw === "number" && Number.isFinite(item.graderaw)
        ? Number(item.graderaw.toFixed(2))
        : null;

    const maxScore =
      typeof item.grademax === "number" &&
      Number.isFinite(item.grademax) &&
      item.grademax > 0
        ? Number(item.grademax.toFixed(2))
        : null;

    let percentage: number | null = null;
    if (score !== null && maxScore !== null && maxScore > 0) {
      percentage = Number(
        Math.max(0, Math.min(100, (score / maxScore) * 100)).toFixed(2)
      );
    } else if (item.percentageformatted) {
      const parsed = Number.parseFloat(
        item.percentageformatted.replace(/[^\d.,-]/g, "").replace(",", ".")
      );
      if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 100) {
        percentage = Number(parsed.toFixed(2));
      }
    }

    result.push({
      id:
        item.id !== undefined
          ? String(item.id)
          : `${item.itemtype ?? "item"}-${index}`,
      name: cleanedName,
      itemModule: item.itemmodule?.trim() || item.itemtype?.trim() || null,
      score,
      maxScore,
      percentage,
    });
  }

  return result;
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

  private async resolveStudentIdentity(
    baseUrl: string,
    token: string,
    siteInfo: MoodleSiteInfoRaw
  ): Promise<{ npm: string | null; cleanFullName: string }> {
    let idnumber: string | null = null;
    if (siteInfo.userid) {
      try {
        const users = await callMoodleWs<Array<{ idnumber?: string }>>(
          baseUrl,
          token,
          "core_user_get_users_by_field",
          { field: "id", values: [String(siteInfo.userid)] }
        );
        if (Array.isArray(users) && typeof users[0]?.idnumber === "string") {
          idnumber = users[0].idnumber;
        }
      } catch {
        // Non-fatal: site may restrict user lookup; fall back to siteInfo fields.
      }
    }
    return parseSceleStudentIdentity(siteInfo, idnumber);
  }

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

    const identity = await this.resolveStudentIdentity(
      baseUrl,
      tokenData.token,
      siteInfo
    );
    const cleanFullName =
      identity.cleanFullName ||
      siteInfo.fullname ||
      siteInfo.username ||
      input.username;

    return {
      token: tokenData.token,
      userId: siteInfo.userid,
      username: siteInfo.username || input.username,
      fullName: cleanFullName,
      baseUrl,
      npm: identity.npm,
      cleanFullName,
    };
  }

  /**
   * Verifies a user-supplied Moodle Web Services token against `core_webservice_get_site_info`.
   */
  async loginWithToken(input: {
    baseUrl: string;
    token: string;
  }): Promise<SceleLoginResult> {
    const baseUrl = normalizeSceleBaseUrl(input.baseUrl);
    const token = input.token.trim();

    const siteInfo = await callMoodleWs<MoodleSiteInfoRaw>(
      baseUrl,
      token,
      "core_webservice_get_site_info"
    );

    if (!siteInfo.userid) {
      throw new SceleAuthError(
        "Token SCELE tidak valid atau kedaluwarsa.",
        "invalidtoken"
      );
    }

    const identity = await this.resolveStudentIdentity(baseUrl, token, siteInfo);
    const cleanFullName =
      identity.cleanFullName ||
      siteInfo.fullname ||
      siteInfo.username ||
      "Mahasiswa UI";

    return {
      token,
      userId: siteInfo.userid,
      username: siteInfo.username || "mahasiswa",
      fullName: cleanFullName,
      baseUrl,
      npm: identity.npm,
      cleanFullName,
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
    entryYear?: number | null;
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

    const resolvedCourses = detected.courses.map((item) => {
      let semester = 1;
      let isCurrentSemester = item.isCurrentSemester;
      let isPreEntryAudit = false;

      if (typeof config.entryYear === "number") {
        if (item.parsedTerm) {
          if (item.parsedTerm.startYear < config.entryYear) {
            semester = 1;
            isCurrentSemester = false;
            isPreEntryAudit = true;
          } else {
            const rawSem =
              item.parsedTerm.order === 1
                ? (item.parsedTerm.startYear - config.entryYear) * 2 + 1
                : (item.parsedTerm.startYear - config.entryYear) * 2 + 2;
            semester = Math.max(1, Math.min(14, rawSem));
          }
        }
      } else if (item.termRank !== null) {
        semester = rankToSemesterNumber.get(item.termRank) ?? 1;
      }

      const cleanedName = cleanCourseName(item.course);
      const extractedCode = extractCourseCode(item.course);

      if (
        !isPreEntryAudit &&
        isPreSemesterNonCreditCourse(cleanedName, extractedCode)
      ) {
        isPreEntryAudit = true;
      } else if (
        !isPreEntryAudit &&
        semester === 1 &&
        !isStandardFasilkomSemester1Course(cleanedName, extractedCode)
      ) {
        isPreEntryAudit = true;
      }

      return {
        ...item,
        cleanedName,
        extractedCode,
        semester,
        isCurrentSemester,
        isPreEntryAudit,
      };
    });

    const activeCourseTags = resolvedCourses.filter(
      (item) => item.isCurrentSemester && !item.isPreEntryAudit
    );
    const activeCourseIds = activeCourseTags.map((item) => item.course.id);

    const courseById = new Map<number, MoodleCourseRaw>();
    for (const item of resolvedCourses) {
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
          : cleanCourseName({
              id: assignCourse.id,
              fullname: assignCourse.fullname,
              shortname: assignCourse.shortname,
            });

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
            title: cleanAssignmentTitle(assign.name, "Tugas SCELE"),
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
        : event.course?.fullname || event.course?.shortname
          ? cleanCourseName({
              id: eventCourseId ?? 0,
              fullname: event.course?.fullname,
              shortname: event.course?.shortname,
            })
          : "Mata Kuliah SCELE";

      assignmentRecords.set(lmsAssignmentId, {
        lmsAssignmentId,
        lmsCourseId: eventCourseId ? String(eventCourseId) : null,
        courseName: courseName.slice(0, 160),
        title: cleanAssignmentTitle(event.name, "Agenda SCELE"),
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
    const gradeDataByCourseId = new Map<
      number,
      { numericScore: number | null; gradeItems: LmsGradeItem[] }
    >();
    await runWithConcurrency(activeCourseIds, 4, async (courseId) => {
      try {
        const gradesRes = await callMoodleWs<MoodleGradeItemsResponse>(
          baseUrl,
          token,
          "gradereport_user_get_grade_items",
          { courseid: courseId, userid: userId }
        );
        gradeDataByCourseId.set(courseId, {
          numericScore: extractCourseNumericScore(gradesRes),
          gradeItems: extractCourseGradeItems(gradesRes),
        });
      } catch (err) {
        if (err instanceof SceleAuthError) throw err;
        gradeDataByCourseId.set(courseId, {
          numericScore: null,
          gradeItems: [],
        });
      }
    });

    const syncedCourses: SyncedCourseRecord[] = resolvedCourses.map((item) => {
      const gradeData = gradeDataByCourseId.get(item.course.id);
      return {
        lmsCourseId: String(item.course.id),
        code: item.extractedCode,
        name: item.cleanedName,
        semester: item.semester,
        semesterLabel: item.semesterLabel,
        isCurrentSemester: item.isCurrentSemester,
        isPreEntryAudit: item.isPreEntryAudit,
        credits: inferDefaultFasilkomCredits(
          item.cleanedName,
          item.extractedCode
        ),
        numericScore: gradeData?.numericScore ?? null,
        lmsGradeItems: gradeData?.gradeItems,
      };
    });

    return {
      activeSemesterLabel: detected.activeSemesterLabel,
      courses: syncedCourses,
      assignments: Array.from(assignmentRecords.values()),
      syncedAt: Date.now(),
    };
  }
}

export const sceleAdapter = new SceleAdapter();
