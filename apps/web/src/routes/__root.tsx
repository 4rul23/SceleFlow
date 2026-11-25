import { useQuery } from "@tanstack/react-query";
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
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

type NavRoute = "/" | "/all-time" | "/assignments" | "/gpa" | "/lms";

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
  tone: "primary" | "secondary" | "success";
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

const PREVIEW_NOTIFICATIONS: NotificationItem[] = [
  {
    id: "notif-tp3",
    title: "CSGE601020 · TP 3 dinilai 94/100",
    detail: "Dasar-Dasar Pemrograman 2 · Nilai akhir diperbarui",
    time: "12 menit lalu",
    to: "/gpa",
    tone: "success",
    read: false,
  },
  {
    id: "notif-lab6",
    title: "Tenggat < 48 jam: Lab 6 Tree & Heap",
    detail: "Struktur Data & Algoritma · Kumpulkan di SCELE",
    time: "2 jam lalu",
    to: "/assignments",
    tone: "secondary",
    read: false,
  },
  {
    id: "notif-sync",
    title: "Sinkronisasi SCELE siap dijalankan",
    detail: "Periksa status adapter mata kuliah & tugas lokal",
    time: "Hari ini",
    to: "/lms",
    tone: "primary",
    read: false,
  },
];

const PREVIEW_SEARCH_ENTRIES: SearchEntry[] = [
  {
    id: "preview-ddp2",
    title: "Dasar-Dasar Pemrograman 2 (CSGE601020)",
    subtitle: "Skor rata-rata 92 · 4 SKS",
    category: "Matkul",
    to: "/gpa",
  },
  {
    id: "preview-sda",
    title: "Struktur Data & Algoritma (CSGE602040)",
    subtitle: "Lab 6 Tree & Heap · Tenggat < 48 jam",
    category: "Tugas",
    to: "/assignments",
  },
  {
    id: "preview-basdat",
    title: "Basis Data (CSGE602070)",
    subtitle: "Skor rata-rata 81 · 4 SKS",
    category: "Matkul",
    to: "/gpa",
  },
  {
    id: "preview-scele",
    title: "Integrasi SCELE Fasilkom UI",
    subtitle: "Kelola status adapter & sinkronisasi LMS",
    category: "LMS",
    to: "/lms",
  },
];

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
    label: "All-Time",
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
    to: "/lms",
    label: "Integrasi LMS",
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
        <path d="M10 3L3.5 6.5 10 10l6.5-3.5L10 3z" />
        <path d="M3.5 10L10 13.5 16.5 10" />
        <path d="M3.5 13.5L10 17l6.5-3.5" />
      </svg>
    ),
  },
];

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

function RootLayout() {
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
  const [notifications, setNotifications] = useState<NotificationItem[]>(
    PREVIEW_NOTIFICATIONS
  );

  const searchWrapRef = useRef<HTMLDivElement>(null);
  const notifWrapRef = useRef<HTMLDivElement>(null);
  const profileWrapRef = useRef<HTMLDivElement>(null);

  const liveSearchEnabled =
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

  const searchEntries = useMemo<SearchEntry[]>(() => {
    const liveEntries: SearchEntry[] = [];

    for (const course of coursesQuery.data?.courses ?? []) {
      liveEntries.push({
        id: `course-${course.id}`,
        title: course.code ? `${course.name} (${course.code})` : course.name,
        subtitle: `Semester ${course.semester} · ${course.credits} SKS`,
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

    const base =
      liveEntries.length > 0
        ? liveEntries
        : PREVIEW_SEARCH_ENTRIES;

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
  }, [assignmentsQuery.data?.assignments, coursesQuery.data?.courses, searchQuery]);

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
    setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
  }

  function handleNotificationSelect(item: NotificationItem) {
    setNotifications((prev) =>
      prev.map((entry) =>
        entry.id === item.id ? { ...entry, read: true } : entry
      )
    );
    setNotificationsOpen(false);
    void navigate({ to: item.to });
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <PixelDitherBackdrop />

        <header className="relative z-20 mx-auto w-full max-w-[1440px] px-4 pt-4 pb-2 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3 xl:gap-6">
              <Link
                to="/"
                className="inline-flex shrink-0 items-center rounded-full pr-1 transition-opacity duration-200 hover:opacity-90"
              >
                <SceleFlowLogo />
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
                        "relative inline-flex h-[42px] shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-[var(--surface)] px-3 xl:px-4 text-[13px] xl:text-[13.5px] transition-[color,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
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
                      <span className="relative z-10 inline-flex items-center gap-2">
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

            <div className="flex shrink-0 items-center gap-2">
              <div ref={searchWrapRef} className="relative hidden sm:block">
                <form
                  onSubmit={handleSearchSubmit}
                  role="search"
                  className="flex h-[42px] w-40 items-center gap-2 rounded-full border border-transparent bg-[var(--surface)] px-3.5 shadow-[0_1px_2px_rgba(17,18,22,0.04)] transition-[border-color,box-shadow] duration-200 focus-within:border-[var(--brand-primary)] xl:w-60"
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
                    placeholder="Cari matkul atau tugas..."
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
                        {searchQuery.trim()
                          ? "Hasil yang cocok"
                          : "Akses cepat matkul & tugas"}
                      </div>
                      {searchEntries.length === 0 ? (
                        <p className="px-3 py-3 text-[13px] text-[var(--text-muted)]">
                          Tidak ada matkul atau tugas untuk "{searchQuery}".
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
                                  <div className="truncate text-[13px] text-[var(--text-muted)]">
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
                  aria-label="Notifikasi SCELE"
                  className="relative inline-flex h-[42px] w-[42px] shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--surface)] text-[var(--text)] shadow-[0_1px_2px_rgba(17,18,22,0.04)] transition-[background-color,color,box-shadow] duration-200 hover:shadow-[0_4px_12px_rgba(17,18,22,0.08)]"
                >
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
                    <path d="M15 7.5a5 5 0 0 0-10 0c0 4.5-1.75 6-1.75 6h13.5S15 12 15 7.5z" />
                    <path d="M8.5 16.5a1.65 1.65 0 0 0 3 0" />
                  </svg>
                  {unreadCount > 0 ? (
                    <span
                      aria-hidden="true"
                      className="absolute top-2.5 right-2.5 h-2 w-2 rounded-full bg-[var(--brand-secondary)] ring-2 ring-[var(--surface)]"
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
                      aria-label="Notifikasi SCELE"
                      className="card-studio absolute right-0 z-50 mt-2 w-80 origin-top-right border border-[var(--border)] p-3 sm:w-96"
                    >
                      <div className="flex items-center justify-between gap-2 px-1 pb-2">
                        <span className="text-[14px] font-semibold text-[var(--text)]">
                          Notifikasi SCELE
                        </span>
                        <button
                          type="button"
                          onClick={markAllRead}
                          disabled={unreadCount === 0}
                          className="cursor-pointer rounded-full px-2.5 py-1 text-[13px] font-medium text-[var(--brand-primary)] transition-colors duration-150 hover:bg-[var(--surface-muted)] disabled:cursor-default disabled:opacity-50"
                        >
                          Tandai dibaca
                        </button>
                      </div>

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
                                  item.tone === "success" && "bg-[var(--success)]",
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
                                <div className="mt-1 text-[13px] text-[var(--text-muted)]">
                                  {item.time}
                                </div>
                              </div>
                            </button>
                          </li>
                        ))}
                      </ul>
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
                className="inline-flex h-[42px] w-[42px] shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--surface)] text-[var(--text)] shadow-[0_1px_2px_rgba(17,18,22,0.04)] transition-[background-color,color,box-shadow] duration-200 hover:shadow-[0_4px_12px_rgba(17,18,22,0.08)]"
              >
                <ThemeIcon darkMode={darkMode} />
              </button>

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
                  aria-label="Profil mahasiswa Fasilkom UI"
                  className="inline-flex h-[42px] w-[42px] shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--brand-aura)] text-[13.5px] font-bold tracking-tight text-[var(--brand-primary)] ring-2 ring-[var(--surface)] shadow-[0_1px_2px_rgba(15,23,42,0.06)] transition-[box-shadow,transform] duration-200 hover:shadow-[0_4px_12px_rgba(37,99,235,0.22)] dark:text-[var(--brand-tertiary)]"
                >
                  UI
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
                      className="card-studio absolute right-0 z-50 mt-2 w-64 origin-top-right border border-[var(--border)] p-3"
                    >
                      <div className="px-2 py-1.5">
                        <div className="text-[14px] font-semibold text-[var(--text)]">
                          Mahasiswa Fasilkom UI
                        </div>
                        <div className="text-[13px] text-[var(--text-muted)]">
                          Semester Gasal 2025/2026
                        </div>
                      </div>
                      <div className="my-2 h-px bg-[var(--border)]" />
                      <div className="space-y-1">
                        <Link
                          to="/all-time"
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center justify-between rounded-2xl px-3 py-2 text-[13.5px] font-medium text-[var(--text)] transition-colors duration-150 hover:bg-[var(--surface-muted)]"
                        >
                          <span>Statistik All-Time</span>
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
                          <span>Simulasi IPK</span>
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
                          to="/lms"
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center justify-between rounded-2xl px-3 py-2 text-[13.5px] font-medium text-[var(--text)] transition-colors duration-150 hover:bg-[var(--surface-muted)]"
                        >
                          <span>Status Integrasi LMS</span>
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
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>

              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-expanded={mobileMenuOpen}
                aria-controls="mobile-nav"
                aria-label={mobileMenuOpen ? "Tutup menu" : "Buka menu"}
                className="inline-flex h-[42px] w-[42px] shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--surface)] text-[var(--text)] shadow-[0_1px_2px_rgba(17,18,22,0.04)] transition-[background-color,box-shadow] duration-200 hover:shadow-[0_4px_12px_rgba(17,18,22,0.08)] lg:hidden"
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
                    placeholder="Cari matkul atau tugas..."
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
            <Outlet />
          </main>
        </div>
      </div>
    </MotionConfig>
  );
}
