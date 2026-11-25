export const GRADE_SCALE = {
  A: 4.0,
  "A-": 3.7,
  "B+": 3.3,
  B: 3.0,
  "B-": 2.7,
  "C+": 2.3,
  C: 2.0,
  D: 1.0,
  E: 0.0,
} as const;

export type LetterGrade = keyof typeof GRADE_SCALE;

export const LETTER_GRADES = [
  "A",
  "A-",
  "B+",
  "B",
  "B-",
  "C+",
  "C",
  "D",
  "E",
] as const satisfies readonly LetterGrade[];

const SCORE_THRESHOLDS: ReadonlyArray<{ min: number; letter: LetterGrade }> = [
  { min: 85, letter: "A" },
  { min: 80, letter: "A-" },
  { min: 75, letter: "B+" },
  { min: 70, letter: "B" },
  { min: 65, letter: "B-" },
  { min: 60, letter: "C+" },
  { min: 55, letter: "C" },
  { min: 40, letter: "D" },
  { min: 0, letter: "E" },
];

export function scoreToLetter(score: number): LetterGrade {
  const clamped = Math.max(0, Math.min(100, score));
  for (const threshold of SCORE_THRESHOLDS) {
    if (clamped >= threshold.min) {
      return threshold.letter;
    }
  }
  return "E";
}

export function letterToGradePoint(letter: string): number | null {
  const normalized = letter.trim().toUpperCase();
  if (normalized in GRADE_SCALE) {
    return GRADE_SCALE[normalized as LetterGrade];
  }
  return null;
}

export function resolveCourseGrade(input: {
  numericScore?: number | null;
  letterGrade?: LetterGrade | null;
}): {
  numericScore: number | null;
  letterGrade: LetterGrade | null;
  gradePoint: number | null;
} {
  if (input.numericScore !== undefined && input.numericScore !== null) {
    const letter = scoreToLetter(input.numericScore);
    return {
      numericScore: Number(input.numericScore.toFixed(2)),
      letterGrade: letter,
      gradePoint: GRADE_SCALE[letter],
    };
  }

  if (input.letterGrade !== undefined && input.letterGrade !== null) {
    return {
      numericScore: null,
      letterGrade: input.letterGrade,
      gradePoint: GRADE_SCALE[input.letterGrade],
    };
  }

  return {
    numericScore: null,
    letterGrade: null,
    gradePoint: null,
  };
}

export function calculateGpa(
  courses: ReadonlyArray<{ credits: number; gradePoint: number | null }>
): {
  gpa: number;
  totalCredits: number;
  gradedCredits: number;
} {
  let totalCredits = 0;
  let gradedCredits = 0;
  let weightedPoints = 0;

  for (const course of courses) {
    if (!Number.isFinite(course.credits) || course.credits <= 0) continue;
    totalCredits += course.credits;

    if (course.gradePoint !== null && Number.isFinite(course.gradePoint)) {
      gradedCredits += course.credits;
      weightedPoints += course.credits * course.gradePoint;
    }
  }

  const gpa =
    gradedCredits > 0 ? Number((weightedPoints / gradedCredits).toFixed(2)) : 0;

  return {
    gpa,
    totalCredits,
    gradedCredits,
  };
}

export function predictRequiredGpa(
  currentGpa: number,
  completedCredits: number,
  targetGpa: number,
  upcomingCredits: number
): number | null {
  if (
    !Number.isFinite(currentGpa) ||
    !Number.isFinite(completedCredits) ||
    !Number.isFinite(targetGpa) ||
    !Number.isFinite(upcomingCredits) ||
    completedCredits < 0 ||
    upcomingCredits <= 0 ||
    currentGpa < 0 ||
    currentGpa > 4 ||
    targetGpa < 0 ||
    targetGpa > 4
  ) {
    return null;
  }

  const totalCreditsAfter = completedCredits + upcomingCredits;
  const requiredPoints =
    targetGpa * totalCreditsAfter - currentGpa * completedCredits;
  return Number((requiredPoints / upcomingCredits).toFixed(2));
}
