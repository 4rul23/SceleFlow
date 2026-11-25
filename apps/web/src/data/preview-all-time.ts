import {
  calculateGpa,
  GRADE_SCALE,
  type Course,
  type GpaSummary,
  type LetterGrade,
} from "@ddp/shared";
import type {
  MetricStripItem,
  ProgressRailSegment,
} from "@/data/preview-dashboard";

export type AllTimeDataMode = "preview" | "local";

export interface SemesterTrendPoint {
  key: string;
  semesterNumber: number;
  shortLabel: string;
  fullLabel: string;
  ips: number;
  ipk: number;
  credits: number;
  gradedCredits: number;
  courseCount: number;
}

export interface GradeDistributionBucket {
  grade: "A" | "A-" | "B+" | "B" | "Lainnya";
  label: string;
  count: number;
  percent: number;
  color: string;
}

export interface AllTimeCourseRow {
  id: string;
  code: string;
  name: string;
  semesterKey: string;
  semesterNumber: number;
  semesterLabel: string;
  credits: number;
  numericScore: number | null;
  letterGrade: LetterGrade | null;
  gradePoint: number | null;
}

export interface AllTimeSnapshot {
  subtitle: string;
  metrics: ReadonlyArray<MetricStripItem>;
  progressRail: ReadonlyArray<ProgressRailSegment>;
  semesters: ReadonlyArray<SemesterTrendPoint>;
  gradeDistribution: ReadonlyArray<GradeDistributionBucket>;
  readinessTitle: string;
  readinessNote: string;
  courses: ReadonlyArray<AllTimeCourseRow>;
}

export const GRADUATION_TARGET_CREDITS = 144;
export const TARGET_SEMESTERS = 8;

const PREVIEW_RAW_COURSES: ReadonlyArray<
  Omit<AllTimeCourseRow, "gradePoint">
> = [
  // Semester 1 - Gasal 2023/2024 (20 SKS, IPS 3.62, IPK 3.62)
  {
    id: "sem1-ddp1",
    code: "CSGE601020",
    name: "Dasar-Dasar Pemrograman 1",
    semesterKey: "sem-1",
    semesterNumber: 1,
    semesterLabel: "Gasal 2023/2024",
    credits: 4,
    numericScore: 92,
    letterGrade: "A",
  },
  {
    id: "sem1-matdis1",
    code: "CSGE601010",
    name: "Matematika Diskrit 1",
    semesterKey: "sem-1",
    semesterNumber: 1,
    semesterLabel: "Gasal 2023/2024",
    credits: 3,
    numericScore: 87,
    letterGrade: "A",
  },
  {
    id: "sem1-psd",
    code: "CSCM601150",
    name: "Pengantar Sistem Digital",
    semesterKey: "sem-1",
    semesterNumber: 1,
    semesterLabel: "Gasal 2023/2024",
    credits: 4,
    numericScore: 83,
    letterGrade: "A-",
  },
  {
    id: "sem1-kalkulus1",
    code: "CSGE601011",
    name: "Kalkulus 1",
    semesterKey: "sem-1",
    semesterNumber: 1,
    semesterLabel: "Gasal 2023/2024",
    credits: 3,
    numericScore: 74,
    letterGrade: "B",
  },
  {
    id: "sem1-mpkt",
    code: "UIGE600001",
    name: "Pengembangan Karakter & Etika",
    semesterKey: "sem-1",
    semesterNumber: 1,
    semesterLabel: "Gasal 2023/2024",
    credits: 4,
    numericScore: 78,
    letterGrade: "B+",
  },
  {
    id: "sem1-english",
    code: "UIGE600002",
    name: "Bahasa Inggris Akademik",
    semesterKey: "sem-1",
    semesterNumber: 1,
    semesterLabel: "Gasal 2023/2024",
    credits: 2,
    numericScore: 82,
    letterGrade: "A-",
  },

  // Semester 2 - Genap 2023/2024 (21 SKS, IPS 3.74, IPK 3.68)
  {
    id: "sem2-ddp2",
    code: "CSGE601021",
    name: "Dasar-Dasar Pemrograman 2",
    semesterKey: "sem-2",
    semesterNumber: 2,
    semesterLabel: "Genap 2023/2024",
    credits: 4,
    numericScore: 93,
    letterGrade: "A",
  },
  {
    id: "sem2-pok",
    code: "CSCM601252",
    name: "Pengantar Organisasi Komputer",
    semesterKey: "sem-2",
    semesterNumber: 2,
    semesterLabel: "Genap 2023/2024",
    credits: 4,
    numericScore: 89,
    letterGrade: "A",
  },
  {
    id: "sem2-matdis2",
    code: "CSGE601012",
    name: "Matematika Diskrit 2",
    semesterKey: "sem-2",
    semesterNumber: 2,
    semesterLabel: "Genap 2023/2024",
    credits: 3,
    numericScore: 83,
    letterGrade: "A-",
  },
  {
    id: "sem2-alin",
    code: "CSGE602012",
    name: "Aljabar Linier",
    semesterKey: "sem-2",
    semesterNumber: 2,
    semesterLabel: "Genap 2023/2024",
    credits: 3,
    numericScore: 82,
    letterGrade: "A-",
  },
  {
    id: "sem2-kalkulus2",
    code: "CSGE601013",
    name: "Kalkulus 2",
    semesterKey: "sem-2",
    semesterNumber: 2,
    semesterLabel: "Genap 2023/2024",
    credits: 4,
    numericScore: 78,
    letterGrade: "B+",
  },
  {
    id: "sem2-agama",
    code: "UIGE600004",
    name: "Agama & Filsafat Ilmu",
    semesterKey: "sem-2",
    semesterNumber: 2,
    semesterLabel: "Genap 2023/2024",
    credits: 3,
    numericScore: 81,
    letterGrade: "A-",
  },

  // Semester 3 - Gasal 2024/2025 (22 SKS, IPS 3.78, IPK 3.71)
  {
    id: "sem3-sda",
    code: "CSGE602040",
    name: "Struktur Data & Algoritma",
    semesterKey: "sem-3",
    semesterNumber: 3,
    semesterLabel: "Gasal 2024/2025",
    credits: 4,
    numericScore: 91,
    letterGrade: "A",
  },
  {
    id: "sem3-pbp",
    code: "CSGE602022",
    name: "Pemrograman Berbasis Platform",
    semesterKey: "sem-3",
    semesterNumber: 3,
    semesterLabel: "Gasal 2024/2025",
    credits: 4,
    numericScore: 84,
    letterGrade: "A-",
  },
  {
    id: "sem3-basdat",
    code: "CSGE602070",
    name: "Basis Data",
    semesterKey: "sem-3",
    semesterNumber: 3,
    semesterLabel: "Gasal 2024/2025",
    credits: 4,
    numericScore: 88,
    letterGrade: "A",
  },
  {
    id: "sem3-aps",
    code: "CSCM602241",
    name: "Arsitektur & Pemrograman Sistem",
    semesterKey: "sem-3",
    semesterNumber: 3,
    semesterLabel: "Gasal 2024/2025",
    credits: 4,
    numericScore: 78,
    letterGrade: "B+",
  },
  {
    id: "sem3-statprob",
    code: "CSGE602013",
    name: "Statistika & Probabilitas",
    semesterKey: "sem-3",
    semesterNumber: 3,
    semesterLabel: "Gasal 2024/2025",
    credits: 3,
    numericScore: 87,
    letterGrade: "A",
  },
  {
    id: "sem3-metlit",
    code: "CSCM602015",
    name: "Metodologi Penelitian & Penulisan Ilmiah",
    semesterKey: "sem-3",
    semesterNumber: 3,
    semesterLabel: "Gasal 2024/2025",
    credits: 3,
    numericScore: 82,
    letterGrade: "A-",
  },

  // Semester 4 - Genap 2024/2025 (21 SKS, IPS 3.80, IPK 3.74)
  {
    id: "sem4-os",
    code: "CSGE602055",
    name: "Sistem Operasi",
    semesterKey: "sem-4",
    semesterNumber: 4,
    semesterLabel: "Genap 2024/2025",
    credits: 4,
    numericScore: 89,
    letterGrade: "A",
  },
  {
    id: "sem4-tba",
    code: "CSGE602030",
    name: "Teori Bahasa & Automata",
    semesterKey: "sem-4",
    semesterNumber: 4,
    semesterLabel: "Genap 2024/2025",
    credits: 4,
    numericScore: 83,
    letterGrade: "A-",
  },
  {
    id: "sem4-jarkom",
    code: "CSGE602080",
    name: "Jaringan Komputer",
    semesterKey: "sem-4",
    semesterNumber: 4,
    semesterLabel: "Genap 2024/2025",
    credits: 4,
    numericScore: 91,
    letterGrade: "A",
  },
  {
    id: "sem4-rpl",
    code: "CSCM602223",
    name: "Rekayasa Perangkat Lunak",
    semesterKey: "sem-4",
    semesterNumber: 4,
    semesterLabel: "Genap 2024/2025",
    credits: 3,
    numericScore: 88,
    letterGrade: "A",
  },
  {
    id: "sem4-daa",
    code: "CSGE602090",
    name: "Desain & Analisis Algoritma",
    semesterKey: "sem-4",
    semesterNumber: 4,
    semesterLabel: "Genap 2024/2025",
    credits: 3,
    numericScore: 78,
    letterGrade: "B+",
  },
  {
    id: "sem4-imk",
    code: "CSCM602112",
    name: "Interaksi Manusia & Komputer",
    semesterKey: "sem-4",
    semesterNumber: 4,
    semesterLabel: "Genap 2024/2025",
    credits: 3,
    numericScore: 82,
    letterGrade: "A-",
  },

  // Semester 5 - Gasal 2025/2026 (20 SKS, IPS 3.85, IPK 3.76)
  {
    id: "sem5-rpp",
    code: "CSCM603228",
    name: "Rekayasa Perangkat Lunak Proyek",
    semesterKey: "sem-5",
    semesterNumber: 5,
    semesterLabel: "Gasal 2025/2026",
    credits: 4,
    numericScore: 92,
    letterGrade: "A",
  },
  {
    id: "sem5-kasdd",
    code: "CSGE603130",
    name: "Kecerdasan Artifisial & Sains Data",
    semesterKey: "sem-5",
    semesterNumber: 5,
    semesterLabel: "Gasal 2025/2026",
    credits: 4,
    numericScore: 84,
    letterGrade: "A-",
  },
  {
    id: "sem5-kki",
    code: "CSCM603110",
    name: "Keamanan Komputer & Informasi",
    semesterKey: "sem-5",
    semesterNumber: 5,
    semesterLabel: "Gasal 2025/2026",
    credits: 3,
    numericScore: 89,
    letterGrade: "A",
  },
  {
    id: "sem5-adpro",
    code: "CSGE603115",
    name: "Pemrograman Lanjut",
    semesterKey: "sem-5",
    semesterNumber: 5,
    semesterLabel: "Gasal 2025/2026",
    credits: 3,
    numericScore: 90,
    letterGrade: "A",
  },
  {
    id: "sem5-ml",
    code: "CSCE604140",
    name: "Pembelajaran Mesin",
    semesterKey: "sem-5",
    semesterNumber: 5,
    semesterLabel: "Gasal 2025/2026",
    credits: 3,
    numericScore: 83,
    letterGrade: "A-",
  },
  {
    id: "sem5-sister",
    code: "CSCE604225",
    name: "Sistem Terdistribusi",
    semesterKey: "sem-5",
    semesterNumber: 5,
    semesterLabel: "Gasal 2025/2026",
    credits: 3,
    numericScore: 81,
    letterGrade: "A-",
  },
];

const PREVIEW_COURSES: ReadonlyArray<AllTimeCourseRow> = PREVIEW_RAW_COURSES.map(
  (course) => ({
    ...course,
    gradePoint: course.letterGrade ? GRADE_SCALE[course.letterGrade] : null,
  })
);

function buildGradeDistribution(
  rows: ReadonlyArray<AllTimeCourseRow>
): ReadonlyArray<GradeDistributionBucket> {
  const graded = rows.filter((row) => row.letterGrade !== null);
  const total = Math.max(1, graded.length);

  let countA = 0;
  let countAMinus = 0;
  let countBPlus = 0;
  let countB = 0;
  let countOther = 0;

  for (const row of graded) {
    if (row.letterGrade === "A") countA += 1;
    else if (row.letterGrade === "A-") countAMinus += 1;
    else if (row.letterGrade === "B+") countBPlus += 1;
    else if (row.letterGrade === "B") countB += 1;
    else countOther += 1;
  }

  return [
    {
      grade: "A",
      label: "Indeks A (4.00)",
      count: countA,
      percent: graded.length > 0 ? Math.round((countA / total) * 100) : 0,
      color: "var(--brand-tertiary)",
    },
    {
      grade: "A-",
      label: "Indeks A- (3.70)",
      count: countAMinus,
      percent: graded.length > 0 ? Math.round((countAMinus / total) * 100) : 0,
      color: "var(--brand-primary)",
    },
    {
      grade: "B+",
      label: "Indeks B+ (3.30)",
      count: countBPlus,
      percent: graded.length > 0 ? Math.round((countBPlus / total) * 100) : 0,
      color: "var(--brand-secondary)",
    },
    {
      grade: "B",
      label: "Indeks B (3.00)",
      count: countB,
      percent: graded.length > 0 ? Math.round((countB / total) * 100) : 0,
      color: "color-mix(in srgb, var(--brand-primary) 52%, var(--brand-aura))",
    },
    {
      grade: "Lainnya",
      label: "Indeks B- ke bawah",
      count: countOther,
      percent: graded.length > 0 ? Math.round((countOther / total) * 100) : 0,
      color: "var(--brand-soft)",
    },
  ];
}

function buildPreviewSnapshot(): AllTimeSnapshot {
  const grouped = new Map<string, AllTimeCourseRow[]>();
  for (const row of PREVIEW_COURSES) {
    const existing = grouped.get(row.semesterKey);
    if (existing) {
      existing.push(row);
    } else {
      grouped.set(row.semesterKey, [row]);
    }
  }

  const cumulativeRows: AllTimeCourseRow[] = [];
  const semesters: SemesterTrendPoint[] = [];

  for (const [key, semRows] of grouped.entries()) {
    cumulativeRows.push(...semRows);
    const semSummary = calculateGpa(semRows);
    const cumSummary = calculateGpa(cumulativeRows);
    const first = semRows[0];
    semesters.push({
      key,
      semesterNumber: first.semesterNumber,
      shortLabel: `Sem ${first.semesterNumber}`,
      fullLabel: first.semesterLabel,
      ips: semSummary.gpa,
      ipk: cumSummary.gpa,
      credits: semSummary.totalCredits,
      gradedCredits: semSummary.gradedCredits,
      courseCount: semRows.length,
    });
  }

  const finalSummary = calculateGpa(PREVIEW_COURSES);
  const firstPct = Number(((28 / GRADUATION_TARGET_CREDITS) * 100).toFixed(1));
  const secondPct = Number(((60 / GRADUATION_TARGET_CREDITS) * 100).toFixed(1));
  const thirdPct = Number(((16 / GRADUATION_TARGET_CREDITS) * 100).toFixed(1));

  return {
    subtitle:
      "Akumulasi progres IPK kumulatif, beban SKS lulus, dan riwayat nilai seluruh semester.",
    metrics: [
      {
        id: "alltime-ipk",
        label: "IPK Kumulatif",
        value: finalSummary.gpa.toFixed(2),
        delta: "+0.02 vs sem 4",
        deltaTone: "success",
        deltaDirection: "up",
        href: "/gpa",
      },
      {
        id: "alltime-sks",
        label: "Total SKS Lulus",
        value: `${finalSummary.totalCredits} / ${GRADUATION_TARGET_CREDITS} SKS`,
        delta: `${Math.round((finalSummary.totalCredits / GRADUATION_TARGET_CREDITS) * 100)}% menuju lulus`,
        deltaTone: "marine",
        deltaDirection: "up",
        href: "/gpa",
      },
      {
        id: "alltime-mk",
        label: "Total Mata Kuliah",
        value: `${PREVIEW_COURSES.length} MK`,
        delta: "30 mata kuliah tuntas",
        deltaTone: "success",
        deltaDirection: "up",
        href: "/gpa",
      },
      {
        id: "alltime-sem",
        label: "Semester Ditempuh",
        value: `${semesters.length} / ${TARGET_SEMESTERS} Sem`,
        delta: "Sisa 40 SKS target",
        deltaTone: "marine",
        deltaDirection: "up",
        href: "/lms",
      },
    ],
    progressRail: [
      {
        id: "wajib-fak",
        label: "Wajib Fakultas (28 SKS)",
        percent: firstPct,
        color: "var(--brand-tertiary)",
      },
      {
        id: "wajib-prodi",
        label: "Wajib Prodi (60 SKS)",
        percent: secondPct,
        color: "var(--brand-primary)",
      },
      {
        id: "pilihan",
        label: "Pilihan (16 SKS)",
        percent: thirdPct,
        color: "var(--brand-secondary)",
      },
    ],
    semesters,
    gradeDistribution: buildGradeDistribution(PREVIEW_COURSES),
    readinessTitle: "Kesiapan Target Kelulusan",
    readinessNote:
      "Tersisa 40 SKS dari target 144 SKS (sekitar 2 semester reguler) dengan posisi IPK 3.76 di jalur predikat Cum Laude.",
    courses: PREVIEW_COURSES,
  };
}

export const PREVIEW_ALL_TIME: AllTimeSnapshot = buildPreviewSnapshot();

export function buildAllTimeLocalSnapshot(
  courses: ReadonlyArray<Course>,
  allTimeSummary: GpaSummary
): AllTimeSnapshot {
  if (courses.length === 0) {
    return {
      subtitle:
        "Rekap IPK kumulatif dan riwayat mata kuliah dari basis data lokal perangkat ini.",
      metrics: [
        {
          id: "alltime-ipk",
          label: "IPK Kumulatif",
          value: "0.00",
          delta: "Belum ada nilai tercatat",
          deltaTone: "muted",
          deltaDirection: "neutral",
          href: "/gpa",
        },
        {
          id: "alltime-sks",
          label: "Total SKS Lulus",
          value: `0 / ${GRADUATION_TARGET_CREDITS} SKS`,
          delta: "0% menuju lulus",
          deltaTone: "muted",
          deltaDirection: "neutral",
          href: "/gpa",
        },
        {
          id: "alltime-mk",
          label: "Total Mata Kuliah",
          value: "0 MK",
          delta: "Sinkronkan SCELE atau tambah MK",
          deltaTone: "muted",
          deltaDirection: "neutral",
          href: "/lms",
        },
        {
          id: "alltime-sem",
          label: "Semester Ditempuh",
          value: `0 / ${TARGET_SEMESTERS} Sem`,
          delta: "Data lokal masih kosong",
          deltaTone: "muted",
          deltaDirection: "neutral",
          href: "/lms",
        },
      ],
      progressRail: [
        {
          id: "empty-rail",
          label: "Belum ada SKS tercatat",
          percent: 0,
          color: "var(--brand-primary)",
        },
      ],
      semesters: [],
      gradeDistribution: buildGradeDistribution([]),
      readinessTitle: "Belum Ada Riwayat Akademik Lokal",
      readinessNote:
        "Hubungkan akun SCELE di halaman Integrasi LMS atau tambahkan mata kuliah di Nilai & IPK untuk melihat grafik tren multi-semester.",
      courses: [],
    };
  }

  const normalizedRows: AllTimeCourseRow[] = courses.map((course) => {
    const semLabel =
      course.semesterLabel && course.semesterLabel.trim().length > 0
        ? course.semesterLabel.trim()
        : `Semester ${course.semester}`;
    const key = `sem-${course.semester}-${semLabel.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    return {
      id: course.id,
      code: course.code || "-",
      name: course.name,
      semesterKey: key,
      semesterNumber: course.semester,
      semesterLabel: semLabel,
      credits: course.credits,
      numericScore: course.numericScore,
      letterGrade: course.letterGrade,
      gradePoint: course.gradePoint,
    };
  });

  normalizedRows.sort((a, b) => {
    if (a.semesterNumber !== b.semesterNumber) {
      return a.semesterNumber - b.semesterNumber;
    }
    return a.name.localeCompare(b.name);
  });

  const grouped = new Map<string, AllTimeCourseRow[]>();
  for (const row of normalizedRows) {
    const bucket = grouped.get(row.semesterKey);
    if (bucket) {
      bucket.push(row);
    } else {
      grouped.set(row.semesterKey, [row]);
    }
  }

  const cumulativeRows: AllTimeCourseRow[] = [];
  const semesters: SemesterTrendPoint[] = [];

  for (const [key, semRows] of grouped.entries()) {
    cumulativeRows.push(...semRows);
    const semSummary = calculateGpa(semRows);
    const cumSummary = calculateGpa(cumulativeRows);
    const first = semRows[0];
    semesters.push({
      key,
      semesterNumber: first.semesterNumber,
      shortLabel: `Sem ${first.semesterNumber}`,
      fullLabel: first.semesterLabel,
      ips: semSummary.gpa,
      ipk: cumSummary.gpa,
      credits: semSummary.totalCredits,
      gradedCredits: semSummary.gradedCredits,
      courseCount: semRows.length,
    });
  }

  const prevSemester =
    semesters.length >= 2 ? semesters[semesters.length - 2] : null;
  const latestSemester = semesters[semesters.length - 1] ?? null;
  const ipkDelta =
    prevSemester && latestSemester
      ? Number((latestSemester.ipk - prevSemester.ipk).toFixed(2))
      : null;

  const ongoingCredits = Math.max(
    0,
    allTimeSummary.totalCredits - allTimeSummary.gradedCredits
  );
  const gradedPct = Math.min(
    100,
    Number(
      ((allTimeSummary.gradedCredits / GRADUATION_TARGET_CREDITS) * 100).toFixed(1)
    )
  );
  const ongoingPct = Math.min(
    Math.max(0, 100 - gradedPct),
    Number(((ongoingCredits / GRADUATION_TARGET_CREDITS) * 100).toFixed(1))
  );
  const remainingCredits = Math.max(
    0,
    GRADUATION_TARGET_CREDITS - allTimeSummary.totalCredits
  );

  const progressRail: ProgressRailSegment[] = [
    {
      id: "graded-sks",
      label: `SKS Bernilai (${allTimeSummary.gradedCredits} SKS)`,
      percent: gradedPct,
      color: "var(--brand-tertiary)",
    },
    ...(ongoingCredits > 0
      ? [
          {
            id: "ongoing-sks",
            label: `SKS Berjalan (${ongoingCredits} SKS)`,
            percent: ongoingPct,
            color: "var(--brand-primary)",
          },
        ]
      : []),
  ];

  const completionPercent = Math.round(
    (allTimeSummary.totalCredits / GRADUATION_TARGET_CREDITS) * 100
  );

  return {
    subtitle:
      "Rekap IPK kumulatif, akumulasi SKS, dan riwayat mata kuliah dari basis data lokal perangkat ini.",
    metrics: [
      {
        id: "alltime-ipk",
        label: "IPK Kumulatif",
        value:
          allTimeSummary.gradedCredits > 0
            ? allTimeSummary.gpa.toFixed(2)
            : "0.00",
        delta:
          ipkDelta !== null
            ? `${ipkDelta >= 0 ? "+" : ""}${ipkDelta.toFixed(2)} vs sem ${prevSemester?.semesterNumber}`
            : allTimeSummary.gradedCredits > 0
              ? `${allTimeSummary.gradedCredits} SKS bernilai`
              : "Belum ada nilai final",
        deltaTone:
          ipkDelta !== null
            ? ipkDelta >= 0
              ? "success"
              : "danger"
            : allTimeSummary.gradedCredits > 0
              ? "success"
              : "muted",
        deltaDirection:
          ipkDelta !== null
            ? ipkDelta >= 0
              ? "up"
              : "down"
            : allTimeSummary.gradedCredits > 0
              ? "up"
              : "neutral",
        href: "/gpa",
      },
      {
        id: "alltime-sks",
        label: "Total SKS Lulus",
        value: `${allTimeSummary.totalCredits} / ${GRADUATION_TARGET_CREDITS} SKS`,
        delta: `${completionPercent}% menuju lulus`,
        deltaTone: allTimeSummary.totalCredits > 0 ? "marine" : "muted",
        deltaDirection: allTimeSummary.totalCredits > 0 ? "up" : "neutral",
        href: "/gpa",
      },
      {
        id: "alltime-mk",
        label: "Total Mata Kuliah",
        value: `${normalizedRows.length} MK`,
        delta: `${semesters.length} semester tercatat`,
        deltaTone: "success",
        deltaDirection: "up",
        href: "/gpa",
      },
      {
        id: "alltime-sem",
        label: "Semester Ditempuh",
        value: `${semesters.length} / ${TARGET_SEMESTERS} Sem`,
        delta: `Sisa ${remainingCredits} SKS target`,
        deltaTone: "marine",
        deltaDirection: "up",
        href: "/lms",
      },
    ],
    progressRail,
    semesters,
    gradeDistribution: buildGradeDistribution(normalizedRows),
    readinessTitle: "Ringkasan Progres Kelulusan Lokal",
    readinessNote:
      remainingCredits > 0
        ? `Tercatat ${allTimeSummary.totalCredits} SKS dari target ${GRADUATION_TARGET_CREDITS} SKS. Sisa ${remainingCredits} SKS dapat disimulasikan di kalkulator IPK.`
        : `Target ${GRADUATION_TARGET_CREDITS} SKS sudah terpenuhi pada data lokal dengan IPK ${allTimeSummary.gpa.toFixed(2)}.`,
    courses: normalizedRows,
  };
}
