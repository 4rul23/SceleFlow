import {
  evaluateCourseRubric,
  filterMeaningfulLmsGradeItems,
  generateDefaultSubItems,
  getComponentEffectiveEvaluation,
  getDefaultCourseRubric,
  hydrateRubricWithLmsItems,
  isSingleItemExamComponent,
  LETTER_GRADES,
  parsePlannedItemCount,
  resolveEffectiveRubric,
  RUBRIC_PRESET_LABELS,
  RUBRIC_PRESETS,
  type Course,
  type CourseRubric,
  type CourseRubricComponent,
  type CourseRubricSubItem,
  type LetterGrade,
  type RubricGradeMode,
  type RubricPresetKey,
  type UpdateCourseInput,
} from "@ddp/shared";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { DemoSemester1Course } from "@/data/demo-semester1";
import { cn } from "@/lib/utils";

export type RubricSaveStatus = "idle" | "dirty" | "saving" | "saved" | "error";

export interface CourseRubricInspectorProps {
  course: Course | DemoSemester1Course;
  isPreview: boolean;
  saveStatus: RubricSaveStatus;
  saveError: string | null;
  onUpdateCourse: (
    courseId: string,
    patch: UpdateCourseInput,
    options?: { immediate?: boolean }
  ) => void;
  onFlushPendingSave: (courseId: string) => void;
  onMoveToMateri?: (courseId: string) => void;
  onDeleteCourse: (courseId: string) => void;
  isMovingToMateri?: boolean;
  isDeleting?: boolean;
  className?: string;
}

const CREDIT_OPTIONS = [1, 2, 3, 4, 5, 6] as const;
const SEMESTER_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

const GRADE_MODE_OPTIONS: ReadonlyArray<{
  id: RubricGradeMode;
  label: string;
  description: string;
}> = [
  {
    id: "projected",
    label: "Proyeksi",
    description:
      "Menormalkan poin terkumpul terhadap bobot yang sudah dinilai untuk memproyeksi nilai akhir.",
  },
  {
    id: "accumulated",
    label: "Akumulasi",
    description:
      "Menggunakan total poin terkumpul apa adanya untuk memantau capaian poin saat ini.",
  },
  {
    id: "manual",
    label: "Manual",
    description:
      "Nilai akhir dan huruf mutu diisi manual tanpa mengubah rincian komponen rubrik.",
  },
];

const PRESET_KEYS = Object.keys(RUBRIC_PRESETS) as RubricPresetKey[];

function isPresetKey(key: string): key is RubricPresetKey {
  return key in RUBRIC_PRESETS;
}

function clonePreset(presetKey: RubricPresetKey): CourseRubric {
  const preset = RUBRIC_PRESETS[presetKey];
  return {
    templateKey: preset.templateKey,
    maxScoreCap: preset.maxScoreCap,
    gradeMode: preset.gradeMode,
    components: preset.components.map((component) => ({
      ...component,
      items: (component.items as ReadonlyArray<CourseRubricSubItem>).map(
        (item) => ({ ...item })
      ),
    })),
  };
}

function PlusSmallIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M8 3.25V12.75M3.25 8H12.75"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2.75 4.25h10.5" />
      <path d="M6 4.25V2.75h4v1.5" />
      <path d="M4.25 4.25l.65 8.5h6.2l.65-8.5" />
    </svg>
  );
}

function ChevronDownIcon({ open }: { open: boolean }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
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

function CheckIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3.5 8.5l3 3 6-6.5" />
    </svg>
  );
}

function formatScoreValue(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

const REQUIRED_PER_COMPONENT_LETTERS = ["A", "A-", "B+", "B"] as const;

export function CourseRubricInspector({
  course,
  isPreview,
  saveStatus,
  saveError,
  onUpdateCourse,
  onFlushPendingSave,
  onMoveToMateri,
  onDeleteCourse,
  isMovingToMateri = false,
  isDeleting = false,
  className,
}: CourseRubricInspectorProps) {
  const shouldReduceMotion = useReducedMotion();
  const [draftRubric, setDraftRubric] = useState<CourseRubric>(() =>
    resolveEffectiveRubric(course)
  );
  const [selectedPreset, setSelectedPreset] = useState<RubricPresetKey>(() => {
    const initial = resolveEffectiveRubric(course).templateKey;
    return isPresetKey(initial) ? initial : "exam-task";
  });
  const [manualScoreInput, setManualScoreInput] = useState<string>(() =>
    course.numericScore !== null ? String(course.numericScore) : ""
  );
  const [sceleItemsOpen, setSceleItemsOpen] = useState(false);
  const [showAllSceleItems, setShowAllSceleItems] = useState(false);
  const [expandedComponentIds, setExpandedComponentIds] = useState<
    Record<string, boolean>
  >({});

  const prevCourseIdRef = useRef<string>(course.id);
  const prevServerRubricJsonRef = useRef<string>(
    JSON.stringify(course.rubric ?? null)
  );
  const prevLmsItemsJsonRef = useRef<string>(
    JSON.stringify(course.lmsGradeItems)
  );

  useEffect(() => {
    const incomingRubricJson = JSON.stringify(course.rubric ?? null);
    const incomingLmsItemsJson = JSON.stringify(course.lmsGradeItems);
    const courseChanged = prevCourseIdRef.current !== course.id;
    const serverRubricChanged =
      prevServerRubricJsonRef.current !== incomingRubricJson;
    const lmsItemsChanged =
      prevLmsItemsJsonRef.current !== incomingLmsItemsJson;

    if (courseChanged) {
      prevCourseIdRef.current = course.id;
      prevServerRubricJsonRef.current = incomingRubricJson;
      prevLmsItemsJsonRef.current = incomingLmsItemsJson;
      const resolved = resolveEffectiveRubric(course);
      setDraftRubric(resolved);
      setSelectedPreset(
        isPresetKey(resolved.templateKey) ? resolved.templateKey : "exam-task"
      );
      setManualScoreInput(
        course.numericScore !== null ? String(course.numericScore) : ""
      );
      setSceleItemsOpen(false);
      setShowAllSceleItems(false);
      setExpandedComponentIds({});
      return;
    }

    if (
      (serverRubricChanged || (course.rubric === null && lmsItemsChanged)) &&
      saveStatus !== "dirty" &&
      saveStatus !== "saving"
    ) {
      prevServerRubricJsonRef.current = incomingRubricJson;
      prevLmsItemsJsonRef.current = incomingLmsItemsJson;
      const resolved = resolveEffectiveRubric(course);
      setDraftRubric(resolved);
      setSelectedPreset(
        isPresetKey(resolved.templateKey) ? resolved.templateKey : "exam-task"
      );
    }
  }, [course, saveStatus]);

  useEffect(() => {
    if (draftRubric.gradeMode === "manual") {
      setManualScoreInput(
        course.numericScore !== null ? String(course.numericScore) : ""
      );
    }
  }, [course.numericScore, draftRubric.gradeMode]);

  const evaluation = useMemo(
    () => evaluateCourseRubric(draftRubric),
    [draftRubric]
  );

  const creditChoices = useMemo(() => {
    if (
      CREDIT_OPTIONS.includes(
        course.credits as (typeof CREDIT_OPTIONS)[number]
      )
    ) {
      return [...CREDIT_OPTIONS];
    }
    return [...CREDIT_OPTIONS, course.credits].sort((a, b) => a - b);
  }, [course.credits]);

  const semesterChoices = useMemo(() => {
    if (
      SEMESTER_OPTIONS.includes(
        course.semester as (typeof SEMESTER_OPTIONS)[number]
      )
    ) {
      return [...SEMESTER_OPTIONS];
    }
    return [...SEMESTER_OPTIONS, course.semester].sort((a, b) => a - b);
  }, [course.semester]);

  function commitRubric(
    nextRubric: CourseRubric,
    options?: { immediate?: boolean }
  ) {
    setDraftRubric(nextRubric);
    onUpdateCourse(course.id, { rubric: nextRubric }, options);
  }

  function handleResetBrp() {
    const nextRubric = hydrateRubricWithLmsItems(
      getDefaultCourseRubric(course.name, course.code),
      course.lmsGradeItems
    );
    if (isPresetKey(nextRubric.templateKey)) {
      setSelectedPreset(nextRubric.templateKey);
    }
    commitRubric(nextRubric, { immediate: true });
  }

  function handleGradeModeChange(nextMode: RubricGradeMode) {
    const nextRubric: CourseRubric = {
      ...draftRubric,
      gradeMode: nextMode,
    };
    commitRubric(nextRubric, { immediate: true });
  }

  function handleComponentPatch(
    componentId: string,
    patch: Partial<CourseRubricComponent>,
    immediate = false
  ) {
    const nextRubric: CourseRubric = {
      ...draftRubric,
      components: draftRubric.components.map((component) => {
        if (component.id !== componentId) return component;
        const next = { ...component, ...patch };
        if (isSingleItemExamComponent(next) && (next.items?.length ?? 0) > 0) {
          const preservedScore =
            "score" in patch
              ? next.score
              : next.score !== null
                ? next.score
                : getComponentEffectiveEvaluation(component).averageScore;
          return {
            ...next,
            score: preservedScore,
            items: [],
          };
        }
        return next;
      }),
    };
    commitRubric(nextRubric, { immediate });
  }

  function toggleExpanded(compId: string) {
    setExpandedComponentIds((prev) => ({
      ...prev,
      [compId]: !prev[compId],
    }));
  }

  function handleExpandSubItems(component: CourseRubricComponent) {
    if (isSingleItemExamComponent(component)) return;
    const existingItems = component.items ?? [];
    if (existingItems.length === 0) {
      const plannedCount = parsePlannedItemCount(component.frequencyNote) ?? 5;
      const defaultItems = generateDefaultSubItems(component, plannedCount);
      handleComponentPatch(
        component.id,
        { items: defaultItems, score: null },
        true
      );
    }
    setExpandedComponentIds((prev) => ({
      ...prev,
      [component.id]: true,
    }));
  }

  function handleSubItemsUpdate(
    componentId: string,
    nextItems: CourseRubricSubItem[],
    immediate = false
  ) {
    const graded = nextItems.filter(
      (s) => s.score !== null && Number.isFinite(s.score)
    );
    const sum = graded.reduce(
      (acc, s) => acc + Math.max(0, Math.min(100, s.score!)),
      0
    );
    const avg =
      graded.length > 0 ? Number((sum / graded.length).toFixed(2)) : null;

    handleComponentPatch(
      componentId,
      { items: nextItems, score: avg },
      immediate
    );
  }

  function handleAddSubItem(component: CourseRubricComponent) {
    const currentItems = component.items ?? [];
    if (currentItems.length >= 30) return;
    const nextIdx = currentItems.length + 1;
    const generated = generateDefaultSubItems(
      { ...component, frequencyNote: "" },
      nextIdx
    );
    const templateItem = generated[nextIdx - 1];
    const newItem: CourseRubricSubItem = {
      id: `${component.id}-item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: templateItem?.name ?? `Item ${nextIdx}`,
      score: null,
      lmsGradeItemId: null,
    };
    handleSubItemsUpdate(component.id, [...currentItems, newItem], true);
  }

  function handleRemoveSubItem(componentId: string, subItemId: string) {
    const comp = draftRubric.components.find((c) => c.id === componentId);
    if (!comp) return;
    const nextItems = (comp.items ?? []).filter((s) => s.id !== subItemId);
    if (nextItems.length === 0) {
      setExpandedComponentIds((prev) => ({ ...prev, [componentId]: false }));
    }
    handleSubItemsUpdate(componentId, nextItems, true);
  }

  function handleSubItemNameChange(
    componentId: string,
    subItemId: string,
    value: string
  ) {
    const comp = draftRubric.components.find((c) => c.id === componentId);
    if (!comp) return;
    const currentItems = comp.items ?? [];
    const nextItems = currentItems.map((s) =>
      s.id === subItemId ? { ...s, name: value } : s
    );
    if (value.trim() === "") {
      setDraftRubric((prev) => ({
        ...prev,
        components: prev.components.map((c) =>
          c.id === componentId ? { ...c, items: nextItems } : c
        ),
      }));
      return;
    }
    handleSubItemsUpdate(componentId, nextItems, false);
  }

  function handleSubItemNameBlur(
    componentId: string,
    subItemId: string,
    idx: number
  ) {
    const comp = draftRubric.components.find((c) => c.id === componentId);
    if (!comp) return;
    const currentItems = comp.items ?? [];
    const target = currentItems.find((s) => s.id === subItemId);
    if (target && target.name.trim() === "") {
      const nextItems = currentItems.map((s) =>
        s.id === subItemId ? { ...s, name: `Item ${idx + 1}` } : s
      );
      handleSubItemsUpdate(componentId, nextItems, true);
      return;
    }
    onFlushPendingSave(course.id);
  }

  function handleSubItemScoreChange(
    componentId: string,
    subItemId: string,
    value: string
  ) {
    const comp = draftRubric.components.find((c) => c.id === componentId);
    if (!comp) return;
    const currentItems = comp.items ?? [];
    if (value.trim() === "") {
      const nextItems = currentItems.map((s) =>
        s.id === subItemId ? { ...s, score: null } : s
      );
      handleSubItemsUpdate(componentId, nextItems, false);
      return;
    }
    const parsed = Number(value);
    if (!Number.isNaN(parsed)) {
      const clamped = Math.max(0, Math.min(100, parsed));
      const nextItems = currentItems.map((s) =>
        s.id === subItemId ? { ...s, score: clamped } : s
      );
      handleSubItemsUpdate(componentId, nextItems, false);
    }
  }

  function handleAddComponent() {
    if (draftRubric.components.length >= 20) return;
    const remainingWeight = Math.max(0, 100 - evaluation.totalWeight);
    const defaultWeight =
      remainingWeight > 0 ? Math.min(100, Math.round(remainingWeight)) : 10;
    const newComponent: CourseRubricComponent = {
      id: `comp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: `Komponen ${draftRubric.components.length + 1}`,
      category: "tugas",
      weight: defaultWeight,
      frequencyNote: "",
      score: null,
      items: [],
    };
    const nextRubric: CourseRubric = {
      ...draftRubric,
      templateKey: "custom",
      components: [...draftRubric.components, newComponent],
    };
    commitRubric(nextRubric, { immediate: true });
  }

  function handleRemoveComponent(componentId: string) {
    setExpandedComponentIds((prev) => {
      if (!(componentId in prev)) return prev;
      const next = { ...prev };
      delete next[componentId];
      return next;
    });
    const nextRubric: CourseRubric = {
      ...draftRubric,
      templateKey: "custom",
      components: draftRubric.components.filter((c) => c.id !== componentId),
    };
    commitRubric(nextRubric, { immediate: true });
  }

  const meaningfulSceleItems = useMemo(
    () => filterMeaningfulLmsGradeItems(course.lmsGradeItems),
    [course.lmsGradeItems]
  );
  const hiddenSceleCount =
    course.lmsGradeItems.length - meaningfulSceleItems.length;
  const displayedSceleItems = showAllSceleItems
    ? course.lmsGradeItems
    : meaningfulSceleItems;

  const requiredPerComponentRows = evaluation.requiredPerComponent ?? [];
  const requiredPerComponentGroups = REQUIRED_PER_COMPONENT_LETTERS.map(
    (letter) => ({
      letter,
      rows: requiredPerComponentRows.filter((row) => row.letter === letter),
    })
  ).filter((group) => group.rows.length > 0);
  const assumedOthersAvg: number | null =
    requiredPerComponentRows[0]?.assumedOthersAvg ??
    requiredPerComponentRows.find((row) => row.assumedOthersAvg !== null)
      ?.assumedOthersAvg ??
    null;

  const multiItemComponents = draftRubric.components.filter(
    (c) => !isSingleItemExamComponent(c) && (c.items?.length ?? 0) > 0
  );
  const hasMultiItemComponents = multiItemComponents.length > 0;
  const allMultiExpanded =
    hasMultiItemComponents &&
    multiItemComponents.every((c) => Boolean(expandedComponentIds[c.id]));

  function handleToggleExpandAll() {
    if (!hasMultiItemComponents) return;
    if (allMultiExpanded) {
      setExpandedComponentIds({});
    } else {
      const next: Record<string, boolean> = {};
      for (const comp of multiItemComponents) {
        next[comp.id] = true;
      }
      setExpandedComponentIds(next);
    }
  }

  const isManualMode = draftRubric.gradeMode === "manual";
  const hasSyncedCourseScore =
    !isManualMode &&
    evaluation.gradedWeight === 0 &&
    (course.numericScore !== null || course.letterGrade !== null);

  const effectiveLetter = isManualMode
    ? course.letterGrade
    : evaluation.gradedWeight > 0
      ? evaluation.letterGrade
      : hasSyncedCourseScore
        ? course.letterGrade
        : null;

  const effectiveNumericScore = isManualMode
    ? course.numericScore
    : evaluation.gradedWeight > 0
      ? evaluation.effectiveScore
      : hasSyncedCourseScore
        ? course.numericScore
        : null;

  const effectiveGradePoint = isManualMode
    ? course.gradePoint
    : evaluation.gradedWeight > 0
      ? evaluation.gradePoint
      : hasSyncedCourseScore
        ? course.gradePoint
        : null;

  const totalWeightTone =
    evaluation.totalWeight < 100
      ? "amber"
      : evaluation.totalWeight > 100
        ? "capped"
        : "exact";

  const showSaveStatus =
    !isPreview &&
    (saveStatus === "saving" ||
      saveStatus === "saved" ||
      saveStatus === "dirty" ||
      saveStatus === "error" ||
      course.rubric !== null);

  return (
    <div
      className={cn(
        "card-studio min-w-0 space-y-5 p-5 sm:p-6 lg:p-7",
        className
      )}
    >
      {/* Calm Header */}
      <div className="space-y-1">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
          <div className="min-w-0 space-y-1">
            <h3 className="text-[19px] font-semibold leading-snug tracking-[-0.02em] text-[var(--text)] sm:text-[20px]">
              {course.name}
            </h3>
            <div className="tabular-nums flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-[var(--text-muted)]">
              {course.code ? <span>{course.code}</span> : null}
              {course.code ? <span aria-hidden="true">·</span> : null}
              <span>
                {course.semesterLabel || `Semester ${course.semester}`}
              </span>

              {showSaveStatus ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    aria-live="polite"
                    className={cn(
                      "inline-flex items-center gap-1",
                      saveStatus === "saved" && "text-[var(--success)]",
                      saveStatus === "error" && "text-[var(--danger)]"
                    )}
                  >
                    {saveStatus === "saved" ||
                    (saveStatus === "idle" && course.rubric !== null) ? (
                      <CheckIcon />
                    ) : null}
                    <span>
                      {saveStatus === "saving"
                        ? "Menyimpan..."
                        : saveStatus === "saved"
                          ? "Tersimpan"
                          : saveStatus === "dirty"
                            ? "Menyimpan..."
                            : saveStatus === "error"
                              ? saveError || "Gagal menyimpan"
                              : "Tersimpan"}
                    </span>
                  </span>
                  {saveStatus === "error" ? (
                    <button
                      type="button"
                      onClick={() =>
                        commitRubric(draftRubric, { immediate: true })
                      }
                      className="cursor-pointer font-medium text-[var(--brand-primary)] underline-offset-2 hover:underline"
                    >
                      Simpan ulang
                    </button>
                  ) : null}
                </>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
            {isPreview ? (
              <span className="tabular-nums inline-flex min-h-[34px] items-center rounded-full bg-[var(--surface-muted)]/60 px-3 text-[12.5px] font-medium text-[var(--text)]">
                Sem {course.semester}
              </span>
            ) : (
              <select
                aria-label={`Semester ${course.name}`}
                value={course.semester}
                onChange={(e) =>
                  onUpdateCourse(
                    course.id,
                    { semester: Number(e.target.value) },
                    { immediate: true }
                  )
                }
                className="tabular-nums min-h-[34px] cursor-pointer rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-[12.5px] font-medium text-[var(--text)] transition-[border-color] duration-150 focus:border-[var(--brand-primary)] motion-reduce:transition-none"
              >
                {semesterChoices.map((semNum) => (
                  <option key={semNum} value={semNum}>
                    Sem {semNum}
                  </option>
                ))}
              </select>
            )}

            <select
              aria-label={`SKS ${course.name}`}
              value={course.credits}
              onChange={(e) =>
                onUpdateCourse(
                  course.id,
                  { credits: Number(e.target.value) },
                  { immediate: true }
                )
              }
              className="tabular-nums min-h-[34px] cursor-pointer rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-[12.5px] font-medium text-[var(--text)] transition-[border-color] duration-150 focus:border-[var(--brand-primary)] motion-reduce:transition-none"
            >
              {creditChoices.map((sks) => (
                <option key={sks} value={sks}>
                  {sks} SKS
                </option>
              ))}
            </select>

            {!isPreview && onMoveToMateri ? (
              <button
                type="button"
                disabled={isMovingToMateri}
                onClick={() => onMoveToMateri(course.id)}
                className="inline-flex min-h-[34px] cursor-pointer items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 text-[12.5px] font-medium text-[var(--text-muted)] transition-[background-color,color,border-color] duration-150 hover:bg-[var(--surface-muted)] hover:text-[var(--text)] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
              >
                Materi
              </button>
            ) : null}

            <button
              type="button"
              disabled={isDeleting}
              onClick={() => onDeleteCourse(course.id)}
              aria-label={`Hapus mata kuliah ${course.name}`}
              title={`Hapus mata kuliah ${course.name}`}
              className="inline-flex h-[34px] w-[34px] shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] transition-[background-color,border-color,color] duration-150 hover:border-[var(--danger)]/40 hover:bg-[var(--danger)]/10 hover:text-[var(--danger)] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
            >
              <TrashIcon />
            </button>
          </div>
        </div>

        {/* Streamlined Template & Mode Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--border)]/75 pb-4 pt-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <select
              aria-label="Template Rubrik BRP"
              value={selectedPreset}
              onChange={(e) => {
                const nextKey = e.target.value as RubricPresetKey;
                setSelectedPreset(nextKey);
                commitRubric(clonePreset(nextKey), { immediate: true });
              }}
              className="min-h-[34px] max-w-full cursor-pointer rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-[12.5px] font-medium text-[var(--text)] transition-[border-color] duration-150 focus:border-[var(--brand-primary)] motion-reduce:transition-none"
            >
              {PRESET_KEYS.map((key) => (
                <option key={key} value={key}>
                  {RUBRIC_PRESET_LABELS[key]}
                </option>
              ))}
            </select>

            {course.rubric !== null ? (
              <button
                type="button"
                onClick={handleResetBrp}
                className="inline-flex min-h-[34px] cursor-pointer items-center rounded-full px-2.5 text-[12.5px] font-medium text-[var(--text-muted)] transition-[background-color,color] duration-150 hover:bg-[var(--surface-muted)]/70 hover:text-[var(--text)] motion-reduce:transition-none"
              >
                Reset BRP
              </button>
            ) : null}
          </div>

          <div
            role="group"
            aria-label="Mode perhitungan nilai mata kuliah"
            className="inline-flex max-w-full flex-wrap items-center gap-0.5 rounded-full bg-[var(--surface-muted)]/75 p-1"
          >
            {GRADE_MODE_OPTIONS.map((option) => {
              const active = draftRubric.gradeMode === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={active}
                  title={option.description}
                  onClick={() => handleGradeModeChange(option.id)}
                  className={cn(
                    "min-h-[28px] cursor-pointer rounded-full px-3 text-[12px] whitespace-nowrap transition-[background-color,color] duration-150 motion-reduce:transition-none",
                    active
                      ? "bg-[var(--brand-primary)] font-semibold text-white"
                      : "font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        {isManualMode ? (
          <div className="pt-3">
            <div className="grid grid-cols-1 gap-3 rounded-2xl bg-[var(--surface-muted)]/45 p-3.5 sm:grid-cols-2">
              <div className="space-y-1">
                <label
                  htmlFor={`manual-score-${course.id}`}
                  className="block text-[12px] font-medium text-[var(--text-muted)]"
                >
                  Nilai Angka Manual (0-100)
                </label>
                <input
                  id={`manual-score-${course.id}`}
                  type="number"
                  min={0}
                  max={100}
                  step="0.1"
                  placeholder="Kosongkan jika pakai huruf"
                  value={manualScoreInput}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setManualScoreInput(raw);
                    if (raw.trim() === "") {
                      onUpdateCourse(course.id, {
                        rubric: draftRubric,
                        numericScore: null,
                        letterGrade: course.letterGrade,
                      });
                      return;
                    }
                    const parsed = Number(raw);
                    if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= 100) {
                      onUpdateCourse(course.id, {
                        rubric: draftRubric,
                        numericScore: parsed,
                      });
                    }
                  }}
                  onBlur={() => onFlushPendingSave(course.id)}
                  className="tabular-nums min-h-[36px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[13px] text-[var(--text)] placeholder:text-[var(--text-muted)] transition-[border-color] duration-150 focus:border-[var(--brand-primary)] motion-reduce:transition-none"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor={`manual-letter-${course.id}`}
                  className="block text-[12px] font-medium text-[var(--text-muted)]"
                >
                  Huruf Mutu Manual
                </label>
                <select
                  id={`manual-letter-${course.id}`}
                  value={course.letterGrade ?? ""}
                  onChange={(e) => {
                    const nextLetter = e.target.value
                      ? (e.target.value as LetterGrade)
                      : null;
                    setManualScoreInput("");
                    onUpdateCourse(
                      course.id,
                      {
                        rubric: draftRubric,
                        numericScore: null,
                        letterGrade: nextLetter,
                      },
                      { immediate: true }
                    );
                  }}
                  className="min-h-[36px] w-full cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[13px] font-medium text-[var(--text)] transition-[border-color] duration-150 focus:border-[var(--brand-primary)] motion-reduce:transition-none"
                >
                  <option value="">Belum dinilai</option>
                  {LETTER_GRADES.map((grade) => (
                    <option key={grade} value={grade}>
                      {grade}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* Harmonized 3-Metric Score Strip */}
      <div className="rounded-2xl bg-[var(--surface-muted)]/45 px-4 py-3.5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-0">
          <div className="space-y-1 sm:pr-4">
            <div className="text-[12px] font-medium text-[var(--text-muted)]">
              Poin Terkumpul
            </div>
            <div className="tabular-nums flex items-baseline gap-1.5">
              <span className="text-[22px] font-semibold leading-none tracking-[-0.02em] text-[var(--text)]">
                {evaluation.rawAccumulated.toFixed(1)}
              </span>
              <span className="text-[12.5px] text-[var(--text-muted)]">
                / {draftRubric.maxScoreCap}
              </span>
            </div>
            <div className="tabular-nums text-[12px] text-[var(--text-muted)]">
              {formatScoreValue(evaluation.gradedWeight)}% bobot dinilai
            </div>
          </div>

          <div className="space-y-1 border-t border-[var(--border)]/80 pt-3 sm:border-t-0 sm:border-l sm:px-4 sm:pt-0">
            <div className="text-[12px] font-medium text-[var(--text-muted)]">
              Proyeksi Akhir
            </div>
            {evaluation.projectedScore !== null ? (
              <>
                <div className="tabular-nums flex flex-wrap items-center gap-2">
                  <span className="text-[22px] font-semibold leading-none tracking-[-0.02em] text-[var(--brand-primary)] dark:text-[var(--brand-tertiary)]">
                    {evaluation.projectedScore.toFixed(1)}
                  </span>
                  {evaluation.letterGrade ? (
                    <span className="inline-flex items-center rounded-md bg-[var(--brand-aura)] px-2 py-0.5 text-[12px] font-semibold text-[var(--brand-tertiary)]">
                      {evaluation.letterGrade}
                    </span>
                  ) : null}
                </div>
                <div className="tabular-nums text-[12px] text-[var(--text-muted)]">
                  Skala maks {draftRubric.maxScoreCap}
                </div>
              </>
            ) : hasSyncedCourseScore && course.numericScore !== null ? (
              <>
                <div className="tabular-nums flex flex-wrap items-center gap-2">
                  <span className="text-[22px] font-semibold leading-none tracking-[-0.02em] text-[var(--brand-primary)] dark:text-[var(--brand-tertiary)]">
                    {course.numericScore.toFixed(1)}
                  </span>
                  {course.letterGrade ? (
                    <span className="inline-flex items-center rounded-md bg-[var(--brand-aura)] px-2 py-0.5 text-[12px] font-semibold text-[var(--brand-tertiary)]">
                      {course.letterGrade}
                    </span>
                  ) : null}
                </div>
                <div className="text-[12px] text-[var(--text-muted)]">
                  Nilai dari SCELE
                </div>
              </>
            ) : (
              <>
                <div className="tabular-nums text-[22px] font-semibold leading-none tracking-[-0.02em] text-[var(--text-muted)]">
                  -
                </div>
                <div className="text-[12px] text-[var(--text-muted)]">
                  Isi komponen untuk simulasi
                </div>
              </>
            )}
          </div>

          <div className="space-y-1 border-t border-[var(--border)]/80 pt-3 sm:border-t-0 sm:border-l sm:pl-4 sm:pt-0">
            <div className="text-[12px] font-medium text-[var(--text-muted)]">
              Nilai untuk IPK
            </div>
            <div className="tabular-nums flex flex-wrap items-baseline gap-1.5">
              <span className="text-[20px] font-semibold leading-none text-[var(--text)]">
                {effectiveLetter ?? "Belum dinilai"}
              </span>
              {effectiveNumericScore !== null ? (
                <span className="text-[12.5px] text-[var(--text-muted)]">
                  ({effectiveNumericScore.toFixed(1)})
                </span>
              ) : null}
              {effectiveGradePoint !== null ? (
                <span className="text-[12.5px] font-semibold text-[var(--brand-tertiary)]">
                  · {effectiveGradePoint.toFixed(1)}
                </span>
              ) : null}
            </div>
            <div
              className={cn(
                "tabular-nums text-[12px]",
                totalWeightTone === "amber"
                  ? "font-medium text-amber-700 dark:text-amber-300"
                  : "text-[var(--text-muted)]"
              )}
            >
              {totalWeightTone === "capped"
                ? `Total bobot ${formatScoreValue(evaluation.totalWeight)}% · maks ${draftRubric.maxScoreCap}`
                : `Total bobot ${formatScoreValue(evaluation.totalWeight)}%`}
            </div>
          </div>
        </div>
      </div>

      {/* Calm, Scannable Single-Row Component Table */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-[14px] font-semibold text-[var(--text)]">
            Komponen Penilaian
          </h4>
          <div className="flex flex-wrap items-center gap-1.5">
            {course.lmsGradeItems.length > 0 && course.rubric !== null ? (
              <button
                type="button"
                onClick={() =>
                  commitRubric(
                    hydrateRubricWithLmsItems(
                      draftRubric,
                      course.lmsGradeItems
                    ),
                    { immediate: true }
                  )
                }
                className="inline-flex min-h-[30px] cursor-pointer items-center rounded-full px-2.5 text-[12px] font-medium text-[var(--text-muted)] transition-[background-color,color] duration-150 hover:bg-[var(--surface-muted)]/75 hover:text-[var(--text)] motion-reduce:transition-none"
              >
                Isi dari SCELE
              </button>
            ) : null}

            {hasMultiItemComponents ? (
              <button
                type="button"
                onClick={handleToggleExpandAll}
                className="inline-flex min-h-[30px] cursor-pointer items-center rounded-full px-2.5 text-[12px] font-medium text-[var(--text-muted)] transition-[background-color,color] duration-150 hover:bg-[var(--surface-muted)]/75 hover:text-[var(--text)] motion-reduce:transition-none"
              >
                {allMultiExpanded ? "Tutup semua" : "Buka semua"}
              </button>
            ) : null}

            <button
              type="button"
              disabled={draftRubric.components.length >= 20}
              onClick={handleAddComponent}
              className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-full px-2.5 text-[12.5px] font-medium text-[var(--brand-tertiary)] transition-[background-color,color] duration-150 hover:bg-[var(--brand-aura)]/60 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none"
            >
              <PlusSmallIcon />
              <span>Tambah Komponen</span>
            </button>
          </div>
        </div>

        {draftRubric.components.length === 0 ? (
          <div className="border-y border-[var(--border)]/70 py-6 text-center">
            <p className="text-[13px] text-[var(--text-muted)]">
              Belum ada komponen penilaian. Tambahkan komponen atau pilih
              template BRP di atas.
            </p>
          </div>
        ) : (
          <div>
            <div className="hidden md:grid md:grid-cols-[minmax(0,1fr)_88px_108px_88px_34px] md:items-center md:gap-3 border-b border-[var(--border)]/80 pb-2 text-[12px] font-medium text-[var(--text-muted)]">
              <span>Komponen &amp; Catatan</span>
              <span className="text-right">Bobot (%)</span>
              <span className="text-right">Nilai (0-100)</span>
              <span className="text-right">Poin</span>
              <span aria-hidden="true" />
            </div>

            <div className="divide-y divide-[var(--border)]/70">
              {draftRubric.components.map((component) => {
                const isSingleExam = isSingleItemExamComponent(component);
                const compEval = getComponentEffectiveEvaluation(component);
                const hasSubItems = !isSingleExam && compEval.hasSubItems;
                const subItems = isSingleExam ? [] : (component.items ?? []);
                const isExpanded =
                  hasSubItems && Boolean(expandedComponentIds[component.id]);
                const effectiveSingleScore =
                  component.score !== null
                    ? component.score
                    : isSingleExam
                      ? compEval.averageScore
                      : null;

                const handleNameChange = (value: string) =>
                  handleComponentPatch(component.id, {
                    name: value || "Komponen",
                  });

                const handleFrequencyChange = (value: string) =>
                  handleComponentPatch(component.id, {
                    frequencyNote: value,
                  });

                const handleWeightChange = (value: string) => {
                  const raw = Number(value);
                  const clamped = Number.isFinite(raw)
                    ? Math.max(0, Math.min(100, raw))
                    : 0;
                  handleComponentPatch(component.id, {
                    weight: clamped,
                  });
                };

                const handleScoreChange = (value: string) => {
                  if (value.trim() === "") {
                    handleComponentPatch(
                      component.id,
                      isSingleExam ? { score: null, items: [] } : { score: null }
                    );
                    return;
                  }
                  const parsed = Number(value);
                  if (!Number.isNaN(parsed)) {
                    const clamped = Math.max(0, Math.min(100, parsed));
                    handleComponentPatch(
                      component.id,
                      isSingleExam
                        ? { score: clamped, items: [] }
                        : { score: clamped }
                    );
                  }
                };

                const subItemToggleTrigger = isSingleExam ? null : hasSubItems ? (
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => toggleExpanded(component.id)}
                    className={cn(
                      "tabular-nums inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-medium transition-[background-color,color] duration-150 motion-reduce:transition-none",
                      isExpanded
                        ? "bg-[var(--brand-aura)] text-[var(--brand-tertiary)]"
                        : "bg-[var(--surface-muted)]/75 text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
                    )}
                  >
                    <ChevronDownIcon open={isExpanded} />
                    <span>
                      {compEval.gradedCount}/{compEval.totalCount} item
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleExpandSubItems(component)}
                    className="inline-flex shrink-0 cursor-pointer items-center rounded-full px-2 py-0.5 text-[11.5px] font-medium text-[var(--text-muted)] transition-[background-color,color] duration-150 hover:bg-[var(--surface-muted)]/75 hover:text-[var(--text)] motion-reduce:transition-none"
                  >
                    Pecah rincian
                  </button>
                );

                return (
                  <div key={component.id}>
                    {/* Desktop Single-Row Grid */}
                    <div className="hidden md:grid md:grid-cols-[minmax(0,1fr)_88px_108px_88px_34px] md:items-center md:gap-3 md:py-2.5">
                      <div className="min-w-0 space-y-0.5">
                        <input
                          type="text"
                          maxLength={120}
                          aria-label={`Nama komponen ${component.name}`}
                          value={component.name}
                          onChange={(e) => handleNameChange(e.target.value)}
                          onBlur={() => onFlushPendingSave(course.id)}
                          className="w-full min-w-0 rounded-lg border border-transparent bg-transparent px-2 py-1 text-[13.5px] font-medium text-[var(--text)] transition-[border-color,background-color] duration-150 hover:border-[var(--border)] hover:bg-[var(--bg)]/60 focus:border-[var(--brand-primary)] focus:bg-[var(--bg)] motion-reduce:transition-none"
                        />
                        <div className="flex flex-wrap items-center gap-1.5">
                          <input
                            type="text"
                            maxLength={60}
                            placeholder="Catatan / frekuensi (mis. 10x)"
                            aria-label={`Catatan ${component.name}`}
                            value={component.frequencyNote}
                            onChange={(e) =>
                              handleFrequencyChange(e.target.value)
                            }
                            onBlur={() => onFlushPendingSave(course.id)}
                            className="min-w-[100px] flex-1 rounded-lg border border-transparent bg-transparent px-2 py-0.5 text-[12px] text-[var(--text-muted)] placeholder:text-[var(--text-muted)]/65 transition-[border-color,background-color] duration-150 hover:border-[var(--border)] hover:bg-[var(--bg)]/60 focus:border-[var(--brand-primary)] focus:bg-[var(--bg)] motion-reduce:transition-none"
                          />
                          {subItemToggleTrigger}
                        </div>
                      </div>

                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="0.5"
                        aria-label={`Bobot persen ${component.name}`}
                        value={component.weight}
                        onChange={(e) => handleWeightChange(e.target.value)}
                        onBlur={() => onFlushPendingSave(course.id)}
                        className="tabular-nums min-h-[36px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)]/70 px-2.5 text-right text-[13px] font-medium text-[var(--text)] transition-[border-color] duration-150 focus:border-[var(--brand-primary)] motion-reduce:transition-none"
                      />

                      {hasSubItems ? (
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          aria-label={`Nilai rata-rata ${component.name}, klik untuk buka rincian`}
                          onClick={() => toggleExpanded(component.id)}
                          className="tabular-nums flex min-h-[36px] w-full cursor-pointer items-center justify-end gap-1 rounded-xl border border-[var(--border)]/80 bg-[var(--surface-muted)]/45 px-2.5 text-right transition-[border-color,background-color] duration-150 hover:border-[var(--brand-primary)]/45 hover:bg-[var(--brand-aura)]/35 motion-reduce:transition-none"
                        >
                          <span
                            className={cn(
                              "text-[13px]",
                              compEval.averageScore !== null
                                ? "font-semibold text-[var(--text)]"
                                : "font-normal text-[var(--text-muted)]/85"
                            )}
                          >
                            {compEval.averageScore !== null
                              ? compEval.averageScore.toFixed(1)
                              : "Belum"}
                          </span>
                          <span className="text-[10.5px] font-medium text-[var(--text-muted)]">
                            rata2
                          </span>
                        </button>
                      ) : (
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step="0.1"
                          placeholder="Belum"
                          aria-label={`Nilai ${component.name}`}
                          value={
                            effectiveSingleScore === null
                              ? ""
                              : effectiveSingleScore
                          }
                          onChange={(e) => handleScoreChange(e.target.value)}
                          onBlur={() => onFlushPendingSave(course.id)}
                          className="tabular-nums min-h-[36px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)]/70 px-2.5 text-right text-[13px] font-semibold text-[var(--text)] placeholder:font-normal placeholder:text-[var(--text-muted)]/75 transition-[border-color] duration-150 focus:border-[var(--brand-primary)] motion-reduce:transition-none"
                        />
                      )}

                      <div className="tabular-nums text-right text-[13px] text-[var(--text-muted)]">
                        <span className="font-semibold text-[var(--text)]">
                          {compEval.contribution !== null
                            ? compEval.contribution.toFixed(1)
                            : "-"}
                        </span>
                        <span> / {formatScoreValue(component.weight)}</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveComponent(component.id)}
                        aria-label={`Hapus komponen ${component.name}`}
                        className="inline-flex h-[34px] w-[34px] shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] transition-[background-color,color] duration-150 hover:bg-[var(--danger)]/10 hover:text-[var(--danger)] motion-reduce:transition-none"
                      >
                        <TrashIcon />
                      </button>
                    </div>

                    {/* Mobile Clean 2-Line Stacked Layout */}
                    <div className="space-y-2 py-3 md:hidden">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            maxLength={120}
                            aria-label={`Nama komponen ${component.name}`}
                            value={component.name}
                            onChange={(e) => handleNameChange(e.target.value)}
                            onBlur={() => onFlushPendingSave(course.id)}
                            className="min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-2 py-1 text-[13.5px] font-medium text-[var(--text)] transition-[border-color,background-color] duration-150 hover:border-[var(--border)] hover:bg-[var(--bg)]/60 focus:border-[var(--brand-primary)] focus:bg-[var(--bg)] motion-reduce:transition-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveComponent(component.id)}
                            aria-label={`Hapus komponen ${component.name}`}
                            className="inline-flex h-[34px] w-[34px] shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] transition-[background-color,color] duration-150 hover:bg-[var(--danger)]/10 hover:text-[var(--danger)] motion-reduce:transition-none"
                          >
                            <TrashIcon />
                          </button>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <input
                            type="text"
                            maxLength={60}
                            placeholder="Catatan / frekuensi (mis. 10x)"
                            aria-label={`Catatan ${component.name}`}
                            value={component.frequencyNote}
                            onChange={(e) =>
                              handleFrequencyChange(e.target.value)
                            }
                            onBlur={() => onFlushPendingSave(course.id)}
                            className="min-w-[100px] flex-1 rounded-lg border border-transparent bg-transparent px-2 py-0.5 text-[12px] text-[var(--text-muted)] placeholder:text-[var(--text-muted)]/65 transition-[border-color,background-color] duration-150 hover:border-[var(--border)] hover:bg-[var(--bg)]/60 focus:border-[var(--brand-primary)] focus:bg-[var(--bg)] motion-reduce:transition-none"
                          />
                          {subItemToggleTrigger}
                        </div>
                      </div>

                      <div className="grid grid-cols-3 items-end gap-2">
                        <div className="min-w-0 space-y-1">
                          <div className="text-[11px] font-medium text-[var(--text-muted)]">
                            Bobot (%)
                          </div>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step="0.5"
                            aria-label={`Bobot persen ${component.name}`}
                            value={component.weight}
                            onChange={(e) => handleWeightChange(e.target.value)}
                            onBlur={() => onFlushPendingSave(course.id)}
                            className="tabular-nums min-h-[36px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)]/70 px-2.5 text-right text-[13px] font-medium text-[var(--text)] transition-[border-color] duration-150 focus:border-[var(--brand-primary)] motion-reduce:transition-none"
                          />
                        </div>

                        <div className="min-w-0 space-y-1">
                          <div className="text-[11px] font-medium text-[var(--text-muted)]">
                            Nilai (0-100)
                          </div>
                          {hasSubItems ? (
                            <button
                              type="button"
                              aria-expanded={isExpanded}
                              aria-label={`Nilai rata-rata ${component.name}, klik untuk buka rincian`}
                              onClick={() => toggleExpanded(component.id)}
                              className="tabular-nums flex min-h-[36px] w-full cursor-pointer items-center justify-end gap-1 rounded-xl border border-[var(--border)]/80 bg-[var(--surface-muted)]/45 px-2 text-right transition-[border-color,background-color] duration-150 hover:border-[var(--brand-primary)]/45 hover:bg-[var(--brand-aura)]/35 motion-reduce:transition-none"
                            >
                              <span
                                className={cn(
                                  "text-[13px]",
                                  compEval.averageScore !== null
                                    ? "font-semibold text-[var(--text)]"
                                    : "font-normal text-[var(--text-muted)]/85"
                                )}
                              >
                                {compEval.averageScore !== null
                                  ? compEval.averageScore.toFixed(1)
                                  : "Belum"}
                              </span>
                              <span className="text-[10px] font-medium text-[var(--text-muted)]">
                                rata2
                              </span>
                            </button>
                          ) : (
                            <input
                              type="number"
                              min={0}
                              max={100}
                              step="0.1"
                              placeholder="Belum"
                              aria-label={`Nilai ${component.name}`}
                              value={
                                effectiveSingleScore === null
                                  ? ""
                                  : effectiveSingleScore
                              }
                              onChange={(e) =>
                                handleScoreChange(e.target.value)
                              }
                              onBlur={() => onFlushPendingSave(course.id)}
                              className="tabular-nums min-h-[36px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)]/70 px-2.5 text-right text-[13px] font-semibold text-[var(--text)] placeholder:font-normal placeholder:text-[var(--text-muted)]/75 transition-[border-color] duration-150 focus:border-[var(--brand-primary)] motion-reduce:transition-none"
                            />
                          )}
                        </div>

                        <div className="min-w-0 space-y-1 text-right">
                          <div className="text-[11px] font-medium text-[var(--text-muted)]">
                            Poin
                          </div>
                          <div className="tabular-nums flex min-h-[36px] items-center justify-end text-[13px] text-[var(--text-muted)]">
                            <span className="font-semibold text-[var(--text)]">
                              {compEval.contribution !== null
                                ? compEval.contribution.toFixed(1)
                                : "-"}
                            </span>
                            <span>
                              &nbsp;/ {formatScoreValue(component.weight)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Expanded Sub-Item Panel */}
                    <AnimatePresence initial={false}>
                      {isExpanded ? (
                        <motion.div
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
                          <div className="mb-3 ml-2 border-l-2 border-[var(--brand-primary)]/30 pl-3 sm:ml-3 sm:pl-4">
                            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                              <div className="tabular-nums text-[12px] text-[var(--text-muted)]">
                                <span className="font-medium text-[var(--text)]">
                                  Rincian ({compEval.gradedCount}/
                                  {compEval.totalCount} dinilai)
                                </span>
                                <span aria-hidden="true"> · </span>
                                <span>
                                  Rata-rata{" "}
                                  {compEval.averageScore !== null
                                    ? compEval.averageScore.toFixed(1)
                                    : "-"}
                                </span>
                              </div>

                              <button
                                type="button"
                                disabled={subItems.length >= 30}
                                onClick={() => handleAddSubItem(component)}
                                className="inline-flex min-h-[28px] cursor-pointer items-center gap-1 rounded-full px-2 text-[12px] font-medium text-[var(--brand-tertiary)] transition-[background-color,color] duration-150 hover:bg-[var(--brand-aura)]/60 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none"
                              >
                                <PlusSmallIcon />
                                <span>Tambah item</span>
                              </button>
                            </div>

                            <div
                              className={cn(
                                subItems.length >= 6
                                  ? "grid grid-cols-1 gap-1.5 lg:grid-cols-2"
                                  : "space-y-1.5"
                              )}
                            >
                              {subItems.map((subItem, idx) => (
                                <div
                                  key={subItem.id}
                                  className="flex items-center gap-2 rounded-xl bg-[var(--surface-muted)]/45 px-2.5 py-1.5"
                                >
                                  <span className="tabular-nums w-5 shrink-0 text-[11.5px] font-medium text-[var(--text-muted)]">
                                    {idx + 1}.
                                  </span>
                                  <input
                                    type="text"
                                    maxLength={120}
                                    aria-label={`Nama item ${idx + 1} ${component.name}`}
                                    value={subItem.name}
                                    onChange={(e) =>
                                      handleSubItemNameChange(
                                        component.id,
                                        subItem.id,
                                        e.target.value
                                      )
                                    }
                                    onBlur={() =>
                                      handleSubItemNameBlur(
                                        component.id,
                                        subItem.id,
                                        idx
                                      )
                                    }
                                    className="min-w-0 flex-1 rounded-md bg-transparent px-1.5 py-0.5 text-[12.5px] font-medium text-[var(--text)] transition-[background-color] duration-150 hover:bg-[var(--surface)] focus:bg-[var(--surface)] motion-reduce:transition-none"
                                  />
                                  <input
                                    type="number"
                                    min={0}
                                    max={100}
                                    step="0.1"
                                    placeholder="Belum"
                                    aria-label={`Nilai ${subItem.name}`}
                                    value={
                                      subItem.score === null
                                        ? ""
                                        : subItem.score
                                    }
                                    onChange={(e) =>
                                      handleSubItemScoreChange(
                                        component.id,
                                        subItem.id,
                                        e.target.value
                                      )
                                    }
                                    onBlur={() =>
                                      onFlushPendingSave(course.id)
                                    }
                                    className="tabular-nums h-8 w-[74px] shrink-0 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-right text-[12.5px] font-semibold text-[var(--text)] placeholder:font-normal placeholder:text-[var(--text-muted)]/75 transition-[border-color] duration-150 focus:border-[var(--brand-primary)] motion-reduce:transition-none"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleRemoveSubItem(
                                        component.id,
                                        subItem.id
                                      )
                                    }
                                    aria-label={`Hapus ${subItem.name}`}
                                    className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] transition-[background-color,color] duration-150 hover:bg-[var(--danger)]/10 hover:text-[var(--danger)] motion-reduce:transition-none"
                                  >
                                    <TrashIcon />
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>
                        </motion.div>
                      ) : null}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Flat Target Remaining Score Strip */}
      <div className="space-y-2.5 border-t border-[var(--border)]/80 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-[13.5px] font-semibold text-[var(--text)]">
            Target Nilai di Sisa Komponen
          </h4>
          <span className="tabular-nums text-[12px] text-[var(--text-muted)]">
            {evaluation.ungradedWeight > 0
              ? `Sisa bobot ${formatScoreValue(evaluation.ungradedWeight)}%`
              : "Semua bobot sudah terisi"}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {evaluation.requiredRemainingFor.map((target) => {
            const isSecured = target.status === "secured";
            const isReachable = target.status === "reachable";
            return (
              <div
                key={target.letter}
                className={cn(
                  "rounded-xl px-3 py-2.5",
                  isSecured
                    ? "bg-[var(--success)]/10"
                    : isReachable
                      ? "bg-[var(--brand-aura)]/55"
                      : "bg-[var(--surface-muted)]/55"
                )}
              >
                <div className="tabular-nums flex items-center justify-between gap-1 text-[12px]">
                  <span className="font-semibold text-[var(--text)]">
                    {target.letter}
                  </span>
                  <span className="text-[var(--text-muted)]">
                    &gt;={target.targetMin}
                  </span>
                </div>
                <div
                  className={cn(
                    "tabular-nums mt-1 text-[13px] font-semibold",
                    isSecured
                      ? "text-[var(--success)]"
                      : isReachable
                        ? "text-[var(--brand-tertiary)]"
                        : "text-[var(--text-muted)]"
                  )}
                >
                  {isSecured
                    ? "Tercapai"
                    : isReachable && target.requiredAvg !== null
                      ? `Min ${target.requiredAvg.toFixed(1)}%`
                      : target.status === "complete"
                        ? "Selesai"
                        : "Di luar batas"}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Per-component required scores for remaining components */}
      {requiredPerComponentRows.length > 0 ? (
        <div className="space-y-2.5 border-t border-[var(--border)]/80 pt-4">
          <div>
            <h4 className="text-[13.5px] font-semibold text-[var(--text)]">
              Butuh Berapa di Komponen Berikutnya?
            </h4>
            <p className="tabular-nums mt-0.5 text-[12px] text-[var(--text-muted)]">
              {assumedOthersAvg !== null
                ? `Asumsi: komponen sisa lain mengikuti rata-rata kamu saat ini (${assumedOthersAvg.toFixed(1)}%). Ubah skor komponen di atas untuk melihat angka berubah.`
                : "Belum ada nilai masuk — semua komponen sisa diasumsikan sama rata."}
            </p>
          </div>

          <div className="space-y-3">
            {requiredPerComponentGroups.map((group) => (
              <div key={group.letter}>
                <div className="tabular-nums mb-1.5 text-[12px] font-semibold text-[var(--text)]">
                  Target {group.letter} (≥{group.rows[0].targetMin})
                </div>
                <div className="divide-y divide-[var(--border)]/70 rounded-xl bg-[var(--surface-muted)]/45">
                  {group.rows.map((row) => {
                    const isSecured = row.status === "secured";
                    const isReachable = row.status === "reachable";
                    return (
                      <div
                        key={`${row.letter}-${row.componentId}`}
                        className="flex items-center justify-between gap-3 px-3 py-2"
                      >
                        <span className="min-w-0 truncate text-[12.5px] font-medium text-[var(--text)]">
                          {row.componentName || row.category}
                        </span>
                        <span className="tabular-nums flex shrink-0 items-baseline gap-2">
                          <span className="text-[12px] text-[var(--text-muted)]">
                            sisa {formatScoreValue(row.remainingWeight)}%
                          </span>
                          <span
                            className={cn(
                              "text-[13px] font-semibold",
                              isSecured
                                ? "text-[var(--success)]"
                                : isReachable
                                  ? "text-[var(--brand-tertiary)]"
                                  : "text-[var(--text-muted)]"
                            )}
                          >
                            {isSecured
                              ? "Tercapai"
                              : isReachable && row.requiredScore !== null
                                ? `Min ${row.requiredScore.toFixed(1)}`
                                : "Di luar batas"}
                          </span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Collapsible SCELE Grade Items */}
      {course.lmsGradeItems.length > 0 ? (
        <div className="border-t border-[var(--border)]/80 pt-4">
          <button
            type="button"
            aria-expanded={sceleItemsOpen}
            onClick={() => setSceleItemsOpen((prev) => !prev)}
            className="flex w-full cursor-pointer items-center justify-between gap-2 text-left text-[13px] font-semibold text-[var(--text)] transition-[color] duration-150 hover:text-[var(--brand-primary)] motion-reduce:transition-none"
          >
            <span className="tabular-nums flex flex-wrap items-center gap-2">
              <span>Rincian Nilai SCELE ({meaningfulSceleItems.length})</span>
              {hiddenSceleCount > 0 ? (
                <span className="rounded-full bg-[var(--surface-muted)] px-2 py-0.5 text-[11.5px] font-medium text-[var(--text-muted)]">
                  · {hiddenSceleCount} latihan disembunyikan
                </span>
              ) : null}
            </span>
            <ChevronDownIcon open={sceleItemsOpen} />
          </button>

          <AnimatePresence initial={false}>
            {sceleItemsOpen ? (
              <motion.div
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
                {displayedSceleItems.length > 0 ? (
                  <div className="mt-3 divide-y divide-[var(--border)]/70 rounded-xl bg-[var(--surface-muted)]/45">
                    {displayedSceleItems.map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-[12.5px]"
                      >
                        <div className="min-w-0">
                          <span className="font-medium text-[var(--text)]">
                            {item.name}
                          </span>
                          {item.itemModule ? (
                            <span className="ml-2 text-[11.5px] text-[var(--text-muted)]">
                              {item.itemModule}
                            </span>
                          ) : null}
                        </div>
                        <div className="tabular-nums shrink-0 font-semibold text-[var(--text)]">
                          {item.score !== null ? (
                            <>
                              <span>
                                {item.score}
                                {item.maxScore !== null
                                  ? ` / ${item.maxScore}`
                                  : ""}
                              </span>
                              {item.percentage !== null ? (
                                <span className="ml-1.5 text-[var(--brand-tertiary)]">
                                  ({item.percentage.toFixed(1)}%)
                                </span>
                              ) : null}
                            </>
                          ) : (
                            <span className="font-normal text-[var(--text-muted)]">
                              Belum dinilai
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 rounded-xl bg-[var(--surface-muted)]/45 px-3 py-2.5 text-[12.5px] text-[var(--text-muted)]">
                    Belum ada komponen nilai utama di SCELE.
                  </p>
                )}

                {hiddenSceleCount > 0 ? (
                  <div className="mt-2.5 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setShowAllSceleItems((prev) => !prev)}
                      className="inline-flex min-h-[30px] cursor-pointer items-center rounded-full px-3 text-[12px] font-medium text-[var(--text-muted)] transition-[background-color,color] duration-150 hover:bg-[var(--surface-muted)] hover:text-[var(--text)] motion-reduce:transition-none"
                    >
                      {showAllSceleItems
                        ? "Sembunyikan item latihan"
                        : `Tampilkan ${hiddenSceleCount} latihan & item non-nilai`}
                    </button>
                  </div>
                ) : null}
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      ) : null}
    </div>
  );
}
