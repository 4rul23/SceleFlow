import { z } from "zod";
import { resolveCourseGrade, type LetterGrade } from "./gpa";

export const rubricComponentCategorySchema = z.enum([
  "kuis",
  "tugas",
  "kelompok",
  "praktikum",
  "uts",
  "uas",
  "partisipasi",
  "lainnya",
]);

export type RubricComponentCategory = z.infer<
  typeof rubricComponentCategorySchema
>;

export const rubricGradeModeSchema = z.enum([
  "projected",
  "accumulated",
  "manual",
]);

export type RubricGradeMode = z.infer<typeof rubricGradeModeSchema>;

export const courseRubricSubItemSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(1).max(120),
  score: z.union([z.null(), z.coerce.number().min(0).max(100)]).default(null),
  lmsGradeItemId: z.string().nullable().optional().default(null),
});

export type CourseRubricSubItem = z.infer<typeof courseRubricSubItemSchema>;

export const courseRubricComponentSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(1).max(120),
  category: rubricComponentCategorySchema,
  weight: z.number().min(0).max(100),
  frequencyNote: z.string().trim().max(60).default(""),
  score: z.union([z.null(), z.coerce.number().min(0).max(100)]).default(null),
  items: z.array(courseRubricSubItemSchema).max(30).optional().default([]),
});

export type CourseRubricComponent = z.infer<typeof courseRubricComponentSchema>;

export const courseRubricSchema = z.object({
  templateKey: z.string().trim().max(40).default("custom"),
  maxScoreCap: z.number().min(1).max(100).default(100),
  gradeMode: rubricGradeModeSchema.default("projected"),
  components: z.array(courseRubricComponentSchema).max(20),
});

export type CourseRubric = z.infer<typeof courseRubricSchema>;

export const lmsGradeItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  itemModule: z.string().nullable(),
  // Moodle grade_items.iteminstance: activity instance id for mod items.
  // Name-proof link from a synced assignment (instance id) to this item.
  itemInstance: z.union([z.string(), z.number()]).nullable().optional(),
  score: z.number().nullable(),
  maxScore: z.number().nullable(),
  percentage: z.number().nullable(),
});

export type LmsGradeItem = z.infer<typeof lmsGradeItemSchema>;

export const RUBRIC_PRESETS = {
  ddp1: {
    templateKey: "ddp1",
    maxScoreCap: 100,
    gradeMode: "projected",
    components: [
      {
        id: "ddp1-lab",
        name: "Praktikum Lab",
        category: "praktikum",
        weight: 10,
        frequencyNote: "10x",
        score: null,
        items: [],
      },
      {
        id: "ddp1-kuis",
        name: "Kuis",
        category: "kuis",
        weight: 10,
        frequencyNote: "Kebijakan kelas",
        score: null,
        items: [],
      },
      {
        id: "ddp1-tp",
        name: "Tugas Proyek Akhir",
        category: "kelompok",
        weight: 15,
        frequencyNote: "1x · Kelompok",
        score: null,
        items: [],
      },
      {
        id: "ddp1-uts",
        name: "UTS",
        category: "uts",
        weight: 30,
        frequencyNote: "1x",
        score: null,
        items: [],
      },
      {
        id: "ddp1-uas",
        name: "UAS",
        category: "uas",
        weight: 40,
        frequencyNote: "1x",
        score: null,
        items: [],
      },
    ],
  },
  matdis1: {
    templateKey: "matdis1",
    maxScoreCap: 100,
    gradeMode: "projected",
    components: [
      {
        id: "matdis1-prequiz",
        name: "Pre-Class Quiz",
        category: "kuis",
        weight: 12,
        frequencyNote: "12x",
        score: null,
        items: [],
      },
      {
        id: "matdis1-inclass",
        name: "Partisipasi & In/Post-Class Quiz",
        category: "partisipasi",
        weight: 28,
        frequencyNote: "7x",
        score: null,
        items: [],
      },
      {
        id: "matdis1-uts",
        name: "UTS",
        category: "uts",
        weight: 30,
        frequencyNote: "1x",
        score: null,
        items: [],
      },
      {
        id: "matdis1-uas",
        name: "UAS",
        category: "uas",
        weight: 30,
        frequencyNote: "1x",
        score: null,
        items: [],
      },
    ],
  },
  kalkulus1: {
    templateKey: "kalkulus1",
    maxScoreCap: 100,
    gradeMode: "projected",
    components: [
      {
        id: "kalkulus1-tugas-ind",
        name: "Tugas Individu",
        category: "tugas",
        weight: 15,
        frequencyNote: "4x",
        score: null,
        items: [],
      },
      {
        id: "kalkulus1-tugas-kel",
        name: "Tugas Kelompok",
        category: "kelompok",
        weight: 10,
        frequencyNote: "2x",
        score: null,
        items: [],
      },
      {
        id: "kalkulus1-kuis",
        name: "Kuis / Latihan Kelas",
        category: "kuis",
        weight: 15,
        frequencyNote: "Kebijakan kelas",
        score: null,
        items: [],
      },
      {
        id: "kalkulus1-uts",
        name: "UTS",
        category: "uts",
        weight: 30,
        frequencyNote: "1x",
        score: null,
        items: [],
      },
      {
        id: "kalkulus1-uas",
        name: "UAS",
        category: "uas",
        weight: 30,
        frequencyNote: "1x",
        score: null,
        items: [],
      },
    ],
  },
  psd: {
    templateKey: "psd",
    maxScoreCap: 100,
    gradeMode: "projected",
    components: [
      {
        id: "psd-lab",
        name: "Praktikum Lab",
        category: "praktikum",
        weight: 15,
        frequencyNote: "8x",
        score: null,
        items: [],
      },
      {
        id: "psd-tugas",
        name: "Tugas Mandiri",
        category: "tugas",
        weight: 10,
        frequencyNote: "8x",
        score: null,
        items: [],
      },
      {
        id: "psd-kuis",
        name: "Kuis",
        category: "kuis",
        weight: 10,
        frequencyNote: "7x",
        score: null,
        items: [],
      },
      {
        id: "psd-proyek",
        name: "Proyek Akhir Kelompok",
        category: "kelompok",
        weight: 15,
        frequencyNote: "1x",
        score: null,
        items: [],
      },
      {
        id: "psd-uts",
        name: "UTS",
        category: "uts",
        weight: 25,
        frequencyNote: "1x",
        score: null,
        items: [],
      },
      {
        id: "psd-uas",
        name: "UAS",
        category: "uas",
        weight: 25,
        frequencyNote: "1x",
        score: null,
        items: [],
      },
    ],
  },
  mpkt: {
    templateKey: "mpkt",
    maxScoreCap: 100,
    gradeMode: "projected",
    components: [
      {
        id: "mpkt-kelompok",
        name: "Tugas Kelompok / Proyek",
        category: "kelompok",
        weight: 35,
        frequencyNote: "Kelompok",
        score: null,
        items: [],
      },
      {
        id: "mpkt-esai",
        name: "Esai & Tugas Individu",
        category: "tugas",
        weight: 25,
        frequencyNote: "Individu",
        score: null,
        items: [],
      },
      {
        id: "mpkt-partisipasi",
        name: "Partisipasi & Diskusi",
        category: "partisipasi",
        weight: 15,
        frequencyNote: "Mingguan",
        score: null,
        items: [],
      },
      {
        id: "mpkt-evaluasi",
        name: "Evaluasi / Ujian",
        category: "uas",
        weight: 25,
        frequencyNote: "1x",
        score: null,
        items: [],
      },
    ],
  },
  bing: {
    templateKey: "bing",
    maxScoreCap: 100,
    gradeMode: "projected",
    components: [
      {
        id: "bing-tugas",
        name: "Tugas & Esai",
        category: "tugas",
        weight: 30,
        frequencyNote: "Berkala",
        score: null,
        items: [],
      },
      {
        id: "bing-presentasi",
        name: "Presentasi Kelompok",
        category: "kelompok",
        weight: 20,
        frequencyNote: "1x",
        score: null,
        items: [],
      },
      {
        id: "bing-uts",
        name: "UTS",
        category: "uts",
        weight: 25,
        frequencyNote: "1x",
        score: null,
        items: [],
      },
      {
        id: "bing-uas",
        name: "UAS",
        category: "uas",
        weight: 25,
        frequencyNote: "1x",
        score: null,
        items: [],
      },
    ],
  },
  "exam-task": {
    templateKey: "exam-task",
    maxScoreCap: 100,
    gradeMode: "projected",
    components: [
      {
        id: "exam-task-tugas",
        name: "Tugas & Kuis",
        category: "tugas",
        weight: 40,
        frequencyNote: "Berkala",
        score: null,
        items: [],
      },
      {
        id: "exam-task-uts",
        name: "UTS",
        category: "uts",
        weight: 30,
        frequencyNote: "1x",
        score: null,
        items: [],
      },
      {
        id: "exam-task-uas",
        name: "UAS",
        category: "uas",
        weight: 30,
        frequencyNote: "1x",
        score: null,
        items: [],
      },
    ],
  },
  "project-lab": {
    templateKey: "project-lab",
    maxScoreCap: 100,
    gradeMode: "projected",
    components: [
      {
        id: "project-lab-praktikum",
        name: "Praktikum & Lab",
        category: "praktikum",
        weight: 25,
        frequencyNote: "Berkala",
        score: null,
        items: [],
      },
      {
        id: "project-lab-proyek",
        name: "Proyek Kelompok",
        category: "kelompok",
        weight: 35,
        frequencyNote: "Kelompok",
        score: null,
        items: [],
      },
      {
        id: "project-lab-uts",
        name: "UTS",
        category: "uts",
        weight: 20,
        frequencyNote: "1x",
        score: null,
        items: [],
      },
      {
        id: "project-lab-uas",
        name: "UAS",
        category: "uas",
        weight: 20,
        frequencyNote: "1x",
        score: null,
        items: [],
      },
    ],
  },
} satisfies Record<string, CourseRubric>;

export type RubricPresetKey = keyof typeof RUBRIC_PRESETS;

export const RUBRIC_PRESET_LABELS: Record<RubricPresetKey, string> = {
  ddp1: "BRP DDP 1 (105%)",
  matdis1: "BRP Matdis 1",
  kalkulus1: "BRP Kalkulus 1",
  psd: "BRP PSD",
  mpkt: "BRP MPKT",
  bing: "BRP B. Inggris",
  "exam-task": "Ujian & Tugas",
  "project-lab": "Proyek & Praktikum",
};

export function cloneRubric(rubric: CourseRubric): CourseRubric {
  return {
    templateKey: rubric.templateKey,
    maxScoreCap: rubric.maxScoreCap,
    gradeMode: rubric.gradeMode,
    components: rubric.components.map((component) => ({
      ...component,
      items: (component.items ?? []).map((item) => ({ ...item })),
    })),
  };
}

const FOUR_CREDIT_PATTERNS: ReadonlyArray<RegExp> = [
  /dasar[- ]?dasar\s+pemrograman\s*[12]\b|\bddp\s*[12]\b|\bCSGE60102[01]\b/i,
  /pengantar\s+sistem\s+di[gj]ital|\bsistem\s+di[gj]ital|\bpsd\b|\bCSCM601150\b/i,
  /\bmpkt\b|pengembangan\s+karakter|\bUIGE600001\b/i,
  /struktur\s+data\s*(?:&|dan)\s*algoritma|\bsda\b|\bCSGE602040\b/i,
  /basis\s+data|\bbasdat\b|\bCSGE602070\b|\bCSCM602223\b/i,
  /sistem\s+operasi|operating\s+systems?|\bCSGE602055\b|\bCSCM602250\b/i,
  /pengantar\s+organisasi\s+komputer|\bpok\b|\bCSCM602151\b/i,
  /pemrograman\s+berbasis\s+platform|\bpbp\b|\bCSGE602022\b/i,
  /jaringan\s+komputer|\bjarkom\b|\bCSCM602251\b/i,
];

const TWO_CREDIT_PATTERNS: ReadonlyArray<RegExp> = [
  /bahasa\s+inggris|academic\s+english|\bUIGE60000[23]\b/i,
];

/**
 * Infers standard Fasilkom UI SKS credits from course name and code.
 */
export function inferDefaultFasilkomCredits(
  courseName: string,
  courseCode = ""
): number {
  const combined = `${courseCode} ${courseName}`.trim();
  if (FOUR_CREDIT_PATTERNS.some((pattern) => pattern.test(combined))) {
    return 4;
  }
  if (TWO_CREDIT_PATTERNS.some((pattern) => pattern.test(combined))) {
    return 2;
  }
  return 3;
}

/**
 * Returns a fresh clone of the best-matching BRP preset rubric or `"exam-task"`.
 */
export function getDefaultCourseRubric(
  courseName: string,
  courseCode = ""
): CourseRubric {
  const combined = `${courseCode} ${courseName}`.trim();

  if (
    /dasar[- ]?dasar\s+pemrograman\s*1\b|\bddp\s*1\b|\bCSGE601020\b/i.test(
      combined
    )
  ) {
    return cloneRubric(RUBRIC_PRESETS.ddp1);
  }
  if (
    /matematika\s+diskr[ei]t\s*1\b|\bmatdis\s*1\b|\bmd\s*1\b|\bCSGE601010\b/i.test(
      combined
    )
  ) {
    return cloneRubric(RUBRIC_PRESETS.matdis1);
  }
  if (/\bkalkulus\s*1\b|\bCSGE601011\b/i.test(combined)) {
    return cloneRubric(RUBRIC_PRESETS.kalkulus1);
  }
  if (
    /pengantar\s+sistem\s+di[gj]ital|\bsistem\s+di[gj]ital|\bpsd\b|\bCSCM601150\b/i.test(
      combined
    )
  ) {
    return cloneRubric(RUBRIC_PRESETS.psd);
  }
  if (/\bmpkt\b|pengembangan\s+karakter|\bUIGE600001\b/i.test(combined)) {
    return cloneRubric(RUBRIC_PRESETS.mpkt);
  }
  if (/bahasa\s+inggris|academic\s+english|\bUIGE600002\b/i.test(combined)) {
    return cloneRubric(RUBRIC_PRESETS.bing);
  }

  return cloneRubric(RUBRIC_PRESETS["exam-task"]);
}

export function parsePlannedItemCount(frequencyNote: string): number | null {
  const match = /(\d+)\s*x\b/i.exec(frequencyNote);
  if (!match || !match[1]) {
    return null;
  }
  const parsed = Number.parseInt(match[1], 10);
  if (!Number.isFinite(parsed) || parsed < 2 || parsed > 30) {
    return null;
  }
  return parsed;
}

function deriveSubItemPrefix(
  component: Pick<CourseRubricComponent, "name" | "category">
): string {
  const name = component.name.trim();
  if (/pre[- ]?class/i.test(name)) {
    return "Pre-Class Quiz";
  }
  if (component.category === "kuis" || /kuis|quiz/i.test(name)) {
    return "Kuis";
  }
  if (component.category === "praktikum" || /lab|praktikum/i.test(name)) {
    return "Lab";
  }
  if (/individu/i.test(name)) {
    return "Tugas Individu";
  }
  if (/mandiri/i.test(name)) {
    return "Tugas Mandiri";
  }
  if (component.category === "kelompok") {
    return "Tugas Kelompok";
  }
  if (/refleksi/i.test(name)) {
    return "Refleksi";
  }
  if (component.category === "tugas") {
    return "Tugas";
  }

  const stripped = name
    .replace(/\s*\([^)]*\)\s*/g, " ")
    .replace(/[-–:/]+$/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);
  return stripped || "Item";
}

export function generateDefaultSubItems(
  component: Pick<
    CourseRubricComponent,
    "id" | "name" | "category" | "frequencyNote"
  >,
  count?: number
): CourseRubricSubItem[] {
  const rawCount =
    count ?? parsePlannedItemCount(component.frequencyNote) ?? 5;
  const n = Math.max(
    1,
    Math.min(30, Number.isFinite(rawCount) ? Math.trunc(rawCount) : 5)
  );
  const prefix = deriveSubItemPrefix(component);

  const items: CourseRubricSubItem[] = [];
  for (let i = 1; i <= n; i += 1) {
    items.push({
      id: `${component.id}-item-${i}`,
      name: `${prefix} ${i}`,
      score: null,
      lmsGradeItemId: null,
    });
  }
  return items;
}

const NON_ASSESSMENT_LMS_MODULES = new Set([
  "hvp",
  "scorm",
  "lesson",
  "page",
  "url",
  "forum",
  "resource",
]);

// Hard noise: dropped even when the LMS item carries a score (latihan /
// past-year exam copies are deliberately excluded from the rubric).
const HARD_PRACTICE_OR_NOISE_TITLE_PATTERNS: ReadonlyArray<RegExp> = [
  /\b(latihan|pemanasan|try\s*out|tryout|simulasi|mock|contoh|belajar\s+mandiri|exercise|practice)\b/i,
  /from\s+slide/i,
  /\[kelas\s+[a-z]{1,2}\]/i,
  /\bkelas\s+[a-h]\b.*\b(?:latihan|due)\b/i,
  /\b(?:uts|uas)\s+(?:(?:gasal|genap)\s+)?202[0-5]\b/i,
  /^quiz\s+[12]\s*[:\u2013\u2014-]\s*.*feb\s+2026/i,
];

// Soft noise: lab items with a name suffix ("Lab 09-Tito"). Dropped only
// while ungraded; a graded lab item is a real score regardless of name.
const SOFT_PRACTICE_OR_NOISE_TITLE_PATTERNS: ReadonlyArray<RegExp> = [
  /tito(\s+harland)?/i,
  /\blab\s*0?\d+\s*[-\u2013\u2014]\s*[a-z]{3,}/i,
];

function matchesHardPracticeTitlePattern(name: string): boolean {
  return HARD_PRACTICE_OR_NOISE_TITLE_PATTERNS.some((pattern) =>
    pattern.test(name)
  );
}

function matchesSoftPracticeTitlePattern(name: string): boolean {
  return SOFT_PRACTICE_OR_NOISE_TITLE_PATTERNS.some((pattern) =>
    pattern.test(name)
  );
}

/**
 * Returns true for practice, ungraded module, section-specific, or past-year LMS noise items.
 * Hard patterns always count; soft lab-suffix patterns only count while
 * the item has no score (pass `hasScore` for graded-aware callers).
 */
export function isPracticeOrNonGradedItem(
  name: string,
  itemModule?: string | null,
  hasScore = false
): boolean {
  const mod = (itemModule ?? "").trim().toLowerCase();
  if (mod && NON_ASSESSMENT_LMS_MODULES.has(mod)) {
    return true;
  }
  if (matchesHardPracticeTitlePattern(name)) {
    return true;
  }
  return matchesSoftPracticeTitlePattern(name) && !hasScore;
}

/**
 * Returns true when a rubric component represents a single-sitting UTS or UAS exam.
 */
export function isSingleItemExamComponent(
  component: Pick<CourseRubricComponent, "category">
): boolean {
  return component.category === "uts" || component.category === "uas";
}

function isUngradedLmsItem(item: LmsGradeItem): boolean {
  return item.score === null && item.percentage === null;
}

function normalizeGradeItemStem(name: string): string {
  const trimmed = name.replace(/\s+/g, " ").trim().toLowerCase();
  const examPartMatch = /^(uts|uas)\s+bag\.?\s*([ab])\b/i.exec(trimmed);
  if (examPartMatch) {
    return `${examPartMatch[1]} bag ${examPartMatch[2]}`;
  }
  return trimmed
    .replace(
      /\s*[-\u2013\u2014]\s*(?:senin|selasa|rabu|kamis|jumat|sabtu|minggu)\b.*$/i,
      ""
    )
    .replace(/\s+/g, " ")
    .trim();
}

export function filterMeaningfulLmsGradeItems(
  lmsGradeItems: ReadonlyArray<LmsGradeItem>
): LmsGradeItem[] {
  const filtered = lmsGradeItems.filter((item) => {
    if (matchesHardPracticeTitlePattern(item.name)) {
      return false;
    }
    if (
      matchesSoftPracticeTitlePattern(item.name) &&
      isUngradedLmsItem(item)
    ) {
      return false;
    }

    if (isUngradedLmsItem(item)) {
      const mod = (item.itemModule ?? "").trim().toLowerCase();
      if (NON_ASSESSMENT_LMS_MODULES.has(mod)) {
        return false;
      }
    }

    return true;
  });

  const gradedStems = new Set<string>();
  for (const item of filtered) {
    if (!isUngradedLmsItem(item)) {
      gradedStems.add(normalizeGradeItemStem(item.name));
    }
  }

  return filtered.filter((item) => {
    if (!isUngradedLmsItem(item)) {
      return true;
    }
    const stem = normalizeGradeItemStem(item.name);
    return !gradedStems.has(stem);
  });
}

function findBestMatchingComponent(
  components: ReadonlyArray<CourseRubricComponent>,
  item: LmsGradeItem
): CourseRubricComponent | undefined {
  const name = item.name;
  const mod = (item.itemModule ?? "").trim().toLowerCase();

  if (/\buts\b|ujian\s+tengah/i.test(name)) {
    return (
      components.find((c) => c.category === "uts") ??
      components.find((c) => /\buts\b|ujian\s+tengah/i.test(c.name))
    );
  }

  if (/\buas\b|ujian\s+akhir/i.test(name)) {
    return (
      components.find((c) => c.category === "uas") ??
      components.find((c) => /\buas\b|ujian\s+akhir/i.test(c.name))
    );
  }

  if (/\blab\d*\b|praktikum/i.test(name)) {
    return (
      components.find((c) => c.category === "praktikum") ??
      components.find((c) => /\blab\d*\b|praktikum/i.test(c.name))
    );
  }

  if (/\b(?:quiz|kuis)\d*\b/i.test(name)) {
    if (/pre[- ]?class|preclass/i.test(name)) {
      const preClass = components.find((c) =>
        /pre[- ]?class|preclass/i.test(c.name)
      );
      if (preClass) return preClass;
    } else if (/post[- ]?class|in[- ]?class|partisipasi/i.test(name)) {
      const inPost = components.find((c) =>
        /in\/?post|partisipasi/i.test(c.name)
      );
      if (inPost) return inPost;
    }

    return (
      components.find((c) => c.category === "kuis") ??
      components.find((c) => /kuis|quiz/i.test(c.name))
    );
  }

  if (/kelompok|proyek/i.test(name)) {
    return (
      components.find((c) => c.category === "kelompok") ??
      components.find((c) => /kelompok|proyek/i.test(c.name))
    );
  }

  if (/refleksi/i.test(name)) {
    return components.find((c) => /refleksi/i.test(c.name));
  }

  if (/tugas|\btm\s*\d+|\bpr\b|esai/i.test(name) || mod === "assign") {
    if (/individu/i.test(name)) {
      const ind =
        components.find(
          (c) => c.category === "tugas" && /individu/i.test(c.name)
        ) ?? components.find((c) => /individu/i.test(c.name));
      if (ind) return ind;
    }
    return (
      components.find(
        (c) => c.category === "tugas" && /individu/i.test(c.name)
      ) ?? components.find((c) => c.category === "tugas")
    );
  }

  return undefined;
}

export function matchLmsGradeItemsToComponents(
  components: ReadonlyArray<CourseRubricComponent>,
  lmsGradeItems: ReadonlyArray<LmsGradeItem>
): Record<string, LmsGradeItem[]> {
  const matched: Record<string, LmsGradeItem[]> = {};
  for (const component of components) {
    matched[component.id] = [];
  }

  const meaningful = filterMeaningfulLmsGradeItems(lmsGradeItems);
  for (const item of meaningful) {
    const target = findBestMatchingComponent(components, item);
    if (target) {
      matched[target.id].push(item);
    }
  }

  return matched;
}

function extractLmsPct(item: LmsGradeItem): number | null {
  if (item.percentage !== null && Number.isFinite(item.percentage)) {
    return Number(Math.max(0, Math.min(100, item.percentage)).toFixed(2));
  }
  if (
    item.score !== null &&
    Number.isFinite(item.score) &&
    item.maxScore !== null &&
    Number.isFinite(item.maxScore) &&
    item.maxScore > 0
  ) {
    return Number(
      Math.max(0, Math.min(100, (item.score / item.maxScore) * 100)).toFixed(2)
    );
  }
  return null;
}

function resolveCombinedExamScore(
  matched: ReadonlyArray<LmsGradeItem>,
  fallbackScore: number | null
): number | null {
  const graded = matched.filter((item) => extractLmsPct(item) !== null);
  if (graded.length === 0) {
    return fallbackScore;
  }
  if (graded.length === 1) {
    return extractLmsPct(graded[0]);
  }

  const withRawScores = graded.filter(
    (item) =>
      item.score !== null &&
      Number.isFinite(item.score) &&
      item.maxScore !== null &&
      Number.isFinite(item.maxScore) &&
      item.maxScore > 0
  );
  if (withRawScores.length === graded.length) {
    const totalScore = withRawScores.reduce((acc, item) => acc + item.score!, 0);
    const totalMax = withRawScores.reduce(
      (acc, item) => acc + item.maxScore!,
      0
    );
    if (totalMax > 0) {
      return Number(
        Math.max(0, Math.min(100, (totalScore / totalMax) * 100)).toFixed(2)
      );
    }
  }

  const pcts = graded
    .map((item) => extractLmsPct(item))
    .filter((pct): pct is number => pct !== null);
  if (pcts.length === 0) {
    return fallbackScore;
  }
  return Number(
    (pcts.reduce((acc, pct) => acc + pct, 0) / pcts.length).toFixed(2)
  );
}

export function hydrateRubricWithLmsItems(
  rubric: CourseRubric,
  lmsGradeItems: ReadonlyArray<LmsGradeItem>
): CourseRubric {
  const cloned = cloneRubric(rubric);
  const matchedMap = matchLmsGradeItemsToComponents(
    cloned.components,
    lmsGradeItems
  );

  return {
    ...cloned,
    components: cloned.components.map((component) => {
      const planned = parsePlannedItemCount(component.frequencyNote);
      const matched = matchedMap[component.id] ?? [];

      if (isSingleItemExamComponent(component)) {
        return {
          ...component,
          frequencyNote: "1x",
          items: [],
          score: resolveCombinedExamScore(matched, component.score ?? null),
        };
      }

      if (matched.length >= 2 || (planned !== null && planned >= 2)) {
        const subItems: CourseRubricSubItem[] = matched
          .slice(0, 30)
          .map((item) => ({
            id: `lms-${item.id}`,
            name: item.name.trim().slice(0, 120) || "Item",
            score: extractLmsPct(item),
            lmsGradeItemId: item.id,
          }));

        if (planned !== null && subItems.length < planned) {
          const targetCount = Math.min(30, planned);
          const prefix = deriveSubItemPrefix(component);
          for (let idx = subItems.length + 1; idx <= targetCount; idx += 1) {
            subItems.push({
              id: `${component.id}-item-${idx}`,
              name: `${prefix} ${idx}`,
              score: null,
              lmsGradeItemId: null,
            });
          }
        }

        const clampedSubItems = subItems.slice(0, 30);
        const graded = clampedSubItems.filter((s) => s.score !== null);
        const avg =
          graded.length > 0
            ? Number(
                (
                  graded.reduce((acc, s) => acc + s.score!, 0) / graded.length
                ).toFixed(2)
              )
            : null;

        return {
          ...component,
          items: clampedSubItems,
          score: avg,
        };
      }

      if (matched.length === 1) {
        return {
          ...component,
          items: [],
          score: extractLmsPct(matched[0]),
        };
      }

      return {
        ...component,
        items: (component.items ?? []).map((s) => ({ ...s })),
      };
    }),
  };
}

function refreshNameKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function refreshStemKey(
  nameKey: string
): { kind: string; num: number } | null {
  const match =
    /\b(pre class quiz|tugas individu|tugas kelompok|tugas mandiri|lab|kuis|quiz|tugas|tm|pr)\s*(\d+)\b/.exec(
      nameKey
    );
  if (!match) return null;
  return {
    kind: match[1] === "quiz" ? "kuis" : match[1],
    num: Number.parseInt(match[2], 10),
  };
}

/**
 * Refresh a stored rubric's scores from current LMS grade items without
 * changing its structure: linked sub-items take the item's current
 * percentage, unlinked planned slots adopt a matched item by exact name
 * or kind+number stem, and single-exam components recompute from their
 * matched items. Manual gradeMode rubrics are returned unchanged.
 * Mirrors `refresh_rubric_scores_from_grade_items` in the Python API.
 */
export function refreshRubricScoresFromGradeItems(
  rubric: CourseRubric,
  lmsGradeItems: ReadonlyArray<LmsGradeItem>
): CourseRubric {
  const cloned = cloneRubric(rubric);
  if (cloned.gradeMode === "manual" || lmsGradeItems.length === 0) {
    return cloned;
  }

  const pctById = new Map<string, number | null>();
  for (const item of lmsGradeItems) {
    const key = String(item.id);
    const pct = extractLmsPct(item);
    if (!pctById.has(key) || (pctById.get(key) === null && pct !== null)) {
      pctById.set(key, pct);
    }
  }

  const matchedMap = matchLmsGradeItemsToComponents(
    cloned.components,
    lmsGradeItems
  );
  const linkedIds = new Set<string>();
  for (const component of cloned.components) {
    for (const sub of component.items ?? []) {
      if (sub.lmsGradeItemId) linkedIds.add(String(sub.lmsGradeItemId));
    }
  }

  cloned.components = cloned.components.map((component) => {
    const matched = matchedMap[component.id] ?? [];
    if (isSingleItemExamComponent(component)) {
      return {
        ...component,
        score: resolveCombinedExamScore(matched, component.score ?? null),
      };
    }
    const items = (component.items ?? []).map((sub) => {
      if (sub.lmsGradeItemId) {
        return pctById.has(String(sub.lmsGradeItemId))
          ? { ...sub, score: pctById.get(String(sub.lmsGradeItemId)) ?? null }
          : sub;
      }
      const subKey = refreshNameKey(sub.name);
      const subStem = refreshStemKey(subKey);
      let adopted: LmsGradeItem | undefined;
      for (const item of matched) {
        if (linkedIds.has(String(item.id))) continue;
        const itemKey = refreshNameKey(item.name);
        if (itemKey === subKey) {
          adopted = item;
          break;
        }
        const itemStem = refreshStemKey(itemKey);
        if (
          adopted === undefined &&
          subStem !== null &&
          itemStem !== null &&
          itemStem.kind === subStem.kind &&
          itemStem.num === subStem.num
        ) {
          adopted = item;
        }
      }
      if (adopted) {
        linkedIds.add(String(adopted.id));
        return {
          ...sub,
          lmsGradeItemId: String(adopted.id),
          score: extractLmsPct(adopted),
        };
      }
      return sub;
    });
    return { ...component, items };
  });
  return cloned;
}

export function resolveEffectiveRubric(course: {
  name: string;
  code: string;
  rubric?: CourseRubric | null;
  lmsGradeItems?: ReadonlyArray<LmsGradeItem>;
}): CourseRubric {
  if (course.rubric) {
    const cloned = cloneRubric(course.rubric);
    return course.lmsGradeItems && course.lmsGradeItems.length > 0
      ? refreshRubricScoresFromGradeItems(cloned, course.lmsGradeItems)
      : cloned;
  }
  return hydrateRubricWithLmsItems(
    getDefaultCourseRubric(course.name, course.code),
    course.lmsGradeItems ?? []
  );
}

export interface RubricComponentEvaluation {
  hasSubItems: boolean;
  totalCount: number;
  gradedCount: number;
  averageScore: number | null;
  gradedWeight: number;
  contribution: number | null;
}

export function getComponentEffectiveEvaluation(
  component: CourseRubricComponent
): RubricComponentEvaluation {
  const weight = Number.isFinite(component.weight)
    ? Math.max(0, component.weight)
    : 0;
  const subItems = component.items ?? [];

  if (subItems.length > 0) {
    const totalCount = subItems.length;
    const gradedItems = subItems.filter(
      (i) => i.score !== null && Number.isFinite(i.score)
    );
    const gradedCount = gradedItems.length;
    const sum = gradedItems.reduce(
      (acc, i) => acc + Math.max(0, Math.min(100, i.score!)),
      0
    );
    const averageScore =
      gradedCount > 0 ? Number((sum / gradedCount).toFixed(2)) : null;
    const gradedWeight =
      gradedCount > 0
        ? Number((weight * (gradedCount / totalCount)).toFixed(4))
        : 0;
    const contribution =
      gradedCount > 0
        ? Number(((sum / totalCount) * (weight / 100)).toFixed(2))
        : null;

    return {
      hasSubItems: true,
      totalCount,
      gradedCount,
      averageScore,
      gradedWeight,
      contribution,
    };
  }

  const hasScore = component.score !== null && Number.isFinite(component.score);
  const clampedScore = hasScore
    ? Math.max(0, Math.min(100, component.score!))
    : null;

  return {
    hasSubItems: false,
    totalCount: 0,
    gradedCount: hasScore ? 1 : 0,
    averageScore: clampedScore,
    gradedWeight: hasScore ? weight : 0,
    contribution:
      clampedScore !== null
        ? Number(((clampedScore * weight) / 100).toFixed(2))
        : null,
  };
}

export type TargetRequirementStatus =
  | "secured"
  | "complete"
  | "reachable"
  | "unreachable";

export interface TargetGradeRequirement {
  letter: Extract<LetterGrade, "A" | "A-" | "B+" | "B">;
  targetMin: number;
  status: TargetRequirementStatus;
  requiredAvg: number | null;
}

export interface TargetComponentRequirement {
  letter: "A" | "A-" | "B+" | "B";
  targetMin: number;
  componentId: string;
  componentName: string;
  category: string;
  remainingWeight: number;
  assumedOthersAvg: number | null;
  requiredScore: number | null;
  status: "secured" | "reachable" | "unreachable";
}

export interface CourseRubricEvaluation {
  totalWeight: number;
  gradedWeight: number;
  ungradedWeight: number;
  rawAccumulated: number;
  accumulatedScore: number;
  projectedScore: number | null;
  effectiveScore: number | null;
  letterGrade: LetterGrade | null;
  gradePoint: number | null;
  requiredRemainingFor: TargetGradeRequirement[];
  requiredPerComponent: TargetComponentRequirement[];
}

const TARGET_GRADE_THRESHOLDS: ReadonlyArray<{
  letter: Extract<LetterGrade, "A" | "A-" | "B+" | "B">;
  targetMin: number;
}> = [
  { letter: "A", targetMin: 85 },
  { letter: "A-", targetMin: 80 },
  { letter: "B+", targetMin: 75 },
  { letter: "B", targetMin: 70 },
];

export function evaluateCourseRubric(
  rubric: CourseRubric
): CourseRubricEvaluation {
  const cap = Number.isFinite(rubric.maxScoreCap)
    ? Math.max(1, Math.min(100, rubric.maxScoreCap))
    : 100;

  let totalWeight = 0;
  let gradedWeight = 0;
  let rawAccumulated = 0;
  const remainingComponents: Array<{
    componentId: string;
    componentName: string;
    category: string;
    remainingWeight: number;
  }> = [];

  for (const component of rubric.components) {
    const weight = Number.isFinite(component.weight)
      ? Math.max(0, component.weight)
      : 0;
    totalWeight += weight;

    const compEval = getComponentEffectiveEvaluation(component);
    const remainingWeight = Number(
      (weight - compEval.gradedWeight).toFixed(2)
    );
    if (remainingWeight > 0) {
      remainingComponents.push({
        componentId: component.id,
        componentName: component.name,
        category: component.category,
        remainingWeight,
      });
    }
    if (compEval.hasSubItems) {
      if (compEval.gradedCount > 0) {
        const subItems = component.items ?? [];
        const sum = subItems.reduce(
          (acc, item) =>
            item.score !== null && Number.isFinite(item.score)
              ? acc + Math.max(0, Math.min(100, item.score))
              : acc,
          0
        );
        gradedWeight += compEval.gradedWeight;
        rawAccumulated += (sum / compEval.totalCount) * (weight / 100);
      }
    } else if (compEval.averageScore !== null) {
      gradedWeight += compEval.gradedWeight;
      rawAccumulated += (compEval.averageScore * weight) / 100;
    }
  }

  const roundedTotalWeight = Number(totalWeight.toFixed(2));
  const roundedGradedWeight = Number(gradedWeight.toFixed(2));
  const ungradedWeight = Number(
    Math.max(0, roundedTotalWeight - roundedGradedWeight).toFixed(2)
  );
  const roundedRawAccumulated = Number(rawAccumulated.toFixed(2));
  const accumulatedScore = Number(Math.min(cap, rawAccumulated).toFixed(2));

  const projectedScore =
    gradedWeight > 0
      ? Number(
          Math.min(
            cap,
            (rawAccumulated / gradedWeight) * Math.min(totalWeight, cap)
          ).toFixed(2)
        )
      : null;

  const effectiveScore =
    rubric.gradeMode === "accumulated" ? accumulatedScore : projectedScore;

  const resolvedGrade = resolveCourseGrade({
    numericScore: gradedWeight > 0 ? effectiveScore : null,
  });

  const requiredRemainingFor: TargetGradeRequirement[] =
    TARGET_GRADE_THRESHOLDS.map(({ letter, targetMin }) => {
      if (rawAccumulated >= targetMin) {
        return {
          letter,
          targetMin,
          status: "secured",
          requiredAvg: 0,
        };
      }

      if (ungradedWeight <= 0) {
        return {
          letter,
          targetMin,
          status: "complete",
          requiredAvg: null,
        };
      }

      const rawRequired = ((targetMin - rawAccumulated) / ungradedWeight) * 100;
      if (rawRequired <= 100) {
        return {
          letter,
          targetMin,
          status: "reachable",
          requiredAvg: Number(Math.max(0, Math.min(100, rawRequired)).toFixed(1)),
        };
      }

      return {
        letter,
        targetMin,
        status: "unreachable",
        requiredAvg: null,
      };
    });

  // Per-component required scores, using the ROUNDED accumulated /
  // graded / ungraded weights so the result matches the displayed
  // numbers and the Python mirror exactly. Assumes every other
  // remaining component scores at the current graded average; when
  // nothing is graded yet, falls back to the pooled average needed
  // for the target (self-consistent: every component then needs it).
  const requiredPerComponent: TargetComponentRequirement[] = [];
  if (ungradedWeight > 0) {
    const raw = roundedRawAccumulated;
    const othersAvg =
      roundedGradedWeight > 0
        ? (raw / roundedGradedWeight) * 100
        : null;
    const assumedOthersAvg =
      othersAvg !== null ? Number(othersAvg.toFixed(1)) : null;
    for (const { letter, targetMin } of TARGET_GRADE_THRESHOLDS) {
      const pooled = ((targetMin - raw) / ungradedWeight) * 100;
      const effectiveOthers = othersAvg !== null ? othersAvg : pooled;
      for (const remaining of remainingComponents) {
        const remainingW = remaining.remainingWeight;
        let status: TargetComponentRequirement["status"];
        let requiredScore: number | null;
        if (raw >= targetMin) {
          status = "secured";
          requiredScore = 0;
        } else {
          const x =
            ((targetMin - raw) -
              (effectiveOthers * (ungradedWeight - remainingW)) / 100) *
            100 /
            remainingW;
          if (x <= 0) {
            status = "secured";
            requiredScore = 0;
          } else if (x <= 100) {
            status = "reachable";
            requiredScore = Number(Math.max(0, x).toFixed(1));
          } else {
            status = "unreachable";
            requiredScore = null;
          }
        }
        requiredPerComponent.push({
          letter,
          targetMin,
          componentId: remaining.componentId,
          componentName: remaining.componentName,
          category: remaining.category,
          remainingWeight: remainingW,
          assumedOthersAvg,
          requiredScore,
          status,
        });
      }
    }
  }

  return {
    totalWeight: roundedTotalWeight,
    gradedWeight: roundedGradedWeight,
    ungradedWeight,
    rawAccumulated: roundedRawAccumulated,
    accumulatedScore,
    projectedScore,
    effectiveScore,
    letterGrade: resolvedGrade.letterGrade,
    gradePoint: resolvedGrade.gradePoint,
    requiredRemainingFor,
    requiredPerComponent,
  };
}
