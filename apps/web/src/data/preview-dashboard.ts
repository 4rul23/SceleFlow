import type {
  Assignment,
  Course,
  GpaSummary,
  LmsStatusResponse,
} from "@ddp/shared";

export type DashboardDataMode = "preview" | "local";
export type ChartMetricFilter = "all" | "score" | "tasks";

export interface MetricStripItem {
  id: string;
  label: string;
  value: string;
  delta: string;
  deltaTone: "success" | "danger" | "marine" | "muted";
  deltaDirection: "up" | "down" | "neutral";
  href: "/gpa" | "/assignments" | "/lms";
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
  href: "/lms";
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

export const CURRENT_SEMESTER_PREVIEW: DashboardSnapshot = {
  semesterLabel: "Gasal 2025/2026",
  subtitle:
    "Fasilkom UI · Pantau progres tugas SCELE, distribusi nilai matkul, dan prediksi IPS semester aktif.",
  metrics: [
    {
      id: "ips",
      label: "IPS Prediksi",
      value: "3.82",
      delta: "+0.11 vs sem lalu",
      deltaTone: "success",
      deltaDirection: "up",
      href: "/gpa",
    },
    {
      id: "tasks",
      label: "Tugas Aktif SCELE",
      value: "5",
      delta: "2 tenggat <48j",
      deltaTone: "danger",
      deltaDirection: "down",
      href: "/assignments",
    },
    {
      id: "avg",
      label: "Rata-rata Nilai",
      value: "87.4",
      delta: "+4.1 vs UTS",
      deltaTone: "success",
      deltaDirection: "up",
      href: "/gpa",
    },
    {
      id: "credits",
      label: "SKS Semester Ini",
      value: "20 SKS",
      delta: "6 matkul aktif",
      deltaTone: "marine",
      deltaDirection: "up",
      href: "/gpa",
    },
  ],
  progressRail: [
    {
      id: "matkul-bernilai",
      label: "Matkul Bernilai",
      percent: 45,
      color: "var(--brand-tertiary)",
    },
    {
      id: "tugas-tuntas",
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
  chartTitle: "Tugas & Nilai per Minggu",
  chartDelta: "+14% progres dibanding bulan lalu",
  chartDeltaTone: "success",
  defaultSelectedWeekIndex: 9,
  weeklySeries: [
    { id: "mg-1", label: "Mg 1", fullLabel: "Minggu 1 · Gasal 25/26", score: 34, tasksDone: 3, tasksTarget: 4, primaryColor: "secondary" },
    { id: "mg-2", label: "Mg 2", fullLabel: "Minggu 2 · Gasal 25/26", score: 52, tasksDone: 5, tasksTarget: 5, primaryColor: "primary" },
    { id: "mg-3", label: "Mg 3", fullLabel: "Minggu 3 · Gasal 25/26", score: 44, tasksDone: 4, tasksTarget: 5, primaryColor: "secondary" },
    { id: "mg-4", label: "Mg 4", fullLabel: "Minggu 4 · Gasal 25/26", score: 48, tasksDone: 5, tasksTarget: 6, primaryColor: "primary" },
    { id: "mg-5", label: "Mg 5", fullLabel: "Minggu 5 · Gasal 25/26", score: 60, tasksDone: 6, tasksTarget: 6, primaryColor: "secondary" },
    { id: "mg-6", label: "Mg 6", fullLabel: "Minggu 6 · Gasal 25/26", score: 74, tasksDone: 8, tasksTarget: 8, primaryColor: "primary" },
    { id: "mg-7", label: "Mg 7", fullLabel: "Minggu 7 · Gasal 25/26", score: 58, tasksDone: 6, tasksTarget: 7, primaryColor: "secondary" },
    { id: "mg-8", label: "Mg 8", fullLabel: "Minggu 8 · Gasal 25/26", score: 68, tasksDone: 7, tasksTarget: 8, primaryColor: "primary" },
    { id: "mg-9", label: "Mg 9", fullLabel: "Minggu 9 · Gasal 25/26", score: 78, tasksDone: 8, tasksTarget: 9, primaryColor: "secondary" },
    { id: "mg-10", label: "Mg 10", fullLabel: "Minggu 10 · Gasal 25/26", score: 92, tasksDone: 11, tasksTarget: 11, primaryColor: "primary", stacked: true },
    { id: "mg-11", label: "Mg 11", fullLabel: "Minggu 11 · Gasal 25/26", score: 66, tasksDone: 7, tasksTarget: 8, primaryColor: "secondary" },
    { id: "mg-12", label: "Mg 12", fullLabel: "Minggu 12 · Jadwal UAS", score: 0, tasksDone: 0, tasksTarget: 4, primaryColor: "primary", isEmpty: true, note: "Jadwal UAS" },
  ],
  sceleHighlight: {
    stagePills: [
      { id: "tp3", text: "CSGE601020 · TP 3 dinilai 94", muted: true },
      { id: "auto-sync", text: "Auto-sync SCELE tiap 30 mnt" },
    ],
    interactivePrompts: [
      "Prediksi IPS semester 3.82...",
      "2 praktikum butuh submisi <48j",
      "Auto-sync SCELE tiap 30 mnt aktif",
    ],
    title: "Sinkronisasi SCELE Otomatis",
    description:
      "Tarik mata kuliah semester aktif, tenggat tugas, dan pembaruan nilai gradebook SCELE secara berkala.",
    ctaLabel: "Atur SCELE",
    href: "/lms",
  },
  radialQuality: {
    title: "Kualitas Nilai",
    centerValue: "3.82",
    centerCaption: "IPS Semester",
    segments: [
      { id: "indeks-a", label: "Indeks A", percent: 68, color: "var(--brand-primary)" },
      { id: "indeks-b", label: "Indeks B", percent: 22, color: "var(--brand-secondary)" },
      { id: "berjalan", label: "Berjalan", percent: 10, color: "var(--brand-tertiary)" },
    ],
  },
  coursePerformance: [
    { id: "ddp2", code: "DDP 2", fullName: "Dasar-Dasar Pemrograman 2", percent: 92, color: COURSE_ARC_COLORS[0] },
    { id: "sda", code: "SDA", fullName: "Struktur Data & Algoritma", percent: 86, color: COURSE_ARC_COLORS[1] },
    { id: "basdat", code: "Basis Data", fullName: "Basis Data", percent: 81, color: COURSE_ARC_COLORS[2] },
  ],
  assignmentStatus: {
    completed: 14,
    total: 19,
    statusLabel: "Selesai",
    caption: "5 tugas aktif menunggu submisi",
  },
  creditComposition: [
    { id: "wajib-prodi", label: "Wajib Prodi", credits: 12, percent: 60.0, color: "var(--brand-primary)", highlightCallout: true },
    { id: "wajib-fak", label: "Wajib Fakultas", credits: 4, percent: 20.0, color: "var(--brand-secondary)" },
    { id: "pilihan", label: "Pilihan", credits: 4, percent: 20.0, color: "var(--brand-tertiary)", hatched: true },
  ],
};

export function buildLocalDashboardSnapshot(params: {
  courses: ReadonlyArray<Course>;
  summary: GpaSummary;
  activeSemesterLabel?: string | null;
  assignments: ReadonlyArray<Assignment>;
  lms: LmsStatusResponse | undefined;
}): DashboardSnapshot {
  const { courses, summary, activeSemesterLabel, assignments, lms } = params;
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

  return {
    semesterLabel: resolvedTerm,
    subtitle: isSceleConnected
      ? "Data langsung semester aktif dari basis data lokal dan sinkronisasi SCELE."
      : "Mode Data Lokal aktif. Hubungkan akun SCELE untuk menarik matkul dan tugas semester berjalan.",
    metrics: [
      {
        id: "ips",
        label: "IPS Semester",
        value: summary.gradedCredits > 0 ? summary.gpa.toFixed(2) : "0.00",
        delta:
          summary.gradedCredits > 0
            ? `${summary.gradedCredits} SKS bernilai`
            : "Belum ada nilai",
        deltaTone: summary.gradedCredits > 0 ? "success" : "muted",
        deltaDirection: summary.gradedCredits > 0 ? "up" : "neutral",
        href: "/gpa",
      },
      {
        id: "tasks",
        label: "Tugas Aktif SCELE",
        value: String(activeAssignments.length),
        delta:
          urgentCount > 0
            ? `${urgentCount} tenggat <48j`
            : assignments.length > 0
              ? `${doneAssignments.length} tugas selesai`
              : "Belum ada tugas",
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
        label: "Rata-rata Nilai",
        value: avgScore !== null ? avgScore.toFixed(1) : "0.0",
        delta:
          numericScores.length > 0
            ? `Dari ${numericScores.length} matkul`
            : "Belum ada skor angka",
        deltaTone: numericScores.length > 0 ? "success" : "muted",
        deltaDirection: numericScores.length > 0 ? "up" : "neutral",
        href: "/gpa",
      },
      {
        id: "credits",
        label: "SKS Semester Ini",
        value: `${summary.totalCredits} SKS`,
        delta: `${currentCourses.length} matkul aktif`,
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
    chartTitle: "Skor Matkul Semester Ini",
    chartDelta:
      currentCourses.length > 0
        ? `${currentCourses.length} matkul aktif tercatat di ${resolvedTerm}`
        : isSceleConnected
          ? "Jalankan sinkronisasi untuk menarik matkul semester ini"
          : "Hubungkan SCELE atau tambah matkul di Nilai & IPK",
    chartDeltaTone: currentCourses.length > 0 ? "success" : "danger",
    defaultSelectedWeekIndex: 0,
    weeklySeries,
    sceleHighlight: {
      stagePills: [
        {
          id: "lms-provider",
          text: isSceleConnected
            ? resolvedTerm
            : "SCELE belum tersinkronisasi",
          muted: true,
        },
        {
          id: "lms-count",
          text: isSceleConnected
            ? `${assignments.length} tugas · ${currentCourses.length} matkul aktif`
            : "Hubungkan akun di Integrasi LMS",
        },
      ],
      interactivePrompts: isSceleConnected
        ? [
            "Sinkronisasi SCELE siap dijalankan",
            `${activeAssignments.length} tugas aktif dipantau`,
            `${currentCourses.length} matkul semester aktif`,
          ]
        : [
            "Hubungkan akun SCELE Fasilkom UI",
            "Tarik matkul & deadline otomatis",
            "Password tidak pernah disimpan",
          ],
      title: isSceleConnected
        ? "Auto-Sync SCELE Aktif"
        : "Hubungkan Akun SCELE",
      description: lms?.note
        ? lms.note
        : "Sinkronkan mata kuliah semester aktif, tenggat tugas, dan nilai gradebook langsung dari scele.cs.ui.ac.id.",
      ctaLabel: "Atur SCELE",
      href: "/lms",
    },
    radialQuality: {
      title: "Kualitas Nilai",
      centerValue: summary.gradedCredits > 0 ? summary.gpa.toFixed(2) : "0.00",
      centerCaption: "IPS Semester",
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
          ? "Belum ada tugas lokal tercatat"
          : `${activeAssignments.length} tugas masih aktif`,
    },
    creditComposition,
  };
}
