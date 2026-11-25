import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useMemo, useState } from "react";
import { MetricStripCard } from "@/components/dashboard/MetricStripCard";
import { SemesterTrendChart } from "@/components/dashboard/SemesterTrendChart";
import {
  type AllTimeDataMode,
  buildAllTimeLocalSnapshot,
  PREVIEW_ALL_TIME,
} from "@/data/preview-all-time";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/all-time")({
  component: AllTimePage,
});

function ArrowLeftIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M11.5 8H4.5M4.5 8L7.75 4.75M4.5 8L7.75 11.25"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SparkArrowIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M8 2.2L9.3 6.2L13.5 7.5L9.3 8.8L8 12.8L6.7 8.8L2.5 7.5L6.7 6.2L8 2.2Z"
        fill="currentColor"
      />
    </svg>
  );
}

function AllTimePage() {
  const shouldReduceMotion = useReducedMotion();
  const barPatternId = useId().replace(/:/g, "");
  const [mode, setMode] = useState<AllTimeDataMode>("preview");
  const [selectedSemesterKey, setSelectedSemesterKey] = useState<string>("all");

  const coursesQuery = useQuery({
    queryKey: ["courses", "all"],
    queryFn: () => api.courses.list("all"),
    enabled: mode === "local",
    retry: 1,
  });

  const snapshot = useMemo(() => {
    if (mode === "preview") {
      return PREVIEW_ALL_TIME;
    }
    const data = coursesQuery.data;
    return buildAllTimeLocalSnapshot(
      data?.courses ?? [],
      data?.allTimeSummary ??
        data?.summary ?? { gpa: 0, totalCredits: 0, gradedCredits: 0 }
    );
  }, [mode, coursesQuery.data]);

  useEffect(() => {
    if (
      selectedSemesterKey !== "all" &&
      !snapshot.semesters.some((sem) => sem.key === selectedSemesterKey)
    ) {
      setSelectedSemesterKey("all");
    }
  }, [snapshot.semesters, selectedSemesterKey]);

  const filteredCourses = useMemo(() => {
    if (selectedSemesterKey === "all") return snapshot.courses;
    return snapshot.courses.filter(
      (course) => course.semesterKey === selectedSemesterKey
    );
  }, [snapshot.courses, selectedSemesterKey]);

  const selectedSemesterInfo = useMemo(
    () =>
      snapshot.semesters.find((sem) => sem.key === selectedSemesterKey) ?? null,
    [snapshot.semesters, selectedSemesterKey]
  );

  const isLocalLoading = mode === "local" && coursesQuery.isLoading;
  const localError = mode === "local" ? coursesQuery.error : null;

  const gridContainerVariants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: shouldReduceMotion ? 0 : 0.05,
      },
    },
  };

  const cardRevealVariants = {
    hidden: shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 },
    visible: {
      opacity: 1,
      y: 0,
      transition: shouldReduceMotion
        ? { duration: 0 }
        : { duration: 0.36, ease: [0.22, 1, 0.36, 1] as const },
    },
  };

  return (
    <div className="space-y-4">
      <header className="flex flex-col justify-between gap-4 pb-1 lg:flex-row lg:items-center lg:gap-6">
        <div className="min-w-0">
          <h1 className="text-[28px] font-medium leading-[1.12] tracking-[-0.03em] text-[var(--text)] sm:text-[32px] xl:whitespace-nowrap">
            Statistik All-Time{" "}
            <span className="font-normal text-[var(--text-muted)]">
              Fasilkom UI
            </span>
          </h1>
          <p className="mt-1.5 text-[14px] text-[var(--text-muted)]">
            {snapshot.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 lg:shrink-0 lg:flex-nowrap">
          <Link
            to="/"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-[13px] font-medium text-[var(--text)] shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-[background-color,border-color] duration-150 hover:bg-[var(--surface-muted)] motion-reduce:transition-none"
          >
            <ArrowLeftIcon />
            <span>Kembali ke Semester Aktif</span>
          </Link>

          <div
            role="group"
            aria-label="Sumber data statistik all-time"
            className="relative inline-flex h-10 items-center rounded-full border border-[var(--border)] bg-[var(--surface)] p-1 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
          >
            {(["preview", "local"] as const).map((optionMode) => {
              const isActive = mode === optionMode;
              const label = optionMode === "preview" ? "Preview" : "Data Lokal";
              return (
                <button
                  key={optionMode}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setMode(optionMode)}
                  className={cn(
                    "relative z-10 h-8 cursor-pointer rounded-full px-3.5 text-[13px] transition-[color] duration-150 motion-reduce:transition-none",
                    isActive
                      ? "font-semibold text-[var(--text)]"
                      : "font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
                  )}
                >
                  {isActive ? (
                    <motion.span
                      layoutId="all-time-mode-pill"
                      transition={
                        shouldReduceMotion
                          ? { duration: 0 }
                          : { type: "spring", stiffness: 440, damping: 34 }
                      }
                      aria-hidden="true"
                      className="absolute inset-0 -z-10 rounded-full bg-[var(--surface-muted)]"
                    />
                  ) : null}
                  {label}
                </button>
              );
            })}
          </div>

          <Link
            to="/gpa"
            className="inline-flex h-10 items-center gap-2 rounded-full bg-[var(--accent)] px-4 text-[13px] font-medium text-[var(--accent-fg)] shadow-[0_2px_8px_rgba(15,23,42,0.14)] transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:opacity-92 motion-reduce:transition-none"
          >
            <SparkArrowIcon />
            <span>Simulasi IPK</span>
          </Link>
        </div>
      </header>

      {isLocalLoading ? (
        <div className="card-studio flex items-center justify-between gap-4 p-6">
          <p className="text-[14px] text-[var(--text-muted)]">
            Memuat riwayat akademik seluruh semester dari server lokal...
          </p>
        </div>
      ) : null}

      {localError ? (
        <div
          role="alert"
          className="card-studio flex flex-col justify-between gap-3 border border-[var(--danger)]/40 p-5 sm:flex-row sm:items-center"
        >
          <div>
            <h2 className="text-[15px] font-semibold text-[var(--text)]">
              Gagal memuat data lokal
            </h2>
            <p className="mt-0.5 text-[13px] text-[var(--text-muted)]">
              {localError.message}. Pastikan server API lokal aktif atau kembali ke
              mode Preview.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void coursesQuery.refetch()}
              className="h-9 cursor-pointer rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-[13px] font-medium text-[var(--text)] transition-[background-color] duration-150 hover:bg-[var(--surface-muted)] motion-reduce:transition-none"
            >
              Coba Lagi
            </button>
            <button
              type="button"
              onClick={() => setMode("preview")}
              className="h-9 cursor-pointer rounded-full bg-[var(--accent)] px-4 text-[13px] font-medium text-[var(--accent-fg)] transition-[opacity] duration-150 hover:opacity-90 motion-reduce:transition-none"
            >
              Kembali ke Preview
            </button>
          </div>
        </div>
      ) : null}

      {!isLocalLoading ? (
        <motion.div
          variants={gridContainerVariants}
          initial="hidden"
          animate="visible"
          className="space-y-4"
        >
          <motion.div variants={cardRevealVariants}>
            <MetricStripCard
              metrics={snapshot.metrics}
              progressRail={snapshot.progressRail}
            />
          </motion.div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
            <motion.div variants={cardRevealVariants} className="min-w-0">
              <SemesterTrendChart
                semesters={snapshot.semesters}
                selectedSemesterKey={selectedSemesterKey}
                onSelectSemester={setSelectedSemesterKey}
              />
            </motion.div>

            <motion.section
              variants={cardRevealVariants}
              aria-label="Distribusi huruf mutu kumulatif"
              className="card-studio flex flex-col justify-between p-5 sm:p-6"
            >
              <div>
                <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[var(--text)]">
                  Distribusi Huruf Mutu
                </h2>
                <p className="mt-1 text-[13px] text-[var(--text-muted)]">
                  Sebaran indeks nilai akhir lintas seluruh semester.
                </p>

                <div className="mt-5 space-y-3.5">
                  {snapshot.gradeDistribution.map((bucket, idx) => (
                    <div key={bucket.grade} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[13px]">
                        <span className="font-medium text-[var(--text)]">
                          {bucket.label}
                        </span>
                        <span className="tabular-nums text-[var(--text-muted)]">
                          <strong className="font-semibold text-[var(--text)]">
                            {bucket.count} MK
                          </strong>{" "}
                          ({bucket.percent}%)
                        </span>
                      </div>
                      <div className="bg-hatch-track relative h-2.5 w-full overflow-hidden rounded-full">
                        <motion.div
                          initial={shouldReduceMotion ? false : { width: 0 }}
                          animate={{ width: `${bucket.percent}%` }}
                          transition={
                            shouldReduceMotion
                              ? { duration: 0 }
                              : {
                                  duration: 0.5,
                                  delay: idx * 0.05,
                                  ease: [0.22, 1, 0.36, 1],
                                }
                          }
                          style={{
                            backgroundColor: bucket.color,
                            backgroundImage:
                              "repeating-linear-gradient(-45deg, rgba(255,255,255,0.16) 0px, rgba(255,255,255,0.16) 3px, transparent 3px, transparent 7px)",
                          }}
                          className="h-full rounded-full"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-5 border-t border-[var(--border)] pt-4">
                <div className="text-[13px] font-semibold text-[var(--text)]">
                  {snapshot.readinessTitle}
                </div>
                <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-muted)]">
                  {snapshot.readinessNote}
                </p>
              </div>
            </motion.section>
          </div>

          <motion.section
            variants={cardRevealVariants}
            aria-label="Riwayat mata kuliah per semester"
            className="card-studio p-5 sm:p-6"
          >
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[var(--text)]">
                  Riwayat Mata Kuliah per Semester
                </h2>
                <p className="mt-1 text-[13px] text-[var(--text-muted)]">
                  {selectedSemesterInfo
                    ? `${selectedSemesterInfo.fullLabel} · ${selectedSemesterInfo.courseCount} MK · ${selectedSemesterInfo.credits} SKS · IPS ${selectedSemesterInfo.ips.toFixed(2)}`
                    : `Menampilkan ${filteredCourses.length} mata kuliah dari ${snapshot.semesters.length} semester.`}
                </p>
              </div>

              {snapshot.semesters.length > 0 ? (
                <div
                  role="tablist"
                  aria-label="Filter semester riwayat mata kuliah"
                  className="relative inline-flex max-w-full flex-wrap items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] p-1"
                >
                  {[
                    { key: "all", label: "Semua" },
                    ...snapshot.semesters.map((sem) => ({
                      key: sem.key,
                      label: sem.shortLabel,
                    })),
                  ].map((tab) => {
                    const isActive = selectedSemesterKey === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => setSelectedSemesterKey(tab.key)}
                        className={cn(
                          "relative z-10 cursor-pointer rounded-full px-3 py-1.5 text-[13px] transition-[color] duration-150 motion-reduce:transition-none",
                          isActive
                            ? "font-semibold text-[var(--text)]"
                            : "font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
                        )}
                      >
                        {isActive ? (
                          <motion.span
                            layoutId={`all-time-semester-tab-${barPatternId}`}
                            transition={
                              shouldReduceMotion
                                ? { duration: 0 }
                                : { type: "spring", stiffness: 440, damping: 34 }
                            }
                            aria-hidden="true"
                            className="absolute inset-0 -z-10 rounded-full bg-[var(--surface-muted)]"
                          />
                        ) : null}
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>

            {filteredCourses.length === 0 ? (
              <div className="mt-5 flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-muted)]/35 px-6 py-10 text-center">
                <p className="text-[14px] font-medium text-[var(--text)]">
                  Belum ada mata kuliah tercatat pada data lokal
                </p>
                <p className="mt-1 max-w-md text-[13px] text-[var(--text-muted)]">
                  Hubungkan akun SCELE agar daftar mata kuliah dan nilai semester
                  terisi otomatis, atau tambah manual di kalkulator IPK.
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                  <Link
                    to="/lms"
                    className="inline-flex h-9 items-center rounded-full bg-[var(--accent)] px-4 text-[13px] font-medium text-[var(--accent-fg)] transition-[opacity] duration-150 hover:opacity-90 motion-reduce:transition-none"
                  >
                    Hubungkan SCELE
                  </Link>
                  <Link
                    to="/gpa"
                    className="inline-flex h-9 items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-[13px] font-medium text-[var(--text)] transition-[background-color] duration-150 hover:bg-[var(--surface-muted)] motion-reduce:transition-none"
                  >
                    Tambah di Nilai &amp; IPK
                  </Link>
                </div>
              </div>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[680px] border-collapse text-left text-[13.5px]">
                  <thead>
                    <tr className="border-b border-[var(--border)] text-[13px] font-medium text-[var(--text-muted)]">
                      <th className="py-3 pr-4 font-medium">Kode</th>
                      <th className="py-3 pr-4 font-medium">Mata Kuliah</th>
                      <th className="py-3 pr-4 font-medium">Semester</th>
                      <th className="py-3 pr-4 text-right font-medium">SKS</th>
                      <th className="py-3 pr-4 text-right font-medium">
                        Nilai Angka
                      </th>
                      <th className="py-3 pr-4 text-center font-medium">
                        Huruf Mutu
                      </th>
                      <th className="py-3 text-right font-medium">Bobot</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]/70">
                    {filteredCourses.map((course) => {
                      const isTopGrade =
                        course.letterGrade === "A" || course.letterGrade === "A-";
                      return (
                        <tr
                          key={course.id}
                          className="transition-[background-color] duration-150 hover:bg-[var(--surface-muted)]/45 motion-reduce:transition-none"
                        >
                          <td className="tabular-nums whitespace-nowrap py-3 pr-4 font-medium text-[var(--text-muted)]">
                            {course.code}
                          </td>
                          <td className="py-3 pr-4 font-medium text-[var(--text)]">
                            {course.name}
                          </td>
                          <td className="whitespace-nowrap py-3 pr-4 text-[var(--text-muted)]">
                            Sem {course.semesterNumber} · {course.semesterLabel}
                          </td>
                          <td className="tabular-nums whitespace-nowrap py-3 pr-4 text-right text-[var(--text)]">
                            {course.credits}
                          </td>
                          <td className="tabular-nums whitespace-nowrap py-3 pr-4 text-right text-[var(--text)]">
                            {course.numericScore !== null
                              ? course.numericScore.toFixed(1)
                              : "-"}
                          </td>
                          <td className="whitespace-nowrap py-3 pr-4 text-center">
                            {course.letterGrade ? (
                              <span
                                className={cn(
                                  "inline-flex min-w-[36px] items-center justify-center rounded-full px-2.5 py-0.5 tabular-nums text-[13px] font-semibold",
                                  isTopGrade
                                    ? "bg-[var(--brand-aura)] text-[var(--brand-tertiary)] dark:text-[var(--brand-tertiary)]"
                                    : "bg-[var(--surface-muted)] text-[var(--text)]"
                                )}
                              >
                                {course.letterGrade}
                              </span>
                            ) : (
                              <span className="text-[13px] text-[var(--text-muted)]">
                                Berjalan
                              </span>
                            )}
                          </td>
                          <td className="tabular-nums whitespace-nowrap py-3 text-right font-semibold text-[var(--text)]">
                            {course.gradePoint !== null
                              ? course.gradePoint.toFixed(2)
                              : "-"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </motion.section>
        </motion.div>
      ) : null}
    </div>
  );
}
