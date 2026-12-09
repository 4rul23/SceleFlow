import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { motion, useReducedMotion } from "motion/react";
import { type FormEvent, useState } from "react";
import { SceleFlowLogo } from "@/components/brand/SceleFlowLogo";
import { SceleActivationCard } from "@/components/dashboard/SceleActivationCard";
import { api } from "@/lib/api";

export const Route = createFileRoute("/login")({
  component: LoginPage,
});

const DEFAULT_SCELE_URL = "https://scele.cs.ui.ac.id";

function CheckCircleIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      <circle cx="10" cy="10" r="7.5" />
      <path d="M6.8 10.2l2.2 2.2 4.3-4.6" />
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

function LoginPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const shouldReduceMotion = useReducedMotion();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const authQuery = useQuery({
    queryKey: ["auth-me"],
    queryFn: api.auth.me,
    retry: false,
    staleTime: 60_000,
  });

  const authUser = authQuery.data?.authenticated ? authQuery.data.user : null;

  const lmsQuery = useQuery({
    queryKey: ["lms-status"],
    queryFn: api.lms.status,
    enabled: Boolean(authUser),
    retry: 1,
  });

  const isSceleConnected = Boolean(lmsQuery.data?.connected);
  const needsSceleActivation =
    Boolean(authUser) && !lmsQuery.isLoading && !isSceleConnected;

  const loginMutation = useMutation({
    mutationFn: api.auth.login,
    onSuccess: async () => {
      setPassword("");
      setErrorMessage(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["auth-me"] }),
        queryClient.invalidateQueries({ queryKey: ["courses"] }),
        queryClient.invalidateQueries({ queryKey: ["assignments"] }),
        queryClient.invalidateQueries({ queryKey: ["lms-status"] }),
      ]);
      await navigate({ to: "/" });
    },
    onError: (err) => {
      setErrorMessage(err.message || "Gagal masuk dengan akun UI.");
    },
  });

  const demoLoginMutation = useMutation({
    mutationFn: api.auth.loginDemo,
    onSuccess: async () => {
      setPassword("");
      setErrorMessage(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["auth-me"] }),
        queryClient.invalidateQueries({ queryKey: ["courses"] }),
        queryClient.invalidateQueries({ queryKey: ["assignments"] }),
        queryClient.invalidateQueries({ queryKey: ["lms-status"] }),
      ]);
      await navigate({ to: "/" });
    },
    onError: (err) => {
      setErrorMessage(err.message || "Gagal masuk ke akun demo.");
    },
  });

  const logoutMutation = useMutation({
    mutationFn: api.auth.logout,
    onSuccess: async () => {
      setErrorMessage(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["auth-me"] }),
        queryClient.invalidateQueries({ queryKey: ["courses"] }),
        queryClient.invalidateQueries({ queryKey: ["assignments"] }),
        queryClient.invalidateQueries({ queryKey: ["lms-status"] }),
      ]);
    },
    onError: (err) => {
      setErrorMessage(err.message || "Gagal keluar dari sesi saat ini.");
    },
  });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setErrorMessage(null);

    const trimmedUsername = username.trim();
    if (!trimmedUsername || !password) {
      setErrorMessage("Masukkan username dan password SSO UI terlebih dahulu.");
      return;
    }

    loginMutation.mutate({
      username: trimmedUsername,
      password,
      baseUrl: DEFAULT_SCELE_URL,
      autoSyncIntervalMinutes: 30,
    });
  }

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={
        shouldReduceMotion
          ? { duration: 0 }
          : { duration: 0.34, ease: [0.22, 1, 0.36, 1] }
      }
      className="w-full max-w-[480px]"
    >
      <div className="mb-6 flex items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex items-center rounded-full transition-opacity duration-150 hover:opacity-90 motion-reduce:transition-none"
        >
          <SceleFlowLogo />
        </Link>

        {!authUser ? (
          <Link
            to="/"
            className="text-[13px] font-medium text-[var(--text-muted)] transition-colors duration-150 hover:text-[var(--text)] motion-reduce:transition-none"
          >
            Mode Demo
          </Link>
        ) : null}
      </div>

      {authQuery.isLoading ? (
        <section
          aria-label="Memeriksa sesi masuk"
          className="card-studio p-6 sm:p-7"
        >
          <h1 className="text-[22px] font-semibold tracking-[-0.03em] text-[var(--text)]">
            Memeriksa sesi
          </h1>
          <p className="mt-1.5 text-[13.5px] text-[var(--text-muted)]">
            Memastikan status akun UI.
          </p>
        </section>
      ) : authUser ? (
        <section
          aria-label="Status sesi masuk SceleFlow"
          className="card-studio p-6 sm:p-7"
        >
          <div className="flex items-center gap-3.5">
            <span
              aria-hidden="true"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--brand-aura)] text-[14px] font-bold tracking-tight text-[var(--brand-primary)] dark:text-[var(--brand-tertiary)]"
            >
              {authUser.initials}
            </span>
            <div className="min-w-0">
              <h1 className="text-[20px] font-semibold leading-snug tracking-[-0.025em] text-[var(--text)]">
                {authUser.fullName} (@{authUser.username})
              </h1>
              {authUser.npm || authUser.studyProgram || authUser.faculty ? (
                <p className="mt-0.5 tabular-nums text-[13px] text-[var(--text-muted)]">
                  {[
                    authUser.npm ? `NPM ${authUser.npm}` : null,
                    authUser.studyProgram ?? authUser.faculty,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              ) : null}
            </div>
          </div>

          {lmsQuery.isLoading ? (
            <p className="mt-4 text-[13.5px] text-[var(--text-muted)]">
              Memeriksa status SCELE...
            </p>
          ) : isSceleConnected ? (
            <div
              role="status"
              className="mt-4 inline-flex w-full items-center gap-2 rounded-2xl bg-[var(--success)]/10 px-4 py-3 text-[13px] font-medium text-[var(--success)]"
            >
              <CheckCircleIcon />
              <span>SSO UI &amp; Auto-Sync SCELE aktif</span>
            </div>
          ) : needsSceleActivation ? (
            <div className="mt-5">
              <SceleActivationCard
                defaultUsername={authUser.username}
                lockUsername
                compact
                onConnected={() => void navigate({ to: "/" })}
              />
            </div>
          ) : null}

          {errorMessage ? (
            <div
              role="alert"
              className="mt-4 rounded-2xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-4 py-3 text-[13px] text-[var(--danger)]"
            >
              {errorMessage}
            </div>
          ) : null}

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <Link
              to="/"
              className="inline-flex h-11 flex-1 items-center justify-center rounded-full bg-[var(--accent)] px-5 text-[13.5px] font-medium text-[var(--accent-fg)] shadow-[0_2px_10px_rgba(15,23,42,0.14)] transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:opacity-92 motion-reduce:transition-none"
            >
              Buka Dashboard
            </Link>
            <button
              type="button"
              disabled={logoutMutation.isPending}
              onClick={() => logoutMutation.mutate()}
              className="inline-flex h-11 cursor-pointer items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-5 text-[13.5px] font-medium text-[var(--text)] transition-colors duration-150 hover:bg-[var(--surface-muted)] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
            >
              {logoutMutation.isPending ? "Keluar..." : "Keluar"}
            </button>
          </div>
        </section>
      ) : (
        <section
          aria-label="Masuk dengan SSO UI"
          className="card-studio p-6 sm:p-7"
        >
          <h1 className="text-[24px] font-semibold tracking-[-0.03em] text-[var(--text)]">
            Masuk dengan SSO UI
          </h1>
          <p className="mt-1.5 text-[13.5px] text-[var(--text-muted)]">
            Satu langkah untuk masuk akun UI sekaligus menyinkronkan mata kuliah,
            tugas, dan nilai SCELE.
          </p>

          {errorMessage ? (
            <div
              role="alert"
              className="mt-4 rounded-2xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-4 py-3 text-[13px] text-[var(--danger)]"
            >
              {errorMessage}
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="login-username"
                className="block text-[13px] font-medium text-[var(--text)]"
              >
                Username SSO UI
              </label>
              <input
                id="login-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="contoh: nama.mahasiswa"
                className="h-11 w-full rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-3.5 text-[14px] text-[var(--text)] placeholder:text-[var(--text-muted)]/75 transition-[border-color] duration-150 focus:border-[var(--brand-primary)] focus:outline-none motion-reduce:transition-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="login-password"
                className="block text-[13px] font-medium text-[var(--text)]"
              >
                Password SSO UI
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password akun SSO UI"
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

            <button
              type="submit"
              disabled={loginMutation.isPending}
              className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-full bg-[var(--accent)] px-5 text-[13.5px] font-medium text-[var(--accent-fg)] shadow-[0_2px_10px_rgba(15,23,42,0.14)] transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:opacity-92 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
            >
              {loginMutation.isPending
                ? "Menghubungkan SSO UI & SCELE..."
                : "Masuk dengan SSO UI"}
            </button>

            <p className="text-[13px] text-[var(--text-muted)]">
              Password dipakai sekali untuk verifikasi SSO UI &amp; membuat token
              SCELE, lalu tidak disimpan.
            </p>
          </form>

          <div className="my-4 flex items-center gap-3">
            <div className="h-px flex-1 bg-[var(--border)]" />
            <span className="text-[13px] text-[var(--text-muted)]">atau</span>
            <div className="h-px flex-1 bg-[var(--border)]" />
          </div>

          <a
            href={api.auth.getSsoLoginUrl("/")}
            className="inline-flex h-11 w-full items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-5 text-[13.5px] font-medium text-[var(--text)] transition-[background-color,border-color] duration-150 hover:bg-[var(--surface-muted)] motion-reduce:transition-none"
          >
            Lanjutkan di Portal sso.ui.ac.id (CAS)
          </a>

          <p className="mt-2.5 text-[13px] text-[var(--text-muted)]">
            Otomatis menyambung ke SCELE jika akun kamu sudah pernah terhubung.
          </p>

          <div className="mt-5 border-t border-[var(--border)] pt-4">
            <button
              type="button"
              disabled={loginMutation.isPending || demoLoginMutation.isPending}
              onClick={() => {
                setErrorMessage(null);
                demoLoginMutation.mutate();
              }}
              className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-full border border-[var(--brand-primary)]/35 bg-[var(--brand-aura)]/45 px-5 text-[13.5px] font-semibold text-[var(--brand-primary)] transition-[background-color,border-color,opacity] duration-150 hover:bg-[var(--brand-aura)]/70 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none dark:text-[var(--brand-tertiary)]"
            >
              {demoLoginMutation.isPending
                ? "Menyiapkan akun demo..."
                : "Masuk Akun Demo (Ilkom Sem 1 · IP 3.73)"}
            </button>
            <p className="mt-2 text-center tabular-nums text-[13px] text-[var(--text-muted)]">
              <code className="font-semibold text-[var(--text)]">demo.ilkom</code>{" "}
              / <code className="font-semibold text-[var(--text)]">demo123</code>{" "}
              · 5 matkul + EPT selesai · 18 SKS · IP 3.73
            </p>
          </div>
        </section>
      )}
    </motion.div>
  );
}
