import {
  calculateGpa,
  LETTER_GRADES,
  letterToGradePoint,
  predictRequiredGpa,
  resolveCourseGrade,
  type Course,
  type CoursesListResponse,
  type CreateCourseInput,
  type LetterGrade,
  type UpdateCourseInput,
} from "@ddp/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  DEMO_SEMESTER1_COURSES,
  DEMO_SEMESTER1_TERM,
  type DemoSemester1Course,
} from "@/data/demo-semester1";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/gpa")({
  component: GpaPage,
});

type DataMode = "preview" | "local";
type GradeInputMode = "score" | "letter" | "pending";

const CREDIT_OPTIONS = [1, 2, 3, 4, 5, 6] as const;
const SEMESTER_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8] as const;
const GPA_COURSES_QUERY_KEY = [
  "courses",
  "all",
  { includeExcluded: true },
] as const;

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

function PlusIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M8 3.25V12.75M3.25 8H12.75"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" />
    </svg>
  );
}

function SearchIcon() {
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
      className="shrink-0 text-[var(--text-muted)]"
    >
      <circle cx="9" cy="9" r="5.5" />
      <path d="M13.2 13.2L17 17" />
    </svg>
  );
}

function cloneDemoCourses(): DemoSemester1Course[] {
  return DEMO_SEMESTER1_COURSES.map((course) => ({ ...course }));
}

function isDemoCourse(
  course: Course | DemoSemester1Course
): course is DemoSemester1Course {
  return "assessmentSummary" in course;
}

function GpaPage() {
  const queryClient = useQueryClient();
  const shouldReduceMotion = useReducedMotion();

  const [modeOverride, setModeOverride] = useState<DataMode | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [excludedOpen, setExcludedOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const [demoCourses, setDemoCourses] = useState<DemoSemester1Course[]>(() =>
    cloneDemoCourses()
  );
  const [demoModified, setDemoModified] = useState(false);

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [semester, setSemester] = useState("1");
  const [credits, setCredits] = useState("3");
  const [gradeMode, setGradeMode] = useState<GradeInputMode>("score");
  const [numericScore, setNumericScore] = useState("");
  const [letterGrade, setLetterGrade] = useState<LetterGrade>("A");
  const [formError, setFormError] = useState<string | null>(null);

  const [targetGpa, setTargetGpa] = useState("3.75");
  const [upcomingCredits, setUpcomingCredits] = useState("20");

  useEffect(() => {
    function handleGlobalSearch(event: Event) {
      const customEvent = event as CustomEvent<string>;
      if (typeof customEvent.detail === "string") {
        setSearchQuery(customEvent.detail);
      }
    }

    window.addEventListener("sceleflow:search", handleGlobalSearch);
    return () => {
      window.removeEventListener("sceleflow:search", handleGlobalSearch);
    };
  }, []);

  const authQuery = useQuery({
    queryKey: ["auth-me"],
    queryFn: api.auth.me,
    retry: false,
    staleTime: 60_000,
  });

  const authUser = authQuery.data?.authenticated ? authQuery.data.user : null;
  const mode: DataMode = modeOverride ?? (authUser ? "local" : "preview");
  const isPreview = mode === "preview";

  const coursesQuery = useQuery({
    queryKey: GPA_COURSES_QUERY_KEY,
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

  const createMutation = useMutation({
    mutationFn: (payload: CreateCourseInput) => api.courses.create(payload),
    onSuccess: () => {
      setCode("");
      setName("");
      setNumericScore("");
      setFormError(null);
      setComposerOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["courses"] });
    },
    onError: (err) => {
      setFormError(err.message);
    },
  });

  const updateCourseMutation = useMutation({
    mutationFn: ({
      id,
      patch,
    }: {
      id: string;
      patch: UpdateCourseInput;
    }) => api.courses.update(id, patch),
    onMutate: async ({ id, patch }) => {
      await queryClient.cancelQueries({ queryKey: ["courses"] });
      const previous =
        queryClient.getQueryData<CoursesListResponse>(GPA_COURSES_QUERY_KEY);

      if (previous) {
        const nextCourses = previous.courses.map((course) => {
          if (course.id !== id) return course;
          const nextCredits =
            patch.credits !== undefined ? Number(patch.credits) : course.credits;
          const nextSemester =
            patch.semester !== undefined
              ? Number(patch.semester)
              : course.semester;
          const nextIsExcluded =
            patch.isExcluded !== undefined
              ? patch.isExcluded
              : course.isExcluded;
          const hasGradeChange =
            patch.letterGrade !== undefined || patch.numericScore !== undefined;
          const nextLetter = hasGradeChange
            ? (patch.letterGrade ?? null)
            : course.letterGrade;
          const nextGradePoint = hasGradeChange
            ? nextLetter
              ? letterToGradePoint(nextLetter)
              : null
            : course.gradePoint;
          const nextNumericScore: number | null = hasGradeChange
            ? typeof patch.numericScore === "number"
              ? patch.numericScore
              : null
            : course.numericScore;

          return {
            ...course,
            semester: nextSemester,
            isExcluded: nextIsExcluded,
            credits: nextCredits,
            numericScore: nextNumericScore,
            letterGrade: nextLetter,
            gradePoint: nextGradePoint,
          };
        });

        const nextActive = nextCourses.filter((c) => !c.isExcluded);
        const nextSummary = calculateGpa(nextActive);
        const nextCurrentSummary = calculateGpa(
          nextActive.filter((c) => c.isCurrentSemester)
        );

        queryClient.setQueryData<CoursesListResponse>(GPA_COURSES_QUERY_KEY, {
          ...previous,
          courses: nextCourses,
          summary: nextSummary,
          allTimeSummary: nextSummary,
          currentSemesterSummary: nextCurrentSummary,
        });
      }

      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(GPA_COURSES_QUERY_KEY, context.previous);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["courses"] });
      void queryClient.invalidateQueries({ queryKey: ["assignments"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.courses.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["courses"] });
    },
  });

  function handleResetDemo() {
    setDemoCourses(cloneDemoCourses());
    setDemoModified(false);
    setSearchQuery("");
  }

  function handleDemoUpdate(id: string, patch: UpdateCourseInput) {
    setDemoCourses((prev) =>
      prev.map((course) => {
        if (course.id !== id) return course;
        const nextCredits =
          patch.credits !== undefined ? Number(patch.credits) : course.credits;
        const hasGradeChange =
          patch.letterGrade !== undefined || patch.numericScore !== undefined;
        const nextLetter = hasGradeChange
          ? (patch.letterGrade ?? null)
          : course.letterGrade;
        const nextGradePoint = hasGradeChange
          ? nextLetter
            ? letterToGradePoint(nextLetter)
            : null
          : course.gradePoint;
        const nextNumericScore: number | null = hasGradeChange
          ? typeof patch.numericScore === "number"
            ? patch.numericScore
            : null
          : course.numericScore;

        return {
          ...course,
          credits: nextCredits,
          numericScore: nextNumericScore,
          letterGrade: nextLetter,
          gradePoint: nextGradePoint,
          updatedAt: Date.now(),
        };
      })
    );
    setDemoModified(true);
  }

  function handleDemoDelete(id: string) {
    setDemoCourses((prev) => prev.filter((course) => course.id !== id));
    setDemoModified(true);
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      setFormError("Nama mata kuliah wajib diisi.");
      return;
    }

    const parsedCredits = Number(credits);
    const parsedSemester = Number(semester);
    if (
      !Number.isInteger(parsedCredits) ||
      parsedCredits < 1 ||
      parsedCredits > 12
    ) {
      setFormError("SKS harus berupa angka bulat antara 1 sampai 12.");
      return;
    }

    let payloadScore: number | null = null;
    let payloadLetter: LetterGrade | null = null;

    if (gradeMode === "score") {
      if (numericScore.trim() === "") {
        setFormError(
          "Isi nilai angka (0-100) atau pilih mode Belum Ada Nilai."
        );
        return;
      }
      const parsedScore = Number(numericScore);
      if (Number.isNaN(parsedScore) || parsedScore < 0 || parsedScore > 100) {
        setFormError("Nilai angka harus antara 0 dan 100.");
        return;
      }
      payloadScore = parsedScore;
    } else if (gradeMode === "letter") {
      payloadLetter = letterGrade;
    }

    if (isPreview) {
      const resolved = resolveCourseGrade({
        numericScore: payloadScore,
        letterGrade: payloadLetter,
      });
      const cleanName = name.trim();
      const shortCode =
        code.trim() ||
        cleanName
          .split(/\s+/)
          .slice(0, 2)
          .map((part) => part[0]?.toUpperCase() ?? "")
          .join("");

      const simulatedCourse: DemoSemester1Course = {
        id: `demo-course-${Date.now()}`,
        code: code.trim() || `SIM-${demoCourses.length + 1}`,
        shortCode: shortCode || "SIM",
        name: cleanName,
        semester: Number.isInteger(parsedSemester) ? parsedSemester : 1,
        semesterLabel: DEMO_SEMESTER1_TERM,
        isCurrentSemester: true,
        isExcluded: false,
        credits: parsedCredits,
        numericScore: resolved.numericScore,
        letterGrade: resolved.letterGrade,
        gradePoint: resolved.gradePoint,
        source: "manual",
        lmsCourseId: null,
        updatedAt: Date.now(),
        category: "Wajib Fakultas",
        utsScore: null,
        assessmentSummary: resolved.letterGrade
          ? "Simulasi mata kuliah tambahan · Nilai prediksi manual"
          : "Simulasi mata kuliah tambahan · Belum ada nilai",
        pendingGradeCount: 0,
        unreleasedCount: 0,
      };
      setDemoCourses((prev) => [...prev, simulatedCourse]);
      setDemoModified(true);
      setCode("");
      setName("");
      setNumericScore("");
      setFormError(null);
      setComposerOpen(false);
      return;
    }

    createMutation.mutate({
      code: code.trim(),
      name: name.trim(),
      semester: Number.isInteger(parsedSemester) ? parsedSemester : 1,
      credits: parsedCredits,
      numericScore: payloadScore,
      letterGrade: payloadLetter,
    });
  }

  const isGuestAccountView =
    mode === "local" && !authUser && !authQuery.isLoading;
  const isLocalLoading =
    mode === "local" &&
    (authQuery.isLoading || (Boolean(authUser) && coursesQuery.isLoading));
  const localError =
    mode === "local" && Boolean(authUser) ? coursesQuery.error : null;
  const isSceleConnected = Boolean(lmsQuery.data?.connected);

  const rawLocalCourses = useMemo(
    () => coursesQuery.data?.courses ?? [],
    [coursesQuery.data?.courses]
  );
  const activeLocalCourses = useMemo(
    () => rawLocalCourses.filter((course) => !course.isExcluded),
    [rawLocalCourses]
  );
  const excludedCourses = useMemo(
    () => rawLocalCourses.filter((course) => course.isExcluded),
    [rawLocalCourses]
  );

  const courses: ReadonlyArray<Course | DemoSemester1Course> = isPreview
    ? demoCourses
    : activeLocalCourses;

  const demoSummary = useMemo(() => calculateGpa(demoCourses), [demoCourses]);

  const summary = isPreview
    ? demoSummary
    : (coursesQuery.data?.allTimeSummary ??
      coursesQuery.data?.summary ??
      calculateGpa(activeLocalCourses));

  const filteredCourses = useMemo(() => {
    const trimmed = searchQuery.trim().toLowerCase();
    if (!trimmed) return courses;
    return courses.filter(
      (course) =>
        course.name.toLowerCase().includes(trimmed) ||
        course.code.toLowerCase().includes(trimmed) ||
        (isDemoCourse(course) &&
          course.shortCode.toLowerCase().includes(trimmed))
    );
  }, [courses, searchQuery]);

  const parsedTarget = Number(targetGpa);
  const parsedUpcoming = Number(upcomingCredits);
  const requiredSemesterGpa = predictRequiredGpa(
    summary.gpa,
    summary.gradedCredits,
    parsedTarget,
    parsedUpcoming
  );

  const sliderValue = Number.isFinite(parsedTarget)
    ? Math.min(4, Math.max(2.5, parsedTarget))
    : 3.75;

  const gpaProgressPercent =
    summary.gradedCredits > 0
      ? Math.min(100, Math.max(0, Math.round((summary.gpa / 4) * 100)))
      : 0;

  return (
    <div className="space-y-4">
      <header className="flex flex-col justify-between gap-4 pb-1 lg:flex-row lg:items-center lg:gap-6">
        <div className="min-w-0">
          <h1 className="text-[28px] font-medium leading-[1.12] tracking-[-0.03em] text-[var(--text)] sm:text-[32px] xl:whitespace-nowrap">
            Nilai &amp; Prediksi IPK{" "}
            <span className="font-normal text-[var(--text-muted)]">
              Skala 4.00 UI
            </span>
          </h1>
          {isPreview ? (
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

        <div className="flex flex-wrap items-center gap-2.5 lg:shrink-0">
          <Link
            to="/all-time"
            className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 text-[13px] font-medium text-[var(--text)] shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-[background-color,border-color] duration-150 hover:bg-[var(--surface-muted)] motion-reduce:transition-none"
          >
            <AllTimeTimelineIcon />
            <span>Statistik</span>
          </Link>

          <div
            role="group"
            aria-label="Sumber data simulasi IPK"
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
                      layoutId="gpa-mode-pill"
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

          {!isGuestAccountView ? (
            <button
              type="button"
              aria-expanded={composerOpen}
              aria-controls="course-composer-panel"
              onClick={() => setComposerOpen((prev) => !prev)}
              className="inline-flex h-10 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full bg-[var(--accent)] px-4 text-[13px] font-medium text-[var(--accent-fg)] shadow-[0_2px_8px_rgba(15,23,42,0.14)] transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:opacity-92 motion-reduce:transition-none"
            >
              {composerOpen ? (
                <>
                  <CloseIcon />
                  <span>Tutup Form</span>
                </>
              ) : (
                <>
                  <PlusIcon />
                  <span>Tambah Mata Kuliah</span>
                </>
              )}
            </button>
          ) : null}
        </div>
      </header>

      {isGuestAccountView ? (
        <motion.section
          initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={
            shouldReduceMotion
              ? { duration: 0 }
              : { duration: 0.28, ease: [0.22, 1, 0.36, 1] }
          }
          aria-label="Masuk untuk melihat nilai dan IPK kamu"
          className="card-studio flex flex-col justify-between gap-5 border border-[var(--brand-primary)]/20 p-6 sm:flex-row sm:items-center sm:p-7"
        >
          <div className="max-w-xl space-y-1.5">
            <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[var(--text)]">
              Masuk untuk melihat nilai dan IPK kamu
            </h2>
            <p className="text-[14px] leading-relaxed text-[var(--text-muted)]">
              Hubungkan akun UI kamu untuk menarik mata kuliah semester aktif,
              nilai gradebook SCELE, dan menghitung prediksi IPK kamu sendiri.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 sm:shrink-0">
            <Link
              to="/login"
              className="inline-flex h-10 items-center justify-center rounded-full bg-[var(--brand-primary)] px-5 text-[13.5px] font-medium text-white shadow-[0_2px_10px_rgba(37,99,235,0.22)] transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:opacity-95 motion-reduce:transition-none"
            >
              Masuk Akun UI
            </Link>
            <button
              type="button"
              onClick={() => setModeOverride("preview")}
              className="inline-flex h-10 cursor-pointer items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-[13.5px] font-medium text-[var(--text)] transition-[background-color,border-color] duration-150 hover:bg-[var(--surface-muted)] motion-reduce:transition-none"
            >
              Kembali ke Demo
            </button>
          </div>
        </motion.section>
      ) : null}

      {!isGuestAccountView ? (
        <>
          <AnimatePresence initial={false}>
            {composerOpen ? (
              <motion.section
                id="course-composer-panel"
                key="course-composer"
                aria-label="Formulir tambah mata kuliah"
                initial={
                  shouldReduceMotion
                    ? { opacity: 1 }
                    : { opacity: 0, height: 0, y: -6 }
                }
                animate={{ opacity: 1, height: "auto", y: 0 }}
                exit={
                  shouldReduceMotion
                    ? { opacity: 0 }
                    : { opacity: 0, height: 0, y: -6 }
                }
                transition={
                  shouldReduceMotion
                    ? { duration: 0 }
                    : { duration: 0.24, ease: [0.22, 1, 0.36, 1] }
                }
                className="overflow-hidden"
              >
                <div className="card-studio p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
                    <div>
                      <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[var(--text)]">
                        {isPreview
                          ? "Tambah Mata Kuliah Simulasi (Demo)"
                          : "Tambah Mata Kuliah"}
                      </h2>
                      <p className="mt-0.5 text-[13px] text-[var(--text-muted)]">
                        {isPreview
                          ? "Tambahkan mata kuliah simulasi di browser untuk melihat dampaknya pada IPS sementara."
                          : "Masukkan mata kuliah manual atau simulasi nilai baru."}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setComposerOpen(false);
                        setFormError(null);
                      }}
                      className="inline-flex h-9 cursor-pointer items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 text-[13px] font-medium text-[var(--text-muted)] transition-[background-color,color] duration-150 hover:bg-[var(--surface-muted)] hover:text-[var(--text)] motion-reduce:transition-none"
                    >
                      Batal
                    </button>
                  </div>

                  <form
                    onSubmit={handleSubmit}
                    className="grid gap-4 border-t border-[var(--border)]/70 pt-4 sm:grid-cols-2 lg:grid-cols-4"
                  >
                    <div className="space-y-1.5">
                      <label
                        htmlFor="course-code"
                        className="block text-[13px] font-medium text-[var(--text)]"
                      >
                        Kode MK (Opsional)
                      </label>
                      <input
                        id="course-code"
                        type="text"
                        value={code}
                        onChange={(e) => setCode(e.target.value)}
                        placeholder="Contoh: CSGE601020"
                        className="min-h-[42px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-[14px] text-[var(--text)] placeholder:text-[var(--text-muted)] transition-[border-color] duration-150 focus:border-[var(--brand-primary)] motion-reduce:transition-none"
                      />
                    </div>

                    <div className="space-y-1.5 sm:col-span-2">
                      <label
                        htmlFor="course-name"
                        className="block text-[13px] font-medium text-[var(--text)]"
                      >
                        Nama Mata Kuliah
                      </label>
                      <input
                        id="course-name"
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Contoh: Dasar-Dasar Pemrograman 1"
                        className="min-h-[42px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-[14px] text-[var(--text)] placeholder:text-[var(--text-muted)] transition-[border-color] duration-150 focus:border-[var(--brand-primary)] motion-reduce:transition-none"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="course-semester"
                          className="block text-[13px] font-medium text-[var(--text)]"
                        >
                          Semester
                        </label>
                        <input
                          id="course-semester"
                          type="number"
                          min={1}
                          max={14}
                          value={semester}
                          onChange={(e) => setSemester(e.target.value)}
                          className="tabular-nums min-h-[42px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[14px] text-[var(--text)] transition-[border-color] duration-150 focus:border-[var(--brand-primary)] motion-reduce:transition-none"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="course-credits"
                          className="block text-[13px] font-medium text-[var(--text)]"
                        >
                          SKS
                        </label>
                        <input
                          id="course-credits"
                          type="number"
                          min={1}
                          max={12}
                          value={credits}
                          onChange={(e) => setCredits(e.target.value)}
                          className="tabular-nums min-h-[42px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[14px] text-[var(--text)] transition-[border-color] duration-150 focus:border-[var(--brand-primary)] motion-reduce:transition-none"
                        />
                      </div>
                    </div>

                    <div className="space-y-2 sm:col-span-2">
                      <span className="block text-[13px] font-medium text-[var(--text)]">
                        Mode Input Nilai
                      </span>
                      <div
                        role="group"
                        aria-label="Mode input nilai"
                        className="inline-flex max-w-full flex-wrap items-center rounded-full border border-[var(--border)] bg-[var(--bg)] p-1"
                      >
                        {(
                          [
                            { id: "score", label: "Nilai Angka (0-100)" },
                            { id: "letter", label: "Huruf Mutu (A-E)" },
                            { id: "pending", label: "Belum Ada Nilai" },
                          ] as const
                        ).map((inputMode) => {
                          const active = gradeMode === inputMode.id;
                          return (
                            <button
                              key={inputMode.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => setGradeMode(inputMode.id)}
                              className={cn(
                                "h-8 cursor-pointer rounded-full px-3 text-[13px] whitespace-nowrap transition-[background-color,color] duration-150 motion-reduce:transition-none",
                                active
                                  ? "bg-[var(--surface)] font-semibold text-[var(--text)] shadow-xs"
                                  : "font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
                              )}
                            >
                              {inputMode.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {gradeMode === "score" ? (
                      <div className="space-y-1.5 sm:col-span-2">
                        <label
                          htmlFor="course-score"
                          className="block text-[13px] font-medium text-[var(--text)]"
                        >
                          Nilai Angka (otomatis dikonversi ke huruf mutu)
                        </label>
                        <input
                          id="course-score"
                          type="number"
                          min={0}
                          max={100}
                          step="0.1"
                          value={numericScore}
                          onChange={(e) => setNumericScore(e.target.value)}
                          placeholder="Contoh: 86"
                          className="tabular-nums min-h-[42px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-[14px] text-[var(--text)] placeholder:text-[var(--text-muted)] transition-[border-color] duration-150 focus:border-[var(--brand-primary)] motion-reduce:transition-none"
                        />
                      </div>
                    ) : null}

                    {gradeMode === "letter" ? (
                      <div className="space-y-1.5 sm:col-span-2">
                        <label
                          htmlFor="course-letter"
                          className="block text-[13px] font-medium text-[var(--text)]"
                        >
                          Huruf Mutu
                        </label>
                        <select
                          id="course-letter"
                          value={letterGrade}
                          onChange={(e) =>
                            setLetterGrade(e.target.value as LetterGrade)
                          }
                          className="min-h-[42px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-[14px] text-[var(--text)] transition-[border-color] duration-150 focus:border-[var(--brand-primary)] motion-reduce:transition-none"
                        >
                          {LETTER_GRADES.map((grade) => (
                            <option key={grade} value={grade}>
                              {grade}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : null}

                    {formError ? (
                      <p
                        role="alert"
                        className="text-[13px] font-medium text-[var(--danger)] sm:col-span-2 lg:col-span-4"
                      >
                        {formError}
                      </p>
                    ) : null}

                    <div className="sm:col-span-2 lg:col-span-4">
                      <button
                        type="submit"
                        disabled={!isPreview && createMutation.isPending}
                        className="inline-flex h-10 cursor-pointer items-center justify-center rounded-full bg-[var(--accent)] px-5 text-[13px] font-medium text-[var(--accent-fg)] transition-[opacity] duration-150 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
                      >
                        {!isPreview && createMutation.isPending
                          ? "Menyimpan..."
                          : "Simpan Mata Kuliah"}
                      </button>
                    </div>
                  </form>
                </div>
              </motion.section>
            ) : null}
          </AnimatePresence>

          <section
            aria-label="Ringkasan capaian IPK"
            className="card-studio p-5 sm:p-6"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-0">
              <div className="flex flex-col justify-between gap-1.5 sm:pr-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[13px] font-medium text-[var(--text-muted)]">
                    {isPreview ? "IPS Estimasi Pasca-UTS" : "IPK Tercatat"}
                  </span>
                  {isPreview ? (
                    <span className="inline-flex items-center rounded-full border border-[var(--brand-primary)]/25 bg-[var(--brand-aura)] px-2 py-0.5 text-[11.5px] font-semibold text-[var(--brand-tertiary)]">
                      Sementara
                    </span>
                  ) : null}
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="tabular-nums text-[26px] font-semibold leading-none tracking-[-0.03em] text-[var(--text)] sm:text-[28px]">
                    {summary.gradedCredits > 0 ? summary.gpa.toFixed(2) : "0.00"}
                  </span>
                  <span className="tabular-nums text-[13px] text-[var(--text-muted)]">
                    / 4.00
                  </span>
                </div>
              </div>

              <div className="flex flex-col justify-between gap-1.5 border-t border-[var(--border)]/70 pt-3 sm:border-t-0 sm:border-l sm:px-5 sm:pt-0">
                <span className="text-[13px] font-medium text-[var(--text-muted)]">
                  SKS Dinilai
                </span>
                <div className="flex items-baseline gap-2">
                  <span className="tabular-nums text-[26px] font-semibold leading-none tracking-[-0.03em] text-[var(--brand-primary)] dark:text-[var(--brand-tertiary)] sm:text-[28px]">
                    {summary.gradedCredits}
                  </span>
                  <span className="text-[13px] text-[var(--text-muted)]">
                    {isPreview ? "SKS berbobot sementara" : "SKS bernilai"}
                  </span>
                </div>
              </div>

              <div className="flex flex-col justify-between gap-1.5 border-t border-[var(--border)]/70 pt-3 sm:border-t-0 sm:border-l sm:pl-5 sm:pt-0">
                <span className="text-[13px] font-medium text-[var(--text-muted)]">
                  Total SKS
                </span>
                <div className="flex items-baseline gap-2">
                  <span className="tabular-nums text-[26px] font-semibold leading-none tracking-[-0.03em] text-[var(--text)] sm:text-[28px]">
                    {summary.totalCredits}
                  </span>
                  <span className="tabular-nums text-[13px] text-[var(--text-muted)]">
                    {courses.length} mata kuliah
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-5 space-y-2">
              <div className="flex items-center justify-between gap-2 text-[13px]">
                <span className="font-medium text-[var(--text-muted)]">
                  Posisi IPK pada skala 4.00
                </span>
                <span className="tabular-nums font-semibold text-[var(--text)]">
                  {gpaProgressPercent}%
                </span>
              </div>
              <div
                className="bg-hatch-track relative h-2.5 w-full overflow-hidden rounded-full"
                role="progressbar"
                aria-valuenow={gpaProgressPercent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Persentase capaian IPK terhadap skala 4.00"
              >
                <motion.div
                  initial={shouldReduceMotion ? false : { width: 0 }}
                  animate={{ width: `${gpaProgressPercent}%` }}
                  transition={
                    shouldReduceMotion
                      ? { duration: 0 }
                      : { duration: 0.45, ease: [0.22, 1, 0.36, 1] }
                  }
                  className="h-full rounded-full bg-[var(--brand-primary)]"
                />
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.4fr)_360px]">
            <section
              aria-label="Tabel daftar mata kuliah dan simulasi nilai"
              className="card-studio min-w-0 p-5 sm:p-6"
            >
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[var(--text)]">
                  Daftar Mata Kuliah
                </h2>

                <div className="flex flex-wrap items-center gap-2">
                  {isPreview && demoModified ? (
                    <button
                      type="button"
                      onClick={handleResetDemo}
                      className="inline-flex h-9 cursor-pointer items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 text-[13px] font-medium text-[var(--text)] transition-[background-color] duration-150 hover:bg-[var(--surface-muted)] motion-reduce:transition-none"
                    >
                      Reset Demo
                    </button>
                  ) : null}

                  {courses.length > 0 ? (
                    <div className="w-full sm:w-56">
                      <label htmlFor="gpa-course-search" className="sr-only">
                        Filter mata kuliah
                      </label>
                      <div className="flex h-9 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg)] px-3 transition-[border-color] duration-150 focus-within:border-[var(--brand-primary)] motion-reduce:transition-none">
                        <SearchIcon />
                        <input
                          id="gpa-course-search"
                          type="search"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Cari matkul..."
                          className="w-full min-w-0 bg-transparent text-[13px] text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none"
                        />
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>

              {isLocalLoading ? (
                <p className="mt-5 text-[14px] text-[var(--text-muted)]">
                  Memuat daftar mata kuliah...
                </p>
              ) : localError ? (
                <div className="mt-5 space-y-3 rounded-2xl border border-[var(--danger)]/35 bg-[var(--danger)]/8 p-4">
                  <p className="text-[14px] text-[var(--danger)]">
                    Gagal memuat mata kuliah: {localError.message}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void coursesQuery.refetch()}
                      className="inline-flex h-9 cursor-pointer items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-[13px] font-medium text-[var(--text)] transition-[background-color] duration-150 hover:bg-[var(--surface-muted)] motion-reduce:transition-none"
                    >
                      Coba Lagi
                    </button>
                    <button
                      type="button"
                      onClick={() => setModeOverride("preview")}
                      className="inline-flex h-9 cursor-pointer items-center rounded-full bg-[var(--accent)] px-4 text-[13px] font-medium text-[var(--accent-fg)] transition-[opacity] duration-150 hover:opacity-90 motion-reduce:transition-none"
                    >
                      Kembali ke Demo
                    </button>
                  </div>
                </div>
              ) : courses.length === 0 ? (
                <div className="mt-5 flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-muted)]/35 px-6 py-10 text-center">
                  <h3 className="text-[18px] font-semibold tracking-[-0.02em] text-[var(--text)]">
                    {!isPreview && Boolean(authUser) && !isSceleConnected
                      ? "Sinkronisasi SCELE belum aktif"
                      : "Belum ada mata kuliah tersimpan"}
                  </h3>
                  <p className="mt-1.5 max-w-md text-[14px] leading-relaxed text-[var(--text-muted)]">
                    {isPreview
                      ? "Semua mata kuliah simulasi dihapus. Reset demo untuk memuat ulang Semester 1, atau tambah mata kuliah baru."
                      : Boolean(authUser)
                        ? isSceleConnected
                          ? "SCELE terhubung, tetapi belum ada mata kuliah/tugas ditemukan pada sinkronisasi terakhir."
                          : "Akun SSO UI kamu sudah masuk, tetapi sinkronisasi SCELE belum aktif."
                        : "Tambahkan mata kuliah pertama kamu atau sinkronkan nilai dari SCELE."}
                  </p>
                  {!isPreview && syncMutation.error ? (
                    <p
                      role="alert"
                      className="mt-3 text-[13px] font-medium text-[var(--danger)]"
                    >
                      {syncMutation.error.message}
                    </p>
                  ) : null}
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                    {isPreview ? (
                      <>
                        <button
                          type="button"
                          onClick={handleResetDemo}
                          className="inline-flex h-9 cursor-pointer items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-[13px] font-medium text-[var(--text)] transition-[background-color] duration-150 hover:bg-[var(--surface-muted)] motion-reduce:transition-none"
                        >
                          Reset Demo
                        </button>
                        <button
                          type="button"
                          onClick={() => setComposerOpen(true)}
                          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 text-[13px] font-medium text-[var(--accent-fg)] transition-[opacity] duration-150 hover:opacity-90 motion-reduce:transition-none"
                        >
                          <PlusIcon />
                          <span>Tambah Mata Kuliah</span>
                        </button>
                      </>
                    ) : (
                      <>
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
                        ) : null}
                        <button
                          type="button"
                          onClick={() => setComposerOpen(true)}
                          className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-[13.5px] font-medium text-[var(--text)] transition-[background-color,border-color] duration-150 hover:bg-[var(--surface-muted)] motion-reduce:transition-none"
                        >
                          <PlusIcon />
                          <span>Tambah Manual</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setModeOverride("preview")}
                          className="inline-flex h-10 cursor-pointer items-center justify-center rounded-full px-3.5 text-[13.5px] font-medium text-[var(--text-muted)] transition-[color,background-color] duration-150 hover:bg-[var(--surface-muted)] hover:text-[var(--text)] motion-reduce:transition-none"
                        >
                          Lihat Demo
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ) : filteredCourses.length === 0 ? (
                <div className="mt-5 rounded-2xl bg-[var(--surface-muted)]/45 p-6 text-center">
                  <p className="text-[14px] text-[var(--text-muted)]">
                    Tidak ada mata kuliah yang cocok dengan "{searchQuery}".
                  </p>
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="mt-3 inline-flex h-9 cursor-pointer items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-[13px] font-medium text-[var(--text)] transition-[background-color] duration-150 hover:bg-[var(--surface-muted)] motion-reduce:transition-none"
                  >
                    Reset Pencarian
                  </button>
                </div>
              ) : (
                <div className="relative mt-4 overflow-x-auto">
                  <table className="w-full min-w-[640px] border-collapse text-left text-[14px]">
                    <thead>
                      <tr className="border-b border-[var(--border)] text-[13px] font-medium text-[var(--text-muted)]">
                        <th className="py-3 pr-4 font-medium">Mata Kuliah</th>
                        <th className="py-3 pr-3 font-medium">Sem</th>
                        <th className="py-3 pr-3 font-medium">SKS</th>
                        <th className="py-3 pr-3 text-right font-medium">
                          Angka
                        </th>
                        <th className="py-3 pr-3 font-medium">Huruf Mutu</th>
                        <th className="py-3 pr-3 text-right font-medium">
                          Bobot
                        </th>
                        <th className="py-3 text-right font-medium">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]/70">
                      {filteredCourses.map((course) => {
                        const demoCourse = isDemoCourse(course) ? course : null;
                        const isDeletePending =
                          !isPreview &&
                          deleteMutation.isPending &&
                          deleteMutation.variables === course.id;
                        const creditChoices = CREDIT_OPTIONS.includes(
                          course.credits as (typeof CREDIT_OPTIONS)[number]
                        )
                          ? CREDIT_OPTIONS
                          : [...CREDIT_OPTIONS, course.credits].sort(
                              (a, b) => a - b
                            );

                        return (
                          <tr
                            key={course.id}
                            className="transition-[background-color] duration-150 hover:bg-[var(--surface-muted)]/35 motion-reduce:transition-none"
                          >
                            <td className="py-3 pr-4">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-medium text-[var(--text)]">
                                  {course.name}
                                </span>
                                {demoCourse ? (
                                  <span
                                    className={cn(
                                      "tabular-nums inline-flex items-center rounded-full px-2 py-0.5 text-[11.5px] font-semibold",
                                      demoCourse.utsScore !== null
                                        ? "border border-[var(--success)]/30 bg-[var(--success)]/12 text-[var(--success)]"
                                        : "border border-dashed border-[var(--border)] bg-[var(--surface)] text-[var(--text)]/75"
                                    )}
                                  >
                                    {demoCourse.utsScore !== null
                                      ? `UTS ${demoCourse.utsScore}`
                                      : "UTS belum rilis"}
                                  </span>
                                ) : null}
                              </div>
                              {course.code ? (
                                <div className="tabular-nums text-[12.5px] text-[var(--text-muted)]">
                                  {course.code}
                                  {demoCourse
                                    ? ` · ${demoCourse.shortCode}`
                                    : ""}
                                </div>
                              ) : null}
                              {demoCourse?.assessmentSummary ? (
                                <div className="mt-0.5 text-[12.5px] text-[var(--text-muted)]">
                                  {demoCourse.assessmentSummary}
                                </div>
                              ) : null}
                            </td>
                            <td className="tabular-nums whitespace-nowrap py-3 pr-3 text-[var(--text-muted)]">
                              {isPreview ? (
                                `Sem ${course.semester}`
                              ) : (
                                <select
                                  id={`semester-${course.id}`}
                                  aria-label={`Semester ${course.name}`}
                                  value={course.semester}
                                  onChange={(e) => {
                                    const nextSemester = Number(e.target.value);
                                    updateCourseMutation.mutate({
                                      id: course.id,
                                      patch: { semester: nextSemester },
                                    });
                                  }}
                                  className="tabular-nums min-h-[38px] cursor-pointer rounded-full border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-[13px] font-medium text-[var(--text)] transition-[border-color] duration-150 focus:border-[var(--brand-primary)] motion-reduce:transition-none"
                                >
                                  {(SEMESTER_OPTIONS.includes(
                                    course.semester as (typeof SEMESTER_OPTIONS)[number]
                                  )
                                    ? SEMESTER_OPTIONS
                                    : [...SEMESTER_OPTIONS, course.semester].sort(
                                        (a, b) => a - b
                                      )
                                  ).map((semNum) => (
                                    <option key={semNum} value={semNum}>
                                      Sem {semNum}
                                    </option>
                                  ))}
                                </select>
                              )}
                            </td>
                            <td className="py-3 pr-3">
                              <select
                                id={`credits-${course.id}`}
                                aria-label={`SKS ${course.name}`}
                                value={course.credits}
                                onChange={(e) => {
                                  const nextCredits = Number(e.target.value);
                                  if (isPreview) {
                                    handleDemoUpdate(course.id, {
                                      credits: nextCredits,
                                    });
                                  } else {
                                    updateCourseMutation.mutate({
                                      id: course.id,
                                      patch: { credits: nextCredits },
                                    });
                                  }
                                }}
                                className="tabular-nums min-h-[38px] cursor-pointer rounded-full border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-[13px] font-medium text-[var(--text)] transition-[border-color] duration-150 focus:border-[var(--brand-primary)] motion-reduce:transition-none"
                              >
                                {creditChoices.map((sks) => (
                                  <option key={sks} value={sks}>
                                    {sks} SKS
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="tabular-nums whitespace-nowrap py-3 pr-3 text-right text-[var(--text)]">
                              {course.numericScore !== null
                                ? course.numericScore
                                : "-"}
                            </td>
                            <td className="py-3 pr-3">
                              <select
                                id={`grade-${course.id}`}
                                aria-label={`Huruf mutu ${course.name}`}
                                value={course.letterGrade ?? ""}
                                onChange={(e) => {
                                  const nextLetter = e.target.value
                                    ? (e.target.value as LetterGrade)
                                    : null;
                                  if (isPreview) {
                                    handleDemoUpdate(course.id, {
                                      numericScore: null,
                                      letterGrade: nextLetter,
                                    });
                                  } else {
                                    updateCourseMutation.mutate({
                                      id: course.id,
                                      patch: {
                                        numericScore: null,
                                        letterGrade: nextLetter,
                                      },
                                    });
                                  }
                                }}
                                className="min-h-[38px] cursor-pointer rounded-full border border-[var(--border)] bg-[var(--bg)] px-3 py-1 text-[13px] font-medium text-[var(--text)] transition-[border-color] duration-150 focus:border-[var(--brand-primary)] motion-reduce:transition-none"
                              >
                                <option value="">Belum dinilai</option>
                                {LETTER_GRADES.map((grade) => (
                                  <option key={grade} value={grade}>
                                    {grade}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="tabular-nums whitespace-nowrap py-3 pr-3 text-right font-semibold text-[var(--text)]">
                              {course.gradePoint !== null
                                ? course.gradePoint.toFixed(1)
                                : "-"}
                            </td>
                            <td className="py-3 text-right">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                {!isPreview ? (
                                  <button
                                    type="button"
                                    disabled={
                                      updateCourseMutation.isPending &&
                                      updateCourseMutation.variables?.id ===
                                        course.id
                                    }
                                    onClick={() =>
                                      updateCourseMutation.mutate({
                                        id: course.id,
                                        patch: { isExcluded: true },
                                      })
                                    }
                                    aria-label={`Pindahkan ${course.name} ke Kelas Materi`}
                                    className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 text-[13px] font-medium text-[var(--text-muted)] transition-[background-color,color,border-color] duration-150 hover:bg-[var(--surface-muted)] hover:text-[var(--text)] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
                                  >
                                    Materi
                                  </button>
                                ) : null}
                                <button
                                  type="button"
                                  disabled={isDeletePending}
                                  onClick={() => {
                                    if (isPreview) {
                                      handleDemoDelete(course.id);
                                    } else {
                                      deleteMutation.mutate(course.id);
                                    }
                                  }}
                                  aria-label={`Hapus mata kuliah ${course.name}`}
                                  className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-full border border-[var(--danger)]/35 bg-[var(--surface)] px-3 text-[13px] font-medium text-[var(--danger)] transition-[background-color,border-color] duration-150 hover:bg-[var(--danger)]/10 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
                                >
                                  {isDeletePending ? "Menghapus..." : "Hapus"}
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {!isPreview && excludedCourses.length > 0 ? (
                <div className="mt-5 border-t border-[var(--border)] pt-4">
                  <button
                    type="button"
                    aria-expanded={excludedOpen}
                    aria-controls="gpa-excluded-courses"
                    onClick={() => setExcludedOpen((prev) => !prev)}
                    className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-1 py-1 text-left transition-[color] duration-150 hover:text-[var(--brand-primary)] motion-reduce:transition-none"
                  >
                    <span className="tabular-nums text-[14px] font-semibold text-[var(--text)]">
                      Kelas Materi ({excludedCourses.length})
                    </span>
                    <span className="text-[12.5px] font-medium text-[var(--text-muted)]">
                      {excludedOpen ? "Sembunyikan" : "Tampilkan"}
                    </span>
                  </button>

                  <AnimatePresence initial={false}>
                    {excludedOpen ? (
                      <motion.div
                        id="gpa-excluded-courses"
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
                              updateCourseMutation.isPending &&
                              updateCourseMutation.variables?.id === course.id;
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
                                    {course.semesterLabel ||
                                      `Sem ${course.semester}`}{" "}
                                    · {course.credits} SKS
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  disabled={isRestorePending}
                                  onClick={() =>
                                    updateCourseMutation.mutate({
                                      id: course.id,
                                      patch: { isExcluded: false },
                                    })
                                  }
                                  className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--brand-primary)]/30 bg-[var(--brand-aura)]/70 px-3.5 text-[12.5px] font-semibold text-[var(--brand-tertiary)] transition-[background-color,border-color] duration-150 hover:bg-[var(--brand-aura)] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
                                >
                                  Aktifkan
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
            </section>

            <aside
              aria-label="Prediktor IPK Target"
              className="card-studio flex flex-col justify-between gap-5 p-5 sm:p-6"
            >
              <div className="space-y-4">
                <div>
                  <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[var(--text)]">
                    Prediktor IPK Target
                  </h2>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="target-gpa"
                      className="text-[13px] font-medium text-[var(--text)]"
                    >
                      Target IPK (0.00 - 4.00)
                    </label>
                    <span className="tabular-nums text-[14px] font-semibold text-[var(--brand-primary)] dark:text-[var(--brand-tertiary)]">
                      {Number.isFinite(parsedTarget)
                        ? parsedTarget.toFixed(2)
                        : "0.00"}
                    </span>
                  </div>

                  <div>
                    <label htmlFor="target-gpa-slider" className="sr-only">
                      Geser target IPK antara 2.50 dan 4.00
                    </label>
                    <input
                      id="target-gpa-slider"
                      type="range"
                      min={2.5}
                      max={4}
                      step={0.01}
                      value={sliderValue}
                      onChange={(e) =>
                        setTargetGpa(Number(e.target.value).toFixed(2))
                      }
                      className="h-2 w-full cursor-pointer accent-[var(--brand-primary)]"
                    />
                    <div className="mt-1 flex justify-between text-[13px] tabular-nums text-[var(--text-muted)]">
                      <span>2.50</span>
                      <span>3.25</span>
                      <span>4.00</span>
                    </div>
                  </div>

                  <input
                    id="target-gpa"
                    type="number"
                    min={0}
                    max={4}
                    step="0.01"
                    value={targetGpa}
                    onChange={(e) => setTargetGpa(e.target.value)}
                    className="tabular-nums min-h-[42px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-[14px] text-[var(--text)] transition-[border-color] duration-150 focus:border-[var(--brand-primary)] motion-reduce:transition-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="upcoming-credits"
                    className="block text-[13px] font-medium text-[var(--text)]"
                  >
                    Rencana SKS Mendatang
                  </label>
                  <input
                    id="upcoming-credits"
                    type="number"
                    min={1}
                    max={40}
                    value={upcomingCredits}
                    onChange={(e) => setUpcomingCredits(e.target.value)}
                    className="tabular-nums min-h-[42px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-[14px] text-[var(--text)] transition-[border-color] duration-150 focus:border-[var(--brand-primary)] motion-reduce:transition-none"
                  />
                </div>
              </div>

              <div
                className={cn(
                  "rounded-2xl border p-4 transition-[background-color,border-color] duration-150 motion-reduce:transition-none",
                  requiredSemesterGpa === null
                    ? "border-[var(--border)] bg-[var(--surface-muted)]/55"
                    : requiredSemesterGpa > 4
                      ? "border-[var(--danger)]/35 bg-[var(--danger)]/8"
                      : "border-[var(--brand-primary)]/30 bg-[var(--brand-aura)]/60"
                )}
              >
                {requiredSemesterGpa === null ? (
                  <p className="text-[13px] text-[var(--text-muted)]">
                    Isi target IPK (0.00-4.00) dan SKS &gt; 0.
                  </p>
                ) : requiredSemesterGpa > 4 ? (
                  <div className="space-y-1.5">
                    <div className="text-[13px] font-semibold text-[var(--danger)]">
                      Target di luar jangkauan
                    </div>
                    <p className="text-[13px] leading-relaxed text-[var(--danger)]">
                      Minimal rata-rata{" "}
                      <span className="tabular-nums font-semibold">
                        {requiredSemesterGpa.toFixed(2)}
                      </span>{" "}
                      untuk{" "}
                      <span className="tabular-nums font-semibold">
                        {parsedUpcoming}
                      </span>{" "}
                      SKS berikutnya.
                    </p>
                  </div>
                ) : requiredSemesterGpa <= 0 ? (
                  <div className="space-y-1.5">
                    <div className="text-[13px] font-semibold text-[var(--brand-tertiary)]">
                      Target sudah tercapai
                    </div>
                    <p className="text-[13px] leading-relaxed text-[var(--text)]">
                      IPK saat ini memenuhi target{" "}
                      <span className="tabular-nums font-semibold">
                        {parsedTarget.toFixed(2)}
                      </span>
                      .
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <div className="text-[13px] font-medium text-[var(--brand-tertiary)]">
                      IP Minimal Dibutuhkan
                    </div>
                    <div className="tabular-nums text-[30px] font-semibold leading-none tracking-[-0.03em] text-[var(--brand-primary)] dark:text-[var(--brand-tertiary)]">
                      {requiredSemesterGpa.toFixed(2)}
                    </div>
                    <p className="text-[13px] leading-relaxed text-[var(--text-muted)]">
                      Minimal rata-rata{" "}
                      <span className="tabular-nums font-semibold text-[var(--text)]">
                        {requiredSemesterGpa.toFixed(2)}
                      </span>{" "}
                      untuk{" "}
                      <span className="tabular-nums font-semibold text-[var(--text)]">
                        {parsedUpcoming}
                      </span>{" "}
                      SKS berikutnya.
                    </p>
                  </div>
                )}
              </div>
            </aside>
          </div>
        </>
      ) : null}
    </div>
  );
}
