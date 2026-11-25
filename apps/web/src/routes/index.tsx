import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
  CURRENT_SEMESTER_PREVIEW,
  type DashboardDataMode,
} from "@/data/preview-dashboard";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  component: OverviewPage,
});

function AllTimeTimelineIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3.5 15.5h13" />
      <path d="M5.5 12V9.5" />
      <path d="M10 12V6.5" />
      <path d="M14.5 12V4.5" />
      <circle cx="5.5" cy="9.5" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="10" cy="6.5" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="14.5" cy="4.5" r="1.1" fill="currentColor" stroke="none" />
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
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<DashboardDataMode>("preview");

  const coursesQuery = useQuery({
    queryKey: ["courses", "current"],
    queryFn: () => api.courses.list("current"),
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

  const syncMutation = useMutation({
    mutationFn: api.lms.sync,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["courses"] }),
        queryClient.invalidateQueries({ queryKey: ["assignments"] }),
        queryClient.invalidateQueries({ queryKey: ["lms-status"] }),
      ]);
    },
  });

  const isLocalLoading =
    mode === "local" &&
    (coursesQuery.isLoading || assignmentsQuery.isLoading || lmsQuery.isLoading);

  const localError =
    mode === "local"
      ? (coursesQuery.error ?? assignmentsQuery.error ?? lmsQuery.error)
      : null;

  const snapshot =
    mode === "preview"
      ? CURRENT_SEMESTER_PREVIEW
      : buildLocalDashboardSnapshot({
          courses: coursesQuery.data?.courses ?? [],
          summary:
            coursesQuery.data?.currentSemesterSummary ??
            coursesQuery.data?.summary ?? {
              gpa: 0,
              totalCredits: 0,
              gradedCredits: 0,
            },
          activeSemesterLabel:
            coursesQuery.data?.activeSemesterLabel ??
            lmsQuery.data?.activeSemesterLabel ??
            null,
          assignments: assignmentsQuery.data?.assignments ?? [],
          lms: lmsQuery.data,
        });

  const activeTermLabel =
    mode === "preview"
      ? CURRENT_SEMESTER_PREVIEW.semesterLabel
      : (coursesQuery.data?.activeSemesterLabel ??
        lmsQuery.data?.activeSemesterLabel ??
        "Semester Aktif");

  const needsScelePrompt =
    mode === "local" &&
    !isLocalLoading &&
    !localError &&
    !lmsQuery.data?.connected;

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
            Ringkasan Semester{" "}
            <span className="font-normal text-[var(--text-muted)]">
              {activeTermLabel}
            </span>
          </h1>
          <p className="mt-1.5 text-[14px] text-[var(--text-muted)]">
            {snapshot.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 lg:shrink-0 lg:flex-nowrap">
          <Link
            to="/all-time"
            className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 text-[13px] font-medium text-[var(--text)] shadow-[0_1px_2px_rgba(17,18,20,0.03)] transition-[background-color,border-color] duration-150 hover:bg-[var(--surface-muted)] motion-reduce:transition-none"
          >
            <AllTimeTimelineIcon />
            <span>Statistik All-Time</span>
          </Link>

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
                    "relative z-10 h-8 cursor-pointer rounded-full px-3.5 text-[13px] whitespace-nowrap transition-[color] duration-150 motion-reduce:transition-none",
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
            className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full bg-[var(--accent)] px-4 text-[13px] font-medium text-[var(--accent-fg)] shadow-[0_2px_8px_rgba(17,18,20,0.12)] transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:opacity-92 motion-reduce:transition-none"
          >
            <SparkArrowIcon />
            <span>Simulasi IPK</span>
          </Link>
        </div>
      </header>

      {isLocalLoading ? (
        <div className="card-studio flex items-center justify-between gap-4 p-6">
          <p className="text-[14px] text-[var(--text-muted)]">
            Memuat data semester aktif dari server lokal...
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

      {needsScelePrompt ? (
        <div className="card-studio flex flex-col justify-between gap-3 border border-[var(--brand-primary)]/25 p-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-[15px] font-semibold text-[var(--text)]">
              SCELE belum disinkronkan
            </h2>
            <p className="mt-0.5 text-[13px] text-[var(--text-muted)]">
              Hubungkan akun SCELE Fasilkom UI agar mata kuliah semester berjalan,
              tenggat tugas, dan nilai gradebook terisi otomatis.
            </p>
          </div>
          <Link
            to="/lms"
            className="inline-flex h-9 shrink-0 items-center justify-center rounded-full bg-[var(--brand-primary)] px-4 text-[13px] font-medium text-white transition-opacity duration-150 hover:opacity-92 motion-reduce:transition-none"
          >
            Atur SCELE
          </Link>
        </div>
      ) : null}

      {syncMutation.error ? (
        <div
          role="alert"
          className="card-studio flex items-center justify-between gap-3 border border-[var(--danger)]/40 px-5 py-3 text-[13px] text-[var(--danger)]"
        >
          <span>Sinkronisasi SCELE gagal: {syncMutation.error.message}</span>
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
                <SceleHighlightCard
                  data={snapshot.sceleHighlight}
                  lmsStatus={mode === "local" ? lmsQuery.data : undefined}
                  onSyncNow={
                    mode === "local" ? () => syncMutation.mutate() : undefined
                  }
                  isSyncing={syncMutation.isPending}
                />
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
