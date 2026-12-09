import {
  calculateGpa,
  type Course,
  type GpaSummary,
  type LetterGrade,
} from "@ddp/shared";
import { DEMO_SEMESTER1_COURSES } from "@/data/demo-semester1";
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
  gradeNote?: string;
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

export interface ScopedAllTimeView {
  isAllTime: boolean;
  activeSemesterKey: string;
  selectedSemester: SemesterTrendPoint | null;
  scopeTitle: string;
  scopeMeta: string;
  metrics: ReadonlyArray<MetricStripItem>;
  progressRail: ReadonlyArray<ProgressRailSegment>;
  gradeDistribution: ReadonlyArray<GradeDistributionBucket>;
  gradeDistributionSubtitle: string;
  readinessTitle: string;
  readinessNote: string;
  courses: ReadonlyArray<AllTimeCourseRow>;
}

export const GRADUATION_TARGET_CREDITS = 144;
export const TARGET_SEMESTERS = 8;

const PREVIEW_COURSES: ReadonlyArray<AllTimeCourseRow> =
  DEMO_SEMESTER1_COURSES.map((course) => {
    const semLabel =
      course.semesterLabel && course.semesterLabel.trim().length > 0
        ? course.semesterLabel.trim()
        : `Semester ${course.semester}`;
    return {
      id: course.id,
      code: course.code,
      name: course.name,
      // Mirror buildAllTimeLocalSnapshot's key derivation so each semester in
      // the pool (Sem1..current) gets its own trend bucket.
      semesterKey: `sem-${course.semester}-${semLabel.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      semesterNumber: course.semester,
      semesterLabel: semLabel,
      credits: course.credits,
      numericScore: course.numericScore,
      letterGrade: course.letterGrade,
      gradePoint: course.gradePoint,
      gradeNote: course.assessmentSummary,
    };
  });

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

  // Cumulative IPK assumes chronological order — do not trust pool order.
  const orderedGroups = [...grouped.entries()].sort(
    (a, b) => (a[1][0]?.semesterNumber ?? 0) - (b[1][0]?.semesterNumber ?? 0)
  );

  for (const [key, semRows] of orderedGroups) {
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
  const pendingCredits = Math.max(
    0,
    finalSummary.totalCredits - finalSummary.gradedCredits
  );
  // Current semester = max semester among courses flagged current. UTS
  // release only applies there; earlier semesters carry final grades.
  const flaggedCurrentCourses = DEMO_SEMESTER1_COURSES.filter(
    (course) => course.isCurrentSemester
  );
  const currentSemesterNumber =
    flaggedCurrentCourses.length > 0
      ? Math.max(...flaggedCurrentCourses.map((course) => course.semester))
      : DEMO_SEMESTER1_COURSES.length > 0
        ? Math.max(...DEMO_SEMESTER1_COURSES.map((course) => course.semester))
        : (semesters[semesters.length - 1]?.semesterNumber ?? 1);
  const currentCourses = (
    flaggedCurrentCourses.length > 0
      ? flaggedCurrentCourses
      : DEMO_SEMESTER1_COURSES
  ).filter((course) => course.semester === currentSemesterNumber);
  const currentCredits = currentCourses.reduce(
    (sum, course) => sum + course.credits,
    0
  );
  const currentGradedCredits = currentCourses
    .filter((course) => course.letterGrade !== null)
    .reduce((sum, course) => sum + course.credits, 0);
  const completedGradedCredits = DEMO_SEMESTER1_COURSES.filter(
    (course) =>
      course.semester !== currentSemesterNumber && course.letterGrade !== null
  ).reduce((sum, course) => sum + course.credits, 0);
  const utsReleasedCount = currentCourses.filter(
    (course) => course.utsScore !== null
  ).length;
  const pendingCourseLabels = currentCourses
    .filter((course) => course.pendingGradeCount > 0)
    .map((course) => course.shortCode);
  const completedSemesterCount = semesters.filter(
    (sem) => sem.semesterNumber < currentSemesterNumber
  ).length;
  const minSemesterNumber =
    semesters.length > 0
      ? Math.min(...semesters.map((sem) => sem.semesterNumber))
      : currentSemesterNumber;
  const toRailPct = (credits: number) =>
    Number(((credits / GRADUATION_TARGET_CREDITS) * 100).toFixed(1));
  const pendingPct = toRailPct(pendingCredits);

  const progressRail: ProgressRailSegment[] = [];
  if (completedGradedCredits > 0) {
    progressRail.push({
      id: "bernilai-akhir",
      label: `Bernilai Akhir (${completedGradedCredits} SKS)`,
      percent: toRailPct(completedGradedCredits),
      color: "var(--brand-tertiary)",
    });
  }
  if (currentGradedCredits > 0) {
    progressRail.push({
      id: "bernilai-uts",
      label: `Pasca-UTS Sem ${currentSemesterNumber} (${currentGradedCredits} SKS)`,
      percent: toRailPct(currentGradedCredits),
      color: "var(--brand-primary)",
    });
  }
  if (pendingCredits > 0) {
    progressRail.push({
      id: "belum-dinilai",
      label: `Belum Dinilai (${pendingCredits} SKS)`,
      percent: pendingPct,
      color: "var(--brand-soft)",
    });
  }
  if (progressRail.length === 0) {
    progressRail.push({
      id: "belum-dinilai",
      label: `Belum Dinilai (${pendingCredits} SKS)`,
      percent: pendingPct,
      color: "var(--brand-soft)",
    });
  }

  return {
    subtitle:
      minSemesterNumber === currentSemesterNumber
        ? `Ringkasan progres IPK sementara, SKS berjalan Semester ${currentSemesterNumber} pasca-UTS, dan status nilai mata kuliah.`
        : `Ringkasan progres IPK sementara Sem ${minSemesterNumber}–${currentSemesterNumber}, SKS berjalan Semester ${currentSemesterNumber} pasca-UTS, dan status nilai mata kuliah.`,
    metrics: [
      {
        id: "alltime-ipk",
        label: "IPK Sementara",
        value: finalSummary.gpa.toFixed(2),
        delta: `Estimasi pasca-UTS Sem ${currentSemesterNumber}`,
        deltaTone: "marine",
        deltaDirection: "neutral",
        href: "/gpa",
      },
      {
        id: "alltime-sks",
        // SKS Berjalan is the current semester's load; total progress toward
        // graduation lives in the delta and the rail (both vs 144 over all).
        label: "SKS Berjalan",
        value: `${currentCredits} SKS`,
        delta: `${finalSummary.totalCredits}/${GRADUATION_TARGET_CREDITS} SKS ditempuh`,
        deltaTone: "marine",
        deltaDirection: "up",
        href: "/gpa",
      },
      {
        id: "alltime-mk",
        label: "Mata Kuliah",
        value: `${PREVIEW_COURSES.length} MK`,
        delta:
          currentCourses.length > 0
            ? `${utsReleasedCount}/${currentCourses.length} MK Sem ${currentSemesterNumber} ada UTS`
            : "Belum ada UTS dirilis",
        deltaTone: "marine",
        deltaDirection: "neutral",
        href: "/gpa",
      },
      {
        id: "alltime-sem",
        label: "Semester Berjalan",
        value: `${semesters.length} / ${TARGET_SEMESTERS} Sem`,
        delta:
          completedSemesterCount > 0
            ? `${completedSemesterCount} semester tuntas · Sem ${currentSemesterNumber} berjalan`
            : `Semester ${currentSemesterNumber} berjalan`,
        deltaTone: "marine",
        deltaDirection: "up",
        href: "/login",
      },
    ],
    progressRail,
    semesters,
    gradeDistribution: buildGradeDistribution(PREVIEW_COURSES),
    readinessTitle: `Progres Semester ${currentSemesterNumber} (Pasca-UTS)`,
    readinessNote:
      pendingCourseLabels.length > 0
        ? `${pendingCourseLabels.join(", ")} dan tugas/kuis pasca-UTS Sem ${currentSemesterNumber} masih menunggu penilaian dosen.`
        : `Beberapa tugas dan kuis pasca-UTS Sem ${currentSemesterNumber} masih menunggu penilaian dosen.`,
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
          href: "/login",
        },
        {
          id: "alltime-sem",
          label: "Semester Ditempuh",
          value: `0 / ${TARGET_SEMESTERS} Sem`,
          delta: "Data lokal masih kosong",
          deltaTone: "muted",
          deltaDirection: "neutral",
          href: "/login",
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
        "Hubungkan akun SCELE atau tambah mata kuliah untuk melihat tren semester.",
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
        href: "/login",
      },
    ],
    progressRail,
    semesters,
    gradeDistribution: buildGradeDistribution(normalizedRows),
    readinessTitle: "Ringkasan Progres Kelulusan Lokal",
    readinessNote:
      remainingCredits > 0
        ? "Sisa kredit kelulusan dapat disimulasikan langsung di kalkulator IPK."
        : "Target kredit kelulusan sudah terpenuhi.",
    courses: normalizedRows,
  };
}

export function buildScopedAllTimeView(
  snapshot: AllTimeSnapshot,
  selectedSemesterKey: string
): ScopedAllTimeView {
  const selectedSemester =
    selectedSemesterKey !== "all"
      ? (snapshot.semesters.find((sem) => sem.key === selectedSemesterKey) ??
          null)
      : null;

  if (!selectedSemester) {
    return {
      isAllTime: true,
      activeSemesterKey: "all",
      selectedSemester: null,
      scopeTitle: "All-Time",
      scopeMeta:
        snapshot.semesters.length > 0
          ? `${snapshot.semesters.length} semester · ${snapshot.courses.length} MK`
          : "Belum ada semester",
      metrics: snapshot.metrics,
      progressRail: snapshot.progressRail,
      gradeDistribution: snapshot.gradeDistribution,
      gradeDistributionSubtitle:
        "Sebaran indeks nilai lintas seluruh semester.",
      readinessTitle: snapshot.readinessTitle,
      readinessNote: snapshot.readinessNote,
      courses: snapshot.courses,
    };
  }

  const semCourses = snapshot.courses.filter(
    (course) => course.semesterKey === selectedSemester.key
  );
  const semIndex = snapshot.semesters.findIndex(
    (sem) => sem.key === selectedSemester.key
  );
  const prevSem = semIndex > 0 ? snapshot.semesters[semIndex - 1] : null;

  const ipsDelta =
    prevSem && selectedSemester.gradedCredits > 0 && prevSem.gradedCredits > 0
      ? Number((selectedSemester.ips - prevSem.ips).toFixed(2))
      : null;
  const ipkDelta =
    prevSem && selectedSemester.gradedCredits > 0 && prevSem.gradedCredits > 0
      ? Number((selectedSemester.ipk - prevSem.ipk).toFixed(2))
      : null;

  const scoredCourses = semCourses.filter(
    (course): course is AllTimeCourseRow & { numericScore: number } =>
      course.numericScore !== null
  );
  const avgScore =
    scoredCourses.length > 0
      ? scoredCourses.reduce((sum, item) => sum + item.numericScore, 0) /
        scoredCourses.length
      : null;

  let gradedCount = 0;
  let countA = 0;
  let countAMinus = 0;
  let countBGroup = 0;
  let countOtherOrOngoing = 0;

  for (const course of semCourses) {
    if (course.letterGrade !== null) {
      gradedCount += 1;
    }
    if (course.letterGrade === "A") {
      countA += 1;
    } else if (course.letterGrade === "A-") {
      countAMinus += 1;
    } else if (course.letterGrade === "B+" || course.letterGrade === "B") {
      countBGroup += 1;
    } else {
      countOtherOrOngoing += 1;
    }
  }

  const topGradeCount = countA + countAMinus;
  const ongoingCredits = Math.max(
    0,
    selectedSemester.credits - selectedSemester.gradedCredits
  );

  const metrics: ReadonlyArray<MetricStripItem> = [
    {
      id: "alltime-ipk",
      label: `IPS ${selectedSemester.shortLabel}`,
      value:
        selectedSemester.gradedCredits > 0
          ? selectedSemester.ips.toFixed(2)
          : "0.00",
      delta:
        ipsDelta !== null && prevSem
          ? `${ipsDelta >= 0 ? "+" : ""}${ipsDelta.toFixed(2)} vs ${prevSem.shortLabel}`
          : selectedSemester.gradedCredits > 0
            ? `${selectedSemester.gradedCredits} SKS bernilai`
            : "Nilai akhir berjalan",
      deltaTone:
        ipsDelta !== null
          ? ipsDelta >= 0
            ? "success"
            : "danger"
          : selectedSemester.gradedCredits > 0
            ? "success"
            : "muted",
      deltaDirection:
        ipsDelta !== null
          ? ipsDelta >= 0
            ? "up"
            : "down"
          : selectedSemester.gradedCredits > 0
            ? "up"
            : "neutral",
      href: "/gpa",
    },
    {
      id: "alltime-sks",
      label: `SKS ${selectedSemester.shortLabel}`,
      value: `${selectedSemester.credits} SKS`,
      delta:
        selectedSemester.gradedCredits === selectedSemester.credits
          ? `${selectedSemester.gradedCredits} SKS bernilai`
          : `${selectedSemester.gradedCredits} bernilai · ${ongoingCredits} berjalan`,
      deltaTone: selectedSemester.credits > 0 ? "marine" : "muted",
      deltaDirection: selectedSemester.credits > 0 ? "up" : "neutral",
      href: "/gpa",
    },
    {
      id: "alltime-mk",
      label: "Mata Kuliah",
      value: `${semCourses.length} MK`,
      delta:
        gradedCount > 0
          ? `${topGradeCount} MK meraih A/A-`
          : "Semua masih berjalan",
      deltaTone: topGradeCount > 0 ? "success" : "muted",
      deltaDirection: topGradeCount > 0 ? "up" : "neutral",
      href: "/gpa",
    },
    {
      id: "alltime-sem",
      label: `IPK s.d. ${selectedSemester.shortLabel}`,
      value:
        selectedSemester.ipk > 0 ? selectedSemester.ipk.toFixed(2) : "0.00",
      delta:
        avgScore !== null
          ? `Rata-rata nilai ${avgScore.toFixed(1)}`
          : ipkDelta !== null && prevSem
            ? `${ipkDelta >= 0 ? "+" : ""}${ipkDelta.toFixed(2)} vs ${prevSem.shortLabel}`
            : "Kumulatif hingga sem ini",
      deltaTone: "marine",
      deltaDirection: ipkDelta !== null && ipkDelta < 0 ? "down" : "up",
      href: "/gpa",
    },
  ];

  const totalCourses = semCourses.length;
  const toPercent = (count: number) =>
    totalCourses > 0 ? Number(((count / totalCourses) * 100).toFixed(1)) : 0;

  const candidateSegments: ProgressRailSegment[] = [
    {
      id: "sem-grade-a",
      label: `Indeks A (${countA} MK)`,
      percent: toPercent(countA),
      color: "var(--brand-tertiary)",
    },
    {
      id: "sem-grade-aminus",
      label: `Indeks A- (${countAMinus} MK)`,
      percent: toPercent(countAMinus),
      color: "var(--brand-primary)",
    },
    {
      id: "sem-grade-b",
      label: `Indeks B+/B (${countBGroup} MK)`,
      percent: toPercent(countBGroup),
      color: "var(--brand-secondary)",
    },
    {
      id: "sem-grade-other",
      label: `Lainnya / Berjalan (${countOtherOrOngoing} MK)`,
      percent: toPercent(countOtherOrOngoing),
      color: "var(--brand-soft)",
    },
  ];

  const filteredRail = candidateSegments.filter((seg) => seg.percent > 0);
  const progressRail: ReadonlyArray<ProgressRailSegment> =
    filteredRail.length > 0
      ? filteredRail
      : [
          {
            id: "sem-empty-rail",
            label: "Belum ada mata kuliah pada semester ini",
            percent: 0,
            color: "var(--brand-primary)",
          },
        ];

  const readinessNote =
    gradedCount > 0
      ? "Ringkasan performa semester berdasarkan mata kuliah yang sudah dinilai."
      : "Tambahkan prediksi nilai di Nilai & IPK untuk simulasi IPS semester ini.";

  return {
    isAllTime: false,
    activeSemesterKey: selectedSemester.key,
    selectedSemester,
    scopeTitle: `${selectedSemester.shortLabel} · ${selectedSemester.fullLabel}`,
    scopeMeta: `${selectedSemester.fullLabel} · ${selectedSemester.credits} SKS · ${semCourses.length} MK`,
    metrics,
    progressRail,
    gradeDistribution: buildGradeDistribution(semCourses),
    gradeDistributionSubtitle: `Sebaran indeks nilai pada ${selectedSemester.shortLabel} (${selectedSemester.fullLabel}).`,
    readinessTitle: `Ringkasan ${selectedSemester.shortLabel} · ${selectedSemester.fullLabel}`,
    readinessNote,
    courses: semCourses,
  };
}
