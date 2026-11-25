import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { BottomAnalyticsRow } from "@/components/dashboard/BottomAnalyticsRow";
import { HatchedBarChartCard } from "@/components/dashboard/HatchedBarChartCard";
import { MetricStripCard } from "@/components/dashboard/MetricStripCard";
import { RadialTickDonutCard } from "@/components/dashboard/RadialTickDonutCard";
import { SceleHighlightCard } from "@/components/dashboard/SceleHighlightCard";
import {
  buildLocalDashboardSnapshot,
  type DashboardDataMode,
  PREVIEW_DASHBOARDS,
  SEMESTER_OPTIONS,
  type SemesterKey,
} from "@/data/preview-dashboard";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  component: OverviewPage,
});

function CalendarTermIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <rect
        x="2"
        y="3.2"
        width="12"
        height="10.8"
        rx="2.2"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path
        d="M5.2 2V4.4M10.8 2V4.4M2 6.8H14"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ChevronDownIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path
        d="M3 4.5L6 7.5L9 4.5"
        stroke="currentColor"
        strokeWidth="1.5"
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

function OverviewPage() {
  const shouldReduceMotion = useReducedMotion();
  const [mode, setMode] = useState<DashboardDataMode>("preview");
  const [semester, setSemester] = useState<SemesterKey>("gasal-2025");

  const coursesQuery = useQuery({
    queryKey: ["courses"],
    queryFn: api.courses.list,
    enabled: mode === "local",
    retry: 1,
  });

  const assignmentsQuery = useQuery({
    queryKey: ["assignments"],
    queryFn: () => api.assignments.list(),
    enabled: mode === "local",
    retry: 1,
  });

  const lmsQuery = useQuery({
    queryKey: ["lms-status"],
    queryFn: api.lms.status,
    enabled: mode === "local",
    retry: 1,
  });

  const isLocalLoading =
    mode === "local" &&
    (coursesQuery.isLoading || assignmentsQuery.isLoading || lmsQuery.isLoading);

  const localError =
    mode === "local"
      ? (coursesQuery.error ?? assignmentsQuery.error ?? lmsQuery.error)
      : null;

  const previewSnapshot = PREVIEW_DASHBOARDS[semester];
  const snapshot =
    mode === "preview"
      ? previewSnapshot
      : buildLocalDashboardSnapshot({
          courses: coursesQuery.data?.courses ?? [],
          summary: coursesQuery.data?.summary ?? {
            gpa: 0,
            totalCredits: 0,
            gradedCredits: 0,
          },
          assignments: assignmentsQuery.data?.assignments ?? [],
          lms: lmsQuery.data,
        });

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
            Ringkasan Akademik{" "}
            <span className="font-normal text-[var(--text-muted)]">
              Fasilkom UI
            </span>
          </h1>
          <p className="mt-1.5 text-[14px] text-[var(--text-muted)]">
            {snapshot.semesterLabel} · {snapshot.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 lg:shrink-0 lg:flex-nowrap">
          {mode === "preview" ? (
            <div className="relative inline-flex items-center">
              <span className="pointer-events-none absolute left-3.5 text-[var(--text-muted)]">
                <CalendarTermIcon />
              </span>
              <label htmlFor="semester-select" className="sr-only">
                Pilih semester pratinjau
              </label>
              <select
                id="semester-select"
                value={semester}
                onChange={(e) => setSemester(e.target.value as SemesterKey)}
                className="h-10 cursor-pointer appearance-none rounded-full border border-[var(--border)] bg-[var(--surface)] pl-9 pr-8 text-[13px] font-medium text-[var(--text)] shadow-[0_1px_2px_rgba(17,18,20,0.03)] transition-[background-color,border-color] duration-150 hover:bg-[var(--surface-muted)] motion-reduce:transition-none"
              >
                {SEMESTER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <span className="pointer-events-none absolute right-3 text-[var(--text-muted)]">
                <ChevronDownIcon />
              </span>
            </div>
          ) : null}

          <div
            role="group"
            aria-label="Sumber data ringkasan"
            className="relative inline-flex h-10 items-center rounded-full border border-[var(--border)] bg-[var(--surface)] p-1 shadow-[0_1px_2px_rgba(17,18,20,0.03)]"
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
                      layoutId="dashboard-mode-pill"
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
            className="inline-flex h-10 items-center gap-2 rounded-full bg-[var(--accent)] px-4 text-[13px] font-medium text-[var(--accent-fg)] shadow-[0_2px_8px_rgba(17,18,20,0.12)] transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:opacity-92 motion-reduce:transition-none"
          >
            <SparkArrowIcon />
            <span>Simulasi IPK</span>
          </Link>
        </div>
      </header>

      {isLocalLoading ? (
        <div className="card-studio flex items-center justify-between gap-4 p-6">
          <p className="text-[14px] text-[var(--text-muted)]">
            Memuat data akademik dari server lokal...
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
              Server lokal belum terhubung
            </h2>
            <p className="mt-0.5 text-[13px] text-[var(--text-muted)]">
              {localError.message}. Jalankan API lokal atau kembali ke mode Preview
              Fasilkom UI.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void coursesQuery.refetch();
                void assignmentsQuery.refetch();
                void lmsQuery.refetch();
              }}
              className="h-9 cursor-pointer rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-[13px] font-medium text-[var(--text)] transition-[background-color] duration-150 hover:bg-[var(--surface-muted)] motion-reduce:transition-none"
            >
              Coba Lagi
            </button>
            <button
              type="button"
              onClick={() => setMode("preview")}
              className="h-9 cursor-pointer rounded-full bg-[var(--accent)] px-4 text-[13px] font-medium text-[var(--accent-fg)] transition-opacity duration-150 hover:opacity-90 motion-reduce:transition-none"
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
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
            <div className="flex min-w-0 flex-col gap-4">
              <motion.div variants={cardRevealVariants} className="min-w-0">
                <MetricStripCard
                  metrics={snapshot.metrics}
                  progressRail={snapshot.progressRail}
                />
              </motion.div>

              <motion.div variants={cardRevealVariants} className="min-w-0">
                <HatchedBarChartCard
                  title={snapshot.chartTitle}
                  deltaText={snapshot.chartDelta}
                  deltaTone={snapshot.chartDeltaTone}
                  series={snapshot.weeklySeries}
                  defaultSelectedIndex={snapshot.defaultSelectedWeekIndex}
                />
              </motion.div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-1">
              <motion.div variants={cardRevealVariants} className="min-w-0">
                <SceleHighlightCard data={snapshot.sceleHighlight} />
              </motion.div>
              <motion.div variants={cardRevealVariants} className="min-w-0">
                <RadialTickDonutCard data={snapshot.radialQuality} />
              </motion.div>
            </div>
          </div>

          <motion.div variants={cardRevealVariants} className="min-w-0">
            <BottomAnalyticsRow
              coursePerformance={snapshot.coursePerformance}
              assignmentStatus={snapshot.assignmentStatus}
              creditComposition={snapshot.creditComposition}
            />
          </motion.div>
        </motion.div>
      ) : null}
    </div>
  );
}
