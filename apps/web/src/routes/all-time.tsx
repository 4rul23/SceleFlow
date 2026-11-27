import { calculateGpa } from "@ddp/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useId, useMemo, useState } from "react";
import { MetricStripCard } from "@/components/dashboard/MetricStripCard";
import { SemesterTrendChart } from "@/components/dashboard/SemesterTrendChart";
import {
  type AllTimeDataMode,
  buildAllTimeLocalSnapshot,
  buildScopedAllTimeView,
  PREVIEW_ALL_TIME,
} from "@/data/preview-all-time";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

const STATS_SCOPE_STORAGE_KEY = "sceleflow-fasilkom-stats-scope-v1";

function readCachedScopeMap(): Record<AllTimeDataMode, string> {
  const defaults: Record<AllTimeDataMode, string> = {
    preview: "all",
    local: "all",
  };
  if (typeof window === "undefined") {
    return defaults;
  }
  try {
    const raw = window.localStorage.getItem(STATS_SCOPE_STORAGE_KEY);
    if (!raw) {
      return defaults;
    }
    const trimmed = raw.trim();
    if (!trimmed.startsWith("{")) {
      return { preview: trimmed, local: trimmed };
    }
    const parsed = JSON.parse(trimmed) as Partial<
      Record<AllTimeDataMode, unknown>
    >;
    return {
      preview: typeof parsed.preview === "string" ? parsed.preview : "all",
      local: typeof parsed.local === "string" ? parsed.local : "all",
    };
  } catch {
    return defaults;
  }
}

function writeCachedScopeMap(next: Record<AllTimeDataMode, string>) {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(STATS_SCOPE_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Abaikan jika storage tidak tersedia atau penuh
  }
}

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
  const queryClient = useQueryClient();
  const shouldReduceMotion = useReducedMotion();
  const barPatternId = useId().replace(/:/g, "");
  const [modeOverride, setModeOverride] = useState<AllTimeDataMode | null>(
    null
  );
  const [scopeByMode, setScopeByMode] = useState<Record<AllTimeDataMode, string>>(
    () => readCachedScopeMap()
  );
  const [excludedOpen, setExcludedOpen] = useState(false);

  const authQuery = useQuery({
    queryKey: ["auth-me"],
    queryFn: api.auth.me,
    retry: false,
    staleTime: 60_000,
  });

  const authUser = authQuery.data?.authenticated ? authQuery.data.user : null;
  const mode: AllTimeDataMode =
    modeOverride ?? (authUser ? "local" : "preview");

  const coursesQuery = useQuery({
    queryKey: ["courses", "all", { includeExcluded: true }],
    queryFn: () => api.courses.list({ scope: "all", includeExcluded: true }),
    enabled: mode === "local" && Boolean(authUser),
    retry: 1,
  });

  const lmsQuery = useQuery({
    queryKey: ["lms-status"],
    queryFn: api.lms.status,
    enabled: mode === "local" && Boolean(authUser),
    retry: 1,
  });

  const syncMutation = useMutation({
    mutationFn: api.lms.sync,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["courses"] });
      void queryClient.invalidateQueries({ queryKey: ["assignments"] });
      void queryClient.invalidateQueries({ queryKey: ["lms-status"] });
    },
  });

  const toggleExcludeMutation = useMutation({
    mutationFn: ({ id, isExcluded }: { id: string; isExcluded: boolean }) =>
      api.courses.update(id, { isExcluded }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["courses"] });
      void queryClient.invalidateQueries({ queryKey: ["assignments"] });
    },
  });

  const isSceleConnected = Boolean(lmsQuery.data?.connected);

  const allLocalCourses = useMemo(
    () => coursesQuery.data?.courses ?? [],
    [coursesQuery.data?.courses]
  );
  const activeLocalCourses = useMemo(
    () => allLocalCourses.filter((course) => !course.isExcluded),
    [allLocalCourses]
  );
  const excludedCourses = useMemo(
    () => allLocalCourses.filter((course) => course.isExcluded),
    [allLocalCourses]
  );

  const snapshot = useMemo(() => {
    if (mode === "preview") {
      return PREVIEW_ALL_TIME;
    }
    const data = coursesQuery.data;
    const raw = buildAllTimeLocalSnapshot(
      activeLocalCourses,
      data?.allTimeSummary ??
        data?.summary ??
        calculateGpa(activeLocalCourses)
    );
    if (raw.courses.length === 0) {
      return {
        ...raw,
        subtitle: "",
        metrics: raw.metrics.map((item) =>
          item.id === "alltime-sem"
            ? { ...item, delta: "Belum ada data semester" }
            : item
        ),
        readinessTitle: "Belum Ada Riwayat Mata Kuliah",
        readinessNote: isSceleConnected
          ? "SCELE terhubung, tetapi belum ada mata kuliah ditemukan."
          : "Sinkronisasi SCELE belum aktif.",
      };
    }
    return {
      ...raw,
      subtitle: "",
      readinessTitle: "Ringkasan Progres Kelulusan",
    };
  }, [mode, coursesQuery.data, activeLocalCourses, isSceleConnected]);

  const rawSelectedKey = scopeByMode[mode] ?? "all";
  const scopedView = useMemo(
    () => buildScopedAllTimeView(snapshot, rawSelectedKey),
    [snapshot, rawSelectedKey]
  );

  const handleSelectSemester = (nextKey: string) => {
    setScopeByMode((prev) => {
      const updated: Record<AllTimeDataMode, string> = {
        ...prev,
        [mode]: nextKey,
      };
      writeCachedScopeMap(updated);
      return updated;
    });
  };

  const isGuestAccountView =
    mode === "local" && !authUser && !authQuery.isLoading;
  const isLocalLoading =
    mode === "local" &&
    (authQuery.isLoading || (Boolean(authUser) && coursesQuery.isLoading));
  const localError =
    mode === "local" && Boolean(authUser) ? coursesQuery.error : null;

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
          <h1 className="text-[28px] font-medium leading-[1.12] tracking-[-0.03em] text-[var(--text)] sm:text-[32px]">
            Statistik Kamu{" "}
            <span className="font-normal text-[var(--text-muted)]">
              Selama di Fasilkom
            </span>
          </h1>
          {mode === "preview" ? (
            <p className="mt-1.5 text-[13.5px] text-[var(--text-muted)]">
              Mode Demo
              {!authUser ? (
                <>
                  {" · "}
                  <Link
                    to="/login"
                    className="font-medium text-[var(--brand-primary)] underline-offset-4 hover:underline"
                  >
                    Masuk
                  </Link>
                </>
              ) : null}
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 lg:shrink-0 lg:flex-nowrap">
          <Link
            to="/"
            className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-[13px] font-medium text-[var(--text)] shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-[background-color,border-color] duration-150 hover:bg-[var(--surface-muted)] motion-reduce:transition-none"
          >
            <ArrowLeftIcon />
            <span>Ringkasan</span>
          </Link>

          <div
            role="group"
            aria-label="Sumber data statistik Fasilkom"
            className="relative inline-flex h-10 items-center rounded-full border border-[var(--border)] bg-[var(--surface)] p-1 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
          >
            {(["preview", "local"] as const).map((optionMode) => {
              const isActive = mode === optionMode;
              const label = optionMode === "preview" ? "Demo" : "Akun Saya";
              return (
                <button
                  key={optionMode}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setModeOverride(optionMode)}
                  className={cn(
                    "relative z-10 h-8 cursor-pointer rounded-full px-3.5 text-[13px] whitespace-nowrap transition-[color] duration-150 motion-reduce:transition-none",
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
            className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full bg-[var(--accent)] px-4 text-[13px] font-medium text-[var(--accent-fg)] shadow-[0_2px_8px_rgba(15,23,42,0.14)] transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:opacity-92 motion-reduce:transition-none"
          >
            <SparkArrowIcon />
            <span>Simulasi IPK</span>
          </Link>
        </div>
      </header>

      {isLocalLoading ? (
        <div className="card-studio flex items-center justify-between gap-4 p-6">
          <p className="text-[14px] text-[var(--text-muted)]">
            Memuat riwayat akademik seluruh semester...
          </p>
        </div>
      ) : null}

      {isGuestAccountView ? (
        <motion.section
          initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={
            shouldReduceMotion
              ? { duration: 0 }
              : { duration: 0.28, ease: [0.22, 1, 0.36, 1] }
          }
          aria-label="Masuk untuk melihat riwayat akademik kamu"
          className="card-studio flex flex-col justify-between gap-5 border border-[var(--brand-primary)]/20 p-6 lg:flex-row lg:items-center lg:p-7"
        >
          <div className="max-w-xl space-y-1.5">
            <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[var(--text)]">
              Masuk untuk melihat riwayat akademik kamu
            </h2>
            <p className="text-[14px] leading-relaxed text-[var(--text-muted)]">
              Masuk dengan akun UI untuk menyinkronkan mata kuliah dan tren IPK
              per semester dari SCELE, atau mulai catat nilai mata kuliah kamu
              di halaman Nilai &amp; IPK.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 lg:shrink-0">
            <Link
              to="/login"
              className="inline-flex h-10 items-center justify-center rounded-full bg-[var(--brand-primary)] px-5 text-[13.5px] font-medium text-white shadow-[0_2px_10px_rgba(37,99,235,0.22)] transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:opacity-95 motion-reduce:transition-none"
            >
              Masuk Akun UI
            </Link>
            <Link
              to="/gpa"
              className="inline-flex h-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-[13.5px] font-medium text-[var(--text)] transition-[background-color,border-color] duration-150 hover:bg-[var(--surface-muted)] motion-reduce:transition-none"
            >
              Buka Nilai &amp; IPK
            </Link>
            <button
              type="button"
              onClick={() => setModeOverride("preview")}
              className="inline-flex h-10 cursor-pointer items-center justify-center rounded-full px-3 text-[13.5px] font-medium text-[var(--text-muted)] transition-[color,background-color] duration-150 hover:bg-[var(--surface-muted)] hover:text-[var(--text)] motion-reduce:transition-none"
            >
              Kembali ke Demo
            </button>
          </div>
        </motion.section>
      ) : null}

      {localError ? (
        <div
          role="status"
          className="card-studio flex flex-col justify-between gap-3 border border-[var(--border)] p-5 sm:flex-row sm:items-center"
        >
          <div>
            <h2 className="text-[15px] font-semibold text-[var(--text)]">
              Belum bisa memuat riwayat akademik
            </h2>
            <p className="mt-0.5 text-[13px] text-[var(--text-muted)]">
              {localError.message}. Kamu bisa mencoba memuat ulang atau melihat
              tampilan demo sementara.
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
              onClick={() => setModeOverride("preview")}
              className="h-9 cursor-pointer rounded-full bg-[var(--accent)] px-4 text-[13px] font-medium text-[var(--accent-fg)] transition-[opacity] duration-150 hover:opacity-90 motion-reduce:transition-none"
            >
              Kembali ke Demo
            </button>
          </div>
        </div>
      ) : null}

      {!isLocalLoading && !isGuestAccountView ? (
        <motion.div
          variants={gridContainerVariants}
          initial="hidden"
          animate="visible"
          className="space-y-4"
        >
          {snapshot.semesters.length > 0 ? (
            <motion.section
              variants={cardRevealVariants}
              aria-label="Filter periode statistik selama di Fasilkom"
              className="card-studio flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between sm:px-4"
            >
              <div
                role="tablist"
                aria-label="Pilih periode statistik selama di Fasilkom"
                className="relative inline-flex max-w-full flex-wrap items-center gap-1"
              >
                {[
                  {
                    key: "all",
                    label: "All-Time",
                    title: "Semua semester selama di Fasilkom",
                  },
                  ...snapshot.semesters.map((sem) => ({
                    key: sem.key,
                    label: sem.shortLabel,
                    title: `${sem.shortLabel} (${sem.fullLabel})`,
                  })),
                ].map((tab) => {
                  const isActive = scopedView.activeSemesterKey === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      title={tab.title}
                      aria-selected={isActive}
                      onClick={() => handleSelectSemester(tab.key)}
                      className={cn(
                        "relative z-10 cursor-pointer whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] transition-[color] duration-150 motion-reduce:transition-none",
                        isActive
                          ? "font-semibold text-[var(--accent-fg)]"
                          : "font-medium text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
                      )}
                    >
                      {isActive ? (
                        <motion.span
                          layoutId={`fasilkom-scope-pill-${barPatternId}`}
                          transition={
                            shouldReduceMotion
                              ? { duration: 0 }
                              : { type: "spring", stiffness: 440, damping: 34 }
                          }
                          aria-hidden="true"
                          className="absolute inset-0 -z-10 rounded-full bg-[var(--accent)] shadow-[0_1px_3px_rgba(15,23,42,0.18)]"
                        />
                      ) : null}
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="tabular-nums shrink-0 px-1 text-[13px] font-medium text-[var(--text-muted)] sm:px-0">
                {scopedView.scopeMeta}
              </div>
            </motion.section>
          ) : null}

          <motion.div variants={cardRevealVariants}>
            <MetricStripCard
              metrics={scopedView.metrics}
              progressRail={scopedView.progressRail}
            />
          </motion.div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
            <motion.div variants={cardRevealVariants} className="min-w-0">
              <SemesterTrendChart
                semesters={snapshot.semesters}
                selectedSemesterKey={scopedView.activeSemesterKey}
                onSelectSemester={handleSelectSemester}
              />
            </motion.div>

            <motion.section
              variants={cardRevealVariants}
              aria-label="Distribusi huruf mutu"
              className="card-studio flex flex-col justify-between p-5 sm:p-6"
            >
              <div>
                <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[var(--text)]">
                  Distribusi Huruf Mutu
                </h2>

                <div className="mt-5 space-y-3.5">
                  {scopedView.gradeDistribution.map((bucket, idx) => (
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
                  {scopedView.readinessTitle}
                </div>
                <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-muted)]">
                  {scopedView.readinessNote}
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
                  Riwayat Mata Kuliah
                </h2>
                <p className="mt-1 text-[13px] text-[var(--text-muted)]">
                  {scopedView.selectedSemester
                    ? `${scopedView.selectedSemester.shortLabel} (${scopedView.selectedSemester.fullLabel}) · ${scopedView.selectedSemester.courseCount} MK · ${scopedView.selectedSemester.credits} SKS · IPS ${scopedView.selectedSemester.ips.toFixed(2)}`
                    : `Menampilkan ${scopedView.courses.length} mata kuliah dari ${snapshot.semesters.length} semester.`}
                </p>
              </div>

              {!scopedView.isAllTime ? (
                <button
                  type="button"
                  onClick={() => handleSelectSemester("all")}
                  className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 text-[13px] font-medium text-[var(--text)] transition-[background-color,border-color] duration-150 hover:bg-[var(--surface-muted)] motion-reduce:transition-none"
                >
                  Tampilkan All-Time
                </button>
              ) : null}
            </div>

            {scopedView.courses.length === 0 ? (
              <div className="mt-5 flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-muted)]/35 px-6 py-10 text-center">
                <p className="text-[15px] font-semibold tracking-[-0.01em] text-[var(--text)]">
                  {Boolean(authUser) && !isSceleConnected
                    ? "Sinkronisasi SCELE belum aktif"
                    : "Belum ada riwayat mata kuliah tercatat"}
                </p>
                <p className="mt-1.5 max-w-md text-[13.5px] leading-relaxed text-[var(--text-muted)]">
                  {Boolean(authUser)
                    ? isSceleConnected
                      ? "SCELE terhubung, tetapi belum ada mata kuliah/tugas ditemukan pada sinkronisasi terakhir."
                      : "Akun SSO UI kamu sudah masuk, tetapi sinkronisasi SCELE belum aktif."
                    : "Masuk dengan akun UI agar daftar mata kuliah dan nilai semester dari SCELE terisi otomatis, atau tambah manual di Nilai & IPK."}
                </p>
                {syncMutation.error ? (
                  <p
                    role="alert"
                    className="mt-3 text-[13px] font-medium text-[var(--danger)]"
                  >
                    {syncMutation.error.message}
                  </p>
                ) : null}
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  {Boolean(authUser) ? (
                    isSceleConnected ? (
                      <button
                        type="button"
                        disabled={syncMutation.isPending}
                        onClick={() => syncMutation.mutate()}
                        className="inline-flex h-10 cursor-pointer items-center justify-center rounded-full bg-[var(--accent)] px-5 text-[13.5px] font-medium text-[var(--accent-fg)] transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:opacity-92 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
                      >
                        {syncMutation.isPending
                          ? "Menyinkronkan..."
                          : "Sinkronkan Sekarang"}
                      </button>
                    ) : (
                      <Link
                        to="/"
                        className="inline-flex h-10 items-center justify-center rounded-full bg-[var(--brand-primary)] px-5 text-[13.5px] font-medium text-white shadow-[0_2px_10px_rgba(37,99,235,0.22)] transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:opacity-95 motion-reduce:transition-none"
                      >
                        Aktifkan Auto-Sync SCELE
                      </Link>
                    )
                  ) : (
                    <Link
                      to="/login"
                      className="inline-flex h-10 items-center justify-center rounded-full bg-[var(--brand-primary)] px-5 text-[13.5px] font-medium text-white shadow-[0_2px_10px_rgba(37,99,235,0.22)] transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:opacity-95 motion-reduce:transition-none"
                    >
                      Masuk Akun UI
                    </Link>
                  )}
                  <Link
                    to="/gpa"
                    className="inline-flex h-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-[13.5px] font-medium text-[var(--text)] transition-[background-color,border-color] duration-150 hover:bg-[var(--surface-muted)] motion-reduce:transition-none"
                  >
                    Tambah Manual
                  </Link>
                  <button
                    type="button"
                    onClick={() => setModeOverride("preview")}
                    className="inline-flex h-10 cursor-pointer items-center justify-center rounded-full px-3.5 text-[13.5px] font-medium text-[var(--text-muted)] transition-[color,background-color] duration-150 hover:bg-[var(--surface-muted)] hover:text-[var(--text)] motion-reduce:transition-none"
                  >
                    Lihat Demo
                  </button>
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
                      {mode === "local" ? (
                        <th className="py-3 pl-4 text-right font-medium">
                          Aksi
                        </th>
                      ) : null}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]/70">
                    {scopedView.courses.map((course) => {
                      const isTopGrade =
                        course.letterGrade === "A" || course.letterGrade === "A-";
                      const isExcludePending =
                        mode === "local" &&
                        toggleExcludeMutation.isPending &&
                        toggleExcludeMutation.variables?.id === course.id;
                      return (
                        <tr
                          key={course.id}
                          className="transition-[background-color] duration-150 hover:bg-[var(--surface-muted)]/45 motion-reduce:transition-none"
                        >
                          <td className="tabular-nums whitespace-nowrap py-3 pr-4 font-medium text-[var(--text-muted)]">
                            {course.code}
                          </td>
                          <td className="py-3 pr-4 font-medium text-[var(--text)]">
                            <div>{course.name}</div>
                            {course.gradeNote ? (
                              <div className="mt-0.5 text-[12.5px] font-normal text-[var(--text-muted)]">
                                {course.gradeNote}
                              </div>
                            ) : null}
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
                              <span className="inline-flex items-center justify-center rounded-full border border-dashed border-[var(--border)] bg-[var(--surface-muted)]/75 px-2.5 py-0.5 text-[12.5px] font-medium text-[var(--text)]">
                                Belum dinilai
                              </span>
                            )}
                          </td>
                          <td className="tabular-nums whitespace-nowrap py-3 text-right font-semibold text-[var(--text)]">
                            {course.gradePoint !== null
                              ? course.gradePoint.toFixed(2)
                              : "-"}
                          </td>
                          {mode === "local" ? (
                            <td className="whitespace-nowrap py-3 pl-4 text-right">
                              <button
                                type="button"
                                disabled={isExcludePending}
                                onClick={() =>
                                  toggleExcludeMutation.mutate({
                                    id: course.id,
                                    isExcluded: true,
                                  })
                                }
                                aria-label={`Abaikan ${course.name} dari perhitungan IPK`}
                                className="inline-flex min-h-[34px] cursor-pointer items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 text-[12.5px] font-medium text-[var(--text-muted)] transition-[background-color,color,border-color] duration-150 hover:bg-[var(--surface-muted)] hover:text-[var(--text)] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
                              >
                                Abaikan
                              </button>
                            </td>
                          ) : null}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {mode === "local" && excludedCourses.length > 0 ? (
              <div className="mt-5 border-t border-[var(--border)] pt-4">
                <button
                  type="button"
                  aria-expanded={excludedOpen}
                  aria-controls="alltime-excluded-courses"
                  onClick={() => setExcludedOpen((prev) => !prev)}
                  className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-1 py-1 text-left transition-[color] duration-150 hover:text-[var(--brand-primary)] motion-reduce:transition-none"
                >
                  <span className="tabular-nums text-[14px] font-semibold text-[var(--text)]">
                    Kelas Materi / Diabaikan ({excludedCourses.length})
                  </span>
                  <span className="text-[12.5px] font-medium text-[var(--text-muted)]">
                    {excludedOpen ? "Sembunyikan" : "Tampilkan"}
                  </span>
                </button>

                <AnimatePresence initial={false}>
                  {excludedOpen ? (
                    <motion.div
                      id="alltime-excluded-courses"
                      initial={
                        shouldReduceMotion
                          ? { opacity: 1 }
                          : { opacity: 0, height: 0 }
                      }
                      animate={{ opacity: 1, height: "auto" }}
                      exit={
                        shouldReduceMotion
                          ? { opacity: 0 }
                          : { opacity: 0, height: 0 }
                      }
                      transition={
                        shouldReduceMotion
                          ? { duration: 0 }
                          : { duration: 0.2, ease: [0.22, 1, 0.36, 1] }
                      }
                      className="overflow-hidden"
                    >
                      <div className="mt-3 divide-y divide-[var(--border)]/70 rounded-2xl border border-[var(--border)]/80 bg-[var(--bg)]/50">
                        {excludedCourses.map((course) => {
                          const isRestorePending =
                            toggleExcludeMutation.isPending &&
                            toggleExcludeMutation.variables?.id === course.id;
                          return (
                            <div
                              key={course.id}
                              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-[13.5px]"
                            >
                              <div className="min-w-0">
                                <div className="font-medium text-[var(--text)]">
                                  {course.name}
                                </div>
                                <div className="tabular-nums mt-0.5 text-[12.5px] text-[var(--text-muted)]">
                                  {course.code ? `${course.code} · ` : ""}
                                  {course.semesterLabel || `Sem ${course.semester}`} ·{" "}
                                  {course.credits} SKS
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={isRestorePending}
                                onClick={() =>
                                  toggleExcludeMutation.mutate({
                                    id: course.id,
                                    isExcluded: false,
                                  })
                                }
                                className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--brand-primary)]/30 bg-[var(--brand-aura)]/70 px-3.5 text-[12.5px] font-semibold text-[var(--brand-tertiary)] transition-[background-color,border-color] duration-150 hover:bg-[var(--brand-aura)] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
                              >
                                Hitung di IPK
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            ) : null}
          </motion.section>
        </motion.div>
      ) : null}
    </div>
  );
}
