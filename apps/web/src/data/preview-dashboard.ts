import type { Assignment, Course, LmsStatusResponse } from "@ddp/shared";

export type SemesterKey = "gasal-2025" | "genap-2024";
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

export const SEMESTER_OPTIONS: ReadonlyArray<{
  value: SemesterKey;
  label: string;
}> = [
  { value: "gasal-2025", label: "Gasal 2025/2026" },
  { value: "genap-2024", label: "Genap 2024/2025" },
];

const COURSE_ARC_COLORS = [
  "var(--brand-aura)",
  "color-mix(in srgb, var(--brand-primary) 38%, var(--brand-aura))",
  "var(--brand-primary)",
] as const;

export const PREVIEW_DASHBOARDS: Record<SemesterKey, DashboardSnapshot> = {
  "gasal-2025": {
    semesterLabel: "Fasilkom UI · Gasal 2025/2026",
    subtitle: "Pantau progres tugas SCELE, distribusi nilai matkul, dan target IPK.",
    metrics: [
      {
        id: "gpa",
        label: "IPK Prediksi",
        value: "3.78",
        delta: "+0.09 vs sem lalu",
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
        label: "SKS Ditempuh",
        value: "84 SKS",
        delta: "20 SKS aktif",
        deltaTone: "marine",
        deltaDirection: "up",
        href: "/gpa",
      },
    ],
    progressRail: [
      { id: "wajib-fak", label: "Wajib Fakultas", percent: 24, color: "var(--brand-tertiary)" },
      { id: "wajib-prodi", label: "Wajib Prodi", percent: 28, color: "var(--brand-primary)" },
      { id: "semester-aktif", label: "Semester Berjalan", percent: 22, color: "var(--brand-secondary)" },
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
        { id: "sync", text: "Sinkronisasi SCELE siap" },
      ],
      interactivePrompts: [
        "Prediksi IPK aktif...",
        "2 praktikum butuh submisi <48j",
        "Sinkronisasi SIAK-NG terhubung",
      ],
      title: "Sinkronisasi SCELE Otomatis",
      description:
        "Tarik jadwal praktikum, kuis, dan pembaruan nilai dari portal SCELE dan SIAK-NG dalam satu layar.",
      ctaLabel: "Kelola Integrasi LMS",
      href: "/lms",
    },
    radialQuality: {
      title: "Kualitas Nilai",
      centerValue: "3.78",
      centerCaption: "IPK Kumulatif",
      segments: [
        { id: "indeks-a", label: "Indeks A", percent: 64, color: "var(--brand-primary)" },
        { id: "indeks-b", label: "Indeks B", percent: 24, color: "var(--brand-secondary)" },
        { id: "berjalan", label: "Berjalan", percent: 12, color: "var(--brand-tertiary)" },
      ],
    },
    coursePerformance: [
      { id: "ddp2", code: "DDP 2", fullName: "Dasar-Dasar Pemrograman 2", percent: 92, color: COURSE_ARC_COLORS[0] },
      { id: "sda", code: "SDA", fullName: "Struktur Data & Algoritma", percent: 86, color: COURSE_ARC_COLORS[1] },
      { id: "basdat", code: "Basis Data", fullName: "Basis Data", percent: 81, color: COURSE_ARC_COLORS[2] },
    ],
    assignmentStatus: {
      completed: 14,
      total: 18,
      statusLabel: "Selesai",
      caption: "4 tugas aktif menunggu submisi",
    },
    creditComposition: [
      { id: "wajib-prodi", label: "Wajib Prodi", credits: 63, percent: 43.8, color: "var(--brand-primary)", highlightCallout: true },
      { id: "wajib-fak", label: "Wajib Fakultas", credits: 28, percent: 19.4, color: "var(--brand-secondary)" },
      { id: "pilihan", label: "Pilihan", credits: 17, percent: 11.8, color: "var(--brand-soft)" },
      { id: "sisa", label: "Sisa SKS", credits: 36, percent: 25.0, color: "var(--brand-tertiary)", hatched: true },
    ],
  },
  "genap-2024": {
    semesterLabel: "Fasilkom UI · Genap 2024/2025",
    subtitle: "Arsip performa semester genap untuk evaluasi progres menuju target lulus.",
    metrics: [
      {
        id: "gpa",
        label: "IP Semester",
        value: "3.69",
        delta: "+0.05 vs target",
        deltaTone: "success",
        deltaDirection: "up",
        href: "/gpa",
      },
      {
        id: "tasks",
        label: "Tugas Aktif SCELE",
        value: "0",
        delta: "22/22 tuntas",
        deltaTone: "success",
        deltaDirection: "up",
        href: "/assignments",
      },
      {
        id: "avg",
        label: "Rata-rata Nilai",
        value: "83.3",
        delta: "+2.6 vs semester 3",
        deltaTone: "success",
        deltaDirection: "up",
        href: "/gpa",
      },
      {
        id: "credits",
        label: "SKS Ditempuh",
        value: "64 SKS",
        delta: "20 SKS lulus",
        deltaTone: "marine",
        deltaDirection: "up",
        href: "/gpa",
      },
    ],
    progressRail: [
      { id: "wajib-fak", label: "Wajib Fakultas", percent: 22, color: "var(--brand-tertiary)" },
      { id: "wajib-prodi", label: "Wajib Prodi", percent: 24, color: "var(--brand-primary)" },
      { id: "semester-aktif", label: "Semester Selesai", percent: 18, color: "var(--brand-secondary)" },
    ],
    chartTitle: "Tugas & Nilai per Minggu",
    chartDelta: "+9% konsistensi pengumpulan tepat waktu",
    chartDeltaTone: "success",
    defaultSelectedWeekIndex: 7,
    weeklySeries: [
      { id: "mg-1", label: "Mg 1", fullLabel: "Minggu 1 · Genap 24/25", score: 42, tasksDone: 4, tasksTarget: 4, primaryColor: "primary" },
      { id: "mg-2", label: "Mg 2", fullLabel: "Minggu 2 · Genap 24/25", score: 56, tasksDone: 5, tasksTarget: 5, primaryColor: "secondary" },
      { id: "mg-3", label: "Mg 3", fullLabel: "Minggu 3 · Genap 24/25", score: 62, tasksDone: 6, tasksTarget: 6, primaryColor: "primary" },
      { id: "mg-4", label: "Mg 4", fullLabel: "Minggu 4 · Genap 24/25", score: 54, tasksDone: 5, tasksTarget: 5, primaryColor: "secondary" },
      { id: "mg-5", label: "Mg 5", fullLabel: "Minggu 5 · Genap 24/25", score: 70, tasksDone: 7, tasksTarget: 7, primaryColor: "primary" },
      { id: "mg-6", label: "Mg 6", fullLabel: "Minggu 6 · Genap 24/25", score: 64, tasksDone: 6, tasksTarget: 6, primaryColor: "secondary" },
      { id: "mg-7", label: "Mg 7", fullLabel: "Minggu 7 · Genap 24/25", score: 76, tasksDone: 8, tasksTarget: 8, primaryColor: "primary" },
      { id: "mg-8", label: "Mg 8", fullLabel: "Minggu 8 · Genap 24/25", score: 89, tasksDone: 10, tasksTarget: 10, primaryColor: "primary", stacked: true },
      { id: "mg-9", label: "Mg 9", fullLabel: "Minggu 9 · Genap 24/25", score: 72, tasksDone: 7, tasksTarget: 7, primaryColor: "secondary" },
      { id: "mg-10", label: "Mg 10", fullLabel: "Minggu 10 · Genap 24/25", score: 82, tasksDone: 8, tasksTarget: 8, primaryColor: "primary" },
      { id: "mg-11", label: "Mg 11", fullLabel: "Minggu 11 · Genap 24/25", score: 85, tasksDone: 9, tasksTarget: 9, primaryColor: "secondary" },
      { id: "mg-12", label: "Mg 12", fullLabel: "Minggu 12 · Evaluasi UAS", score: 79, tasksDone: 8, tasksTarget: 8, primaryColor: "primary" },
    ],
    sceleHighlight: {
      stagePills: [
        { id: "jarkom", text: "CSCE604123 · Lab 4 dinilai 94", muted: true },
        { id: "arsip", text: "Arsip Genap 2024/2025 tersimpan" },
      ],
      interactivePrompts: [
        "Semua nilai final tercatat",
        "22 dari 22 tugas tuntas tepat waktu",
        "Sinkronisasi SIAK-NG terarsip",
      ],
      title: "Sinkronisasi SCELE Otomatis",
      description:
        "Seluruh nilai akhir dan riwayat tugas semester Genap 2024/2025 sudah tercatat di arsip lokal.",
      ctaLabel: "Kelola Integrasi LMS",
      href: "/lms",
    },
    radialQuality: {
      title: "Kualitas Nilai",
      centerValue: "3.69",
      centerCaption: "IP Semester",
      segments: [
        { id: "indeks-a", label: "Indeks A", percent: 58, color: "var(--brand-primary)" },
        { id: "indeks-b", label: "Indeks B", percent: 34, color: "var(--brand-secondary)" },
        { id: "berjalan", label: "Selesai", percent: 8, color: "var(--brand-tertiary)" },
      ],
    },
    coursePerformance: [
      { id: "jarkom", code: "Jarkom", fullName: "Jaringan Komputer", percent: 94, color: COURSE_ARC_COLORS[0] },
      { id: "alin", code: "Alin", fullName: "Aljabar Linier", percent: 88, color: COURSE_ARC_COLORS[1] },
      { id: "sisop", code: "Sisop", fullName: "Sistem Operasi", percent: 84, color: COURSE_ARC_COLORS[2] },
    ],
    assignmentStatus: {
      completed: 22,
      total: 22,
      statusLabel: "Selesai",
      caption: "Seluruh tugas semester genap selesai",
    },
    creditComposition: [
      { id: "wajib-prodi", label: "Wajib Prodi", credits: 56, percent: 38.9, color: "var(--brand-primary)", highlightCallout: true },
      { id: "wajib-fak", label: "Wajib Fakultas", credits: 28, percent: 19.4, color: "var(--brand-secondary)" },
      { id: "pilihan", label: "Pilihan", credits: 10, percent: 6.9, color: "var(--brand-soft)" },
      { id: "sisa", label: "Sisa SKS", credits: 50, percent: 34.8, color: "var(--brand-tertiary)", hatched: true },
    ],
  },
};

export function buildLocalDashboardSnapshot(params: {
  courses: ReadonlyArray<Course>;
  summary: { gpa: number; totalCredits: number; gradedCredits: number };
  assignments: ReadonlyArray<Assignment>;
  lms: LmsStatusResponse | undefined;
}): DashboardSnapshot {
  const { courses, summary, assignments, lms } = params;
  const activeAssignments = assignments.filter((a) => a.status !== "done");
  const doneAssignments = assignments.filter((a) => a.status === "done");

  const now = Date.now();
  const in48Hours = now + 48 * 60 * 60 * 1000;
  const urgentCount = activeAssignments.filter((a) => {
    if (!a.dueAt) return false;
    const ts = Date.parse(a.dueAt);
    return Number.isFinite(ts) && ts >= now && ts <= in48Hours;
  }).length;

  const numericScores = courses
    .map((c) => c.numericScore)
    .filter((s): s is number => s !== null && Number.isFinite(s));
  const avgScore =
    numericScores.length > 0
      ? numericScores.reduce((acc, s) => acc + s, 0) / numericScores.length
      : null;

  let aCredits = 0;
  let bCredits = 0;
  let ongoingCredits = 0;
  for (const c of courses) {
    if (!c.letterGrade) {
      ongoingCredits += c.credits;
    } else if (c.letterGrade === "A" || c.letterGrade === "A-") {
      aCredits += c.credits;
    } else {
      bCredits += c.credits;
    }
  }

  const totalCreditsSafe = Math.max(1, summary.totalCredits);
  const aPct = courses.length > 0 ? Math.round((aCredits / totalCreditsSafe) * 100) : 0;
  const bPct = courses.length > 0 ? Math.round((bCredits / totalCreditsSafe) * 100) : 0;
  const ongoingPct =
    courses.length > 0 ? Math.max(0, 100 - aPct - bPct) : 0;

  const gradedRatio =
    summary.totalCredits > 0
      ? Math.round((summary.gradedCredits / summary.totalCredits) * 100)
      : 0;
  const taskRatio =
    assignments.length > 0
      ? Math.round((doneAssignments.length / assignments.length) * 100)
      : 0;

  const topCourses: CoursePerformanceItem[] = [...courses]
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
          { id: "empty-1", code: "Belum ada", fullName: "Tambah mata kuliah di Nilai & IPK", percent: 0, color: COURSE_ARC_COLORS[0] },
          { id: "empty-2", code: "Data lokal", fullName: "Belum ada skor matkul", percent: 0, color: COURSE_ARC_COLORS[1] },
          { id: "empty-3", code: "Kosong", fullName: "Belum ada skor matkul", percent: 0, color: COURSE_ARC_COLORS[2] },
        ];

  const weeklySeries: WeeklyBarPoint[] = Array.from({ length: 12 }, (_, idx) => {
    const course = courses[idx];
    const score = course
      ? Math.round(course.numericScore ?? (course.gradePoint ?? 0) * 25)
      : 0;
    const isEmpty = !course;
    return {
      id: `lokal-${idx + 1}`,
      label: course ? (course.code || `MK ${idx + 1}`).slice(0, 6) : `Mg ${idx + 1}`,
      fullLabel: course ? `${course.code ? `${course.code} · ` : ""}${course.name}` : `Slot ${idx + 1} · Belum ada data`,
      score,
      tasksDone: doneAssignments.length,
      tasksTarget: Math.max(assignments.length, 1),
      primaryColor: idx % 2 === 0 ? "primary" : "secondary",
      isEmpty,
      note: isEmpty ? "Belum ada mata kuliah" : undefined,
    };
  });

  const targetTotalSks = 144;
  const remainingSks = Math.max(0, targetTotalSks - summary.totalCredits);
  const completedPct = Number(
    ((summary.gradedCredits / targetTotalSks) * 100).toFixed(1)
  );
  const activeSksPct = Number(
    ((ongoingCredits / targetTotalSks) * 100).toFixed(1)
  );
  const remainingPct = Math.max(
    0,
    Number((100 - completedPct - activeSksPct).toFixed(1))
  );

  return {
    semesterLabel: "Workspace Lokal · SQLite Aktif",
    subtitle: "Data langsung dari basis data lokal dan integrasi LMS perangkat ini.",
    metrics: [
      {
        id: "gpa",
        label: "IPK Tercatat",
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
        label: "Tugas Aktif",
        value: String(activeAssignments.length),
        delta:
          urgentCount > 0
            ? `${urgentCount} tenggat <48j`
            : `${doneAssignments.length} tugas selesai`,
        deltaTone: urgentCount > 0 ? "danger" : "success",
        deltaDirection: urgentCount > 0 ? "down" : "up",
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
        label: "SKS Tercatat",
        value: `${summary.totalCredits} SKS`,
        delta: `${courses.length} mata kuliah`,
        deltaTone: courses.length > 0 ? "marine" : "muted",
        deltaDirection: courses.length > 0 ? "up" : "neutral",
        href: "/gpa",
      },
    ],
    progressRail: [
      {
        id: "graded",
        label: "SKS Bernilai",
        percent: Math.min(40, Math.round(gradedRatio * 0.4)),
        color: "var(--brand-tertiary)",
      },
      {
        id: "tasks",
        label: "Tugas Selesai",
        percent: Math.min(30, Math.round(taskRatio * 0.3)),
        color: "var(--brand-primary)",
      },
      {
        id: "lms",
        label: "Koneksi LMS",
        percent: lms?.connected ? 18 : 6,
        color: "var(--brand-secondary)",
      },
    ],
    chartTitle: "Skor Mata Kuliah Lokal",
    chartDelta:
      courses.length > 0
        ? `${courses.length} matkul aktif di workspace lokal`
        : "Tambahkan matkul di Nilai & IPK untuk melihat grafik",
    chartDeltaTone: courses.length > 0 ? "success" : "danger",
    defaultSelectedWeekIndex: 0,
    weeklySeries,
    sceleHighlight: {
      stagePills: [
        {
          id: "lms-provider",
          text: lms?.connected && lms.provider
            ? `Adapter ${lms.provider} aktif`
            : "Adapter LMS belum terhubung",
          muted: true,
        },
        {
          id: "lms-count",
          text: `${assignments.length} tugas tersimpan lokal`,
        },
      ],
      interactivePrompts: [
        lms?.connected
          ? "Sinkronisasi LMS siap dijalankan"
          : "Hubungkan SCELE / Moodle di Integrasi LMS",
        `${activeAssignments.length} tugas aktif dipantau`,
        `${courses.length} mata kuliah tersimpan`,
      ],
      title: lms?.connected ? "Sinkronisasi LMS Terhubung" : "Siapkan Integrasi LMS",
      description: lms?.note
        ? lms.note
        : "Atur adapter LMS kampus agar tugas dan nilai masuk otomatis ke workspace lokal.",
      ctaLabel: "Buka Integrasi LMS",
      href: "/lms",
    },
    radialQuality: {
      title: "Kualitas Nilai",
      centerValue: summary.gradedCredits > 0 ? summary.gpa.toFixed(2) : "0.00",
      centerCaption: "IPK Lokal",
      segments: [
        { id: "indeks-a", label: "Indeks A", percent: aPct, color: "var(--brand-primary)" },
        { id: "indeks-b", label: "Indeks B", percent: bPct, color: "var(--brand-secondary)" },
        { id: "berjalan", label: "Berjalan", percent: ongoingPct, color: "var(--brand-tertiary)" },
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
    creditComposition: [
      {
        id: "graded-sks",
        label: "SKS Bernilai",
        credits: summary.gradedCredits,
        percent: completedPct,
        color: "var(--brand-primary)",
        highlightCallout: summary.gradedCredits > 0,
      },
      {
        id: "active-sks",
        label: "Sedang Diambil",
        credits: ongoingCredits,
        percent: activeSksPct,
        color: "var(--brand-secondary)",
        highlightCallout: summary.gradedCredits === 0 && ongoingCredits > 0,
      },
      {
        id: "target-gap",
        label: "Target Lulus 144",
        credits: remainingSks,
        percent: remainingPct,
        color: "var(--brand-tertiary)",
        hatched: true,
        highlightCallout: summary.gradedCredits === 0 && ongoingCredits === 0,
      },
    ],
  };
}
