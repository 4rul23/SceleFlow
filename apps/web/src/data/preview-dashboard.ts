import {
  calculateGpa,
  type Assignment,
  type Course,
  type GpaSummary,
  type LmsStatusResponse,
} from "@ddp/shared";
import {
  DEMO_SEMESTER1_COURSES,
  DEMO_SEMESTER1_PHASE_LABEL,
} from "@/data/demo-semester1";

export type DashboardDataMode = "preview" | "local";
export type ChartMetricFilter = "all" | "score" | "tasks";

export interface MetricStripItem {
  id: string;
  label: string;
  value: string;
  delta: string;
  deltaTone: "success" | "danger" | "marine" | "muted";
  deltaDirection: "up" | "down" | "neutral";
  href: "/gpa" | "/assignments" | "/login";
}

export interface ProgressRailSegment {
  id: string;
  label: string;
  percent: number;
  color: string;
}

export interface WeeklyBarPoint {
  id: string;
  label: string;
  fullLabel: string;
  score: number;
  tasksDone: number;
  tasksTarget: number;
  primaryColor: "primary" | "secondary";
  stacked?: boolean;
  isEmpty?: boolean;
  note?: string;
}

export interface SceleHighlightData {
  stagePills: ReadonlyArray<{
    id: string;
    text: string;
    muted?: boolean;
  }>;
  interactivePrompts: ReadonlyArray<string>;
  title: string;
  description: string;
  ctaLabel: string;
  href: "/login";
}

export interface RadialQualitySegment {
  id: string;
  label: string;
  percent: number;
  color: string;
}

export interface RadialQualityData {
  title: string;
  centerValue: string;
  centerCaption: string;
  segments: ReadonlyArray<RadialQualitySegment>;
}

export interface CoursePerformanceItem {
  id: string;
  code: string;
  fullName: string;
  percent: number;
  color: string;
}

export interface AssignmentStatusData {
  completed: number;
  total: number;
  statusLabel: string;
  caption: string;
}

export interface CreditSliceItem {
  id: string;
  label: string;
  credits: number;
  percent: number;
  color: string;
  hatched?: boolean;
  highlightCallout?: boolean;
}

export interface DashboardSnapshot {
  semesterLabel: string;
  subtitle: string;
  metrics: ReadonlyArray<MetricStripItem>;
  progressRail: ReadonlyArray<ProgressRailSegment>;
  chartTitle: string;
  chartDelta: string;
  chartDeltaTone: "success" | "danger";
  defaultSelectedWeekIndex: number;
  weeklySeries: ReadonlyArray<WeeklyBarPoint>;
  sceleHighlight: SceleHighlightData;
  radialQuality: RadialQualityData;
  coursePerformance: ReadonlyArray<CoursePerformanceItem>;
  assignmentStatus: AssignmentStatusData;
  creditComposition: ReadonlyArray<CreditSliceItem>;
}

const COURSE_ARC_COLORS = [
  "var(--brand-aura)",
  "color-mix(in srgb, var(--brand-primary) 38%, var(--brand-aura))",
  "var(--brand-primary)",
] as const;

const SEM1_GPA = calculateGpa(DEMO_SEMESTER1_COURSES);
const SEM1_UNGRADED_CREDITS = Math.max(
  0,
  SEM1_GPA.totalCredits - SEM1_GPA.gradedCredits
);
// The demo pool now spans several semesters: completed semesters carry final
// grades and only the latest semester is flagged current (pasca-UTS). Derive
// that current semester instead of hardcoding the first semester.
const PREVIEW_FLAGGED_CURRENT_COURSES = DEMO_SEMESTER1_COURSES.filter(
  (course) => course.isCurrentSemester
);
const PREVIEW_CURRENT_SEMESTER =
  PREVIEW_FLAGGED_CURRENT_COURSES.length > 0
    ? Math.max(
        ...PREVIEW_FLAGGED_CURRENT_COURSES.map((course) => course.semester)
      )
    : DEMO_SEMESTER1_COURSES.length > 0
      ? Math.max(...DEMO_SEMESTER1_COURSES.map((course) => course.semester))
      : 1;
const PREVIEW_CURRENT_SEMESTER_COURSES = (
  PREVIEW_FLAGGED_CURRENT_COURSES.length > 0
    ? PREVIEW_FLAGGED_CURRENT_COURSES
    : DEMO_SEMESTER1_COURSES
).filter((course) => course.semester === PREVIEW_CURRENT_SEMESTER);
const PREVIEW_CURRENT_TERM_LABEL =
  PREVIEW_CURRENT_SEMESTER_COURSES.find((course) =>
    course.semesterLabel?.trim()
  )?.semesterLabel?.trim() ?? null;
const PREVIEW_SEMESTER_LABEL = PREVIEW_CURRENT_TERM_LABEL
  ? `Sem ${PREVIEW_CURRENT_SEMESTER} · ${PREVIEW_CURRENT_TERM_LABEL}`
  : `Sem ${PREVIEW_CURRENT_SEMESTER}`;
const PREVIEW_MIN_SEMESTER =
  DEMO_SEMESTER1_COURSES.length > 0
    ? Math.min(...DEMO_SEMESTER1_COURSES.map((course) => course.semester))
    : PREVIEW_CURRENT_SEMESTER;
const PREVIEW_CURRENT_UTS_COURSES = PREVIEW_CURRENT_SEMESTER_COURSES.filter(
  (course) => course.utsScore !== null
);
const PREVIEW_CURRENT_TOP_UTS_COURSE =
  [...PREVIEW_CURRENT_UTS_COURSES].sort(
    (a, b) => (b.utsScore ?? 0) - (a.utsScore ?? 0)
  )[0] ?? null;
const PREVIEW_CURRENT_PENDING_COUNT = PREVIEW_CURRENT_SEMESTER_COURSES.reduce(
  (sum, course) => sum + course.pendingGradeCount,
  0
);
const PREVIEW_CURRENT_UNRELEASED_COUNT =
  PREVIEW_CURRENT_SEMESTER_COURSES.reduce(
    (sum, course) => sum + course.unreleasedCount,
    0
  );
const SEM1_SCORES = DEMO_SEMESTER1_COURSES.map(
  (course) => course.numericScore
).filter((score): score is number => score !== null && Number.isFinite(score));
const SEM1_AVG_SCORE =
  SEM1_SCORES.length > 0
    ? SEM1_SCORES.reduce((sum, score) => sum + score, 0) / SEM1_SCORES.length
    : 0;

const SEM1_TOTAL_CREDITS_SAFE = Math.max(1, SEM1_GPA.totalCredits);
const SEM1_A_CREDITS = DEMO_SEMESTER1_COURSES.filter(
  (course) => course.letterGrade === "A" || course.letterGrade === "A-"
).reduce((sum, course) => sum + course.credits, 0);
const SEM1_B_CREDITS = DEMO_SEMESTER1_COURSES.filter(
  (course) => course.letterGrade === "B+" || course.letterGrade === "B"
).reduce((sum, course) => sum + course.credits, 0);
const SEM1_A_PCT = Math.round((SEM1_A_CREDITS / SEM1_TOTAL_CREDITS_SAFE) * 100);
const SEM1_B_PCT = Math.round((SEM1_B_CREDITS / SEM1_TOTAL_CREDITS_SAFE) * 100);
const SEM1_PENDING_PCT = Math.max(0, 100 - SEM1_A_PCT - SEM1_B_PCT);

const SEM1_TOP_COURSES: CoursePerformanceItem[] = [...DEMO_SEMESTER1_COURSES]
  .filter(
    (course): course is (typeof DEMO_SEMESTER1_COURSES)[number] & {
      numericScore: number;
    } => course.numericScore !== null
  )
  .sort((a, b) => b.numericScore - a.numericScore)
  .slice(0, 3)
  .map((course, idx) => ({
    id: course.id,
    code: course.shortCode,
    fullName: course.name,
    percent: Math.round(course.numericScore),
    color: COURSE_ARC_COLORS[idx] ?? COURSE_ARC_COLORS[2],
  }));

const SEM1_PRODI_CREDITS = DEMO_SEMESTER1_COURSES.filter(
  (course) => course.category === "Wajib Prodi"
).reduce((sum, course) => sum + course.credits, 0);
const SEM1_UI_CREDITS = DEMO_SEMESTER1_COURSES.filter(
  (course) => course.category === "Wajib UI"
).reduce((sum, course) => sum + course.credits, 0);
const SEM1_FAK_CREDITS = DEMO_SEMESTER1_COURSES.filter(
  (course) => course.category === "Wajib Fakultas"
).reduce((sum, course) => sum + course.credits, 0);

export const CURRENT_SEMESTER_PREVIEW: DashboardSnapshot = {
  semesterLabel: PREVIEW_SEMESTER_LABEL,
  subtitle: `Mode Demo · Semester ${PREVIEW_CURRENT_SEMESTER} · Pasca-UTS`,
  metrics: [
    {
      id: "ips",
      // SEM1_GPA aggregates the whole Sem1..current pool, so this is the
      // cumulative IPK sementara — not the current semester's IPS.
      label: "IPK Sementara",
      value: SEM1_GPA.gpa.toFixed(2),
      delta:
        PREVIEW_CURRENT_SEMESTER_COURSES.length > 0
          ? `${PREVIEW_CURRENT_UTS_COURSES.length}/${PREVIEW_CURRENT_SEMESTER_COURSES.length} MK Sem ${PREVIEW_CURRENT_SEMESTER} ada UTS`
          : "Estimasi pasca-UTS",
      deltaTone: "marine",
      deltaDirection: "neutral",
      href: "/gpa",
    },
    {
      id: "tasks",
      label: "Tugas Aktif",
      value: "3",
      delta: "1 <48j",
      deltaTone: "danger",
      deltaDirection: "down",
      href: "/assignments",
    },
    {
      id: "avg",
      label: "Rata-rata",
      value: SEM1_AVG_SCORE.toFixed(1),
      delta: `${SEM1_GPA.gradedCredits}/${SEM1_GPA.totalCredits} SKS bernilai`,
      deltaTone: "marine",
      deltaDirection: "neutral",
      href: "/gpa",
    },
    {
      id: "credits",
      label: "SKS",
      value: `${SEM1_GPA.totalCredits} SKS`,
      delta:
        PREVIEW_MIN_SEMESTER === PREVIEW_CURRENT_SEMESTER
          ? `${DEMO_SEMESTER1_COURSES.length} matkul`
          : `${DEMO_SEMESTER1_COURSES.length} matkul · Sem ${PREVIEW_MIN_SEMESTER}–${PREVIEW_CURRENT_SEMESTER}`,
      deltaTone: "marine",
      deltaDirection: "up",
      href: "/gpa",
    },
  ],
  progressRail: [
    {
      id: "matkul-ada-uts",
      label: "Ada UTS",
      percent: 45,
      color: "var(--brand-tertiary)",
    },
    {
      id: "tugas-dinilai-tuntas",
      label: "Tugas Tuntas",
      percent: 30,
      color: "var(--brand-primary)",
    },
    {
      id: "menuju-uas",
      label: "Menuju UAS",
      percent: 12,
      color: "var(--brand-secondary)",
    },
  ],
  chartTitle: "Skor per Pekan",
  chartDelta: `${PREVIEW_CURRENT_UTS_COURSES.length} MK Sem ${PREVIEW_CURRENT_SEMESTER} bernilai UTS`,
  chartDeltaTone: "success",
  defaultSelectedWeekIndex: 8,
  weeklySeries: [
    { id: "mg-1", label: "Mg 1", fullLabel: "Minggu 1 · Latihan Awal", score: 78, tasksDone: 2, tasksTarget: 2, primaryColor: "secondary" },
    { id: "mg-2", label: "Mg 2", fullLabel: "Minggu 2 · Lab Pra-UTS", score: 82, tasksDone: 3, tasksTarget: 3, primaryColor: "primary" },
    { id: "mg-3", label: "Mg 3", fullLabel: "Minggu 3 · Lab & PR Awal", score: 80, tasksDone: 3, tasksTarget: 4, primaryColor: "secondary" },
    { id: "mg-4", label: "Mg 4", fullLabel: "Minggu 4 · Tugas Pemrograman 1", score: 85, tasksDone: 4, tasksTarget: 4, primaryColor: "primary" },
    { id: "mg-5", label: "Mg 5", fullLabel: "Minggu 5 · Kuis Pra-UTS", score: 81, tasksDone: 4, tasksTarget: 5, primaryColor: "secondary" },
    { id: "mg-6", label: "Mg 6", fullLabel: "Minggu 6 · Evaluasi Pra-UTS", score: 84, tasksDone: 5, tasksTarget: 5, primaryColor: "primary" },
    { id: "mg-7", label: "Mg 7", fullLabel: "Minggu 7 · Pekan UTS Sesi 1", score: 83, tasksDone: 3, tasksTarget: 3, primaryColor: "secondary" },
    { id: "mg-8", label: "Mg 8", fullLabel: "Minggu 8 · Nilai UTS Rilis", score: 86, tasksDone: 5, tasksTarget: 5, primaryColor: "primary" },
    { id: "mg-9", label: "Mg 9", fullLabel: `Minggu 9 · ${DEMO_SEMESTER1_PHASE_LABEL}`, score: 88, tasksDone: 9, tasksTarget: 12, primaryColor: "primary", stacked: true },
    { id: "mg-10", label: "Mg 10", fullLabel: "Minggu 10 · Rencana Kuis", score: 0, tasksDone: 0, tasksTarget: 2, primaryColor: "secondary", isEmpty: true, note: "Kuis 2-3 belum ada tanggal" },
    { id: "mg-11", label: "Mg 11", fullLabel: "Minggu 11 · Rencana TP 4", score: 0, tasksDone: 0, tasksTarget: 2, primaryColor: "primary", isEmpty: true, note: "TP 4 belum rilis" },
    { id: "mg-12", label: "Mg 12", fullLabel: "Minggu 12 · Jadwal UAS", score: 0, tasksDone: 0, tasksTarget: 4, primaryColor: "secondary", isEmpty: true, note: "Jadwal UAS" },
  ],
  sceleHighlight: {
    stagePills: [
      {
        id: "uts-top",
        text: PREVIEW_CURRENT_TOP_UTS_COURSE
          ? `${PREVIEW_CURRENT_TOP_UTS_COURSE.shortCode} · UTS ${PREVIEW_CURRENT_TOP_UTS_COURSE.utsScore}`
          : `Sem ${PREVIEW_CURRENT_SEMESTER} · Pasca-UTS`,
        muted: true,
      },
      {
        id: "pending-grade",
        text:
          PREVIEW_CURRENT_PENDING_COUNT > 0
            ? `${PREVIEW_CURRENT_PENDING_COUNT} tugas tunggu nilai`
            : `Sem ${PREVIEW_CURRENT_SEMESTER} · Pasca-UTS`,
      },
    ],
    interactivePrompts: [
      PREVIEW_CURRENT_TOP_UTS_COURSE
        ? `UTS ${PREVIEW_CURRENT_TOP_UTS_COURSE.shortCode} dinilai ${PREVIEW_CURRENT_TOP_UTS_COURSE.utsScore}/100`
        : `Nilai UTS Sem ${PREVIEW_CURRENT_SEMESTER} pasca rilis`,
      PREVIEW_CURRENT_PENDING_COUNT > 0
        ? `${PREVIEW_CURRENT_PENDING_COUNT} tugas tunggu nilai`
        : `Tugas Sem ${PREVIEW_CURRENT_SEMESTER} dinilai`,
      PREVIEW_CURRENT_UNRELEASED_COUNT > 0
        ? `${PREVIEW_CURRENT_UNRELEASED_COUNT} jadwal belum rilis`
        : `Jadwal Sem ${PREVIEW_CURRENT_SEMESTER} terbit`,
    ],
    title: "Sinkronisasi SCELE",
    description: "Tarik matkul, tugas, dan nilai SCELE.",
    ctaLabel: "Masuk Akun UI",
    href: "/login",
  },
  radialQuality: {
    title: "Kualitas Nilai",
    centerValue: SEM1_GPA.gpa.toFixed(2),
    centerCaption: "IPK",
    segments: [
      { id: "indeks-a", label: "Indeks A", percent: SEM1_A_PCT, color: "var(--brand-primary)" },
      { id: "indeks-b", label: "Indeks B", percent: SEM1_B_PCT, color: "var(--brand-secondary)" },
      // Remainder over the whole pool mixes lower final grades from completed
      // semesters with still-ungraded current-semester courses.
      { id: "belum-dinilai", label: "Lainnya", percent: SEM1_PENDING_PCT, color: "var(--brand-tertiary)" },
    ],
  },
  coursePerformance: SEM1_TOP_COURSES,
  assignmentStatus: {
    completed: 9,
    total: 12,
    statusLabel: "Terkumpul",
    caption: "3 aktif · 3 tunggu nilai",
  },
  creditComposition: [
    {
      id: "wajib-prodi",
      label: "Wajib Prodi",
      credits: SEM1_PRODI_CREDITS,
      percent: Number(((SEM1_PRODI_CREDITS / SEM1_TOTAL_CREDITS_SAFE) * 100).toFixed(1)),
      color: "var(--brand-primary)",
      highlightCallout: true,
    },
    {
      id: "wajib-ui",
      label: "Wajib UI",
      credits: SEM1_UI_CREDITS,
      percent: Number(((SEM1_UI_CREDITS / SEM1_TOTAL_CREDITS_SAFE) * 100).toFixed(1)),
      color: "var(--brand-secondary)",
    },
    {
      id: "wajib-fak",
      label: "Wajib Fakultas",
      credits: SEM1_FAK_CREDITS,
      percent: Number(((SEM1_FAK_CREDITS / SEM1_TOTAL_CREDITS_SAFE) * 100).toFixed(1)),
      color: "var(--brand-tertiary)",
      hatched: true,
    },
  ],
};

export function buildLocalDashboardSnapshot(params: {
  courses: ReadonlyArray<Course>;
  summary: GpaSummary;
  activeSemesterLabel?: string | null;
  assignments: ReadonlyArray<Assignment>;
  lms: LmsStatusResponse | undefined;
  isAuthenticated?: boolean;
}): DashboardSnapshot {
  const {
    courses,
    summary,
    activeSemesterLabel,
    assignments,
    lms,
    isAuthenticated = false,
  } = params;
  const currentCourses = courses.filter((course) => course.isCurrentSemester);
  const activeAssignments = assignments.filter((a) => a.status !== "done");
  const doneAssignments = assignments.filter((a) => a.status === "done");

  const now = Date.now();
  const in48Hours = now + 48 * 60 * 60 * 1000;
  const urgentCount = activeAssignments.filter((a) => {
    if (!a.dueAt) return false;
    const ts = Date.parse(a.dueAt);
    return Number.isFinite(ts) && ts >= now && ts <= in48Hours;
  }).length;

  const numericScores = currentCourses
    .map((c) => c.numericScore)
    .filter((s): s is number => s !== null && Number.isFinite(s));
  const avgScore =
    numericScores.length > 0
      ? numericScores.reduce((acc, s) => acc + s, 0) / numericScores.length
      : null;

  let aCredits = 0;
  let bCredits = 0;
  let ongoingCredits = 0;
  for (const c of currentCourses) {
    if (!c.letterGrade) {
      ongoingCredits += c.credits;
    } else if (c.letterGrade === "A" || c.letterGrade === "A-") {
      aCredits += c.credits;
    } else {
      bCredits += c.credits;
    }
  }

  const totalCreditsSafe = Math.max(1, summary.totalCredits);
  const aPct =
    currentCourses.length > 0
      ? Math.round((aCredits / totalCreditsSafe) * 100)
      : 0;
  const bPct =
    currentCourses.length > 0
      ? Math.round((bCredits / totalCreditsSafe) * 100)
      : 0;
  const ongoingPct =
    currentCourses.length > 0 ? Math.max(0, 100 - aPct - bPct) : 0;

  const gradedRatio =
    summary.totalCredits > 0
      ? Math.round((summary.gradedCredits / summary.totalCredits) * 100)
      : 0;
  const taskRatio =
    assignments.length > 0
      ? Math.round((doneAssignments.length / assignments.length) * 100)
      : 0;

  const topCourses: CoursePerformanceItem[] = [...currentCourses]
    .filter((c) => c.numericScore !== null || c.gradePoint !== null)
    .sort((x, y) => {
      const scoreX = x.numericScore ?? (x.gradePoint ?? 0) * 25;
      const scoreY = y.numericScore ?? (y.gradePoint ?? 0) * 25;
      return scoreY - scoreX;
    })
    .slice(0, 3)
    .map((c, idx) => ({
      id: c.id,
      code: c.code || c.name.slice(0, 10),
      fullName: c.name,
      percent: Math.round(c.numericScore ?? (c.gradePoint ?? 0) * 25),
      color: COURSE_ARC_COLORS[idx] ?? COURSE_ARC_COLORS[2],
    }));

  const fallbackCourses: CoursePerformanceItem[] =
    topCourses.length > 0
      ? topCourses
      : [
          {
            id: "empty-1",
            code: "Belum ada",
            fullName: "Sinkronkan SCELE atau tambah matkul",
            percent: 0,
            color: COURSE_ARC_COLORS[0],
          },
          {
            id: "empty-2",
            code: "Semester ini",
            fullName: "Belum ada skor matkul aktif",
            percent: 0,
            color: COURSE_ARC_COLORS[1],
          },
          {
            id: "empty-3",
            code: "Kosong",
            fullName: "Belum ada skor matkul aktif",
            percent: 0,
            color: COURSE_ARC_COLORS[2],
          },
        ];

  const weeklySeries: WeeklyBarPoint[] = Array.from(
    { length: 12 },
    (_, idx) => {
      const course = currentCourses[idx];
      const score = course
        ? Math.round(course.numericScore ?? (course.gradePoint ?? 0) * 25)
        : 0;
      const isEmpty = !course;
      return {
        id: `lokal-${idx + 1}`,
        label: course
          ? (course.code || `MK ${idx + 1}`).slice(0, 6)
          : `MK ${idx + 1}`,
        fullLabel: course
          ? `${course.code ? `${course.code} · ` : ""}${course.name}`
          : `Slot ${idx + 1} · Belum ada mata kuliah`,
        score,
        tasksDone: doneAssignments.length,
        tasksTarget: Math.max(assignments.length, 1),
        primaryColor: idx % 2 === 0 ? "primary" : "secondary",
        isEmpty,
        note: isEmpty ? "Belum ada data" : undefined,
      };
    }
  );

  const gradedPctOfSemester =
    summary.totalCredits > 0
      ? Number(((summary.gradedCredits / summary.totalCredits) * 100).toFixed(1))
      : 0;
  const ongoingPctOfSemester =
    summary.totalCredits > 0
      ? Math.max(0, Number((100 - gradedPctOfSemester).toFixed(1)))
      : 0;

  const creditComposition: CreditSliceItem[] =
    summary.totalCredits > 0
      ? [
          {
            id: "graded-sks",
            label: "SKS Bernilai",
            credits: summary.gradedCredits,
            percent: gradedPctOfSemester,
            color: "var(--brand-primary)",
            highlightCallout: summary.gradedCredits > 0,
          },
          {
            id: "ongoing-sks",
            label: "Sedang Berjalan",
            credits: ongoingCredits,
            percent: ongoingPctOfSemester,
            color: "var(--brand-tertiary)",
            hatched: true,
            highlightCallout: summary.gradedCredits === 0 && ongoingCredits > 0,
          },
        ]
      : [];

  const resolvedTerm =
    activeSemesterLabel ?? lms?.activeSemesterLabel ?? "Semester Aktif";
  const isSceleConnected = Boolean(lms?.connected);
  const isAuthOnly = isAuthenticated && !isSceleConnected;

  return {
    semesterLabel: resolvedTerm,
    subtitle: isSceleConnected
      ? "Terhubung ke SCELE"
      : isAuthOnly
        ? "SCELE belum terhubung"
        : "Masuk akun UI",
    metrics: [
      {
        id: "ips",
        label: "IPS",
        value: summary.gradedCredits > 0 ? summary.gpa.toFixed(2) : "0.00",
        delta:
          summary.gradedCredits > 0
            ? `${summary.gradedCredits}/${summary.totalCredits} SKS bernilai`
            : "Belum ada nilai",
        deltaTone: summary.gradedCredits > 0 ? "success" : "muted",
        deltaDirection: summary.gradedCredits > 0 ? "up" : "neutral",
        href: "/gpa",
      },
      {
        id: "tasks",
        label: "Tugas Aktif",
        value: String(activeAssignments.length),
        delta:
          urgentCount > 0
            ? `${urgentCount} <48j`
            : assignments.length > 0
              ? `${doneAssignments.length} selesai`
              : "Belum ada",
        deltaTone:
          urgentCount > 0
            ? "danger"
            : assignments.length > 0
              ? "success"
              : "muted",
        deltaDirection:
          urgentCount > 0 ? "down" : assignments.length > 0 ? "up" : "neutral",
        href: "/assignments",
      },
      {
        id: "avg",
        label: "Rata-rata",
        value: avgScore !== null ? avgScore.toFixed(1) : "0.0",
        delta:
          numericScores.length > 0
            ? `${numericScores.length} matkul`
            : "Belum ada",
        deltaTone: numericScores.length > 0 ? "success" : "muted",
        deltaDirection: numericScores.length > 0 ? "up" : "neutral",
        href: "/gpa",
      },
      {
        id: "credits",
        label: "SKS",
        value: `${summary.totalCredits} SKS`,
        delta: `${currentCourses.length} matkul`,
        deltaTone: currentCourses.length > 0 ? "marine" : "muted",
        deltaDirection: currentCourses.length > 0 ? "up" : "neutral",
        href: "/gpa",
      },
    ],
    progressRail: [
      {
        id: "graded",
        label: "SKS Bernilai",
        percent: Math.min(45, Math.round(gradedRatio * 0.45)),
        color: "var(--brand-tertiary)",
      },
      {
        id: "tasks",
        label: "Tugas Selesai",
        percent: Math.min(35, Math.round(taskRatio * 0.35)),
        color: "var(--brand-primary)",
      },
      {
        id: "lms",
        label: "Koneksi SCELE",
        percent: isSceleConnected ? 18 : 0,
        color: "var(--brand-secondary)",
      },
    ],
    chartTitle: "Skor Matkul",
    chartDelta:
      currentCourses.length > 0
        ? `${currentCourses.length} matkul aktif`
        : isSceleConnected
          ? "Belum ada matkul"
          : "Hubungkan SCELE",
    chartDeltaTone: currentCourses.length > 0 ? "success" : "danger",
    defaultSelectedWeekIndex: 0,
    weeklySeries,
    sceleHighlight: {
      stagePills: isSceleConnected
        ? [
            {
              id: "lms-provider",
              text: resolvedTerm,
              muted: true,
            },
            {
              id: "lms-count",
              text: `${assignments.length} tugas · ${currentCourses.length} matkul`,
            },
          ]
        : isAuthOnly
          ? [
              {
                id: "lms-provider",
                text: "SSO UI aktif",
                muted: true,
              },
              {
                id: "lms-count",
                text: "SCELE belum terhubung",
              },
            ]
          : [
              {
                id: "lms-provider",
                text: "Belum terhubung",
                muted: true,
              },
              {
                id: "lms-count",
                text: "Masuk akun UI",
              },
            ],
      interactivePrompts: isSceleConnected
        ? [
            "Sinkron otomatis aktif",
            `${activeAssignments.length} tugas aktif`,
            `${currentCourses.length} matkul aktif`,
          ]
        : isAuthOnly
          ? [
              "Hubungkan via password/token",
              "Sinkron tiap 30 menit",
              "Tarik matkul & nilai",
            ]
          : [
              "Masuk dengan akun UI",
              "Tarik matkul & tugas",
              "Password tidak disimpan",
            ],
      title: isSceleConnected
        ? "Auto-Sync SCELE"
        : isAuthOnly
          ? "Aktifkan SCELE"
          : "Sinkronisasi SCELE",
      description: isSceleConnected
        ? "Matkul, tugas, dan nilai disinkronkan berkala."
        : isAuthOnly
          ? "Hubungkan SCELE untuk tarik matkul otomatis."
          : "Masuk untuk sinkronisasi SCELE otomatis.",
      ctaLabel: isAuthOnly ? "Aktifkan" : "Masuk Akun UI",
      href: "/login",
    },
    radialQuality: {
      title: "Kualitas Nilai",
      centerValue: summary.gradedCredits > 0 ? summary.gpa.toFixed(2) : "0.00",
      centerCaption: "IPS",
      segments: [
        {
          id: "indeks-a",
          label: "Indeks A",
          percent: aPct,
          color: "var(--brand-primary)",
        },
        {
          id: "indeks-b",
          label: "Indeks B",
          percent: bPct,
          color: "var(--brand-secondary)",
        },
        {
          id: "berjalan",
          label: "Berjalan",
          percent: ongoingPct,
          color: "var(--brand-tertiary)",
        },
      ],
    },
    coursePerformance: fallbackCourses,
    assignmentStatus: {
      completed: doneAssignments.length,
      total: assignments.length,
      statusLabel: "Selesai",
      caption:
        assignments.length === 0
          ? "Belum ada tugas"
          : `${activeAssignments.length} tugas aktif`,
    },
    creditComposition,
  };
}
