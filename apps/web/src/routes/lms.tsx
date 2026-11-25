import type { LmsSettingsInput, LmsSyncResponse } from "@ddp/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { motion, useReducedMotion } from "motion/react";
import { type FormEvent, useState } from "react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/lms")({
  component: LmsPage,
});

const DEFAULT_SCELE_URL = "https://scele.cs.ui.ac.id";

const INTERVAL_OPTIONS: ReadonlyArray<{
  value: LmsSettingsInput["autoSyncIntervalMinutes"];
  label: string;
}> = [
  { value: 0, label: "Manual (hanya saat diminta)" },
  { value: 15, label: "Setiap 15 menit" },
  { value: 30, label: "Setiap 30 menit" },
  { value: 60, label: "Setiap 60 menit" },
];

function formatSyncedAt(timestamp: number | null): string {
  if (!timestamp) return "Belum pernah sinkron";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(timestamp));
}

function LockShieldIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="mt-0.5 shrink-0 text-[var(--brand-primary)]"
    >
      <rect x="4.5" y="9" width="11" height="8" rx="2" />
      <path d="M7 9V6.5a3 3 0 0 1 6 0V9" />
    </svg>
  );
}

function SyncArrowIcon({ spinning }: { spinning: boolean }) {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn(spinning && "animate-spin motion-reduce:animate-none")}
    >
      <path d="M16.5 10a6.5 6.5 0 0 1-11.2 4.5M3.5 10a6.5 6.5 0 0 1 11.2-4.5" />
      <path d="M14.5 2.75v3h-3M5.5 17.25v-3h3" />
    </svg>
  );
}

function EyeIcon({ open }: { open: boolean }) {
  if (open) {
    return (
      <svg
        width="16"
        height="16"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M3 3l14 14" />
        <path d="M10.5 6.5a3.5 3.5 0 0 1 3 3" />
        <path d="M7.5 13.5a3.5 3.5 0 0 1-1-2.5" />
        <path d="M2.5 10s2.8-5 7.5-5c1.3 0 2.5.4 3.5 1M17.5 10s-1.2 2.2-3.2 3.6" />
      </svg>
    );
  }
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2.5 10s2.8-5 7.5-5 7.5 5 7.5 5-2.8 5-7.5 5-7.5-5-7.5-5z" />
      <circle cx="10" cy="10" r="2.5" />
    </svg>
  );
}

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn(
        "transition-transform duration-150 motion-reduce:transition-none",
        open && "rotate-180"
      )}
    >
      <path d="M4 6l4 4 4-4" />
    </svg>
  );
}

function SyncItemIcon({ kind }: { kind: "courses" | "tasks" | "submit" | "grades" }) {
  const common = {
    width: 17,
    height: 17,
    viewBox: "0 0 20 20",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };

  if (kind === "courses") {
    return (
      <svg {...common}>
        <path d="M3.5 5.5A2 2 0 0 1 5.5 3.5H16v12H5.5a2 2 0 0 0-2 2V5.5z" />
        <path d="M3.5 15.5A2 2 0 0 1 5.5 13.5H16" />
      </svg>
    );
  }
  if (kind === "tasks") {
    return (
      <svg {...common}>
        <rect x="3.5" y="4.5" width="13" height="12" rx="2" />
        <path d="M7 2.5v3M13 2.5v3M3.5 8.5h13" />
      </svg>
    );
  }
  if (kind === "submit") {
    return (
      <svg {...common}>
        <circle cx="10" cy="10" r="7" />
        <path d="M7 10.2l2 2 4-4.2" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M4 14.5l4-4 3 2.5 5-5.5" />
      <path d="M12.5 7.5H16v3.5" />
    </svg>
  );
}

const SYNC_CAPABILITIES: ReadonlyArray<{
  id: "courses" | "tasks" | "submit" | "grades";
  title: string;
  description: string;
}> = [
  {
    id: "courses",
    title: "Mata kuliah semester aktif",
    description:
      "Mendeteksi kategori dan jadwal semester berjalan di SCELE lalu menandai mata kuliah aktif.",
  },
  {
    id: "tasks",
    title: "Tugas & tenggat waktu",
    description:
      "Mengambil daftar assignment beserta jadwal deadline kalender 30 hari ke depan.",
  },
  {
    id: "submit",
    title: "Status pengumpulan",
    description:
      "Tugas yang sudah berstatus submitted di SCELE otomatis ditandai selesai pada daftar tugas.",
  },
  {
    id: "grades",
    title: "Nilai gradebook",
    description:
      "Skor akhir atau rata-rata komponen nilai dari gradebook otomatis masuk ke kalkulator IPK.",
  },
];

function LmsPage() {
  const queryClient = useQueryClient();
  const shouldReduceMotion = useReducedMotion();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showAdvancedUrl, setShowAdvancedUrl] = useState(false);
  const [baseUrl, setBaseUrl] = useState(DEFAULT_SCELE_URL);
  const [initialInterval, setInitialInterval] = useState<number>(30);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);
  const [lastSyncSummary, setLastSyncSummary] = useState<LmsSyncResponse | null>(
    null
  );

  const statusQuery = useQuery({
    queryKey: ["lms-status"],
    queryFn: api.lms.status,
  });

  const invalidateAcademicQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["lms-status"] }),
      queryClient.invalidateQueries({ queryKey: ["courses"] }),
      queryClient.invalidateQueries({ queryKey: ["assignments"] }),
    ]);
  };

  const loginMutation = useMutation({
    mutationFn: api.lms.loginScele,
    onSuccess: async (res) => {
      setPassword("");
      setLastSyncSummary(res.sync);
      setFeedback({
        tone: "success",
        text:
          res.sync.message ||
          "Akun SCELE berhasil terhubung dan data awal telah disinkronkan.",
      });
      await invalidateAcademicQueries();
    },
    onError: (err) => {
      setFeedback({
        tone: "error",
        text: err.message || "Gagal menghubungkan akun SCELE.",
      });
    },
  });

  const syncMutation = useMutation({
    mutationFn: api.lms.sync,
    onSuccess: async (res) => {
      setLastSyncSummary(res);
      setFeedback({
        tone: res.ok ? "success" : "error",
        text: res.message,
      });
      await invalidateAcademicQueries();
    },
    onError: (err) => {
      setFeedback({
        tone: "error",
        text: err.message || "Sinkronisasi SCELE gagal dijalankan.",
      });
    },
  });

  const settingsMutation = useMutation({
    mutationFn: api.lms.updateSettings,
    onSuccess: async (res) => {
      const interval = res.status.autoSyncIntervalMinutes;
      setFeedback({
        tone: "success",
        text:
          interval === 0
            ? "Auto-sync diatur ke mode manual."
            : `Jadwal auto-sync diperbarui ke setiap ${interval} menit.`,
      });
      await queryClient.invalidateQueries({ queryKey: ["lms-status"] });
    },
    onError: (err) => {
      setFeedback({
        tone: "error",
        text: err.message || "Gagal memperbarui interval auto-sync.",
      });
    },
  });

  const disconnectMutation = useMutation({
    mutationFn: api.lms.disconnect,
    onSuccess: async () => {
      setLastSyncSummary(null);
      setFeedback({
        tone: "success",
        text: "Koneksi SCELE telah diputuskan dan token lokal dihapus.",
      });
      await invalidateAcademicQueries();
    },
    onError: (err) => {
      setFeedback({
        tone: "error",
        text: err.message || "Gagal memutuskan koneksi SCELE.",
      });
    },
  });

  function handleConnectSubmit(event: FormEvent) {
    event.preventDefault();
    setFeedback(null);

    const trimmedUser = username.trim();
    const trimmedUrl = baseUrl.trim() || DEFAULT_SCELE_URL;

    if (!trimmedUser || !password) {
      setFeedback({
        tone: "error",
        text: "Masukkan username SSO / SCELE dan password terlebih dahulu.",
      });
      return;
    }

    loginMutation.mutate({
      username: trimmedUser,
      password,
      baseUrl: trimmedUrl,
      autoSyncIntervalMinutes: initialInterval,
    });
  }

  const data = statusQuery.data;

  return (
    <div className="space-y-4">
      <header className="flex flex-col justify-between gap-4 pb-1 lg:flex-row lg:items-center lg:gap-6">
        <div className="min-w-0">
          <h1 className="text-[28px] font-medium leading-[1.12] tracking-[-0.03em] text-[var(--text)] sm:text-[32px]">
            Integrasi LMS{" "}
            <span className="font-normal text-[var(--text-muted)]">
              SCELE Fasilkom UI
            </span>
          </h1>
          <p className="mt-1.5 text-[14px] text-[var(--text-muted)]">
            Hubungkan akun SCELE untuk menyinkronkan mata kuliah, tugas, dan
            nilai gradebook ke workspace lokal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 lg:shrink-0">
          <Link
            to="/"
            className="inline-flex h-10 items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-[13px] font-medium text-[var(--text)] shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-[background-color,border-color] duration-150 hover:bg-[var(--surface-muted)] motion-reduce:transition-none"
          >
            Ringkasan Semester
          </Link>
          <Link
            to="/all-time"
            className="inline-flex h-10 items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-[13px] font-medium text-[var(--text)] shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-[background-color,border-color] duration-150 hover:bg-[var(--surface-muted)] motion-reduce:transition-none"
          >
            Statistik All-Time
          </Link>
        </div>
      </header>

      {statusQuery.isLoading ? (
        <div className="card-studio p-6">
          <p className="text-[14px] text-[var(--text-muted)]">
            Memeriksa status koneksi SCELE di server lokal...
          </p>
        </div>
      ) : null}

      {statusQuery.error ? (
        <div
          role="alert"
          className="card-studio flex flex-col justify-between gap-3 border border-[var(--danger)]/40 p-5 sm:flex-row sm:items-center"
        >
          <div>
            <h2 className="text-[15px] font-semibold text-[var(--text)]">
              Gagal memuat status integrasi LMS
            </h2>
            <p className="mt-0.5 text-[13px] text-[var(--text-muted)]">
              {statusQuery.error.message}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void statusQuery.refetch()}
            className="h-9 cursor-pointer rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-[13px] font-medium text-[var(--text)] transition-[background-color] duration-150 hover:bg-[var(--surface-muted)] motion-reduce:transition-none"
          >
            Coba Lagi
          </button>
        </div>
      ) : null}

      {!statusQuery.isLoading && !statusQuery.error ? (
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={
            shouldReduceMotion
              ? { duration: 0 }
              : { duration: 0.34, ease: [0.22, 1, 0.36, 1] }
          }
          className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_360px]"
        >
          {/* Left Main Card: Koneksi Akun SCELE */}
          <section
            aria-label="Koneksi Akun SCELE"
            className="card-studio flex flex-col justify-between p-5 sm:p-6"
          >
            <div>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border)] pb-4">
                <div>
                  <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[var(--text)]">
                    Koneksi Akun SCELE (scele.cs.ui.ac.id)
                  </h2>
                  <p className="mt-1 text-[13px] text-[var(--text-muted)]">
                    {data?.connected
                      ? "Akun terhubung menggunakan token Moodle Web Service lokal."
                      : "Masuk dengan akun SSO / SCELE Fasilkom UI untuk memulai sinkronisasi otomatis."}
                  </p>
                </div>

                <div className="flex items-center gap-2 text-[13px] font-medium">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "h-2.5 w-2.5 rounded-full",
                      data?.connected
                        ? data.lastError
                          ? "bg-[var(--danger)]"
                          : "bg-[var(--success)]"
                        : "bg-[var(--text-muted)]/40"
                    )}
                  />
                  <span className="text-[var(--text)]">
                    {data?.connected ? "Terhubung" : "Belum terhubung"}
                  </span>
                </div>
              </div>

              {feedback ? (
                <div
                  role={feedback.tone === "error" ? "alert" : "status"}
                  className={cn(
                    "mt-4 rounded-2xl border px-4 py-3 text-[13px]",
                    feedback.tone === "error"
                      ? "border-[var(--danger)]/40 bg-[var(--danger)]/8 text-[var(--danger)]"
                      : "border-[var(--brand-primary)]/25 bg-[var(--brand-aura)]/55 text-[var(--text)] dark:bg-[var(--brand-aura)]/40"
                  )}
                >
                  {feedback.text}
                </div>
              ) : null}

              {data?.lastError && data.connected ? (
                <div
                  role="alert"
                  className="mt-4 rounded-2xl border border-[var(--danger)]/40 bg-[var(--danger)]/8 px-4 py-3 text-[13px] text-[var(--danger)]"
                >
                  Sinkronisasi terakhir menemui kendala: {data.lastError}
                </div>
              ) : null}

              {data?.connected ? (
                <div className="mt-5 space-y-5">
                  <dl className="grid grid-cols-1 gap-4 rounded-2xl bg-[var(--surface-muted)]/55 p-4 sm:grid-cols-2">
                    <div>
                      <dt className="text-[13px] text-[var(--text-muted)]">
                        Mahasiswa Terhubung
                      </dt>
                      <dd className="mt-0.5 text-[15px] font-semibold text-[var(--text)]">
                        {data.fullName || data.username || "Akun SCELE"}
                      </dd>
                      {data.username ? (
                        <dd className="text-[13px] text-[var(--text-muted)]">
                          @{data.username}
                        </dd>
                      ) : null}
                    </div>

                    <div>
                      <dt className="text-[13px] text-[var(--text-muted)]">
                        Semester Aktif Terdeteksi
                      </dt>
                      <dd className="mt-0.5 text-[15px] font-semibold text-[var(--text)]">
                        {data.activeSemesterLabel || "Belum terdeteksi"}
                      </dd>
                      <dd className="text-[13px] text-[var(--text-muted)]">
                        {data.baseUrl || DEFAULT_SCELE_URL}
                      </dd>
                    </div>

                    <div>
                      <dt className="text-[13px] text-[var(--text-muted)]">
                        Sinkronisasi Terakhir
                      </dt>
                      <dd className="tabular-nums mt-0.5 text-[14px] font-medium text-[var(--text)]">
                        {formatSyncedAt(data.lastSyncedAt)}
                      </dd>
                    </div>

                    <div>
                      <label
                        htmlFor="live-sync-interval"
                        className="block text-[13px] text-[var(--text-muted)]"
                      >
                        Interval Auto-Sync
                      </label>
                      <select
                        id="live-sync-interval"
                        value={data.autoSyncIntervalMinutes}
                        disabled={settingsMutation.isPending}
                        onChange={(e) => {
                          const minutes = Number(
                            e.target.value
                          ) as LmsSettingsInput["autoSyncIntervalMinutes"];
                          settingsMutation.mutate({
                            autoSyncIntervalMinutes: minutes,
                          });
                        }}
                        className="mt-1 h-9 w-full cursor-pointer rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 text-[13px] font-medium text-[var(--text)] transition-[border-color,background-color] duration-150 hover:bg-[var(--surface-muted)] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
                      >
                        {INTERVAL_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </dl>

                  {lastSyncSummary && lastSyncSummary.ok ? (
                    <div className="grid grid-cols-3 gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                      <div>
                        <div className="text-[13px] text-[var(--text-muted)]">
                          Matkul Tersinkron
                        </div>
                        <div className="tabular-nums mt-0.5 text-[22px] font-semibold text-[var(--text)]">
                          {lastSyncSummary.syncedCourses ?? 0}
                        </div>
                      </div>
                      <div>
                        <div className="text-[13px] text-[var(--text-muted)]">
                          Tugas Terbaca
                        </div>
                        <div className="tabular-nums mt-0.5 text-[22px] font-semibold text-[var(--text)]">
                          {lastSyncSummary.syncedAssignments ?? 0}
                        </div>
                      </div>
                      <div>
                        <div className="text-[13px] text-[var(--text-muted)]">
                          Nilai Gradebook
                        </div>
                        <div className="tabular-nums mt-0.5 text-[22px] font-semibold text-[var(--text)]">
                          {lastSyncSummary.gradedCourses ?? 0}
                        </div>
                      </div>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <button
                      type="button"
                      disabled={syncMutation.isPending}
                      onClick={() => {
                        setFeedback(null);
                        syncMutation.mutate();
                      }}
                      className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-[var(--accent)] px-5 text-[13px] font-medium text-[var(--accent-fg)] shadow-[0_2px_8px_rgba(15,23,42,0.12)] transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:opacity-92 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
                    >
                      <SyncArrowIcon spinning={syncMutation.isPending} />
                      <span>
                        {syncMutation.isPending
                          ? "Menyinkronkan..."
                          : "Sinkron Sekarang"}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={disconnectMutation.isPending}
                      onClick={() => {
                        setFeedback(null);
                        disconnectMutation.mutate();
                      }}
                      className="inline-flex h-10 cursor-pointer items-center rounded-full border border-[var(--danger)]/35 bg-[var(--surface)] px-4 text-[13px] font-medium text-[var(--danger)] transition-[background-color,border-color] duration-150 hover:bg-[var(--danger)]/10 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
                    >
                      {disconnectMutation.isPending
                        ? "Memutuskan..."
                        : "Putuskan Koneksi"}
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleConnectSubmit} className="mt-5 space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="scele-username"
                        className="block text-[13px] font-medium text-[var(--text)]"
                      >
                        Username SSO / SCELE
                      </label>
                      <input
                        id="scele-username"
                        type="text"
                        autoComplete="username"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="contoh: budi.santoso"
                        className="h-11 w-full rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-3.5 text-[14px] text-[var(--text)] placeholder:text-[var(--text-muted)]/75 transition-[border-color] duration-150 focus:border-[var(--brand-primary)] focus:outline-none motion-reduce:transition-none"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="scele-password"
                        className="block text-[13px] font-medium text-[var(--text)]"
                      >
                        Password
                      </label>
                      <div className="relative">
                        <input
                          id="scele-password"
                          type={showPassword ? "text" : "password"}
                          autoComplete="current-password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Password akun SCELE"
                          className="h-11 w-full rounded-2xl border border-[var(--border)] bg-[var(--bg)] pr-11 pl-3.5 text-[14px] text-[var(--text)] placeholder:text-[var(--text-muted)]/75 transition-[border-color] duration-150 focus:border-[var(--brand-primary)] focus:outline-none motion-reduce:transition-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={
                            showPassword
                              ? "Sembunyikan password"
                              : "Tampilkan password"
                          }
                          className="absolute top-1/2 right-2.5 inline-flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] transition-[background-color,color] duration-150 hover:bg-[var(--surface-muted)] hover:text-[var(--text)] motion-reduce:transition-none"
                        >
                          <EyeIcon open={showPassword} />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="initial-sync-interval"
                      className="block text-[13px] font-medium text-[var(--text)]"
                    >
                      Jadwal Auto-Sync Awal
                    </label>
                    <select
                      id="initial-sync-interval"
                      value={initialInterval}
                      onChange={(e) => setInitialInterval(Number(e.target.value))}
                      className="h-11 w-full cursor-pointer rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-3.5 text-[14px] text-[var(--text)] transition-[border-color] duration-150 focus:border-[var(--brand-primary)] focus:outline-none motion-reduce:transition-none sm:max-w-xs"
                    >
                      {INTERVAL_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="pt-0.5">
                    <button
                      type="button"
                      aria-expanded={showAdvancedUrl}
                      onClick={() => setShowAdvancedUrl((prev) => !prev)}
                      className="inline-flex cursor-pointer items-center gap-1.5 text-[13px] font-medium text-[var(--brand-primary)] transition-[opacity] duration-150 hover:opacity-80 motion-reduce:transition-none"
                    >
                      <span>Pengaturan Lanjutan Base URL</span>
                      <ChevronIcon open={showAdvancedUrl} />
                    </button>

                    {showAdvancedUrl ? (
                      <div className="mt-2.5 space-y-1.5">
                        <label
                          htmlFor="scele-base-url"
                          className="block text-[13px] font-medium text-[var(--text)]"
                        >
                          Base URL Portal Moodle / SCELE
                        </label>
                        <input
                          id="scele-base-url"
                          type="url"
                          value={baseUrl}
                          onChange={(e) => setBaseUrl(e.target.value)}
                          placeholder={DEFAULT_SCELE_URL}
                          className="h-11 w-full rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-3.5 text-[14px] text-[var(--text)] transition-[border-color] duration-150 focus:border-[var(--brand-primary)] focus:outline-none motion-reduce:transition-none"
                        />
                      </div>
                    ) : null}
                  </div>

                  <div className="flex items-start gap-3 rounded-2xl bg-[var(--surface-muted)]/70 px-4 py-3 text-[13px] leading-relaxed text-[var(--text-muted)]">
                    <LockShieldIcon />
                    <p>
                      <strong className="font-semibold text-[var(--text)]">
                        Transparansi keamanan:
                      </strong>{" "}
                      Password hanya dikirim satu kali ke endpoint{" "}
                      <span className="font-medium text-[var(--text)]">
                        /login/token.php
                      </span>{" "}
                      milik SCELE untuk menerbitkan token Moodle Web Service dan
                      tidak pernah disimpan di server atau SQLite lokal.
                    </p>
                  </div>

                  <div className="pt-1">
                    <button
                      type="submit"
                      disabled={loginMutation.isPending}
                      className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-[var(--accent)] px-6 text-[13.5px] font-medium text-[var(--accent-fg)] shadow-[0_2px_10px_rgba(15,23,42,0.14)] transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:opacity-92 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
                    >
                      <SyncArrowIcon spinning={loginMutation.isPending} />
                      <span>
                        {loginMutation.isPending
                          ? "Menghubungkan & Menyinkronkan..."
                          : "Hubungkan & Sinkronkan SCELE"}
                      </span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </section>

          {/* Right Column Card: Cara Kerja Auto-Sync SCELE */}
          <aside
            aria-label="Cara Kerja Auto-Sync SCELE"
            className="card-studio flex flex-col justify-between p-5 sm:p-6"
          >
            <div>
              <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[var(--text)]">
                Cara Kerja Auto-Sync SCELE
              </h2>
              <p className="mt-1 text-[13px] text-[var(--text-muted)]">
                Ringkasan data yang ditarik langsung melalui Moodle Web Services.
              </p>

              <ul className="mt-4 divide-y divide-[var(--border)]/75">
                {SYNC_CAPABILITIES.map((item) => (
                  <li key={item.id} className="flex items-start gap-3 py-3.5 first:pt-1 last:pb-1">
                    <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-aura)]/75 text-[var(--brand-primary)] dark:bg-[var(--brand-aura)] dark:text-[var(--brand-tertiary)]">
                      <SyncItemIcon kind={item.id} />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-semibold text-[var(--text)]">
                        {item.title}
                      </div>
                      <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--text-muted)]">
                        {item.description}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-5 border-t border-[var(--border)] pt-4 text-[13px] leading-relaxed text-[var(--text-muted)]">
              <div className="font-semibold text-[var(--text)]">
                Catatan Penyesuaian SKS
              </div>
              <p className="mt-1">
                Mata kuliah baru dari SCELE otomatis memakai nilai awal 3 SKS
                karena Moodle tidak menyimpan data SKS SIAK-NG. Atur bobot SKS
                satu kali di{" "}
                <Link
                  to="/gpa"
                  className="font-medium text-[var(--brand-primary)] underline underline-offset-2 hover:opacity-80"
                >
                  Nilai &amp; IPK
                </Link>{" "}
                dan perubahan akan dipertahankan pada sinkronisasi berikutnya.
              </p>
            </div>
          </aside>
        </motion.div>
      ) : null}
    </div>
  );
}
