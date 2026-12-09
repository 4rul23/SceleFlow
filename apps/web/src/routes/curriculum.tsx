import {
  calculateGpa,
  detectFasilkomProgram,
  evaluateCurriculum,
  FASILKOM_CURRICULUM,
  getDependencyGraphForCourse,
  getMaxSksFromIps,
  LETTER_GRADES,
  type Course,
  type CurriculumProgramCatalog,
  type EvaluatedCurriculumCourse,
  type FasilkomProgramKey,
  type LetterGrade,
} from "@ddp/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { CourseDetailPanel } from "@/components/curriculum/CourseDetailPanel";
import { CurriculumCard } from "@/components/curriculum/CurriculumCard";
import { CurriculumGraphCanvas } from "@/components/curriculum/CurriculumGraphCanvas";
import { DEMO_SEMESTER1_COURSES } from "@/data/demo-semester1";
import {
  api,
  type CurriculumPlanResponse,
  type SaveCurriculumPlanInput,
} from "@/lib/api";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/curriculum")({
  component: CurriculumPage,
});

type StatusFilter =
  | "all"
  | "sodok"
  | "taking"
  | "completed"
  | "locked";

type CanvasViewMode = "graph" | "list";

interface StoredCurriculumPlan {
  currentSemester: number | null;
  manualCompletedIds: string[];
  plannedSodokIds: string[];
  deferredCompulsoryIds: string[];
}

interface SvgEdge {
  id: string;
  kind: "prereq" | "unlock";
  isSoft: boolean;
  d: string;
}

const SEMESTER_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

const FILTER_TABS: ReadonlyArray<{
  key: StatusFilter;
  label: string;
}> = [
  { key: "all", label: "Semua" },
  { key: "sodok", label: "Bisa Disodok" },
  { key: "taking", label: "Diambil" },
  { key: "completed", label: "Selesai" },
  { key: "locked", label: "Terkunci" },
];

function createEmptyPlan(): StoredCurriculumPlan {
  return {
    currentSemester: null,
    manualCompletedIds: [],
    plannedSodokIds: [],
    deferredCompulsoryIds: [],
  };
}

function createEmptyGuestPlans(): Record<
  FasilkomProgramKey,
  StoredCurriculumPlan
> {
  return {
    ilkom: createEmptyPlan(),
    si: createEmptyPlan(),
    ai: createEmptyPlan(),
  };
}

function inferDefaultSemester(courses: ReadonlyArray<Course>): number {
  const nonExcluded = courses.filter((c) => !c.isExcluded);
  const current = nonExcluded.filter((c) => c.isCurrentSemester);
  if (current.length > 0) {
    return Math.min(8, Math.max(1, Math.max(...current.map((c) => c.semester))));
  }
  if (nonExcluded.length > 0) {
    return Math.min(
      8,
      Math.max(1, Math.max(...nonExcluded.map((c) => c.semester)))
    );
  }
  return 1;
}

function buildConnectorPath(
  containerRect: DOMRect,
  fromRect: DOMRect,
  toRect: DOMRect
): string {
  const fromCenterY = fromRect.top + fromRect.height / 2;
  const toCenterY = toRect.top + toRect.height / 2;
  const verticalSeparation = Math.abs(fromCenterY - toCenterY);

  if (verticalSeparation > 28) {
    const goDown = fromCenterY <= toCenterY;
    const startX = fromRect.left - containerRect.left + fromRect.width / 2;
    const startY =
      (goDown ? fromRect.bottom : fromRect.top) - containerRect.top;
    const endX = toRect.left - containerRect.left + toRect.width / 2;
    const endY = (goDown ? toRect.top : toRect.bottom) - containerRect.top;
    const dy = Math.max(24, Math.abs(endY - startY) * 0.45);
    const c1y = goDown ? startY + dy : startY - dy;
    const c2y = goDown ? endY - dy : endY + dy;

    return `M ${startX.toFixed(1)} ${startY.toFixed(1)} C ${startX.toFixed(1)} ${c1y.toFixed(1)}, ${endX.toFixed(1)} ${c2y.toFixed(1)}, ${endX.toFixed(1)} ${endY.toFixed(1)}`;
  }

  const leftToRight = fromRect.left <= toRect.left;
  const startX =
    (leftToRight ? fromRect.right : fromRect.left) - containerRect.left;
  const startY = fromCenterY - containerRect.top;
  const endX =
    (leftToRight ? toRect.left : toRect.right) - containerRect.left;
  const endY = toCenterY - containerRect.top;

  const dx = Math.max(24, Math.abs(endX - startX) * 0.45);
  const c1x = leftToRight ? startX + dx : startX - dx;
  const c2x = leftToRight ? endX - dx : endX + dx;

  return `M ${startX.toFixed(1)} ${startY.toFixed(1)} C ${c1x.toFixed(1)} ${startY.toFixed(1)}, ${c2x.toFixed(1)} ${endY.toFixed(1)}, ${endX.toFixed(1)} ${endY.toFixed(1)}`;
}

function CurriculumPage() {
  const queryClient = useQueryClient();

  const authQuery = useQuery({
    queryKey: ["auth-me"],
    queryFn: api.auth.me,
    retry: false,
    staleTime: 60_000,
  });

  const authUser = authQuery.data?.authenticated ? authQuery.data.user : null;

  const coursesQuery = useQuery({
    queryKey: ["courses", "all", { includeExcluded: false }],
    queryFn: () =>
      api.courses.list({ scope: "all", includeExcluded: false }),
    enabled: Boolean(authUser),
    retry: false,
    staleTime: 60_000,
  });

  const accountCourses = useMemo<ReadonlyArray<Course>>(() => {
    if (authUser) {
      return coursesQuery.data?.courses ?? [];
    }
    return DEMO_SEMESTER1_COURSES;
  }, [authUser, coursesQuery.data?.courses]);

  const detectedProgram = useMemo<FasilkomProgramKey>(
    () => detectFasilkomProgram(authUser?.studyProgram),
    [authUser?.studyProgram]
  );

  const inferredSemester = useMemo(
    () => inferDefaultSemester(accountCourses),
    [accountCourses]
  );

  const [programOverride, setProgramOverride] =
    useState<FasilkomProgramKey | null>(null);

  const programKey = programOverride ?? detectedProgram;
  const planScopeKey = `${authUser?.id ?? "guest"}:${programKey}`;

  const planQuery = useQuery({
    queryKey: ["curriculum-plan", authUser?.id ?? "guest", programKey],
    queryFn: () => api.curriculum.getPlan(programKey),
    enabled: Boolean(authUser),
    staleTime: 30_000,
  });

  const [guestPlans, setGuestPlans] = useState<
    Record<FasilkomProgramKey, StoredCurriculumPlan>
  >(() => createEmptyGuestPlans());

  const hydratedScopeRef = useRef<string>(planScopeKey);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [viewMode, setViewMode] = useState<CanvasViewMode>("graph");
  const [showElectives, setShowElectives] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [showDependencyLines, setShowDependencyLines] = useState(true);
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [hoveredCourseId, setHoveredCourseId] = useState<string | null>(null);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [focusRequest, setFocusRequest] = useState<{
    courseId: string;
    nonce: number;
  } | null>(null);
  const focusNonceRef = useRef(0);
  const [feedbackMessage, setFeedbackMessage] = useState<{
    tone: "success" | "info" | "error";
    text: string;
  } | null>(null);
  const [singleAddError, setSingleAddError] = useState<string | null>(null);

  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const latestMutationSeqRef = useRef<Map<string, number>>(new Map());

  const savePlanMutation = useMutation({
    mutationFn: (payload: {
      userId: string;
      seq: number;
      input: SaveCurriculumPlanInput;
    }) => {
      const nextRun = saveQueueRef.current.then(() =>
        api.curriculum.savePlan(payload.input)
      );
      saveQueueRef.current = nextRun.then(
        () => undefined,
        () => undefined
      );
      return nextRun;
    },
    onSuccess: (saved, payload) => {
      const scope = `${payload.userId}:${payload.input.programKey}`;
      if (latestMutationSeqRef.current.get(scope) !== payload.seq) {
        return;
      }
      queryClient.setQueryData<CurriculumPlanResponse>(
        ["curriculum-plan", payload.userId, payload.input.programKey],
        saved
      );
    },
    onError: (error, payload) => {
      const scope = `${payload.userId}:${payload.input.programKey}`;
      if (latestMutationSeqRef.current.get(scope) !== payload.seq) {
        return;
      }
      void queryClient.invalidateQueries({
        queryKey: ["curriculum-plan", payload.userId, payload.input.programKey],
      });
      setFeedbackMessage({
        tone: "error",
        text:
          error instanceof Error
            ? error.message
            : "Gagal menyimpan rencana kurikulum ke server.",
      });
    },
  });

  const { mutate: mutateCurriculumPlan } = savePlanMutation;

  const activePlan = useMemo<StoredCurriculumPlan>(() => {
    if (!authUser) {
      return guestPlans[programKey] ?? createEmptyPlan();
    }
    if (!planQuery.data) {
      return createEmptyPlan();
    }
    return {
      currentSemester: planQuery.data.currentSemester,
      manualCompletedIds: planQuery.data.manualCompletedIds,
      plannedSodokIds: planQuery.data.plannedSodokIds,
      deferredCompulsoryIds: planQuery.data.deferredCompulsoryIds,
    };
  }, [authUser, guestPlans, planQuery.data, programKey]);

  const currentSemesterOverride = activePlan.currentSemester;
  const currentSemester = currentSemesterOverride ?? inferredSemester;

  const manualCompletedIds = useMemo(
    () => new Set(activePlan.manualCompletedIds),
    [activePlan.manualCompletedIds]
  );
  const plannedSodokIds = useMemo(
    () => new Set(activePlan.plannedSodokIds),
    [activePlan.plannedSodokIds]
  );
  const deferredCompulsoryIds = useMemo(
    () => new Set(activePlan.deferredCompulsoryIds),
    [activePlan.deferredCompulsoryIds]
  );

  useEffect(() => {
    if (hydratedScopeRef.current === planScopeKey) return;
    hydratedScopeRef.current = planScopeKey;
    setSelectedCourseId(null);
    setHoveredCourseId(null);
    setMobileDetailOpen(false);
    setFocusRequest(null);
  }, [planScopeKey]);

  const gridContainerRef = useRef<HTMLDivElement | null>(null);
  const cardElementsRef = useRef<Map<string, HTMLElement>>(new Map());
  const [svgOverlay, setSvgOverlay] = useState<{
    width: number;
    height: number;
    edges: SvgEdge[];
  }>({ width: 0, height: 0, edges: [] });

  const baseCatalog = FASILKOM_CURRICULUM[programKey];

  const electiveCount = useMemo(
    () =>
      baseCatalog.courses.filter((course) => course.category === "pilihan")
        .length,
    [baseCatalog]
  );

  const catalog = useMemo<CurriculumProgramCatalog>(
    () =>
      showElectives
        ? baseCatalog
        : {
            ...baseCatalog,
            courses: baseCatalog.courses.filter(
              (course) => course.category !== "pilihan"
            ),
          },
    [baseCatalog, showElectives]
  );

  const evaluation = useMemo(
    () =>
      evaluateCurriculum({
        catalog,
        accountCourses,
        currentSemester,
        manualCompletedIds,
        plannedSodokIds,
        deferredCompulsoryIds,
      }),
    [
      accountCourses,
      catalog,
      currentSemester,
      deferredCompulsoryIds,
      manualCompletedIds,
      plannedSodokIds,
    ]
  );

  const { summary, byId, bySemester } = evaluation;

  const byIdMap = useMemo(
    () => new Map<string, EvaluatedCurriculumCourse>(Object.entries(byId)),
    [byId]
  );

  const defaultSelectedCourseId = useMemo(() => {
    const firstSodok = evaluation.items.find(
      (item) => item.status === "sodok"
    );
    if (firstSodok) return firstSodok.course.id;

    const firstTaking = evaluation.items.find(
      (item) => item.status === "taking"
    );
    if (firstTaking) return firstTaking.course.id;

    return evaluation.items[0]?.course.id ?? null;
  }, [evaluation.items]);

  const resolvedSelectedId =
    selectedCourseId && byId[selectedCourseId]
      ? selectedCourseId
      : viewMode === "list"
        ? defaultSelectedCourseId
        : null;

  const selectedItem = resolvedSelectedId
    ? (byId[resolvedSelectedId] ?? null)
    : null;

  const ipsStats = useMemo(() => {
    const active = accountCourses.filter(
      (c) => !c.isExcluded && c.isCurrentSemester
    );
    const pool =
      active.length > 0
        ? active
        : accountCourses.filter((c) => !c.isExcluded);
    const calc = calculateGpa(pool);
    const ips = calc.gradedCredits > 0 ? calc.gpa : null;
    return {
      ips,
      maxSks: getMaxSksFromIps(ips),
    };
  }, [accountCourses]);

  const activeFocusId = hoveredCourseId ?? resolvedSelectedId;

  const dependencyGraph = useMemo(() => {
    if (!activeFocusId) return null;
    return getDependencyGraphForCourse(catalog, activeFocusId);
  }, [catalog, activeFocusId]);

  const directPrereqSet = useMemo(
    () => new Set(dependencyGraph?.directPrereqs ?? []),
    [dependencyGraph]
  );
  const directUnlockSet = useMemo(
    () => new Set(dependencyGraph?.directUnlocks ?? []),
    [dependencyGraph]
  );
  const allRelatedSet = useMemo(() => {
    if (!hoveredCourseId || !dependencyGraph) return null;
    return new Set<string>([
      hoveredCourseId,
      ...dependencyGraph.allPrereqs,
      ...dependencyGraph.allUnlocks,
    ]);
  }, [dependencyGraph, hoveredCourseId]);

  const filteredItems = useMemo(() => {
    const trimmed = searchTerm.trim().toLowerCase();
    return evaluation.items.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) {
        return false;
      }

      if (trimmed) {
        const haystacks = [
          item.course.name,
          item.course.shortName,
          item.course.code,
          ...item.course.aliases,
          ...(item.course.electiveGroup ? [item.course.electiveGroup] : []),
        ];
        const matches = haystacks.some((value) =>
          value.toLowerCase().includes(trimmed)
        );
        if (!matches) return false;
      }

      return true;
    });
  }, [evaluation.items, searchTerm, statusFilter]);

  const filteredCourseIds = useMemo(
    () => new Set(filteredItems.map((item) => item.course.id)),
    [filteredItems]
  );

  const isFilterActive =
    statusFilter !== "all" || searchTerm.trim().length > 0;

  const matchedFilterIds = useMemo<ReadonlySet<string> | null>(
    () => (isFilterActive ? filteredCourseIds : null),
    [filteredCourseIds, isFilterActive]
  );

  const plannedSodokItems = useMemo(
    () =>
      evaluation.items.filter(
        (item) =>
          item.isPlannedSodok &&
          item.status !== "completed" &&
          item.status !== "taking"
      ),
    [evaluation.items]
  );

  const updatePlan = useCallback(
    (updater: (current: StoredCurriculumPlan) => StoredCurriculumPlan) => {
      if (!authUser) {
        setGuestPlans((prev) => {
          const current = prev[programKey] ?? createEmptyPlan();
          const next = updater(current);
          if (next === current) return prev;
          return { ...prev, [programKey]: next };
        });
        return;
      }

      const userId = authUser.id;
      const queryKey = ["curriculum-plan", userId, programKey] as const;
      const cached = queryClient.getQueryData<CurriculumPlanResponse>(queryKey);
      const current: StoredCurriculumPlan = cached
        ? {
            currentSemester: cached.currentSemester,
            manualCompletedIds: cached.manualCompletedIds,
            plannedSodokIds: cached.plannedSodokIds,
            deferredCompulsoryIds: cached.deferredCompulsoryIds,
          }
        : createEmptyPlan();

      const next = updater(current);
      if (next === current) return;

      const scope = `${userId}:${programKey}`;
      const nextSeq = (latestMutationSeqRef.current.get(scope) ?? 0) + 1;
      latestMutationSeqRef.current.set(scope, nextSeq);

      void queryClient.cancelQueries({ queryKey, exact: true });
      queryClient.setQueryData<CurriculumPlanResponse>(queryKey, {
        programKey,
        currentSemester: next.currentSemester,
        manualCompletedIds: next.manualCompletedIds,
        plannedSodokIds: next.plannedSodokIds,
        deferredCompulsoryIds: next.deferredCompulsoryIds,
        updatedAt: cached?.updatedAt ?? Date.now(),
      });

      mutateCurriculumPlan({
        userId,
        seq: nextSeq,
        input: {
          programKey,
          currentSemester: next.currentSemester,
          manualCompletedIds: next.manualCompletedIds,
          plannedSodokIds: next.plannedSodokIds,
          deferredCompulsoryIds: next.deferredCompulsoryIds,
        },
      });
    },
    [authUser, mutateCurriculumPlan, programKey, queryClient]
  );

  const handleToggleManualComplete = useCallback(
    (courseId: string) => {
      updatePlan((current) => {
        const nextManual = new Set(current.manualCompletedIds);
        const nextPlanned = new Set(current.plannedSodokIds);
        if (nextManual.has(courseId)) {
          nextManual.delete(courseId);
        } else {
          nextManual.add(courseId);
          nextPlanned.delete(courseId);
        }
        return {
          ...current,
          manualCompletedIds: Array.from(nextManual),
          plannedSodokIds: Array.from(nextPlanned),
        };
      });
    },
    [updatePlan]
  );

  const handleTogglePlanSodok = useCallback(
    (courseId: string) => {
      updatePlan((current) => {
        const nextPlanned = new Set(current.plannedSodokIds);
        if (nextPlanned.has(courseId)) {
          nextPlanned.delete(courseId);
        } else {
          nextPlanned.add(courseId);
        }
        return {
          ...current,
          plannedSodokIds: Array.from(nextPlanned),
        };
      });
    },
    [updatePlan]
  );

  const handleToggleDeferCompulsory = useCallback(
    (courseId: string) => {
      updatePlan((current) => {
        const nextDeferred = new Set(current.deferredCompulsoryIds);
        if (nextDeferred.has(courseId)) {
          nextDeferred.delete(courseId);
        } else {
          nextDeferred.add(courseId);
        }
        return {
          ...current,
          deferredCompulsoryIds: Array.from(nextDeferred),
        };
      });
    },
    [updatePlan]
  );

  const handleSemesterChange = useCallback(
    (nextSemester: number) => {
      updatePlan((current) => ({
        ...current,
        currentSemester: nextSemester,
      }));
    },
    [updatePlan]
  );

  const handleClearPlanned = useCallback(() => {
    updatePlan((current) => {
      if (current.plannedSodokIds.length === 0) return current;
      return {
        ...current,
        plannedSodokIds: [],
      };
    });
  }, [updatePlan]);

  const handleResetPlan = useCallback(() => {
    updatePlan(() => createEmptyPlan());
    setFeedbackMessage({
      tone: "info",
      text: "Rencana studi dan penandaan selesai manual telah direset.",
    });
  }, [updatePlan]);

  const addSingleMutation = useMutation({
    mutationFn: async ({
      item,
      asCurrentSemester,
    }: {
      item: EvaluatedCurriculumCourse;
      asCurrentSemester: boolean;
    }) => {
      return api.courses.create({
        code: item.course.code,
        name: item.course.name,
        semester: asCurrentSemester
          ? currentSemester
          : item.course.recommendedSemester,
        isCurrentSemester: asCurrentSemester,
        credits: item.course.credits,
        numericScore: null,
        letterGrade: null,
      });
    },
    onMutate: () => {
      setSingleAddError(null);
    },
    onSuccess: async (_data, variables) => {
      const courseId = variables.item.course.id;
      updatePlan((current) => {
        if (!current.plannedSodokIds.includes(courseId)) return current;
        return {
          ...current,
          plannedSodokIds: current.plannedSodokIds.filter(
            (id) => id !== courseId
          ),
        };
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["courses"] }),
        queryClient.invalidateQueries({ queryKey: ["assignments"] }),
      ]);
      setFeedbackMessage({
        tone: "success",
        text: `${variables.item.course.name} ditambahkan ke Nilai & IPK.`,
      });
    },
    onError: (error) => {
      setSingleAddError(
        error instanceof Error
          ? error.message
          : "Gagal menambahkan mata kuliah ke Nilai & IPK."
      );
    },
  });

  const bulkAddMutation = useMutation({
    mutationFn: async (itemsToAdd: EvaluatedCurriculumCourse[]) => {
      const addedIds: string[] = [];
      for (const item of itemsToAdd) {
        await api.courses.create({
          code: item.course.code,
          name: item.course.name,
          semester: currentSemester,
          isCurrentSemester: true,
          credits: item.course.credits,
          numericScore: null,
          letterGrade: null,
        });
        addedIds.push(item.course.id);
      }
      return addedIds;
    },
    onSuccess: async (addedIds) => {
      const addedSet = new Set(addedIds);
      updatePlan((current) => {
        const filtered = current.plannedSodokIds.filter(
          (id) => !addedSet.has(id)
        );
        if (filtered.length === current.plannedSodokIds.length) {
          return current;
        }
        return {
          ...current,
          plannedSodokIds: filtered,
        };
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["courses"] }),
        queryClient.invalidateQueries({ queryKey: ["assignments"] }),
      ]);
      setFeedbackMessage({
        tone: "success",
        text: `${addedIds.length} mata kuliah rencana sodok berhasil ditambahkan ke Nilai & IPK.`,
      });
    },
    onError: (error) => {
      setFeedbackMessage({
        tone: "error",
        text:
          error instanceof Error
            ? error.message
            : "Sebagian mata kuliah gagal disimpan ke Nilai & IPK.",
      });
    },
  });

  // EPT (Semester 1 only): not a regular course — tracked as done/not-done
  // with a direct letter grade, no numeric score.
  const eptRecord = useMemo(
    () =>
      accountCourses.find(
        (course) =>
          course.code === "EPT" ||
          course.code === "UIGE600003" ||
          course.name === "EPT (English Proficiency Test)"
      ) ?? null,
    [accountCourses]
  );
  const [previewEptLetter, setPreviewEptLetter] = useState<LetterGrade | "">(
    "A"
  );
  const eptGradeMutation = useMutation({
    mutationFn: async (letter: LetterGrade | null) => {
      if (!authUser) return null;
      if (eptRecord) {
        return api.courses.update(eptRecord.id, {
          letterGrade: letter,
          numericScore: null,
        });
      }
      if (!letter) return null;
      return api.courses.create({
        code: "EPT",
        name: "EPT (English Proficiency Test)",
        semester: 1,
        semesterLabel: null,
        isCurrentSemester: false,
        credits: 2,
        numericScore: null,
        letterGrade: letter,
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["courses"] });
    },
    onError: (error) => {
      setFeedbackMessage({
        tone: "error",
        text:
          error instanceof Error
            ? error.message
            : "Status EPT gagal disimpan.",
      });
    },
  });
  const eptLetter: LetterGrade | null = authUser
    ? (eptRecord?.letterGrade ?? null)
    : previewEptLetter === ""
      ? null
      : previewEptLetter;

  const handleBulkAddToAccount = useCallback(() => {
    if (plannedSodokItems.length === 0) return;
    if (!authUser) {
      setFeedbackMessage({
        tone: "info",
        text: "Mode Demo aktif. Masuk dengan SSO UI untuk menyimpan rencana sodok langsung ke Nilai & IPK.",
      });
      return;
    }
    bulkAddMutation.mutate(plannedSodokItems);
  }, [authUser, bulkAddMutation, plannedSodokItems]);

  const registerCardRef = useCallback(
    (courseId: string) => (el: HTMLElement | null) => {
      if (el) {
        cardElementsRef.current.set(courseId, el);
      } else {
        cardElementsRef.current.delete(courseId);
      }
    },
    []
  );

  const recomputeEdges = useCallback(() => {
    const container = gridContainerRef.current;
    if (
      !container ||
      !showDependencyLines ||
      !activeFocusId ||
      viewMode !== "list"
    ) {
      setSvgOverlay((prev) =>
        prev.edges.length === 0 ? prev : { ...prev, edges: [] }
      );
      return;
    }

    const activeEl = cardElementsRef.current.get(activeFocusId);
    if (!activeEl) {
      setSvgOverlay((prev) =>
        prev.edges.length === 0 ? prev : { ...prev, edges: [] }
      );
      return;
    }

    const containerRect = container.getBoundingClientRect();
    const activeRect = activeEl.getBoundingClientRect();
    const activeCourse = byId[activeFocusId]?.course;
    const nextEdges: SvgEdge[] = [];

    for (const prereqId of directPrereqSet) {
      const prereqEl = cardElementsRef.current.get(prereqId);
      if (!prereqEl) continue;
      const isSoft = Boolean(
        activeCourse &&
          !activeCourse.prerequisites.includes(prereqId) &&
          activeCourse.softPrerequisites?.includes(prereqId)
      );
      nextEdges.push({
        id: `prereq-${prereqId}-${activeFocusId}`,
        kind: "prereq",
        isSoft,
        d: buildConnectorPath(
          containerRect,
          prereqEl.getBoundingClientRect(),
          activeRect
        ),
      });
    }

    for (const unlockId of directUnlockSet) {
      const unlockEl = cardElementsRef.current.get(unlockId);
      if (!unlockEl) continue;
      const unlockCourse = byId[unlockId]?.course;
      const isSoft = Boolean(
        unlockCourse &&
          !unlockCourse.prerequisites.includes(activeFocusId) &&
          unlockCourse.softPrerequisites?.includes(activeFocusId)
      );
      nextEdges.push({
        id: `unlock-${activeFocusId}-${unlockId}`,
        kind: "unlock",
        isSoft,
        d: buildConnectorPath(
          containerRect,
          activeRect,
          unlockEl.getBoundingClientRect()
        ),
      });
    }

    setSvgOverlay({
      width: Math.max(1, Math.round(containerRect.width)),
      height: Math.max(1, Math.round(containerRect.height)),
      edges: nextEdges,
    });
  }, [
    activeFocusId,
    byId,
    directPrereqSet,
    directUnlockSet,
    showDependencyLines,
    viewMode,
  ]);

  useEffect(() => {
    let rafId = 0;
    const scheduleUpdate = () => {
      window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(recomputeEdges);
    };

    scheduleUpdate();

    const container = gridContainerRef.current;
    const resizeObserver =
      typeof ResizeObserver !== "undefined" && container
        ? new ResizeObserver(scheduleUpdate)
        : null;
    if (resizeObserver && container) {
      resizeObserver.observe(container);
    }

    window.addEventListener("resize", scheduleUpdate);
    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, [
    recomputeEdges,
    filteredCourseIds,
    programKey,
    currentSemester,
    showElectives,
    viewMode,
  ]);

  const hasLocalEdits =
    manualCompletedIds.size > 0 ||
    plannedSodokIds.size > 0 ||
    deferredCompulsoryIds.size > 0 ||
    currentSemesterOverride !== null;
  const progressPercent = Math.min(
    100,
    Math.round(
      (summary.totalActiveOrCompletedCredits / summary.targetCredits) * 100
    )
  );
  const completedBarShare =
    summary.totalActiveOrCompletedCredits > 0
      ? Math.round(
          (summary.completedCredits / summary.totalActiveOrCompletedCredits) *
            100
        )
      : 0;

  const visibleSemesterCount = useMemo(
    () =>
      SEMESTER_NUMBERS.filter((sem) =>
        (bySemester[sem] ?? []).some(
          (item) =>
            item.course.category !== "pilihan" &&
            filteredCourseIds.has(item.course.id)
        )
      ).length,
    [bySemester, filteredCourseIds]
  );

  const visibleElectiveGroups = useMemo(() => {
    if (!showElectives) return [];
    const groups = new Map<string, EvaluatedCurriculumCourse[]>();
    for (const item of filteredItems) {
      if (item.course.category !== "pilihan") continue;
      const groupName = item.course.electiveGroup ?? "Lainnya";
      const bucket = groups.get(groupName);
      if (bucket) {
        bucket.push(item);
      } else {
        groups.set(groupName, [item]);
      }
    }
    return Array.from(groups.entries()).map(([groupName, groupItems]) => ({
      groupName,
      items: groupItems,
    }));
  }, [filteredItems, showElectives]);

  const hasVisibleListContent =
    visibleSemesterCount > 0 || visibleElectiveGroups.length > 0;

  const getMissingPrereqShortNames = useCallback(
    (item: EvaluatedCurriculumCourse) =>
      item.missingPrereqIds.map(
        (id) => byId[id]?.course.shortName ?? id.toUpperCase()
      ),
    [byId]
  );

  const getMissingSoftPrereqShortNames = useCallback(
    (item: EvaluatedCurriculumCourse) =>
      item.missingSoftPrereqIds.map(
        (id) => byId[id]?.course.shortName ?? id.toUpperCase()
      ),
    [byId]
  );

  const focusCourseOnGraph = useCallback((courseId: string) => {
    focusNonceRef.current += 1;
    setFocusRequest({ courseId, nonce: focusNonceRef.current });
  }, []);

  const selectAndFocusCourse = useCallback(
    (courseId: string, openMobileSheet = true) => {
      setSingleAddError(null);
      setSelectedCourseId(courseId);
      focusCourseOnGraph(courseId);
      if (
        openMobileSheet &&
        typeof window !== "undefined" &&
        window.innerWidth < 1024
      ) {
        setMobileDetailOpen(true);
      }
    },
    [focusCourseOnGraph]
  );

  const handleSwitchToList = useCallback(() => {
    setHoveredCourseId(null);
    setViewMode("list");
    if (!selectedCourseId || !byId[selectedCourseId]) {
      const firstMatchSodok = filteredItems.find(
        (item) => item.status === "sodok"
      );
      const nextId =
        firstMatchSodok?.course.id ??
        filteredItems[0]?.course.id ??
        defaultSelectedCourseId;
      if (nextId) {
        setSelectedCourseId(nextId);
      }
    }
  }, [byId, defaultSelectedCourseId, filteredItems, selectedCourseId]);

  function toggleStatFilter(nextFilter: StatusFilter) {
    setStatusFilter((prev) => (prev === nextFilter ? "all" : nextFilter));
  }

  function handleSelectCourse(courseId: string, openMobileSheet = true) {
    setSingleAddError(null);
    setSelectedCourseId(courseId);
    if (
      openMobileSheet &&
      typeof window !== "undefined" &&
      window.innerWidth < 1024
    ) {
      setMobileDetailOpen(true);
    }
  }

  const isOverSodokLimit =
    ipsStats.maxSks > 0 &&
    summary.totalNextSemesterPlannedCredits > ipsStats.maxSks;
  const trimmedSearch = searchTerm.trim();

  const canvasToolbar = (
    <div className="border-b border-[var(--border)]/75">
      {/* Row A: Underline Status Tabs + View Mode Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)]/60 px-4 pt-2.5 sm:px-5">
        <div
          role="tablist"
          aria-label="Filter status mata kuliah"
          className="flex flex-wrap items-center gap-5"
        >
          {FILTER_TABS.map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatusFilter(tab.key)}
                className={cn(
                  "-mb-px cursor-pointer border-b-2 pb-3 text-[13px] font-semibold transition-[border-color,color] duration-150 motion-reduce:transition-none",
                  active
                    ? "border-[var(--brand-primary)] text-[var(--text)]"
                    : "border-transparent text-[var(--text-muted)] hover:text-[var(--text)]"
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div
          role="group"
          aria-label="Mode tampilan kurikulum"
          className="mb-2 inline-flex items-center rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/75 p-0.5"
        >
          <button
            type="button"
            aria-pressed={viewMode === "graph"}
            onClick={() => {
              setHoveredCourseId(null);
              setViewMode("graph");
            }}
            className={cn(
              "cursor-pointer rounded-[10px] px-3 py-1 text-[13px] font-semibold transition-[background-color,color,box-shadow] duration-150 motion-reduce:transition-none",
              viewMode === "graph"
                ? "bg-[var(--surface)] text-[var(--text)] shadow-[0_1px_2px_rgba(15,23,42,0.08)]"
                : "text-[var(--text-muted)] hover:text-[var(--text)]"
            )}
          >
            Peta Graf
          </button>
          <button
            type="button"
            aria-pressed={viewMode === "list"}
            onClick={handleSwitchToList}
            className={cn(
              "cursor-pointer rounded-[10px] px-3 py-1 text-[13px] font-semibold transition-[background-color,color,box-shadow] duration-150 motion-reduce:transition-none",
              viewMode === "list"
                ? "bg-[var(--surface)] text-[var(--text)] shadow-[0_1px_2px_rgba(15,23,42,0.08)]"
                : "text-[var(--text-muted)] hover:text-[var(--text)]"
            )}
          >
            Daftar Semester
          </button>
        </div>
      </div>

      {/* Row B: Search + Quick Matches / Garis relasi Switch + Inline Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                viewMode === "graph" &&
                filteredItems.length > 0
              ) {
                e.preventDefault();
                selectAndFocusCourse(filteredItems[0]!.course.id, false);
              }
            }}
            placeholder="Cari matkul atau kode..."
            aria-label="Cari mata kuliah di kurikulum"
            className="h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/45 px-3.5 text-[13px] text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)] focus:outline-none sm:w-64"
          />

          {viewMode === "graph" && trimmedSearch.length > 0 ? (
            filteredItems.length > 0 ? (
              <div
                aria-label="Hasil pencarian cepat"
                className="flex flex-wrap items-center gap-1.5"
              >
                {filteredItems.slice(0, 3).map((match) => (
                  <button
                    key={match.course.id}
                    type="button"
                    onClick={() => selectAndFocusCourse(match.course.id, true)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[13px] font-medium text-[var(--text)] transition-[border-color,background-color] duration-150 hover:border-[var(--brand-primary)]/60 hover:bg-[var(--brand-aura)]/35 motion-reduce:transition-none"
                  >
                    <span>{match.course.shortName}</span>
                    <span className="tabular-nums text-[var(--text-muted)]">
                      Sem {match.course.recommendedSemester}
                    </span>
                  </button>
                ))}
                {filteredItems.length > 3 ? (
                  <span className="tabular-nums text-[13px] text-[var(--text-muted)]">
                    +{filteredItems.length - 3} lagi
                  </span>
                ) : null}
              </div>
            ) : (
              <div className="flex items-center gap-2 text-[13px]">
                <span className="text-[var(--text-muted)]">0 matkul cocok</span>
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter("all");
                    setSearchTerm("");
                  }}
                  className="cursor-pointer font-semibold text-[var(--brand-primary)] hover:underline"
                >
                  Reset filter
                </button>
              </div>
            )
          ) : viewMode === "graph" && isFilterActive && filteredItems.length === 0 ? (
            <div className="flex items-center gap-2 text-[13px]">
              <span className="text-[var(--text-muted)]">0 matkul cocok</span>
              <button
                type="button"
                onClick={() => {
                  setStatusFilter("all");
                  setSearchTerm("");
                }}
                className="cursor-pointer font-semibold text-[var(--brand-primary)] hover:underline"
              >
                Reset filter
              </button>
            </div>
          ) : null}

          {electiveCount > 0 ? (
            <button
              type="button"
              data-testid="toggle-electives"
              aria-pressed={showElectives}
              onClick={() => setShowElectives((prev) => !prev)}
              className={cn(
                "inline-flex h-9 cursor-pointer items-center gap-2 rounded-xl border px-3 text-[13px] font-semibold transition-[background-color,border-color,color] duration-150 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)]",
                showElectives
                  ? "border-[var(--brand-primary)]/50 bg-[var(--brand-aura)]/60 text-[var(--brand-primary)]"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:bg-[var(--surface-muted)]/50 hover:text-[var(--text)]"
              )}
            >
              <span>Matkul Pilihan ({electiveCount})</span>
            </button>
          ) : null}

          {viewMode === "list" ? (
            <button
              type="button"
              role="switch"
              aria-checked={showDependencyLines}
              onClick={() => setShowDependencyLines((prev) => !prev)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg py-1 text-[13px] font-medium text-[var(--text)]"
            >
              <span
                aria-hidden="true"
                className={cn(
                  "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-150 motion-reduce:transition-none",
                  showDependencyLines
                    ? "bg-[var(--brand-primary)]"
                    : "bg-[var(--surface-muted)]"
                )}
              >
                <span
                  className={cn(
                    "inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform duration-150 motion-reduce:transition-none",
                    showDependencyLines
                      ? "translate-x-[18px]"
                      : "translate-x-[3px]"
                  )}
                />
              </span>
              <span>Garis relasi</span>
            </button>
          ) : null}

          {hasLocalEdits ? (
            <button
              type="button"
              onClick={handleResetPlan}
              className="cursor-pointer text-[13px] font-medium text-[var(--danger)] hover:underline"
            >
              Reset rencana
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-[13px] text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full bg-[var(--success)]"
            />
            Selesai
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full bg-[var(--brand-primary)]"
            />
            Diambil
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full bg-[var(--brand-secondary)]"
            />
            Bisa disodok
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full bg-[var(--text-muted)]/60"
            />
            Wajib sem depan
          </span>
          <span className="inline-flex items-center gap-1.5">
            <svg aria-hidden="true" viewBox="0 0 18 6" className="h-1.5 w-4">
              <line
                x1="0"
                y1="3"
                x2="18"
                y2="3"
                stroke="var(--text-muted)"
                strokeWidth="1.75"
                strokeDasharray="4 3"
              />
            </svg>
            Prasyarat lunak
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-5 pb-10">
      {/* Direct Editorial Header */}
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1.5">
          <h1 className="text-[28px] font-medium leading-[1.15] tracking-[-0.03em] text-[var(--text)] sm:text-[32px]">
            Kurikulum{" "}
            <span className="font-normal text-[var(--text-muted)]">
              Fasilkom UI
            </span>
          </h1>
          <p className="max-w-[65ch] text-[14px] text-[var(--text-muted)]">
            Pantau prasyarat, progres {summary.targetCredits} SKS{" "}
            {authUser
              ? `akun ${authUser.username}`
              : `mode demo Sem ${currentSemester}`}, dan
            rencana sodok semester depan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Pilih program studi Fasilkom"
            className="inline-flex min-h-10 max-w-full flex-wrap items-center gap-0.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/75 p-1"
          >
            {(["ilkom", "si", "ai"] as const).map((key) => {
              const active = programKey === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setProgramOverride(key)}
                  className={cn(
                    "min-h-8 cursor-pointer rounded-lg px-3 py-1 text-[13px] font-semibold transition-[background-color,color,box-shadow] duration-150 motion-reduce:transition-none",
                    active
                      ? "bg-[var(--surface)] text-[var(--text)] shadow-[0_1px_2px_rgba(15,23,42,0.08)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text)]"
                  )}
                >
                  {FASILKOM_CURRICULUM[key].shortName}
                </button>
              );
            })}
          </div>

          <div className="inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-[13px] text-[var(--text-muted)]">
            <label htmlFor="curriculum-semester-select" className="font-medium">
              Semester
            </label>
            <select
              id="curriculum-semester-select"
              aria-label="Semester saat ini"
              value={currentSemester}
              onChange={(e) => handleSemesterChange(Number(e.target.value))}
              className="cursor-pointer bg-transparent font-semibold text-[var(--text)] focus:outline-none"
            >
              {SEMESTER_NUMBERS.map((sem) => (
                <option
                  key={sem}
                  value={sem}
                  className="bg-[var(--surface)] text-[var(--text)]"
                >
                  Sem {sem}
                </option>
              ))}
            </select>
          </div>
        </div>
      </header>

      {currentSemester === 1 ? (
        <section
          aria-label="Status EPT Semester 1"
          className="card-studio flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
        >
          <div>
            <p className="text-[14px] font-semibold text-[var(--text)]">
              EPT (English Proficiency Test) — Semester 1
            </p>
            <p className="mt-0.5 text-[13px] text-[var(--text-muted)]">
              {eptLetter
                ? `Sudah selesai · Huruf ${eptLetter} (langsung, tanpa skor numerik)`
                : "Belum selesai — tandai huruf mutunya kalau tes EPT sudah dikerjakan."}
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-[13px] font-medium text-[var(--text-muted)]">
            Status EPT
            <select
              aria-label="Huruf mutu EPT (langsung, tanpa skor numerik)"
              value={eptLetter ?? ""}
              disabled={eptGradeMutation.isPending}
              onChange={(event) => {
                const nextLetter = event.target.value
                  ? (event.target.value as LetterGrade)
                  : null;
                if (!authUser) {
                  setPreviewEptLetter(nextLetter ?? "");
                  return;
                }
                eptGradeMutation.mutate(nextLetter);
              }}
              className="min-h-[38px] cursor-pointer rounded-full border border-[var(--border)] bg-[var(--bg)] px-3 py-1 text-[13px] font-medium text-[var(--text)] transition-[border-color] duration-150 focus:border-[var(--brand-primary)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
            >
              <option value="">Belum selesai</option>
              {LETTER_GRADES.map((grade) => (
                <option key={grade} value={grade}>
                  {grade}
                </option>
              ))}
            </select>
          </label>
        </section>
      ) : null}

      {/* Flat Hairline-Divided Summary Strip */}
      <section
        aria-label="Ringkasan progres kurikulum"
        className="card-studio overflow-hidden"
      >
        <div className="grid grid-cols-2 lg:grid-cols-4">
          {/* Cell 1: Progres SKS */}
          <div className="border-b border-r border-[var(--border)]/70 px-5 py-4 lg:border-b-0">
            <p className="text-[13px] font-medium text-[var(--text-muted)]">
              Progres SKS
            </p>
            <p className="mt-1 flex items-baseline gap-1.5 tabular-nums">
              <span className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--text)]">
                {summary.totalActiveOrCompletedCredits}
              </span>
              <span className="text-[13px] font-medium text-[var(--text-muted)]">
                / {summary.targetCredits} SKS
              </span>
            </p>
            <p className="mt-1 tabular-nums text-[13px] text-[var(--text-muted)]">
              {summary.completedCredits} selesai · {summary.takingCredits} aktif
            </p>
          </div>

          {/* Cell 2: Sedang Diambil (filter button) */}
          <button
            type="button"
            onClick={() => toggleStatFilter("taking")}
            aria-pressed={statusFilter === "taking"}
            className={cn(
              "flex cursor-pointer flex-col items-start border-b border-[var(--border)]/70 px-5 py-4 text-left transition-[background-color] duration-150 motion-reduce:transition-none lg:border-b-0 lg:border-r",
              statusFilter === "taking"
                ? "bg-[var(--brand-aura)]/45"
                : "hover:bg-[var(--surface-muted)]/45"
            )}
          >
            <span
              className={cn(
                "text-[13px] font-medium",
                statusFilter === "taking"
                  ? "text-[var(--brand-primary)]"
                  : "text-[var(--text-muted)]"
              )}
            >
              Sedang Diambil
            </span>
            <span className="mt-1 flex items-baseline gap-1.5 tabular-nums">
              <span className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--text)]">
                {summary.takingCount}
              </span>
              <span className="text-[13px] font-medium text-[var(--text-muted)]">
                matkul
              </span>
            </span>
            <span className="mt-1 tabular-nums text-[13px] font-medium text-[var(--brand-primary)]">
              {summary.takingCredits} SKS aktif
            </span>
          </button>

          {/* Cell 3: Bisa Disodok (filter button) */}
          <button
            type="button"
            onClick={() => toggleStatFilter("sodok")}
            aria-pressed={statusFilter === "sodok"}
            className={cn(
              "flex cursor-pointer flex-col items-start border-r border-[var(--border)]/70 px-5 py-4 text-left transition-[background-color] duration-150 motion-reduce:transition-none",
              statusFilter === "sodok"
                ? "bg-[var(--brand-aura)]/45"
                : "hover:bg-[var(--surface-muted)]/45"
            )}
          >
            <span
              className={cn(
                "text-[13px] font-medium",
                statusFilter === "sodok"
                  ? "text-[var(--brand-secondary)]"
                  : "text-[var(--text-muted)]"
              )}
            >
              Bisa Disodok
            </span>
            <span className="mt-1 flex items-baseline gap-1.5 tabular-nums">
              <span className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--brand-secondary)]">
                {summary.sodokCount}
              </span>
              <span className="text-[13px] font-medium text-[var(--text-muted)]">
                matkul
              </span>
            </span>
            <span className="mt-1 tabular-nums text-[13px] text-[var(--text-muted)]">
              Untuk IRS Sem {summary.targetSemester} (
              {summary.targetSemester % 2 === 0 ? "Genap" : "Gasal"})
            </span>
          </button>

          {/* Cell 4: Jatah SKS Sem Target */}
          <div className="px-5 py-4">
            <p className="text-[13px] font-medium text-[var(--text-muted)]">
              Jatah SKS Sem {summary.targetSemester}
            </p>
            <p className="mt-1 flex items-baseline gap-1.5 tabular-nums">
              <span className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--text)]">
                {ipsStats.maxSks}
              </span>
              <span className="text-[13px] font-medium text-[var(--text-muted)]">
                SKS
              </span>
            </p>
            <p className="mt-1 tabular-nums text-[13px] text-[var(--text-muted)]">
              {summary.nextSemesterCompulsoryCredits > ipsStats.maxSks
                ? `Kurang ${summary.nextSemesterCompulsoryCredits - ipsStats.maxSks} SKS untuk wajib`
                : `Wajib ${summary.nextSemesterCompulsoryCredits} SKS · Sisa ${Math.max(0, ipsStats.maxSks - summary.nextSemesterCompulsoryCredits)} SKS`}
            </p>
          </div>
        </div>

        {/* Thin SKS Progress Rail */}
        <div className="flex items-center gap-4 border-t border-[var(--border)]/70 px-5 py-3">
          <div
            role="progressbar"
            aria-label="Progres SKS menuju kelulusan"
            aria-valuenow={summary.totalActiveOrCompletedCredits}
            aria-valuemin={0}
            aria-valuemax={summary.targetCredits}
            className="bg-hatch-track h-2 flex-1 overflow-hidden rounded-full"
          >
            <div
              className="flex h-full transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
              style={{ width: `${progressPercent}%` }}
            >
              <span
                className="h-full bg-[var(--success)]"
                style={{ width: `${completedBarShare}%` }}
              />
              <span className="h-full flex-1 bg-[var(--brand-primary)]" />
            </div>
          </div>
          <span className="tabular-nums shrink-0 text-[13px] font-semibold text-[var(--text)]">
            {progressPercent}%
          </span>
        </div>
      </section>

      {feedbackMessage ? (
        <div
          role={feedbackMessage.tone === "error" ? "alert" : "status"}
          className={cn(
            "card-studio flex flex-wrap items-center justify-between gap-3 border px-5 py-3 text-[13px] font-medium",
            feedbackMessage.tone === "success" &&
              "border-[var(--success)]/35 text-[var(--success)]",
            feedbackMessage.tone === "info" &&
              "border-[var(--brand-primary)]/35 text-[var(--brand-primary)]",
            feedbackMessage.tone === "error" &&
              "border-[var(--danger)]/35 text-[var(--danger)]"
          )}
        >
          <div className="flex flex-wrap items-center gap-2">
            <span>{feedbackMessage.text}</span>
            {!authUser && feedbackMessage.tone === "info" ? (
              <Link
                to="/login"
                className="font-semibold underline underline-offset-2"
              >
                Masuk sekarang
              </Link>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => setFeedbackMessage(null)}
            className="cursor-pointer rounded-lg px-2.5 py-1 text-[13px] font-semibold hover:bg-[var(--surface-muted)]"
          >
            Tutup
          </button>
        </div>
      ) : null}

      {viewMode === "graph" ? (
        /* Full-Width Interactive DAG Graph Canvas */
        <section
          aria-label="Peta kurikulum dan jalur prasyarat"
          className="card-studio w-full overflow-hidden"
        >
          {canvasToolbar}

          <div className="relative w-full overflow-hidden">
            <CurriculumGraphCanvas
              catalog={catalog}
              items={evaluation.items}
              byId={byIdMap}
              currentSemester={currentSemester}
              selectedCourseId={selectedCourseId}
              hoveredCourseId={hoveredCourseId}
              matchedFilterIds={matchedFilterIds}
              focusRequest={focusRequest}
              onSelectCourse={(courseId) => handleSelectCourse(courseId, true)}
              onHoverCourse={setHoveredCourseId}
              onClearSelection={() => {
                setSelectedCourseId(null);
                setMobileDetailOpen(false);
                setSingleAddError(null);
              }}
            />

            <CourseDetailPanel
              variant="floating"
              item={selectedItem}
              byId={byId}
              currentSemester={currentSemester}
              targetSemester={summary.targetSemester}
              plannedItems={plannedSodokItems}
              plannedCredits={summary.plannedSodokCredits}
              nextSemesterCompulsoryCredits={summary.nextSemesterCompulsoryCredits}
              totalNextSemesterCredits={summary.totalNextSemesterPlannedCredits}
              deferredCompulsoryIds={deferredCompulsoryIds}
              maxSks={ipsStats.maxSks}
              currentIps={ipsStats.ips}
              unlockedByPlanCount={summary.unlockedNextSemesterCount}
              isAuthenticated={Boolean(authUser)}
              isAddingToAccount={addSingleMutation.isPending}
              isBulkAdding={bulkAddMutation.isPending}
              addError={singleAddError}
              mobileOpen={mobileDetailOpen}
              onClose={() => {
                setSelectedCourseId(null);
                setMobileDetailOpen(false);
                setSingleAddError(null);
              }}
              onCloseMobile={() => {
                setSelectedCourseId(null);
                setMobileDetailOpen(false);
                setSingleAddError(null);
              }}
              onSelectCourse={(courseId) =>
                selectAndFocusCourse(courseId, false)
              }
              onToggleManualComplete={handleToggleManualComplete}
              onTogglePlanSodok={handleTogglePlanSodok}
              onToggleDeferCompulsory={handleToggleDeferCompulsory}
              onClearPlan={handleClearPlanned}
              onAddToAccount={(item, asCurrentSemester) =>
                addSingleMutation.mutate({ item, asCurrentSemester })
              }
              onBulkAddPlanToAccount={handleBulkAddToAccount}
            />

            {/* Floating Bottom-Right Rencana IRS Tray (desktop, when no course selected) */}
            {selectedItem === null ? (
              <aside
                aria-label={`Ringkasan rencana IRS Sem ${summary.targetSemester}`}
                data-testid="floating-sodok-tray"
                className="card-studio !rounded-2xl absolute right-4 bottom-4 z-10 hidden max-w-[390px] border border-[var(--border)] px-3.5 py-2.5 lg:block"
              >
                <div className="flex items-center justify-between gap-4">
                  <span className="text-[13px] font-semibold text-[var(--text)]">
                    Rencana IRS Sem {summary.targetSemester}
                  </span>
                  <div className="flex items-center gap-2.5">
                    <span
                      className={cn(
                        "tabular-nums text-[13px] font-semibold",
                        isOverSodokLimit
                          ? "text-[var(--danger)]"
                          : "text-[var(--text-muted)]"
                      )}
                    >
                      {summary.totalNextSemesterPlannedCredits} / {ipsStats.maxSks} SKS
                    </span>
                    {plannedSodokItems.length > 0 ? (
                      <button
                        type="button"
                        onClick={handleClearPlanned}
                        className="cursor-pointer rounded-md px-1.5 py-0.5 text-[13px] font-medium text-[var(--text-muted)] transition-colors duration-150 hover:bg-[var(--surface-muted)] hover:text-[var(--text)] motion-reduce:transition-none"
                      >
                        Bersihkan
                      </button>
                    ) : null}
                  </div>
                </div>

                <p className="mt-1 tabular-nums text-[12px] text-[var(--text-muted)]">
                  Wajib {summary.nextSemesterCompulsoryCredits} SKS + Sodok{" "}
                  {summary.plannedSodokCredits} SKS
                </p>

                {isOverSodokLimit ? (
                  <p className="mt-1 text-[12px] font-medium leading-snug text-[var(--danger)]">
                    Melebihi jatah {ipsStats.maxSks} SKS. Butuh IPS &gt;= 3.50
                    (24 SKS) atau tunda matkul wajib.
                  </p>
                ) : null}

                {plannedSodokItems.length > 0 ? (
                  <div className="mt-2 flex max-h-[84px] flex-wrap gap-1.5 overflow-y-auto">
                    {plannedSodokItems.map((planned) => (
                      <button
                        key={planned.course.id}
                        type="button"
                        onClick={() =>
                          selectAndFocusCourse(planned.course.id, true)
                        }
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)]/55 px-2.5 py-1 text-[13px] font-medium text-[var(--text)] transition-[border-color,background-color] duration-150 hover:border-[var(--brand-primary)]/60 hover:bg-[var(--brand-aura)]/45 motion-reduce:transition-none"
                      >
                        <span>{planned.course.shortName}</span>
                        <span className="tabular-nums text-[var(--text-muted)]">
                          {planned.course.credits} SKS
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="mt-1 text-[12px] text-[var(--text-muted)]">
                    Klik matkul di peta untuk simulasi sodok atau tunda wajib.
                  </p>
                )}
              </aside>
            ) : null}
          </div>
        </section>
      ) : (
        /* 2-Column Split-Workbench: Daftar Semester + Docked Inspector */
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
          <section
            aria-label="Daftar semester kurikulum dan jalur prasyarat"
            className="card-studio overflow-hidden"
          >
            {canvasToolbar}

            <div ref={gridContainerRef} className="relative">
              {showDependencyLines && svgOverlay.edges.length > 0 ? (
                <svg
                  aria-hidden="true"
                  width={svgOverlay.width}
                  height={svgOverlay.height}
                  viewBox={`0 0 ${svgOverlay.width} ${svgOverlay.height}`}
                  className="pointer-events-none absolute inset-0 z-10 hidden h-full w-full overflow-visible md:block"
                >
                  <defs>
                    <marker
                      id="curr-arrow-prereq"
                      viewBox="0 0 10 10"
                      refX="8"
                      refY="5"
                      markerWidth="5.5"
                      markerHeight="5.5"
                      orient="auto-start-reverse"
                    >
                      <path
                        d="M 1 1.5 L 9 5 L 1 8.5 z"
                        fill="var(--brand-secondary)"
                      />
                    </marker>
                    <marker
                      id="curr-arrow-unlock"
                      viewBox="0 0 10 10"
                      refX="8"
                      refY="5"
                      markerWidth="5.5"
                      markerHeight="5.5"
                      orient="auto-start-reverse"
                    >
                      <path d="M 1 1.5 L 9 5 L 1 8.5 z" fill="var(--success)" />
                    </marker>
                  </defs>
                  {svgOverlay.edges.map((edge) => (
                    <path
                      key={edge.id}
                      data-edge-kind={edge.kind}
                      data-edge-soft={edge.isSoft ? "true" : "false"}
                      d={edge.d}
                      fill="none"
                      stroke={
                        edge.kind === "prereq"
                          ? "var(--brand-secondary)"
                          : "var(--success)"
                      }
                      strokeWidth={hoveredCourseId ? 2 : 1.5}
                      strokeDasharray={edge.isSoft ? "6 4" : undefined}
                      strokeLinecap={edge.isSoft ? "butt" : "round"}
                      strokeOpacity={hoveredCourseId ? 0.85 : 0.38}
                      markerEnd={
                        edge.kind === "prereq"
                          ? "url(#curr-arrow-prereq)"
                          : "url(#curr-arrow-unlock)"
                      }
                    />
                  ))}
                </svg>
              ) : null}

              {!hasVisibleListContent ? (
                <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
                  <p className="text-[14px] font-medium text-[var(--text)]">
                    Tidak ada mata kuliah yang cocok dengan filter atau
                    pencarian.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setStatusFilter("all");
                      setSearchTerm("");
                    }}
                    className="cursor-pointer text-[13px] font-semibold text-[var(--brand-primary)] hover:underline"
                  >
                    Tampilkan semua mata kuliah
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-[var(--border)]/65">
                  {SEMESTER_NUMBERS.map((sem) => {
                    const allSemCourses = (bySemester[sem] ?? []).filter(
                      (item) => item.course.category !== "pilihan"
                    );
                    const visibleSemCourses = allSemCourses.filter((item) =>
                      filteredCourseIds.has(item.course.id)
                    );
                    if (visibleSemCourses.length === 0) return null;

                    const totalSemSks = allSemCourses.reduce(
                      (sum, item) => sum + item.course.credits,
                      0
                    );
                    const isCurrentSem = sem === currentSemester;

                    return (
                      <div
                        key={sem}
                        data-semester={sem}
                        className={cn(
                          "flex flex-col gap-3 px-4 py-4 sm:px-5 md:flex-row md:gap-5",
                          isCurrentSem && "bg-[var(--brand-aura)]/[0.16]"
                        )}
                      >
                        <div className="flex shrink-0 items-baseline justify-between md:w-24 md:flex-col md:justify-start md:gap-0.5 md:pt-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[14px] font-semibold text-[var(--text)]">
                              Sem {sem}
                            </span>
                            {isCurrentSem ? (
                              <span
                                title="Semester saat ini"
                                className="h-2 w-2 rounded-full bg-[var(--brand-primary)]"
                              >
                                <span className="sr-only">
                                  Semester saat ini
                                </span>
                              </span>
                            ) : null}
                          </div>
                          <span className="tabular-nums text-[13px] text-[var(--text-muted)]">
                            {totalSemSks} SKS
                          </span>
                        </div>

                        <div className="relative z-20 grid flex-1 grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                          {visibleSemCourses.map((item) => {
                            const id = item.course.id;
                            const highlightedRelation:
                              | "self"
                              | "prereq"
                              | "unlock"
                              | null = !hoveredCourseId
                              ? null
                              : hoveredCourseId === id
                                ? "self"
                                : directPrereqSet.has(id)
                                  ? "prereq"
                                  : directUnlockSet.has(id)
                                    ? "unlock"
                                    : null;
                            const dimmed =
                              allRelatedSet !== null && !allRelatedSet.has(id);

                            return (
                              <CurriculumCard
                                key={id}
                                item={item}
                                currentSemester={currentSemester}
                                selected={resolvedSelectedId === id}
                                highlightedRelation={highlightedRelation}
                                dimmed={dimmed}
                                missingPrereqShortNames={getMissingPrereqShortNames(
                                  item
                                )}
                                missingSoftPrereqShortNames={getMissingSoftPrereqShortNames(
                                  item
                                )}
                                onSelect={(courseId) =>
                                  handleSelectCourse(courseId, true)
                                }
                                onHoverChange={setHoveredCourseId}
                                cardRef={registerCardRef(id)}
                              />
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}

                  {showElectives && visibleElectiveGroups.length > 0 ? (
                    <div
                      data-section="pilihan"
                      className="space-y-5 px-4 py-5 sm:px-5"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-[var(--text)]">
                          Mata Kuliah Pilihan
                        </h2>
                        <span className="tabular-nums text-[13px] text-[var(--text-muted)]">
                          {visibleElectiveGroups.reduce(
                            (sum, group) => sum + group.items.length,
                            0
                          )}{" "}
                          matkul
                        </span>
                      </div>

                      <div className="space-y-5">
                        {visibleElectiveGroups.map((group) => (
                          <div
                            key={group.groupName}
                            className="flex flex-col gap-3 md:flex-row md:gap-5"
                          >
                            <div className="flex shrink-0 items-baseline justify-between md:w-36 md:flex-col md:justify-start md:gap-0.5 md:pt-1">
                              <span className="text-[13px] font-semibold leading-snug text-[var(--text)]">
                                {group.groupName}
                              </span>
                              <span className="tabular-nums text-[13px] text-[var(--text-muted)]">
                                {group.items.length} matkul
                              </span>
                            </div>

                            <div className="relative z-20 grid flex-1 grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                              {group.items.map((item) => {
                                const id = item.course.id;
                                const highlightedRelation:
                                  | "self"
                                  | "prereq"
                                  | "unlock"
                                  | null = !hoveredCourseId
                                  ? null
                                  : hoveredCourseId === id
                                    ? "self"
                                    : directPrereqSet.has(id)
                                      ? "prereq"
                                      : directUnlockSet.has(id)
                                        ? "unlock"
                                        : null;
                                const dimmed =
                                  allRelatedSet !== null &&
                                  !allRelatedSet.has(id);

                                return (
                                  <CurriculumCard
                                    key={id}
                                    item={item}
                                    currentSemester={currentSemester}
                                    selected={resolvedSelectedId === id}
                                    highlightedRelation={highlightedRelation}
                                    dimmed={dimmed}
                                    missingPrereqShortNames={getMissingPrereqShortNames(
                                      item
                                    )}
                                    missingSoftPrereqShortNames={getMissingSoftPrereqShortNames(
                                      item
                                    )}
                                    onSelect={(courseId) =>
                                      handleSelectCourse(courseId, true)
                                    }
                                    onHoverChange={setHoveredCourseId}
                                    cardRef={registerCardRef(id)}
                                  />
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          </section>

          {/* Right Sticky Workbench Dock + Mobile Dialog */}
          <CourseDetailPanel
            variant="docked"
            item={selectedItem}
            byId={byId}
            currentSemester={currentSemester}
            targetSemester={summary.targetSemester}
            plannedItems={plannedSodokItems}
            plannedCredits={summary.plannedSodokCredits}
            nextSemesterCompulsoryCredits={summary.nextSemesterCompulsoryCredits}
            totalNextSemesterCredits={summary.totalNextSemesterPlannedCredits}
            deferredCompulsoryIds={deferredCompulsoryIds}
            maxSks={ipsStats.maxSks}
            currentIps={ipsStats.ips}
            unlockedByPlanCount={summary.unlockedNextSemesterCount}
            isAuthenticated={Boolean(authUser)}
            isAddingToAccount={addSingleMutation.isPending}
            isBulkAdding={bulkAddMutation.isPending}
            addError={singleAddError}
            mobileOpen={mobileDetailOpen}
            onCloseMobile={() => {
              setMobileDetailOpen(false);
              setSingleAddError(null);
            }}
            onSelectCourse={(courseId) => {
              setSingleAddError(null);
              setSelectedCourseId(courseId);
            }}
            onToggleManualComplete={handleToggleManualComplete}
            onTogglePlanSodok={handleTogglePlanSodok}
            onToggleDeferCompulsory={handleToggleDeferCompulsory}
            onClearPlan={handleClearPlanned}
            onAddToAccount={(item, asCurrentSemester) =>
              addSingleMutation.mutate({ item, asCurrentSemester })
            }
            onBulkAddPlanToAccount={handleBulkAddToAccount}
          />
        </div>
      )}
    </div>
  );
}
