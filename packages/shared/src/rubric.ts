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

export const courseRubricComponentSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(1).max(120),
  category: rubricComponentCategorySchema,
  weight: z.number().min(0).max(100),
  frequencyNote: z.string().trim().max(60).default(""),
  score: z.union([z.null(), z.coerce.number().min(0).max(100)]).default(null),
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
      },
      {
        id: "ddp1-kuis",
        name: "Kuis",
        category: "kuis",
        weight: 10,
        frequencyNote: "Kebijakan kelas",
        score: null,
      },
      {
        id: "ddp1-tp",
        name: "Tugas Proyek Akhir",
        category: "kelompok",
        weight: 15,
        frequencyNote: "1x · Kelompok",
        score: null,
      },
      {
        id: "ddp1-uts",
        name: "UTS",
        category: "uts",
        weight: 30,
        frequencyNote: "1x",
        score: null,
      },
      {
        id: "ddp1-uas",
        name: "UAS",
        category: "uas",
        weight: 40,
        frequencyNote: "1x",
        score: null,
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
        weight: 20,
        frequencyNote: "10x",
        score: null,
      },
      {
        id: "matdis1-inclass",
        name: "Partisipasi & In/Post-Class Quiz",
        category: "partisipasi",
        weight: 10,
        frequencyNote: "12x",
        score: null,
      },
      {
        id: "matdis1-refleksi",
        name: "Refleksi Mingguan",
        category: "partisipasi",
        weight: 5,
        frequencyNote: "Mingguan",
        score: null,
      },
      {
        id: "matdis1-tugas",
        name: "Tugas / PR",
        category: "tugas",
        weight: 15,
        frequencyNote: "4x",
        score: null,
      },
      {
        id: "matdis1-uts",
        name: "UTS",
        category: "uts",
        weight: 25,
        frequencyNote: "1x",
        score: null,
      },
      {
        id: "matdis1-uas",
        name: "UAS",
        category: "uas",
        weight: 25,
        frequencyNote: "1x",
        score: null,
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
      },
      {
        id: "kalkulus1-tugas-kel",
        name: "Tugas Kelompok",
        category: "kelompok",
        weight: 10,
        frequencyNote: "2x",
        score: null,
      },
      {
        id: "kalkulus1-kuis",
        name: "Kuis / Latihan Kelas",
        category: "kuis",
        weight: 15,
        frequencyNote: "Kebijakan kelas",
        score: null,
      },
      {
        id: "kalkulus1-uts",
        name: "UTS",
        category: "uts",
        weight: 30,
        frequencyNote: "1x",
        score: null,
      },
      {
        id: "kalkulus1-uas",
        name: "UAS",
        category: "uas",
        weight: 30,
        frequencyNote: "1x",
        score: null,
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
      },
      {
        id: "psd-tugas",
        name: "Tugas Mandiri",
        category: "tugas",
        weight: 15,
        frequencyNote: "8x",
        score: null,
      },
      {
        id: "psd-proyek",
        name: "Proyek Akhir Kelompok",
        category: "kelompok",
        weight: 10,
        frequencyNote: "1x",
        score: null,
      },
      {
        id: "psd-uts",
        name: "UTS",
        category: "uts",
        weight: 30,
        frequencyNote: "1x",
        score: null,
      },
      {
        id: "psd-uas",
        name: "UAS",
        category: "uas",
        weight: 30,
        frequencyNote: "1x",
        score: null,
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
      },
      {
        id: "mpkt-esai",
        name: "Esai & Tugas Individu",
        category: "tugas",
        weight: 25,
        frequencyNote: "Individu",
        score: null,
      },
      {
        id: "mpkt-partisipasi",
        name: "Partisipasi & Diskusi",
        category: "partisipasi",
        weight: 15,
        frequencyNote: "Mingguan",
        score: null,
      },
      {
        id: "mpkt-evaluasi",
        name: "Evaluasi / Ujian",
        category: "uas",
        weight: 25,
        frequencyNote: "1x",
        score: null,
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
      },
      {
        id: "bing-presentasi",
        name: "Presentasi Kelompok",
        category: "kelompok",
        weight: 20,
        frequencyNote: "1x",
        score: null,
      },
      {
        id: "bing-uts",
        name: "UTS",
        category: "uts",
        weight: 25,
        frequencyNote: "1x",
        score: null,
      },
      {
        id: "bing-uas",
        name: "UAS",
        category: "uas",
        weight: 25,
        frequencyNote: "1x",
        score: null,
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
      },
      {
        id: "exam-task-uts",
        name: "UTS",
        category: "uts",
        weight: 30,
        frequencyNote: "1x",
        score: null,
      },
      {
        id: "exam-task-uas",
        name: "UAS",
        category: "uas",
        weight: 30,
        frequencyNote: "1x",
        score: null,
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
      },
      {
        id: "project-lab-proyek",
        name: "Proyek Kelompok",
        category: "kelompok",
        weight: 35,
        frequencyNote: "Kelompok",
        score: null,
      },
      {
        id: "project-lab-uts",
        name: "UTS",
        category: "uts",
        weight: 20,
        frequencyNote: "1x",
        score: null,
      },
      {
        id: "project-lab-uas",
        name: "UAS",
        category: "uas",
        weight: 20,
        frequencyNote: "1x",
        score: null,
      },
    ],
  },
} as const satisfies Record<string, CourseRubric>;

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

function cloneRubric(rubric: CourseRubric): CourseRubric {
  return {
    templateKey: rubric.templateKey,
    maxScoreCap: rubric.maxScoreCap,
    gradeMode: rubric.gradeMode,
    components: rubric.components.map((component) => ({ ...component })),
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

export function resolveEffectiveRubric(course: {
  name: string;
  code: string;
  rubric?: CourseRubric | null;
}): CourseRubric {
  if (course.rubric) {
    return cloneRubric(course.rubric);
  }
  return getDefaultCourseRubric(course.name, course.code);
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

  for (const component of rubric.components) {
    const weight = Number.isFinite(component.weight)
      ? Math.max(0, component.weight)
      : 0;
    totalWeight += weight;

    if (component.score !== null && Number.isFinite(component.score)) {
      const clampedScore = Math.max(0, Math.min(100, component.score));
      gradedWeight += weight;
      rawAccumulated += (clampedScore * weight) / 100;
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
  };
}
