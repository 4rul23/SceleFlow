import { useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, useReducedMotion } from "motion/react";
import { type FormEvent, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

type ActivationTab = "password" | "token";

interface SceleActivationCardProps {
  defaultUsername?: string;
  lockUsername?: boolean;
  id?: string;
  compact?: boolean;
  onConnected?: () => void;
}

const DEFAULT_SCELE_URL = "https://scele.cs.ui.ac.id";
const SCELE_MANAGE_TOKEN_URL = "https://scele.cs.ui.ac.id/user/managetoken.php";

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

function ExternalLinkIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M6.5 3.5H3.5v9h9v-3" />
      <path d="M9.5 2.5h4v4" />
      <path d="M13.5 2.5L7 9" />
    </svg>
  );
}

export function SceleActivationCard({
  defaultUsername = "",
  lockUsername,
  id,
  compact = false,
  onConnected,
}: SceleActivationCardProps) {
  const queryClient = useQueryClient();
  const shouldReduceMotion = useReducedMotion();
  const isUsernameLocked = lockUsername ?? Boolean(defaultUsername);
  const showLockedIdentity = Boolean(isUsernameLocked && defaultUsername);

  const [activeTab, setActiveTab] = useState<ActivationTab>("password");
  const [username, setUsername] = useState(defaultUsername);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [token, setToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (defaultUsername && (isUsernameLocked || !username)) {
      setUsername(defaultUsername);
    }
  }, [defaultUsername, isUsernameLocked, username]);

  async function handleSuccess(syncMessage?: string) {
    setPassword("");
    setToken("");
    setErrorMessage(null);
    setSuccessMessage(
      syncMessage?.trim() || "Sinkronisasi SCELE berhasil diaktifkan."
    );
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["lms-status"] }),
      queryClient.invalidateQueries({ queryKey: ["courses"] }),
      queryClient.invalidateQueries({ queryKey: ["assignments"] }),
    ]);
    onConnected?.();
  }

  const passwordMutation = useMutation({
    mutationFn: api.lms.loginScele,
    onSuccess: async (data) => {
      await handleSuccess(data.sync?.message);
    },
    onError: (err) => {
      setSuccessMessage(null);
      setErrorMessage(
        err.message || "Gagal menghubungkan SCELE dengan username dan password."
      );
    },
  });

  const tokenMutation = useMutation({
    mutationFn: api.lms.connectSceleToken,
    onSuccess: async (data) => {
      await handleSuccess(data.sync?.message);
    },
    onError: (err) => {
      setSuccessMessage(null);
      setErrorMessage(
        err.message || "Gagal menghubungkan SCELE dengan token tersebut."
      );
    },
  });

  const isPending = passwordMutation.isPending || tokenMutation.isPending;

  function handleTabChange(tab: ActivationTab) {
    setActiveTab(tab);
    setErrorMessage(null);
    setSuccessMessage(null);
  }

  function handlePasswordSubmit(event: FormEvent) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const trimmedUsername = (
      showLockedIdentity ? defaultUsername : username
    ).trim();
    if (!trimmedUsername || !password) {
      setErrorMessage(
        showLockedIdentity
          ? "Masukkan password SSO UI terlebih dahulu."
          : "Masukkan username dan password SSO UI terlebih dahulu."
      );
      return;
    }

    passwordMutation.mutate({
      baseUrl: DEFAULT_SCELE_URL,
      username: trimmedUsername,
      password,
      autoSyncIntervalMinutes: 30,
    });
  }

  function handleTokenSubmit(event: FormEvent) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const trimmedToken = token.trim();
    if (!trimmedToken) {
      setErrorMessage("Tempel token Moodle mobile web service terlebih dahulu.");
      return;
    }

    tokenMutation.mutate({
      baseUrl: DEFAULT_SCELE_URL,
      token: trimmedToken,
      autoSyncIntervalMinutes: 30,
    });
  }

  const idPrefix = id ?? "scele-activation";

  return (
    <motion.section
      id={id}
      initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={
        shouldReduceMotion
          ? { duration: 0 }
          : { duration: 0.28, ease: [0.22, 1, 0.36, 1] }
      }
      aria-label="Aktifkan Sinkronisasi SCELE"
      className={cn(
        compact
          ? "rounded-2xl bg-[var(--surface-muted)]/45 p-4"
          : "card-studio border border-[var(--brand-primary)]/20 p-5 sm:p-6"
      )}
    >
      <div
        className={cn(
          "flex flex-col justify-between gap-3.5",
          compact ? "" : "lg:flex-row lg:items-start lg:gap-6"
        )}
      >
        <div className={cn("space-y-1", compact ? "" : "max-w-xl")}>
          <h2
            className={cn(
              "font-semibold tracking-[-0.02em] text-[var(--text)]",
              compact ? "text-[16px]" : "text-[18px] sm:text-[19px]"
            )}
          >
            Aktifkan Sinkronisasi SCELE
          </h2>
          <p
            className={cn(
              "text-[var(--text-muted)]",
              compact ? "text-[13px]" : "text-[13.5px]"
            )}
          >
            Konfirmasi password SSO UI sekali untuk mengaktifkan sinkronisasi
            otomatis SCELE.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Metode aktivasi sinkronisasi SCELE"
          className="relative inline-flex h-10 w-fit shrink-0 items-center rounded-full border border-[var(--border)] bg-[var(--bg)] p-1"
        >
          {(
            [
              { key: "password", label: "Password SSO UI" },
              { key: "token", label: "Token Manual" },
            ] as const
          ).map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleTabChange(tab.key)}
                className={cn(
                  "relative z-10 h-8 cursor-pointer rounded-full px-3.5 text-[13px] whitespace-nowrap transition-[color] duration-150 motion-reduce:transition-none",
                  isActive
                    ? "font-semibold text-[var(--text)]"
                    : "font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
                )}
              >
                {isActive ? (
                  <motion.span
                    layoutId="scele-activation-tab"
                    transition={
                      shouldReduceMotion
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 440, damping: 34 }
                    }
                    aria-hidden="true"
                    className="absolute inset-0 -z-10 rounded-full bg-[var(--surface)] shadow-[0_1px_3px_rgba(15,23,42,0.08)]"
                  />
                ) : null}
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="mt-4 rounded-2xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-4 py-3 text-[13px] text-[var(--danger)]"
        >
          {errorMessage}
        </div>
      ) : null}

      {successMessage ? (
        <div
          role="status"
          className="mt-4 rounded-2xl border border-[var(--success)]/35 bg-[var(--success)]/10 px-4 py-3 text-[13px] text-[var(--success)]"
        >
          {successMessage}
        </div>
      ) : null}

      {activeTab === "password" ? (
        <form
          onSubmit={handlePasswordSubmit}
          className={cn("mt-4", compact ? "space-y-3" : "space-y-3.5")}
        >
          {showLockedIdentity ? (
            <div className="space-y-3">
              <div className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg)] px-3.5 py-1.5 text-[13px] text-[var(--text-muted)]">
                <span>Akun SSO UI:</span>
                <span className="truncate font-semibold text-[var(--text)]">
                  @{defaultUsername}
                </span>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor={`${idPrefix}-password`}
                  className="block text-[13px] font-medium text-[var(--text)]"
                >
                  Password SSO UI
                </label>
                <div className="relative">
                  <input
                    id={`${idPrefix}-password`}
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password akun SSO UI"
                    className="h-10 w-full rounded-2xl border border-[var(--border)] bg-[var(--bg)] pr-10 pl-3.5 text-[13.5px] text-[var(--text)] placeholder:text-[var(--text-muted)]/75 transition-[border-color] duration-150 focus:border-[var(--brand-primary)] focus:outline-none motion-reduce:transition-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? "Sembunyikan password" : "Tampilkan password"
                    }
                    className="absolute top-1/2 right-2 inline-flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] transition-[background-color,color] duration-150 hover:bg-[var(--surface-muted)] hover:text-[var(--text)] motion-reduce:transition-none"
                  >
                    <EyeIcon open={showPassword} />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div
              className={cn(
                "grid gap-3",
                compact ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2"
              )}
            >
              <div className="space-y-1.5">
                <label
                  htmlFor={`${idPrefix}-username`}
                  className="block text-[13px] font-medium text-[var(--text)]"
                >
                  Username SSO UI
                </label>
                <input
                  id={`${idPrefix}-username`}
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="contoh: nama.mahasiswa"
                  className="h-10 w-full rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-3.5 text-[13.5px] text-[var(--text)] placeholder:text-[var(--text-muted)]/75 transition-[border-color] duration-150 focus:border-[var(--brand-primary)] focus:outline-none motion-reduce:transition-none"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor={`${idPrefix}-password`}
                  className="block text-[13px] font-medium text-[var(--text)]"
                >
                  Password SSO UI
                </label>
                <div className="relative">
                  <input
                    id={`${idPrefix}-password`}
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password akun SSO UI"
                    className="h-10 w-full rounded-2xl border border-[var(--border)] bg-[var(--bg)] pr-10 pl-3.5 text-[13.5px] text-[var(--text)] placeholder:text-[var(--text-muted)]/75 transition-[border-color] duration-150 focus:border-[var(--brand-primary)] focus:outline-none motion-reduce:transition-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? "Sembunyikan password" : "Tampilkan password"
                    }
                    className="absolute top-1/2 right-2 inline-flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] transition-[background-color,color] duration-150 hover:bg-[var(--surface-muted)] hover:text-[var(--text)] motion-reduce:transition-none"
                  >
                    <EyeIcon open={showPassword} />
                  </button>
                </div>
              </div>
            </div>
          )}

          <div
            className={cn(
              "flex flex-col gap-2.5",
              compact ? "" : "sm:flex-row sm:items-center sm:justify-between"
            )}
          >
            <p className="text-[13px] text-[var(--text-muted)]">
              Password dipakai sekali untuk membuat token SCELE dan tidak
              disimpan.
            </p>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--brand-primary)] px-5 text-[13px] font-medium text-white shadow-[0_2px_10px_rgba(37,99,235,0.22)] transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
            >
              {passwordMutation.isPending
                ? "Menyinkronkan..."
                : "Hubungkan SCELE"}
            </button>
          </div>
        </form>
      ) : (
        <form
          onSubmit={handleTokenSubmit}
          className={cn("mt-4", compact ? "space-y-3" : "space-y-3.5")}
        >
          <div className="space-y-1.5">
            <label
              htmlFor={`${idPrefix}-token`}
              className="block text-[13px] font-medium text-[var(--text)]"
            >
              Token Manual SCELE
            </label>
            <div className="relative">
              <input
                id={`${idPrefix}-token`}
                type={showToken ? "text" : "password"}
                autoComplete="off"
                spellCheck={false}
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Token 32 karakter dari SCELE"
                className="h-10 w-full rounded-2xl border border-[var(--border)] bg-[var(--bg)] pr-10 pl-3.5 text-[13.5px] text-[var(--text)] placeholder:text-[var(--text-muted)]/75 transition-[border-color] duration-150 focus:border-[var(--brand-primary)] focus:outline-none motion-reduce:transition-none"
              />
              <button
                type="button"
                onClick={() => setShowToken((prev) => !prev)}
                aria-label={
                  showToken ? "Sembunyikan token" : "Tampilkan token"
                }
                className="absolute top-1/2 right-2 inline-flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] transition-[background-color,color] duration-150 hover:bg-[var(--surface-muted)] hover:text-[var(--text)] motion-reduce:transition-none"
              >
                <EyeIcon open={showToken} />
              </button>
            </div>
          </div>

          <div
            className={cn(
              "flex flex-col gap-2.5",
              compact ? "" : "sm:flex-row sm:items-center sm:justify-between"
            )}
          >
            <p className="text-[13px] text-[var(--text-muted)]">
              Tempel Security key dari halaman token SCELE.{" "}
              <a
                href={SCELE_MANAGE_TOKEN_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[var(--brand-primary)] underline-offset-4 hover:underline"
              >
                <span>Buka halaman token</span>
                <ExternalLinkIcon />
              </a>
            </p>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--brand-primary)] px-5 text-[13px] font-medium text-white shadow-[0_2px_10px_rgba(37,99,235,0.22)] transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
            >
              {tokenMutation.isPending
                ? "Menghubungkan..."
                : "Hubungkan Token"}
            </button>
          </div>
        </form>
      )}
    </motion.section>
  );
}
