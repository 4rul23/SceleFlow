import type { Assignment } from "@ddp/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createRootRoute,
  Link,
  Outlet,
  useNavigate,
  useRouterState,
} from "@tanstack/react-router";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { SceleFlowLogo } from "@/components/brand/SceleFlowLogo";
import { PixelDitherBackdrop } from "@/components/dashboard/PixelDitherBackdrop";
import {
  DEMO_SEMESTER1_NOTIFICATIONS,
  DEMO_SEMESTER1_SEARCH_ENTRIES,
} from "@/data/demo-semester1";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

type NavRoute = "/" | "/all-time" | "/assignments" | "/gpa" | "/curriculum";

interface NavItem {
  to: NavRoute;
  label: string;
  icon: (className?: string) => ReactNode;
}

interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  time: string;
  to: NavRoute;
  tone: "primary" | "secondary" | "success" | "danger";
  read: boolean;
}

interface SearchEntry {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  to: NavRoute;
}

const NAV_PILL_SPRING = {
  type: "spring" as const,
  stiffness: 420,
  damping: 34,
};

const POPOVER_TRANSITION = {
  duration: 0.18,
  ease: [0.22, 1, 0.36, 1] as const,
};

const DUE_DATE_FORMATTER = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

function formatAssignmentNotification(
  task: Assignment,
  nowMs: number,
  read: boolean
): NotificationItem {
  const dueMs = task.dueAt ? Date.parse(task.dueAt) : Number.NaN;
  const hasValidDue = Number.isFinite(dueMs);

  let time = "Tanpa tenggat";
  let tone: NotificationItem["tone"] =
    task.status === "in_progress" ? "primary" : "secondary";

  if (hasValidDue) {
    const formatted = DUE_DATE_FORMATTER.format(new Date(dueMs));
    const diffMs = dueMs - nowMs;
    if (diffMs < 0) {
      time = `Terlewat · ${formatted}`;
      tone = "danger";
    } else if (diffMs <= 48 * 60 * 60 * 1000) {
      time = `Segera · ${formatted}`;
      tone = "danger";
    } else {
      time = `Tenggat ${formatted}`;
    }
  }

  return {
    id: `task-${task.id}`,
    title: task.title,
    detail: task.courseName,
    time,
    to: "/assignments",
    tone,
    read,
  };
}

const NAV_ITEMS: NavItem[] = [
  {
    to: "/",
    label: "Ringkasan",
    icon: (className) => (
      <svg
        viewBox="0 0 20 20"
        fill="none"
        aria-hidden="true"
        className={cn("h-[17px] w-[17px] shrink-0", className)}
      >
        <rect x="2.75" y="2.75" width="6" height="6" rx="1.6" fill="currentColor" />
        <rect x="11.25" y="2.75" width="6" height="6" rx="1.6" fill="currentColor" />
        <rect x="2.75" y="11.25" width="6" height="6" rx="1.6" fill="currentColor" />
        <rect x="11.25" y="11.25" width="6" height="6" rx="1.6" fill="currentColor" />
      </svg>
    ),
  },
  {
    to: "/all-time",
    label: "Statistik",
    icon: (className) => (
      <svg
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={cn("h-[17px] w-[17px] shrink-0", className)}
      >
        <path d="M3.5 15.5h13" />
        <path d="M5.5 12V9.5" />
        <path d="M10 12V6.5" />
        <path d="M14.5 12V4.5" />
        <circle cx="5.5" cy="9.5" r="1.1" fill="currentColor" stroke="none" />
        <circle cx="10" cy="6.5" r="1.1" fill="currentColor" stroke="none" />
        <circle cx="14.5" cy="4.5" r="1.1" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    to: "/assignments",
    label: "Tugas",
    icon: (className) => (
      <svg
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={cn("h-[17px] w-[17px] shrink-0", className)}
      >
        <rect x="4" y="3.5" width="12" height="13.5" rx="2.5" />
        <path d="M7.5 2.5h5" />
        <path d="M7.25 8.5l1.6 1.6 3.9-3.9" />
        <path d="M7.25 13h5.5" />
      </svg>
    ),
  },
  {
    to: "/gpa",
    label: "Nilai & IPK",
    icon: (className) => (
      <svg
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={cn("h-[17px] w-[17px] shrink-0", className)}
      >
        <path d="M3.5 14.5l4.25-4.5 3.25 2.75L16.5 6.5" />
        <path d="M12.75 6.5H16.5v3.75" />
      </svg>
    ),
  },
  {
    to: "/curriculum",
    label: "Kurikulum",
    icon: (className) => (
      <svg
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={cn("h-[17px] w-[17px] shrink-0", className)}
      >
        <path d="M6.25 10h2.25c1.5 0 2-4.5 3.75-4.5h1.5" />
        <path d="M6.25 10h2.25c1.5 0 2 4.5 3.75 4.5h1.5" />
        <circle cx="4.25" cy="10" r="2" />
        <circle cx="15.75" cy="5.5" r="2" />
        <circle cx="15.75" cy="14.5" r="2" />
      </svg>
    ),
  },
];

const CURRICULUM_SEARCH_ENTRY: SearchEntry = {
  id: "quick-curriculum",
  title: "Kurikulum Fasilkom (Ilkom & SI)",
  subtitle: "Cek prasyarat, matkul bisa disodok, dan rencana SKS",
  category: "Kurikulum",
  to: "/curriculum",
};

function ThemeIcon({ darkMode }: { darkMode: boolean }) {
  if (darkMode) {
    return (
      <svg
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="h-[18px] w-[18px]"
      >
        <circle cx="10" cy="10" r="3.5" />
        <path d="M10 2.5v1.75M10 15.75v1.75M4.7 4.7l1.25 1.25M14.05 14.05l1.25 1.25M2.5 10h1.75M15.75 10h1.75M4.7 15.3l1.25-1.25M14.05 5.95l1.25-1.25" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-[18px] w-[18px]"
    >
      <path d="M16.2 12.1A6.5 6.5 0 0 1 7.9 3.8a6.75 6.75 0 1 0 8.3 8.3z" />
    </svg>
  );
}

export const Route = createRootRoute({
  component: RootLayout,
});

const DATE_FORMATTER = new Intl.DateTimeFormat("id-ID", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
});

function LiveDateTime() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1_000);
    return () => window.clearInterval(id);
  }, []);

  const dateStr = DATE_FORMATTER.format(now);
  const timeStr = now.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  return (
    <div
      aria-label="Tanggal dan waktu saat ini"
      className="hidden h-[42px] items-center gap-2 rounded-full bg-[var(--surface)] px-3 shadow-[0_1px_2px_rgba(17,18,22,0.04)] min-[1360px]:inline-flex"
    >
      <svg
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
      >
        <circle cx="10" cy="10" r="7.5" />
        <path d="M10 6v4l2.5 1.5" />
      </svg>
      <span className="hidden whitespace-nowrap text-[13px] font-medium text-[var(--text-muted)] min-[1440px]:inline">
        {dateStr}
      </span>
      <span className="tabular-nums whitespace-nowrap text-[13px] font-semibold text-[var(--text)]">
        {timeStr}
      </span>
    </div>
  );
}

function mapSsoErrorMessage(code: string): string {
  if (code === "missing_ticket") {
    return "Login SSO UI dibatalkan atau tiket CAS tidak ditemukan.";
  }
  if (code === "cas_unreachable") {
    return "Server CAS sso.ui.ac.id sedang tidak dapat dijangkau dari backend.";
  }
  if (code === "validation_failed") {
    return "Validasi tiket SSO UI gagal. Silakan coba masuk kembali.";
  }
  return "Autentikasi SSO UI tidak berhasil diselesaikan.";
}

function RootLayout() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem("ddp-theme") === "dark";
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [ssoErrorMsg, setSsoErrorMsg] = useState<string | null>(null);
  const [readNotificationIds, setReadNotificationIds] = useState<
    Record<string, true>
  >({});

  const searchWrapRef = useRef<HTMLDivElement>(null);
  const notifWrapRef = useRef<HTMLDivElement>(null);
  const profileWrapRef = useRef<HTMLDivElement>(null);

  const authQuery = useQuery({
    queryKey: ["auth-me"],
    queryFn: api.auth.me,
    retry: false,
    staleTime: 60_000,
  });

  const logoutMutation = useMutation({
    mutationFn: api.auth.logout,
    onSuccess: async () => {
      setProfileOpen(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["auth-me"] }),
        queryClient.invalidateQueries({ queryKey: ["courses"] }),
        queryClient.invalidateQueries({ queryKey: ["assignments"] }),
        queryClient.invalidateQueries({ queryKey: ["lms-status"] }),
      ]);
    },
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    const errorCode = url.searchParams.get("sso_error");
    if (errorCode) {
      setSsoErrorMsg(mapSsoErrorMessage(errorCode));
      url.searchParams.delete("sso_error");
      window.history.replaceState({}, "", url.pathname + url.search + url.hash);
    }
  }, []);

  const authUser = authQuery.data?.authenticated ? authQuery.data.user : null;

  const liveSearchEnabled =
    Boolean(authUser) ||
    searchOpen ||
    (mobileMenuOpen && searchQuery.trim().length > 0) ||
    pathname !== "/";

  const coursesQuery = useQuery({
    queryKey: ["courses"],
    queryFn: api.courses.list,
    enabled: liveSearchEnabled,
    retry: false,
    staleTime: 60_000,
  });

  const assignmentsQuery = useQuery({
    queryKey: ["assignments"],
    queryFn: () => api.assignments.list(),
    enabled: liveSearchEnabled,
    retry: false,
    staleTime: 60_000,
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add("dark");
      window.localStorage.setItem("ddp-theme", "dark");
    } else {
      root.classList.remove("dark");
      window.localStorage.setItem("ddp-theme", "light");
    }
  }, [darkMode]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setNotificationsOpen(false);
        setProfileOpen(false);
        setSearchOpen(false);
        setMobileMenuOpen(false);
      }
    }

    function handlePointerDown(event: MouseEvent) {
      const target = event.target as Node;
      if (searchWrapRef.current && !searchWrapRef.current.contains(target)) {
        setSearchOpen(false);
      }
      if (notifWrapRef.current && !notifWrapRef.current.contains(target)) {
        setNotificationsOpen(false);
      }
      if (profileWrapRef.current && !profileWrapRef.current.contains(target)) {
        setProfileOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handlePointerDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, []);

  const notifications = useMemo<NotificationItem[]>(() => {
    if (!authUser) {
      return DEMO_SEMESTER1_NOTIFICATIONS.map((item) => ({
        ...item,
        read: Boolean(readNotificationIds[item.id]),
      }));
    }

    const activeTasks = (assignmentsQuery.data?.assignments ?? []).filter(
      (task) => task.status !== "done"
    );

    const sortedTasks = [...activeTasks].sort((a, b) => {
      const aDue = a.dueAt ? Date.parse(a.dueAt) : Number.POSITIVE_INFINITY;
      const bDue = b.dueAt ? Date.parse(b.dueAt) : Number.POSITIVE_INFINITY;
      const aTime = Number.isFinite(aDue) ? aDue : Number.POSITIVE_INFINITY;
      const bTime = Number.isFinite(bDue) ? bDue : Number.POSITIVE_INFINITY;
      return aTime - bTime;
    });

    const nowMs = Date.now();
    return sortedTasks.slice(0, 6).map((task) => {
      const id = `task-${task.id}`;
      return formatAssignmentNotification(
        task,
        nowMs,
        Boolean(readNotificationIds[id])
      );
    });
  }, [authUser, assignmentsQuery.data?.assignments, readNotificationIds]);

  const searchEntries = useMemo<SearchEntry[]>(() => {
    const liveEntries: SearchEntry[] = [];

    for (const course of coursesQuery.data?.courses ?? []) {
      liveEntries.push({
        id: `course-${course.id}`,
        title: course.code ? `${course.name} (${course.code})` : course.name,
        subtitle: `Sem ${course.semester} · ${course.credits} SKS`,
        category: "Matkul",
        to: "/gpa",
      });
    }

    for (const task of assignmentsQuery.data?.assignments ?? []) {
      liveEntries.push({
        id: `task-${task.id}`,
        title: task.title,
        subtitle: task.courseName,
        category: "Tugas",
        to: "/assignments",
      });
    }

    const base: ReadonlyArray<SearchEntry> = authUser
      ? [...liveEntries, CURRICULUM_SEARCH_ENTRY]
      : liveEntries.length > 0
        ? [...liveEntries, CURRICULUM_SEARCH_ENTRY]
        : [...DEMO_SEMESTER1_SEARCH_ENTRIES, CURRICULUM_SEARCH_ENTRY];

    const trimmed = searchQuery.trim().toLowerCase();
    if (!trimmed) {
      return base.slice(0, 5);
    }

    return base
      .filter(
        (entry) =>
          entry.title.toLowerCase().includes(trimmed) ||
          entry.subtitle.toLowerCase().includes(trimmed) ||
          entry.category.toLowerCase().includes(trimmed)
      )
      .slice(0, 6);
  }, [
    assignmentsQuery.data?.assignments,
    authUser,
    coursesQuery.data?.courses,
    searchQuery,
  ]);

  const unreadCount = notifications.filter((item) => !item.read).length;

  function isRouteActive(to: NavRoute) {
    return to === "/" ? pathname === "/" : pathname.startsWith(to);
  }

  function handleSearchChange(value: string) {
    setSearchQuery(value);
    setSearchOpen(true);
    window.dispatchEvent(
      new CustomEvent("sceleflow:search", { detail: value })
    );
  }

  function handleSearchSubmit(event: React.FormEvent) {
    event.preventDefault();
    const first = searchEntries[0];
    if (first) {
      setSearchOpen(false);
      void navigate({ to: first.to });
    } else if (searchQuery.trim()) {
      setSearchOpen(false);
      void navigate({ to: "/assignments" });
    }
  }

  function markAllRead() {
    setReadNotificationIds((prev) => {
      const next = { ...prev };
      for (const item of notifications) {
        next[item.id] = true;
      }
      return next;
    });
  }

  function handleNotificationSelect(item: NotificationItem) {
    setReadNotificationIds((prev) => ({ ...prev, [item.id]: true }));
    setNotificationsOpen(false);
    void navigate({ to: item.to });
  }

  const isLoginRoute = pathname === "/login";

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <PixelDitherBackdrop />

        {isLoginRoute ? (
          <main className="relative z-10 mx-auto flex min-h-screen w-full max-w-[1440px] flex-col items-center justify-center px-4 py-8 sm:px-6">
            {ssoErrorMsg ? (
              <div
                role="alert"
                className="card-studio mb-4 flex w-full max-w-[440px] flex-wrap items-center justify-between gap-3 border border-[var(--danger)]/35 px-4 py-3 text-[13px] text-[var(--danger)]"
              >
                <span>{ssoErrorMsg}</span>
                <button
                  type="button"
                  onClick={() => setSsoErrorMsg(null)}
                  className="cursor-pointer rounded-full px-3 py-1 text-[13px] font-medium text-[var(--text)] hover:bg-[var(--surface-muted)]"
                >
                  Tutup
                </button>
              </div>
            ) : null}
            <Outlet />
          </main>
        ) : (
          <>
            <header className="relative z-20 mx-auto w-full max-w-[1440px] px-4 pt-4 pb-2 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-2 sm:gap-3">
            <div className="flex shrink-0 items-center gap-2 xl:gap-3.5 min-[1440px]:gap-5">
              <Link
                to="/"
                className="inline-flex shrink-0 items-center rounded-full pr-0.5 transition-opacity duration-200 hover:opacity-90 sm:pr-1"
              >
                <SceleFlowLogo className="gap-2 sm:gap-2.5 [&>span]:text-[18.5px] sm:[&>span]:text-[21px] lg:[&>span]:hidden min-[1180px]:[&>span]:inline" />
              </Link>

              <nav
                aria-label="Navigasi utama"
                className="hidden items-center gap-1 xl:gap-1.5 lg:flex"
              >
                {NAV_ITEMS.map((item) => {
                  const active = isRouteActive(item.to);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      className={cn(
                        "relative inline-flex h-[42px] shrink-0 items-center gap-1 xl:gap-1.5 whitespace-nowrap rounded-full bg-[var(--surface)] px-2.5 xl:px-3 min-[1440px]:px-3.5 text-[12.5px] xl:text-[13px] transition-[color,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
                        active
                          ? "font-semibold text-[var(--accent-fg)]"
                          : "font-medium text-[var(--text-muted)] shadow-[0_1px_2px_rgba(17,18,22,0.04)] hover:text-[var(--text)] hover:shadow-[0_4px_12px_rgba(17,18,22,0.06)]"
                      )}
                    >
                      {active ? (
                        <motion.span
                          layoutId="top-nav-pill"
                          aria-hidden="true"
                          transition={NAV_PILL_SPRING}
                          className="absolute inset-0 rounded-full bg-[var(--accent)] shadow-[0_6px_16px_rgba(17,18,22,0.14)]"
                        />
                      ) : null}
                      <span className="relative z-10 inline-flex items-center gap-1 xl:gap-1.5">
                        {item.icon(
                          active
                            ? "text-[var(--accent-fg)]"
                            : "text-[var(--text-muted)]"
                        )}
                        <span>{item.label}</span>
                      </span>
                    </Link>
                  );
                })}
              </nav>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <div ref={searchWrapRef} className="relative hidden sm:block">
                <form
                  onSubmit={handleSearchSubmit}
                  role="search"
                  className="flex h-[42px] w-32 xl:w-40 min-[1440px]:w-48 shrink items-center gap-2 rounded-full border border-transparent bg-[var(--surface)] px-3 xl:px-3.5 shadow-[0_1px_2px_rgba(17,18,22,0.04)] transition-[border-color,box-shadow] duration-200 focus-within:border-[var(--brand-primary)]"
                >
                  <svg
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
                  >
                    <circle cx="9" cy="9" r="5.5" />
                    <path d="M13.2 13.2L17 17" />
                  </svg>
                  <input
                    type="search"
                    value={searchQuery}
                    onFocus={() => setSearchOpen(true)}
                    onChange={(e) => handleSearchChange(e.target.value)}
                    placeholder="Cari..."
                    aria-label="Cari matkul atau tugas"
                    className="w-full min-w-0 bg-transparent text-[13.5px] text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none"
                  />
                  {searchQuery ? (
                    <button
                      type="button"
                      onClick={() => {
                        handleSearchChange("");
                        setSearchOpen(false);
                      }}
                      aria-label="Hapus pencarian"
                      className="inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] transition-colors duration-150 hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
                    >
                      <svg
                        viewBox="0 0 16 16"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.75"
                        strokeLinecap="round"
                        aria-hidden="true"
                        className="h-3.5 w-3.5"
                      >
                        <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" />
                      </svg>
                    </button>
                  ) : null}
                </form>

                <AnimatePresence>
                  {searchOpen ? (
                    <motion.div
                      key="search-popover"
                      initial={{ opacity: 0, y: -6, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -6, scale: 0.97 }}
                      transition={POPOVER_TRANSITION}
                      role="region"
                      aria-label="Hasil pencarian cepat"
                      className="card-studio absolute right-0 z-50 mt-2 w-80 origin-top-right border border-[var(--border)] p-2"
                    >
                      <div className="px-3 py-1.5 text-[13px] font-semibold text-[var(--text-muted)]">
                        {searchQuery.trim() ? "Hasil" : "Akses cepat"}
                      </div>
                      {searchEntries.length === 0 ? (
                        <p className="px-3 py-3 text-[13px] text-[var(--text-muted)]">
                          {searchQuery.trim()
                            ? `Tidak ada hasil untuk "${searchQuery}".`
                            : "Belum ada data."}
                        </p>
                      ) : (
                        <ul className="space-y-1">
                          {searchEntries.map((entry) => (
                            <li key={entry.id}>
                              <button
                                type="button"
                                onClick={() => {
                                  setSearchOpen(false);
                                  void navigate({ to: entry.to });
                                }}
                                className="flex w-full cursor-pointer items-start justify-between gap-3 rounded-2xl px-3 py-2 text-left transition-colors duration-150 hover:bg-[var(--surface-muted)]"
                              >
                                <div className="min-w-0">
                                  <div className="truncate text-[13.5px] font-medium text-[var(--text)]">
                                    {entry.title}
                                  </div>
                                  <div className="truncate tabular-nums text-[13px] text-[var(--text-muted)]">
                                    {entry.subtitle}
                                  </div>
                                </div>
                                <span className="shrink-0 rounded-full bg-[var(--surface-muted)] px-2.5 py-0.5 text-[13px] font-medium text-[var(--text-muted)]">
                                  {entry.category}
                                </span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>

              <LiveDateTime />

              <div ref={notifWrapRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotificationsOpen((prev) => !prev);
                    setProfileOpen(false);
                    setSearchOpen(false);
                  }}
                  aria-expanded={notificationsOpen}
                  aria-haspopup="dialog"
                  aria-label="Notifikasi tugas dan SCELE"
                  className="relative inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--surface)] text-[var(--text)] shadow-[0_1px_2px_rgba(17,18,22,0.04)] transition-[background-color,color,box-shadow] duration-200 hover:shadow-[0_4px_12px_rgba(17,18,22,0.08)] sm:h-[42px] sm:w-[42px]"
                >
                  <svg
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    className="h-[17px] w-[17px] sm:h-[18px] sm:w-[18px]"
                  >
                    <path d="M15 7.5a5 5 0 0 0-10 0c0 4.5-1.75 6-1.75 6h13.5S15 12 15 7.5z" />
                    <path d="M8.5 16.5a1.65 1.65 0 0 0 3 0" />
                  </svg>
                  {unreadCount > 0 ? (
                    <span
                      aria-hidden="true"
                      className="absolute top-2 right-2 h-2 w-2 rounded-full bg-[var(--brand-secondary)] ring-2 ring-[var(--surface)] sm:top-2.5 sm:right-2.5"
                    />
                  ) : null}
                </button>

                <AnimatePresence>
                  {notificationsOpen ? (
                    <motion.div
                      key="notifications-popover"
                      initial={{ opacity: 0, y: -6, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -6, scale: 0.97 }}
                      transition={POPOVER_TRANSITION}
                      role="dialog"
                      aria-label="Notifikasi tugas dan SCELE"
                      className="card-studio absolute right-0 z-50 mt-2 w-80 origin-top-right border border-[var(--border)] p-3 sm:w-96"
                    >
                      <div className="flex items-center justify-between gap-2 px-1 pb-2">
                        <div className="text-[14px] font-semibold text-[var(--text)]">
                          {authUser ? "Pengingat Tugas" : "Notifikasi Demo"}
                        </div>
                        <button
                          type="button"
                          onClick={markAllRead}
                          disabled={unreadCount === 0}
                          className="cursor-pointer rounded-full px-2.5 py-1 text-[13px] font-medium text-[var(--brand-primary)] transition-colors duration-150 hover:bg-[var(--surface-muted)] disabled:cursor-default disabled:opacity-50"
                        >
                          Tandai dibaca
                        </button>
                      </div>

                      {authUser && assignmentsQuery.isLoading ? (
                        <p className="px-2 py-4 text-[13px] text-[var(--text-muted)]">
                          Memuat...
                        </p>
                      ) : notifications.length === 0 ? (
                        <div className="rounded-2xl bg-[var(--surface-muted)]/60 px-3 py-3 text-[13px] text-[var(--text-muted)]">
                          <p className="font-medium text-[var(--text)]">
                            Semua tugas selesai
                          </p>
                          <Link
                            to="/assignments"
                            onClick={() => setNotificationsOpen(false)}
                            className="mt-1.5 inline-flex font-medium text-[var(--brand-primary)] hover:underline"
                          >
                            Lihat tugas
                          </Link>
                        </div>
                      ) : (
                        <ul className="space-y-1.5">
                          {notifications.map((item) => (
                            <li key={item.id}>
                              <button
                                type="button"
                                onClick={() => handleNotificationSelect(item)}
                                className={cn(
                                  "flex w-full cursor-pointer items-start gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors duration-150 hover:bg-[var(--surface-muted)]",
                                  !item.read && "bg-[var(--surface-muted)]/60"
                                )}
                              >
                                <span
                                  aria-hidden="true"
                                  className={cn(
                                    "mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full",
                                    item.tone === "success" &&
                                      "bg-[var(--success)]",
                                    item.tone === "danger" &&
                                      "bg-[var(--danger)]",
                                    item.tone === "secondary" &&
                                      "bg-[var(--brand-secondary)]",
                                    item.tone === "primary" &&
                                      "bg-[var(--brand-primary)]"
                                  )}
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="text-[13.5px] font-semibold text-[var(--text)]">
                                    {item.title}
                                  </div>
                                  <div className="mt-0.5 text-[13px] text-[var(--text-muted)]">
                                    {item.detail}
                                  </div>
                                  <div className="mt-1 tabular-nums text-[13px] text-[var(--text-muted)]">
                                    {item.time}
                                  </div>
                                </div>
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}

                      {!authUser ? (
                        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[var(--border)] px-1 pt-2.5 text-[13px]">
                          <span className="text-[var(--text-muted)]">
                            Masuk untuk pengingat asli
                          </span>
                          <Link
                            to="/login"
                            onClick={() => setNotificationsOpen(false)}
                            className="shrink-0 font-semibold text-[var(--brand-primary)] hover:underline"
                          >
                            Masuk
                          </Link>
                        </div>
                      ) : null}
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>

              <button
                type="button"
                onClick={() => setDarkMode((prev) => !prev)}
                aria-label={
                  darkMode ? "Aktifkan tema terang" : "Aktifkan tema gelap"
                }
                title={darkMode ? "Tema Terang" : "Tema Gelap"}
                className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--surface)] text-[var(--text)] shadow-[0_1px_2px_rgba(17,18,22,0.04)] transition-[background-color,color,box-shadow] duration-200 hover:shadow-[0_4px_12px_rgba(17,18,22,0.08)] sm:h-[42px] sm:w-[42px]"
              >
                <ThemeIcon darkMode={darkMode} />
              </button>

              {authUser ? (
                <div ref={profileWrapRef} className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen((prev) => !prev);
                      setNotificationsOpen(false);
                      setSearchOpen(false);
                    }}
                    aria-expanded={profileOpen}
                    aria-haspopup="dialog"
                    aria-label={`Profil ${authUser.fullName}`}
                    className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--brand-aura)] text-[13px] font-bold tracking-tight text-[var(--brand-primary)] ring-2 ring-[var(--surface)] shadow-[0_1px_2px_rgba(15,23,42,0.06)] transition-[box-shadow,transform] duration-200 hover:shadow-[0_4px_12px_rgba(37,99,235,0.22)] dark:text-[var(--brand-tertiary)] sm:h-[42px] sm:w-[42px] sm:text-[13.5px]"
                  >
                    {authUser.initials}
                  </button>

                  <AnimatePresence>
                    {profileOpen ? (
                      <motion.div
                        key="profile-popover"
                        initial={{ opacity: 0, y: -6, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.97 }}
                        transition={POPOVER_TRANSITION}
                        role="dialog"
                        aria-label="Profil mahasiswa"
                        className="card-studio absolute right-0 z-50 mt-2 w-72 origin-top-right border border-[var(--border)] p-3"
                      >
                        <div className="px-2 py-1.5">
                          <div className="text-[14px] font-semibold text-[var(--text)]">
                            {authUser.fullName}
                          </div>
                          <div className="mt-0.5 tabular-nums text-[13px] text-[var(--text-muted)]">
                            @{authUser.username}
                            {authUser.npm ? ` · ${authUser.npm}` : ""}
                          </div>
                          {authUser.studyProgram || authUser.faculty ? (
                            <div className="mt-0.5 text-[13px] text-[var(--text-muted)]">
                              {authUser.studyProgram ?? authUser.faculty}
                            </div>
                          ) : null}
                        </div>
                        <div className="my-2 h-px bg-[var(--border)]" />
                        <div className="space-y-1">
                          <Link
                            to="/all-time"
                            onClick={() => setProfileOpen(false)}
                            className="flex items-center justify-between rounded-2xl px-3 py-2 text-[13.5px] font-medium text-[var(--text)] transition-colors duration-150 hover:bg-[var(--surface-muted)]"
                          >
                            <span>Statistik</span>
                            <svg
                              viewBox="0 0 16 16"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.75"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                              className="h-3.5 w-3.5 text-[var(--text-muted)]"
                            >
                              <path d="M5 11L11 5M6 5h5v5" />
                            </svg>
                          </Link>
                          <Link
                            to="/gpa"
                            onClick={() => setProfileOpen(false)}
                            className="flex items-center justify-between rounded-2xl px-3 py-2 text-[13.5px] font-medium text-[var(--text)] transition-colors duration-150 hover:bg-[var(--surface-muted)]"
                          >
                            <span>Nilai &amp; IPK</span>
                            <svg
                              viewBox="0 0 16 16"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.75"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                              className="h-3.5 w-3.5 text-[var(--text-muted)]"
                            >
                              <path d="M5 11L11 5M6 5h5v5" />
                            </svg>
                          </Link>
                          <Link
                            to="/curriculum"
                            onClick={() => setProfileOpen(false)}
                            className="flex items-center justify-between rounded-2xl px-3 py-2 text-[13.5px] font-medium text-[var(--text)] transition-colors duration-150 hover:bg-[var(--surface-muted)]"
                          >
                            <span>Kurikulum</span>
                            <svg
                              viewBox="0 0 16 16"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.75"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                              className="h-3.5 w-3.5 text-[var(--text-muted)]"
                            >
                              <path d="M5 11L11 5M6 5h5v5" />
                            </svg>
                          </Link>
                        </div>
                        <div className="my-2 h-px bg-[var(--border)]" />
                        <button
                          type="button"
                          disabled={logoutMutation.isPending}
                          onClick={() => logoutMutation.mutate()}
                          className="flex w-full cursor-pointer items-center justify-center rounded-full border border-[var(--danger)]/35 bg-[var(--surface)] px-3 py-2 text-[13px] font-medium text-[var(--danger)] transition-colors duration-150 hover:bg-[var(--danger)]/10 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {logoutMutation.isPending ? "Keluar..." : "Keluar"}
                        </button>
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>
              ) : (
                <Link
                  to="/login"
                  className="inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-full bg-[var(--accent)] px-3 text-[13px] font-semibold text-[var(--accent-fg)] shadow-[0_1px_2px_rgba(15,23,42,0.08)] transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:opacity-92 sm:h-[42px] sm:px-4 sm:text-[13.5px]"
                >
                  Masuk
                </Link>
              )}

              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-expanded={mobileMenuOpen}
                aria-controls="mobile-nav"
                aria-label={mobileMenuOpen ? "Tutup menu" : "Buka menu"}
                className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--surface)] text-[var(--text)] shadow-[0_1px_2px_rgba(17,18,22,0.04)] transition-[background-color,box-shadow] duration-200 hover:shadow-[0_4px_12px_rgba(17,18,22,0.08)] sm:h-[42px] sm:w-[42px] lg:hidden"
              >
                {mobileMenuOpen ? (
                  <svg
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    aria-hidden="true"
                    className="h-5 w-5"
                  >
                    <path d="M5 5l10 10M15 5L5 15" />
                  </svg>
                ) : (
                  <svg
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    aria-hidden="true"
                    className="h-5 w-5"
                  >
                    <path d="M3.5 6h13M3.5 10h13M3.5 14h13" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          <AnimatePresence>
            {mobileMenuOpen ? (
              <motion.nav
                key="mobile-nav"
                id="mobile-nav"
                aria-label="Navigasi seluler"
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={POPOVER_TRANSITION}
                className="card-studio mt-3 border border-[var(--border)] p-3 lg:hidden"
              >
                <form
                  onSubmit={(event) => {
                    handleSearchSubmit(event);
                    setMobileMenuOpen(false);
                  }}
                  role="search"
                  className="mb-3 flex h-[42px] items-center gap-2 rounded-full bg-[var(--surface-muted)] px-3.5 sm:hidden"
                >
                  <svg
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
                  >
                    <circle cx="9" cy="9" r="5.5" />
                    <path d="M13.2 13.2L17 17" />
                  </svg>
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => handleSearchChange(e.target.value)}
                    placeholder="Cari..."
                    aria-label="Cari matkul atau tugas"
                    className="w-full bg-transparent text-[13.5px] text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none"
                  />
                </form>

                <div className="grid gap-1.5 sm:grid-cols-2">
                  {NAV_ITEMS.map((item) => {
                    const active = isRouteActive(item.to);
                    return (
                      <Link
                        key={item.to}
                        to={item.to}
                        onClick={() => setMobileMenuOpen(false)}
                        className={cn(
                          "inline-flex h-[44px] items-center gap-2.5 rounded-full px-4 text-[14px] transition-[background-color,color] duration-200",
                          active
                            ? "bg-[var(--accent)] font-semibold text-[var(--accent-fg)]"
                            : "bg-[var(--surface-muted)] font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
                        )}
                      >
                        {item.icon(
                          active
                            ? "text-[var(--accent-fg)]"
                            : "text-[var(--text-muted)]"
                        )}
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </motion.nav>
            ) : null}
          </AnimatePresence>
        </header>

        <div className="relative z-10 mx-auto flex w-full max-w-[1440px] items-start gap-5 px-4 pt-3 pb-10 sm:px-6 lg:px-8">
          <aside
            aria-label="Rail navigasi"
            className="sticky top-6 hidden min-h-[calc(100vh-120px)] max-h-[760px] w-11 shrink-0 flex-col justify-between lg:flex"
          >
            <nav aria-label="Navigasi ikon" className="flex flex-col gap-2.5">
              {NAV_ITEMS.map((item) => {
                const active = isRouteActive(item.to);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    aria-label={item.label}
                    title={item.label}
                    className={cn(
                      "relative inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--surface)] transition-[color,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
                      active
                        ? "text-[var(--accent-fg)]"
                        : "text-[var(--text-muted)] shadow-[0_1px_2px_rgba(17,18,22,0.04),0_4px_12px_rgba(17,18,22,0.03)] hover:text-[var(--text)] hover:shadow-[0_6px_16px_rgba(17,18,22,0.08)]"
                    )}
                  >
                    {active ? (
                      <motion.span
                        layoutId="left-rail-pill"
                        aria-hidden="true"
                        transition={NAV_PILL_SPRING}
                        className="absolute inset-0 rounded-full bg-[var(--accent)] shadow-[0_6px_16px_rgba(17,18,22,0.16)]"
                      />
                    ) : null}
                    <span className="relative z-10 inline-flex items-center justify-center">
                      {item.icon(
                        active
                          ? "text-[var(--accent-fg)]"
                          : "text-[var(--text-muted)]"
                      )}
                    </span>
                  </Link>
                );
              })}
            </nav>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => setDarkMode((prev) => !prev)}
                aria-label={
                  darkMode ? "Aktifkan tema terang" : "Aktifkan tema gelap"
                }
                title={darkMode ? "Tema Terang" : "Tema Gelap"}
                className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-[var(--surface)] text-[var(--text-muted)] shadow-[0_1px_2px_rgba(17,18,22,0.04),0_4px_12px_rgba(17,18,22,0.03)] transition-[background-color,color,box-shadow] duration-200 hover:text-[var(--text)] hover:shadow-[0_6px_16px_rgba(17,18,22,0.08)]"
              >
                <ThemeIcon darkMode={darkMode} />
              </button>
            </div>
          </aside>

          <main className="mx-auto min-w-0 max-w-[1380px] flex-1">
            {ssoErrorMsg ? (
              <div
                role="alert"
                className="card-studio mb-4 flex flex-wrap items-center justify-between gap-3 border border-[var(--danger)]/35 px-4 py-3 text-[13px] text-[var(--danger)]"
              >
                <span>{ssoErrorMsg}</span>
                <button
                  type="button"
                  onClick={() => setSsoErrorMsg(null)}
                  className="cursor-pointer rounded-full px-3 py-1 text-[13px] font-medium text-[var(--text)] hover:bg-[var(--surface-muted)]"
                >
                  Tutup
                </button>
              </div>
            ) : null}
            <Outlet />
          </main>
        </div>
          </>
        )}
      </div>
    </MotionConfig>
  );
}
