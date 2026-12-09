import {
  calculateGpa,
  courseRubricSchema,
  evaluateCourseRubric,
  getComponentEffectiveEvaluation,
  LETTER_GRADES,
  predictRequiredGpa,
  resolveCourseGrade,
  resolveEffectiveRubric,
  type Course,
  type CoursesListResponse,
  type CreateCourseInput,
  type CourseRubric,
  type LetterGrade,
  type UpdateCourseInput,
} from "@ddp/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  CourseRubricInspector,
  type RubricSaveStatus,
} from "@/components/gpa/CourseRubricInspector";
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
type CoursesViewMode = "inspector" | "table";

const CREDIT_OPTIONS = [1, 2, 3, 4, 5, 6] as const;
const SEMESTER_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8] as const;
const GPA_SEMESTER_STORAGE_KEY = "sceleflow-gpa-semester-v1";
const GPA_FOCUS_COURSE_STORAGE_KEY = "gpa-focus-course-id";
const GPA_COURSES_QUERY_KEY = [
  "courses",
  "all",
  { includeExcluded: true },
] as const;

function readCachedGpaSemester(): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(GPA_SEMESTER_STORAGE_KEY);
    if (!raw) return null;
    const trimmed = raw.trim();
    if (trimmed === "all") return "all";
    const parsed = Number(trimmed);
    if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 14) {
      return String(parsed);
    }
    return null;
  } catch {
    return null;
  }
}

function writeCachedGpaSemester(value: string) {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(GPA_SEMESTER_STORAGE_KEY, value);
  } catch {
    // Abaikan jika storage tidak tersedia atau penuh
  }
}

function applyCoursePatch<T extends Course>(course: T, patch: UpdateCourseInput): T {
  const nextCredits =
    patch.credits !== undefined ? Number(patch.credits) : course.credits;
  const nextSemester =
    patch.semester !== undefined ? Number(patch.semester) : course.semester;
  const nextIsExcluded =
    patch.isExcluded !== undefined ? patch.isExcluded : course.isExcluded;

  let nextRubric: CourseRubric | null = course.rubric;
  if (patch.rubric === null) {
    nextRubric = null;
  } else if (patch.rubric !== undefined) {
    const parsedRubric = courseRubricSchema.safeParse(patch.rubric);
    if (parsedRubric.success) {
      nextRubric = parsedRubric.data;
    }
  }

  const hasGradeOverride =
    patch.letterGrade !== undefined || patch.numericScore !== undefined;

  let nextNumericScore = course.numericScore;
  let nextLetter = course.letterGrade;
  let nextGradePoint = course.gradePoint;

  if (hasGradeOverride) {
    const parsedNumeric =
      typeof patch.numericScore === "number"
        ? patch.numericScore
        : patch.numericScore === null
          ? null
          : undefined;
    const resolved = resolveCourseGrade({
      numericScore: parsedNumeric,
      letterGrade:
        patch.letterGrade !== undefined ? patch.letterGrade : undefined,
    });
    nextNumericScore = resolved.numericScore;
    nextLetter = resolved.letterGrade;
    nextGradePoint = resolved.gradePoint;
  } else if (
    patch.rubric !== undefined &&
    nextRubric &&
    nextRubric.gradeMode !== "manual"
  ) {
    const evaluated = evaluateCourseRubric(nextRubric);
    if (evaluated.gradedWeight === 0) {
      nextNumericScore = null;
      nextLetter = null;
      nextGradePoint = null;
    } else {
      const resolved = resolveCourseGrade({
        numericScore: evaluated.effectiveScore,
      });
      nextNumericScore = resolved.numericScore;
      nextLetter = resolved.letterGrade;
      nextGradePoint = resolved.gradePoint;
    }
  }

  return {
    ...course,
    semester: nextSemester,
    isExcluded: nextIsExcluded,
    credits: nextCredits,
    numericScore: nextNumericScore,
    letterGrade: nextLetter,
    gradePoint: nextGradePoint,
    rubric: nextRubric,
    updatedAt: Date.now(),
  };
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
  const [cachedSemesterPref, setCachedSemesterPref] = useState<string | null>(
    () => readCachedGpaSemester()
  );
  const [viewMode, setViewMode] = useState<CoursesViewMode>("inspector");
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [excludedOpen, setExcludedOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const [demoCourses, setDemoCourses] = useState<DemoSemester1Course[]>(() =>
    cloneDemoCourses()
  );
  const [demoModified, setDemoModified] = useState(false);

  const [pendingPatches, setPendingPatches] = useState<
    Record<string, UpdateCourseInput>
  >({});
  const [saveStatusByCourse, setSaveStatusByCourse] = useState<
    Record<string, RubricSaveStatus>
  >({});
  const [saveErrorByCourse, setSaveErrorByCourse] = useState<
    Record<string, string | null>
  >({});

  const gpaFocusConsumedRef = useRef(false);
  const rubricTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map()
  );
  const pendingPatchRef = useRef<Map<string, UpdateCourseInput>>(new Map());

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

  useEffect(() => {
    const timers = rubricTimersRef.current;
    return () => {
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  const authQuery = useQuery({
    queryKey: ["auth-me"],
    queryFn: api.auth.me,
    retry: false,
    staleTime: 60_000,
  });

  const authUser = authQuery.data?.authenticated ? authQuery.data.user : null;
  const mode: DataMode = authUser
    ? "local"
    : (modeOverride ?? (authQuery.isLoading ? "local" : "preview"));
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
    onSuccess: (data) => {
      const createdSem = String(data.course.semester);
      setCachedSemesterPref(createdSem);
      writeCachedGpaSemester(createdSem);
      setSelectedCourseId(data.course.id);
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
      setSaveStatusByCourse((prev) => ({ ...prev, [id]: "saving" }));
      setSaveErrorByCourse((prev) => ({ ...prev, [id]: null }));

      await queryClient.cancelQueries({ queryKey: ["courses"] });
      const previous =
        queryClient.getQueryData<CoursesListResponse>(GPA_COURSES_QUERY_KEY);

      if (previous) {
        const nextCourses = previous.courses.map((course) =>
          course.id === id ? applyCoursePatch(course, patch) : course
        );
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

      return { previous, id };
    },
    onSuccess: (_data, vars) => {
      setPendingPatches((prev) => {
        if (!(vars.id in prev)) return prev;
        const next = { ...prev };
        delete next[vars.id];
        return next;
      });
      setSaveStatusByCourse((prev) => ({ ...prev, [vars.id]: "saved" }));
      setSaveErrorByCourse((prev) => ({ ...prev, [vars.id]: null }));
    },
    onError: (err, vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(GPA_COURSES_QUERY_KEY, context.previous);
      }
      setSaveStatusByCourse((prev) => ({ ...prev, [vars.id]: "error" }));
      setSaveErrorByCourse((prev) => ({ ...prev, [vars.id]: err.message }));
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

  const flushPendingSave = useCallback(
    (courseId: string) => {
      const existingTimer = rubricTimersRef.current.get(courseId);
      if (existingTimer) {
        clearTimeout(existingTimer);
        rubricTimersRef.current.delete(courseId);
      }
      const queuedPatch = pendingPatchRef.current.get(courseId);
      if (queuedPatch) {
        pendingPatchRef.current.delete(courseId);
        updateCourseMutation.mutate({ id: courseId, patch: queuedPatch });
      }
    },
    [updateCourseMutation]
  );

  function handleResetDemo() {
    setDemoCourses(cloneDemoCourses());
    setDemoModified(false);
    setSearchQuery("");
  }

  function handleDemoUpdate(id: string, patch: UpdateCourseInput) {
    setDemoCourses((prev) =>
      prev.map((course) =>
        course.id === id ? applyCoursePatch(course, patch) : course
      )
    );
    setDemoModified(true);
  }

  function handleDemoDelete(id: string) {
    setDemoCourses((prev) => prev.filter((course) => course.id !== id));
    setDemoModified(true);
  }

  const handleCourseUpdate = useCallback(
    (
      courseId: string,
      patch: UpdateCourseInput,
      options?: { immediate?: boolean }
    ) => {
      if (isPreview) {
        handleDemoUpdate(courseId, patch);
        return;
      }

      if (options?.immediate) {
        const existingTimer = rubricTimersRef.current.get(courseId);
        if (existingTimer) {
          clearTimeout(existingTimer);
          rubricTimersRef.current.delete(courseId);
        }
        const mergedPatch: UpdateCourseInput = {
          ...(pendingPatchRef.current.get(courseId) ?? {}),
          ...patch,
        };
        pendingPatchRef.current.delete(courseId);
        setPendingPatches((prev) => ({
          ...prev,
          [courseId]: mergedPatch,
        }));
        updateCourseMutation.mutate({ id: courseId, patch: mergedPatch });
        return;
      }

      const mergedPatch: UpdateCourseInput = {
        ...(pendingPatchRef.current.get(courseId) ?? {}),
        ...patch,
      };
      pendingPatchRef.current.set(courseId, mergedPatch);
      setPendingPatches((prev) => ({
        ...prev,
        [courseId]: mergedPatch,
      }));
      setSaveStatusByCourse((prev) => ({ ...prev, [courseId]: "dirty" }));
      setSaveErrorByCourse((prev) => ({ ...prev, [courseId]: null }));

      const existingTimer = rubricTimersRef.current.get(courseId);
      if (existingTimer) {
        clearTimeout(existingTimer);
      }

      const timer = setTimeout(() => {
        rubricTimersRef.current.delete(courseId);
        const toSend = pendingPatchRef.current.get(courseId);
        if (!toSend) return;
        pendingPatchRef.current.delete(courseId);
        updateCourseMutation.mutate({ id: courseId, patch: toSend });
      }, 450);

      rubricTimersRef.current.set(courseId, timer);
    },
    [isPreview, updateCourseMutation]
  );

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

    const safeSemester =
      Number.isInteger(parsedSemester) &&
      parsedSemester >= 1 &&
      parsedSemester <= 14
        ? parsedSemester
        : 1;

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

      const newId = `demo-course-${Date.now()}`;
      const simulatedCourse: DemoSemester1Course = {
        id: newId,
        code: code.trim() || `SIM-${demoCourses.length + 1}`,
        shortCode: shortCode || "SIM",
        name: cleanName,
        semester: safeSemester,
        semesterLabel:
          safeSemester === 1 ? DEMO_SEMESTER1_TERM : `Semester ${safeSemester}`,
        isCurrentSemester: true,
        isExcluded: false,
        credits: parsedCredits,
        numericScore: resolved.numericScore,
        letterGrade: resolved.letterGrade,
        gradePoint: resolved.gradePoint,
        source: "manual",
        lmsCourseId: null,
        rubric: null,
        lmsGradeItems: [],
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
      setCachedSemesterPref(String(safeSemester));
      writeCachedGpaSemester(String(safeSemester));
      setSelectedCourseId(newId);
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
      semester: safeSemester,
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
    () =>
      rawLocalCourses
        .filter((course) => !course.isExcluded)
        .map((course) => {
          const patch = pendingPatches[course.id];
          return patch ? applyCoursePatch(course, patch) : course;
        }),
    [rawLocalCourses, pendingPatches]
  );

  const excludedCourses = useMemo(
    () => rawLocalCourses.filter((course) => course.isExcluded),
    [rawLocalCourses]
  );

  const courses: ReadonlyArray<Course | DemoSemester1Course> = isPreview
    ? demoCourses
    : activeLocalCourses;

  const availableSemesters = useMemo(() => {
    const semSet = new Set<number>();
    for (const course of courses) {
      if (Number.isInteger(course.semester) && course.semester >= 1) {
        semSet.add(course.semester);
      }
    }
    return [...semSet].sort((a, b) => a - b);
  }, [courses]);

  const defaultSemesterKey = useMemo(() => {
    const currentSemesters = courses
      .filter((c) => c.isCurrentSemester)
      .map((c) => c.semester);
    if (currentSemesters.length > 0) {
      return String(Math.max(...currentSemesters));
    }
    if (availableSemesters.length > 0) {
      return String(availableSemesters[availableSemesters.length - 1]);
    }
    return "all";
  }, [courses, availableSemesters]);

  const selectedScope = useMemo(() => {
    if (isLocalLoading) {
      return cachedSemesterPref ?? "all";
    }
    if (cachedSemesterPref === "all") {
      return "all";
    }
    if (cachedSemesterPref !== null) {
      const parsed = Number(cachedSemesterPref);
      if (availableSemesters.includes(parsed)) {
        return String(parsed);
      }
    }
    return defaultSemesterKey;
  }, [
    isLocalLoading,
    cachedSemesterPref,
    availableSemesters,
    defaultSemesterKey,
  ]);

  const selectedSemesterNumber =
    selectedScope === "all" ? null : Number(selectedScope);

  function handleSelectSemesterScope(nextScope: string) {
    setCachedSemesterPref(nextScope);
    writeCachedGpaSemester(nextScope);
  }

  // Direct connection from Tugas: a graded task's score hands off the
  // course id via sessionStorage ("gpa-focus-course-id"). Consume it
  // once courses are available (preview demo ids and local ids alike —
  // `courses` already resolves to the active mode's pool above).
  useEffect(() => {
    if (gpaFocusConsumedRef.current) return;
    if (courses.length === 0) return;

    let focusCourseId: string | null = null;
    try {
      focusCourseId = window.sessionStorage.getItem(
        GPA_FOCUS_COURSE_STORAGE_KEY
      );
    } catch {
      return;
    }
    if (!focusCourseId) return;

    gpaFocusConsumedRef.current = true;
    try {
      window.sessionStorage.removeItem(GPA_FOCUS_COURSE_STORAGE_KEY);
    } catch {
      // Storage may be unavailable — focus already captured.
    }

    const course = courses.find((c) => c.id === focusCourseId);
    if (!course) return;

    if (
      selectedScope !== "all" &&
      Number(selectedScope) !== course.semester
    ) {
      setCachedSemesterPref(String(course.semester));
      writeCachedGpaSemester(String(course.semester));
    }
    setSelectedCourseId(course.id);
    setViewMode("inspector");
  }, [courses, selectedScope]);

  function openComposerForSemester(targetSemester?: number) {
    const fallbackSem =
      selectedSemesterNumber ??
      availableSemesters[availableSemesters.length - 1] ??
      1;
    setSemester(String(targetSemester ?? fallbackSem));
    setFormError(null);
    setComposerOpen(true);
  }

  const nextNewSemesterNumber =
    (availableSemesters[availableSemesters.length - 1] ?? 0) + 1;

  const scopedCourses = useMemo(() => {
    // EPT (incl. legacy MPK Bahasa Inggris records) is not a regular course:
    // it is tracked as a Semester-1 done/not-done status on /curriculum,
    // with a direct letter grade and no numeric score.
    const visibleCourses = courses.filter(
      (course) => course.code !== "EPT" && course.code !== "UIGE600003"
    );
    if (selectedSemesterNumber === null) return visibleCourses;
    return visibleCourses.filter(
      (course) => course.semester === selectedSemesterNumber
    );
  }, [courses, selectedSemesterNumber]);

  const cumulativeSummary = useMemo(() => calculateGpa(courses), [courses]);
  const semesterSummary = useMemo(
    () => calculateGpa(scopedCourses),
    [scopedCourses]
  );

  const filteredCourses = useMemo(() => {
    const trimmed = searchQuery.trim().toLowerCase();
    if (!trimmed) return scopedCourses;
    return scopedCourses.filter(
      (course) =>
        course.name.toLowerCase().includes(trimmed) ||
        course.code.toLowerCase().includes(trimmed) ||
        (isDemoCourse(course) &&
          course.shortCode.toLowerCase().includes(trimmed))
    );
  }, [scopedCourses, searchQuery]);

  const activeCourse = useMemo(() => {
    if (filteredCourses.length === 0) return null;
    if (selectedCourseId) {
      const match = filteredCourses.find((c) => c.id === selectedCourseId);
      if (match) return match;
    }
    return filteredCourses[0];
  }, [filteredCourses, selectedCourseId]);

  const parsedTarget = Number(targetGpa);
  const parsedUpcoming = Number(upcomingCredits);
  const requiredSemesterGpa = predictRequiredGpa(
    cumulativeSummary.gpa,
    cumulativeSummary.gradedCredits,
    parsedTarget,
    parsedUpcoming
  );

  const primarySummary =
    selectedSemesterNumber !== null ? semesterSummary : cumulativeSummary;
  const upcomingCountDisplay =
    Number.isFinite(parsedUpcoming) && parsedUpcoming > 0 ? parsedUpcoming : 0;

  return (
    <div className="space-y-5">
      <header className="flex flex-col justify-between gap-4 pb-1 lg:flex-row lg:items-center lg:gap-6">
        <div className="min-w-0">
          <h1 className="text-[28px] font-medium leading-[1.12] tracking-[-0.03em] text-[var(--text)] sm:text-[32px]">
            Nilai &amp; Simulasi IPK
          </h1>
          {isPreview && !authUser ? (
            <p className="mt-1.5 text-[13.5px] text-[var(--text-muted)]">
              Mode Demo
              {" · "}
              <Link
                to="/login"
                className="font-medium text-[var(--brand-primary)] underline-offset-4 hover:underline"
              >
                Masuk
              </Link>
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 lg:justify-end">
          {!isGuestAccountView && courses.length > 0 ? (
            <nav
              aria-label="Filter semester"
              className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:rounded-full"
            >
              <button
                type="button"
                aria-pressed={selectedScope === "all"}
                onClick={() => handleSelectSemesterScope("all")}
                className={cn(
                  "relative z-10 h-8 cursor-pointer rounded-full px-3 text-[13px] whitespace-nowrap transition-[color] duration-150 motion-reduce:transition-none",
                  selectedScope === "all"
                    ? "font-semibold text-white"
                    : "font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
                )}
              >
                {selectedScope === "all" ? (
                  <motion.span
                    layoutId="gpa-semester-pill"
                    transition={
                      shouldReduceMotion
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 440, damping: 34 }
                    }
                    aria-hidden="true"
                    className="absolute inset-0 -z-10 rounded-full bg-[var(--brand-primary)]"
                  />
                ) : null}
                Semua
              </button>

              {availableSemesters.map((semNum) => {
                const key = String(semNum);
                const isActive = selectedScope === key;
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => handleSelectSemesterScope(key)}
                    className={cn(
                      "tabular-nums relative z-10 h-8 cursor-pointer rounded-full px-3 text-[13px] whitespace-nowrap transition-[color] duration-150 motion-reduce:transition-none",
                      isActive
                        ? "font-semibold text-white"
                        : "font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
                    )}
                  >
                    {isActive ? (
                      <motion.span
                        layoutId="gpa-semester-pill"
                        transition={
                          shouldReduceMotion
                            ? { duration: 0 }
                            : { type: "spring", stiffness: 440, damping: 34 }
                        }
                        aria-hidden="true"
                        className="absolute inset-0 -z-10 rounded-full bg-[var(--brand-primary)]"
                      />
                    ) : null}
                    Sem {semNum}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => openComposerForSemester(nextNewSemesterNumber)}
                aria-label={`Tambah mata kuliah Semester ${nextNewSemesterNumber}`}
                className="tabular-nums inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-dashed border-[var(--border)] px-2.5 text-[12.5px] font-medium text-[var(--text-muted)] transition-[background-color,color,border-color] duration-150 hover:border-[var(--brand-primary)]/40 hover:bg-[var(--surface-muted)] hover:text-[var(--text)] motion-reduce:transition-none"
              >
                <PlusIcon />
                <span>Sem {nextNewSemesterNumber}</span>
              </button>
            </nav>
          ) : null}

          {!authUser && !authQuery.isLoading ? (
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
          ) : null}

          {!isGuestAccountView ? (
            <button
              type="button"
              aria-expanded={composerOpen}
              aria-controls="course-composer-panel"
              onClick={() => {
                if (composerOpen) {
                  setComposerOpen(false);
                } else {
                  openComposerForSemester();
                }
              }}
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
                  <span>Tambah Matkul</span>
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
                          : "Masukkan mata kuliah untuk semester mana saja, lalu atur bobot komponen BRP-nya."}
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
                        placeholder="Contoh: Dasar-Dasar Pemrograman 2"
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

          {/* Unified 4-Column Top Summary & Target IPK Strip */}
          <section
            aria-label="Ringkasan capaian IPS, IPK, dan target"
            className="card-studio p-5 sm:p-6"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-0">
              <div className="flex flex-col justify-between gap-1.5 lg:pr-5">
                <span className="tabular-nums text-[13px] font-medium text-[var(--text-muted)]">
                  {selectedSemesterNumber !== null
                    ? `IPS Sem ${selectedSemesterNumber}`
                    : isPreview
                      ? "IPS Estimasi"
                      : "IPK Kumulatif"}
                </span>
                <div className="flex items-baseline gap-2">
                  <span className="tabular-nums text-[26px] font-semibold leading-none tracking-[-0.03em] text-[var(--text)] sm:text-[28px]">
                    {primarySummary.gradedCredits > 0
                      ? primarySummary.gpa.toFixed(2)
                      : "0.00"}
                  </span>
                  <span className="tabular-nums text-[13px] text-[var(--text-muted)]">
                    / 4.00
                  </span>
                </div>
              </div>

              {selectedSemesterNumber !== null ? (
                <div className="flex flex-col justify-between gap-1.5 border-t border-[var(--border)]/80 pt-3.5 sm:border-t-0 sm:border-l sm:pl-5 sm:pt-0 lg:px-5">
                  <span className="text-[13px] font-medium text-[var(--text-muted)]">
                    IPK Kumulatif
                  </span>
                  <div className="flex items-baseline gap-2">
                    <span className="tabular-nums text-[26px] font-semibold leading-none tracking-[-0.03em] text-[var(--brand-primary)] dark:text-[var(--brand-tertiary)] sm:text-[28px]">
                      {cumulativeSummary.gradedCredits > 0
                        ? cumulativeSummary.gpa.toFixed(2)
                        : "0.00"}
                    </span>
                    <span className="tabular-nums text-[13px] text-[var(--text-muted)]">
                      {cumulativeSummary.gradedCredits} SKS bernilai
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col justify-between gap-1.5 border-t border-[var(--border)]/80 pt-3.5 sm:border-t-0 sm:border-l sm:pl-5 sm:pt-0 lg:px-5">
                  <span className="text-[13px] font-medium text-[var(--text-muted)]">
                    SKS Dinilai
                  </span>
                  <div className="flex items-baseline gap-2">
                    <span className="tabular-nums text-[26px] font-semibold leading-none tracking-[-0.03em] text-[var(--brand-primary)] dark:text-[var(--brand-tertiary)] sm:text-[28px]">
                      {cumulativeSummary.gradedCredits}
                    </span>
                    <span className="tabular-nums text-[13px] text-[var(--text-muted)]">
                      dari {cumulativeSummary.totalCredits} SKS
                    </span>
                  </div>
                </div>
              )}

              <div className="flex flex-col justify-between gap-1.5 border-t border-[var(--border)]/80 pt-3.5 lg:border-t-0 lg:border-l lg:px-5 lg:pt-0">
                <span className="text-[13px] font-medium text-[var(--text-muted)]">
                  Beban Studi
                </span>
                <div className="flex items-baseline gap-2">
                  <span className="tabular-nums text-[26px] font-semibold leading-none tracking-[-0.03em] text-[var(--text)] sm:text-[28px]">
                    {primarySummary.totalCredits}
                  </span>
                  <span className="tabular-nums text-[13px] text-[var(--text-muted)]">
                    SKS · {scopedCourses.length} matkul
                  </span>
                </div>
              </div>

              <div className="flex flex-col justify-between gap-1 border-t border-[var(--border)]/80 pt-3.5 sm:border-l sm:pl-5 lg:border-t-0 lg:pl-5 lg:pt-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-medium text-[var(--text-muted)]">
                    Target IPK
                  </span>
                  {requiredSemesterGpa === null ? (
                    <span className="tabular-nums text-[12.5px] font-semibold text-[var(--text-muted)]">
                      -
                    </span>
                  ) : requiredSemesterGpa > 4 ? (
                    <span className="tabular-nums text-[12.5px] font-semibold text-[var(--danger)]">
                      Di luar batas ({requiredSemesterGpa.toFixed(2)})
                    </span>
                  ) : requiredSemesterGpa <= 0 ? (
                    <span className="tabular-nums text-[12.5px] font-semibold text-[var(--success)]">
                      Tercapai
                    </span>
                  ) : (
                    <span className="tabular-nums text-[12.5px] font-semibold text-[var(--brand-primary)] dark:text-[var(--brand-tertiary)]">
                      Min IP {requiredSemesterGpa.toFixed(2)}
                    </span>
                  )}
                </div>

                <div className="mt-2 flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    max={4}
                    step="0.01"
                    aria-label="Target IPK"
                    value={targetGpa}
                    onChange={(e) => setTargetGpa(e.target.value)}
                    className="tabular-nums h-9 w-20 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 text-[13.5px] font-semibold text-[var(--text)] transition-[border-color] duration-150 focus:border-[var(--brand-primary)] motion-reduce:transition-none"
                  />
                  <span className="text-[12px] text-[var(--text-muted)]">
                    di
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={40}
                    aria-label="Rencana SKS mendatang"
                    value={upcomingCredits}
                    onChange={(e) => setUpcomingCredits(e.target.value)}
                    className="tabular-nums h-9 w-16 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 text-[13.5px] font-semibold text-[var(--text)] transition-[border-color] duration-150 focus:border-[var(--brand-primary)] motion-reduce:transition-none"
                  />
                  <span className="text-[12px] text-[var(--text-muted)]">
                    SKS
                  </span>
                </div>

                <p className="tabular-nums mt-1.5 text-[12px] text-[var(--text-muted)]">
                  Rata-rata di {upcomingCountDisplay} SKS depan
                </p>
              </div>
            </div>
          </section>

          {/* Flat Workspace Toolbar */}
          {!isLocalLoading &&
          !localError &&
          (courses.length > 0 || (!isPreview && excludedCourses.length > 0)) ? (
            <div className="flex flex-col justify-between gap-3 pt-1 sm:flex-row sm:items-center">
              <div className="flex flex-wrap items-center gap-2">
                {scopedCourses.length > 0 ? (
                  <div
                    role="group"
                    aria-label="Mode tampilan daftar mata kuliah"
                    className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface)] p-1 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                  >
                    {(
                      [
                        { id: "inspector", label: "Rincian Matkul" },
                        { id: "table", label: "Tabel Ringkas" },
                      ] as const
                    ).map((tab) => {
                      const active = viewMode === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setViewMode(tab.id)}
                          className={cn(
                            "h-8 cursor-pointer rounded-full px-3.5 text-[13px] whitespace-nowrap transition-[background-color,color] duration-150 motion-reduce:transition-none",
                            active
                              ? "bg-[var(--surface-muted)] font-semibold text-[var(--text)]"
                              : "font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
                          )}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {scopedCourses.length > 0 ? (
                  <div className="w-full sm:w-56">
                    <div className="flex h-10 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-[border-color] duration-150 focus-within:border-[var(--brand-primary)] motion-reduce:transition-none">
                      <SearchIcon />
                      <input
                        id="gpa-course-search"
                        type="search"
                        aria-label="Filter mata kuliah"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Cari matkul..."
                        className="w-full min-w-0 bg-transparent text-[13px] text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none"
                      />
                    </div>
                  </div>
                ) : null}

                {isPreview && demoModified ? (
                  <button
                    type="button"
                    onClick={handleResetDemo}
                    className="inline-flex h-10 cursor-pointer items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 text-[13px] font-medium text-[var(--text)] shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-[background-color] duration-150 hover:bg-[var(--surface-muted)] motion-reduce:transition-none"
                  >
                    Reset Demo
                  </button>
                ) : null}

                {!isPreview && excludedCourses.length > 0 ? (
                  <button
                    type="button"
                    aria-expanded={excludedOpen}
                    aria-controls="gpa-excluded-courses"
                    onClick={() => setExcludedOpen((prev) => !prev)}
                    className={cn(
                      "tabular-nums inline-flex h-10 cursor-pointer items-center rounded-full border px-3.5 text-[13px] font-medium whitespace-nowrap transition-[background-color,border-color,color] duration-150 motion-reduce:transition-none",
                      excludedOpen
                        ? "border-[var(--brand-primary)]/40 bg-[var(--brand-aura)]/70 text-[var(--brand-tertiary)]"
                        : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
                    )}
                  >
                    Kelas Materi ({excludedCourses.length})
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}

          <AnimatePresence initial={false}>
            {!isPreview && excludedCourses.length > 0 && excludedOpen ? (
              <motion.section
                id="gpa-excluded-courses"
                key="gpa-excluded-drawer"
                aria-label="Daftar kelas materi"
                initial={
                  shouldReduceMotion
                    ? { opacity: 1 }
                    : { opacity: 0, height: 0, y: -4 }
                }
                animate={{ opacity: 1, height: "auto", y: 0 }}
                exit={
                  shouldReduceMotion
                    ? { opacity: 0 }
                    : { opacity: 0, height: 0, y: -4 }
                }
                transition={
                  shouldReduceMotion
                    ? { duration: 0 }
                    : { duration: 0.22, ease: [0.22, 1, 0.36, 1] }
                }
                className="overflow-hidden"
              >
                <div className="card-studio p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
                    <div>
                      <h2 className="tabular-nums text-[15px] font-semibold tracking-[-0.01em] text-[var(--text)]">
                        Kelas Materi ({excludedCourses.length})
                      </h2>
                      <p className="text-[12.5px] text-[var(--text-muted)]">
                        Mata kuliah di daftar ini tidak dihitung ke IPS maupun
                        IPK.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setExcludedOpen(false)}
                      className="inline-flex h-8 cursor-pointer items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 text-[12.5px] font-medium text-[var(--text-muted)] transition-[background-color,color] duration-150 hover:bg-[var(--surface-muted)] hover:text-[var(--text)] motion-reduce:transition-none"
                    >
                      Tutup
                    </button>
                  </div>

                  <div className="divide-y divide-[var(--border)]/70 border-t border-[var(--border)]/70">
                    {excludedCourses.map((course) => {
                      const isRestorePending =
                        updateCourseMutation.isPending &&
                        updateCourseMutation.variables?.id === course.id;
                      return (
                        <div
                          key={course.id}
                          className="flex flex-wrap items-center justify-between gap-3 py-3 text-[13.5px] first:pt-3 last:pb-0"
                        >
                          <div className="min-w-0">
                            <div className="font-medium text-[var(--text)]">
                              {course.name}
                            </div>
                            <div className="tabular-nums mt-0.5 text-[12.5px] text-[var(--text-muted)]">
                              {course.code ? `${course.code} · ` : ""}
                              {course.semesterLabel || `Sem ${course.semester}`}
                              {" · "}
                              {course.credits} SKS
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
                </div>
              </motion.section>
            ) : null}
          </AnimatePresence>

          {/* Course Workspace */}
          {isLocalLoading ? (
            <section className="card-studio p-6">
              <p className="text-[14px] text-[var(--text-muted)]">
                Memuat daftar mata kuliah...
              </p>
            </section>
          ) : localError ? (
            <section className="card-studio p-6">
              <div className="space-y-3 rounded-2xl border border-[var(--danger)]/35 bg-[var(--danger)]/8 p-4">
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
                  {!authUser ? (
                    <button
                      type="button"
                      onClick={() => setModeOverride("preview")}
                      className="inline-flex h-9 cursor-pointer items-center rounded-full bg-[var(--accent)] px-4 text-[13px] font-medium text-[var(--accent-fg)] transition-[opacity] duration-150 hover:opacity-90 motion-reduce:transition-none"
                    >
                      Kembali ke Demo
                    </button>
                  ) : null}
                </div>
              </div>
            </section>
          ) : courses.length === 0 ? (
            <section className="card-studio p-6">
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-muted)]/35 px-6 py-10 text-center">
                <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[var(--text)]">
                  {!isPreview && Boolean(authUser) && !isSceleConnected
                    ? "Sinkronisasi SCELE belum aktif"
                    : "Belum ada mata kuliah tersimpan"}
                </h2>
                <p className="mt-1.5 max-w-md text-[14px] leading-relaxed text-[var(--text-muted)]">
                  {isPreview
                    ? "Semua mata kuliah simulasi dihapus. Reset demo untuk memuat ulang Sem 1–4, atau tambah mata kuliah baru."
                    : Boolean(authUser)
                      ? isSceleConnected
                        ? "SCELE terhubung, tetapi belum ada mata kuliah ditemukan pada sinkronisasi terakhir."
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
                        onClick={() => openComposerForSemester(1)}
                        className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 text-[13px] font-medium text-[var(--accent-fg)] transition-[opacity] duration-150 hover:opacity-90 motion-reduce:transition-none"
                      >
                        <PlusIcon />
                        <span>Tambah Matkul</span>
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
                        onClick={() => openComposerForSemester(1)}
                        className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-[13.5px] font-medium text-[var(--text)] transition-[background-color,border-color] duration-150 hover:bg-[var(--surface-muted)] motion-reduce:transition-none"
                      >
                        <PlusIcon />
                        <span>Tambah Manual</span>
                      </button>
                      {!authUser ? (
                        <button
                          type="button"
                          onClick={() => setModeOverride("preview")}
                          className="inline-flex h-10 cursor-pointer items-center justify-center rounded-full px-3.5 text-[13.5px] font-medium text-[var(--text-muted)] transition-[color,background-color] duration-150 hover:bg-[var(--surface-muted)] hover:text-[var(--text)] motion-reduce:transition-none"
                        >
                          Lihat Demo
                        </button>
                      ) : null}
                    </>
                  )}
                </div>
              </div>
            </section>
          ) : filteredCourses.length === 0 ? (
            <section className="card-studio p-6">
              <div className="rounded-2xl bg-[var(--surface-muted)]/45 p-6 text-center">
                <p className="text-[14px] text-[var(--text-muted)]">
                  {searchQuery.trim()
                    ? `Tidak ada mata kuliah yang cocok dengan "${searchQuery}".`
                    : `Belum ada mata kuliah pada Semester ${selectedSemesterNumber ?? "ini"}.`}
                </p>
                {searchQuery.trim() ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="mt-3 inline-flex h-9 cursor-pointer items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-[13px] font-medium text-[var(--text)] transition-[background-color] duration-150 hover:bg-[var(--surface-muted)] motion-reduce:transition-none"
                  >
                    Reset Pencarian
                  </button>
                ) : null}
              </div>
            </section>
          ) : viewMode === "inspector" ? (
            <div className="space-y-3">
              {/* Mobile Horizontal Course Switcher */}
              <div
                role="listbox"
                aria-label="Pilih mata kuliah"
                className="flex w-full min-w-0 items-center gap-2 overflow-x-auto pb-1 lg:hidden"
              >
                {filteredCourses.map((course) => {
                  const isSelected = activeCourse?.id === course.id;
                  const effectiveRubric = resolveEffectiveRubric(course);
                  const evalSummary = evaluateCourseRubric(effectiveRubric);
                  const isManual = effectiveRubric.gradeMode === "manual";
                  const displayLetter = isManual
                    ? course.letterGrade
                    : evalSummary.gradedWeight > 0
                      ? evalSummary.letterGrade
                      : course.letterGrade;

                  return (
                    <button
                      key={course.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => setSelectedCourseId(course.id)}
                      className={cn(
                        "inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full border px-3.5 text-[13px] whitespace-nowrap transition-[background-color,border-color,color] duration-150 motion-reduce:transition-none",
                        isSelected
                          ? "border-[var(--brand-primary)] bg-[var(--brand-aura)]/70 font-semibold text-[var(--text)]"
                          : "border-[var(--border)] bg-[var(--surface)] font-medium text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
                      )}
                    >
                      <span className="max-w-[180px] truncate">
                        {course.name}
                      </span>
                      <span
                        className={cn(
                          "tabular-nums rounded-full px-1.5 py-0.5 text-[11.5px] font-semibold",
                          displayLetter
                            ? "bg-[var(--surface)] text-[var(--brand-tertiary)]"
                            : "bg-[var(--surface-muted)] text-[var(--text-muted)]"
                        )}
                      >
                        {displayLetter ?? "-"}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Desktop 2-Column Split */}
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start xl:grid-cols-[320px_minmax(0,1fr)]">
                {/* Left Column: Calm Course Selector */}
                <aside
                  aria-label="Daftar pilihan mata kuliah"
                  className="card-studio hidden p-2.5 lg:sticky lg:top-4 lg:block"
                >
                  <div
                    role="listbox"
                    aria-label="Pilih mata kuliah untuk atur bobot dan nilai"
                    className="space-y-1"
                  >
                    {filteredCourses.map((course) => {
                      const isSelected = activeCourse?.id === course.id;
                      const effectiveRubric = resolveEffectiveRubric(course);
                      const evalSummary = evaluateCourseRubric(effectiveRubric);
                      const isManual = effectiveRubric.gradeMode === "manual";
                      const displayLetter = isManual
                        ? course.letterGrade
                        : evalSummary.gradedWeight > 0
                          ? evalSummary.letterGrade
                          : course.letterGrade;
                      const displayScore = isManual
                        ? course.numericScore
                        : evalSummary.gradedWeight > 0
                          ? evalSummary.effectiveScore
                          : course.numericScore;
                      const gradedComponentCount =
                        effectiveRubric.components.filter(
                          (c) => getComponentEffectiveEvaluation(c).gradedCount > 0
                        ).length;
                      const gradedLabel =
                        displayScore !== null
                          ? `${displayScore.toFixed(1)} poin`
                          : evalSummary.gradedWeight > 0 ||
                              gradedComponentCount > 0
                            ? `${gradedComponentCount}/${effectiveRubric.components.length} dinilai`
                            : "Belum dinilai";
                      const weightProgress = Math.min(
                        100,
                        Math.max(0, evalSummary.gradedWeight)
                      );

                      return (
                        <button
                          key={course.id}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => setSelectedCourseId(course.id)}
                          className={cn(
                            "w-full cursor-pointer rounded-2xl border p-3 text-left transition-[background-color,border-color] duration-150 motion-reduce:transition-none",
                            isSelected
                              ? "border-[var(--brand-primary)] bg-[var(--brand-aura)]/50"
                              : "border-transparent bg-transparent hover:border-[var(--border)]/70 hover:bg-[var(--surface-muted)]/45"
                          )}
                        >
                          <div className="flex items-start justify-between gap-2.5">
                            <span className="line-clamp-2 text-[13.5px] font-semibold leading-snug text-[var(--text)]">
                              {course.name}
                            </span>
                            <span
                              className={cn(
                                "tabular-nums shrink-0 rounded-full px-2 py-0.5 text-[11.5px] font-semibold",
                                displayLetter
                                  ? "border border-[var(--brand-primary)]/25 bg-[var(--brand-aura)] text-[var(--brand-tertiary)]"
                                  : "border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]"
                              )}
                            >
                              {displayLetter ?? "-"}
                            </span>
                          </div>

                          <div className="tabular-nums mt-1.5 flex items-center justify-between gap-2 text-[12px] text-[var(--text-muted)]">
                            <span>
                              {course.credits} SKS · Sem {course.semester}
                            </span>
                            <span className="font-medium text-[var(--text)]">
                              {gradedLabel}
                            </span>
                          </div>

                          <div
                            aria-hidden="true"
                            className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]"
                          >
                            <div
                              className={cn(
                                "h-full rounded-full transition-[width] duration-200 motion-reduce:transition-none",
                                weightProgress > 0
                                  ? "bg-[var(--brand-primary)]"
                                  : "bg-transparent"
                              )}
                              style={{ width: `${weightProgress}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </aside>

                {/* Right Column: Sibling Rubric Inspector Sheet */}
                {activeCourse ? (
                  <CourseRubricInspector
                    course={activeCourse}
                    isPreview={isPreview}
                    saveStatus={saveStatusByCourse[activeCourse.id] ?? "idle"}
                    saveError={saveErrorByCourse[activeCourse.id] ?? null}
                    onUpdateCourse={handleCourseUpdate}
                    onFlushPendingSave={flushPendingSave}
                    onMoveToMateri={
                      !isPreview
                        ? (courseId) =>
                            updateCourseMutation.mutate({
                              id: courseId,
                              patch: { isExcluded: true },
                            })
                        : undefined
                    }
                    onDeleteCourse={(courseId) => {
                      if (isPreview) {
                        handleDemoDelete(courseId);
                      } else {
                        deleteMutation.mutate(courseId);
                      }
                    }}
                    isMovingToMateri={
                      !isPreview &&
                      updateCourseMutation.isPending &&
                      updateCourseMutation.variables?.id === activeCourse.id
                    }
                    isDeleting={
                      !isPreview &&
                      deleteMutation.isPending &&
                      deleteMutation.variables === activeCourse.id
                    }
                  />
                ) : null}
              </div>
            </div>
          ) : (
            <section
              aria-label="Tabel ringkas mata kuliah"
              className="card-studio overflow-hidden p-4 sm:p-6"
            >
              <div className="relative overflow-x-auto">
                <table className="w-full min-w-[680px] border-collapse text-left text-[14px]">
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
                                {demoCourse ? ` · ${demoCourse.shortCode}` : ""}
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
                              ? course.numericScore.toFixed(1)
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
                                const manualRubricPatch = course.rubric
                                  ? {
                                      rubric: {
                                        ...course.rubric,
                                        gradeMode: "manual" as const,
                                      },
                                    }
                                  : {};
                                if (isPreview) {
                                  handleDemoUpdate(course.id, {
                                    numericScore: null,
                                    letterGrade: nextLetter,
                                    ...manualRubricPatch,
                                  });
                                } else {
                                  updateCourseMutation.mutate({
                                    id: course.id,
                                    patch: {
                                      numericScore: null,
                                      letterGrade: nextLetter,
                                      ...manualRubricPatch,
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
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedCourseId(course.id);
                                  setViewMode("inspector");
                                }}
                                className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-full border border-[var(--brand-primary)]/30 bg-[var(--brand-aura)]/70 px-3 text-[12.5px] font-semibold text-[var(--brand-tertiary)] transition-[background-color,border-color] duration-150 hover:bg-[var(--brand-aura)] motion-reduce:transition-none"
                              >
                                Atur Bobot
                              </button>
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
            </section>
          )}
        </>
      ) : null}
    </div>
  );
}
