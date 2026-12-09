import {
  isPracticeOrNonGradedItem,
  type Assignment,
  type AssignmentStatus,
  type Course,
  type CreateAssignmentInput,
  type DataSource,
  type LmsGradeItem,
} from "@ddp/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { TaskRow } from "@/components/assignments/TaskRow";
import {
  createDemoSemester1Assignments,
  DEMO_SEMESTER1_COURSES,
  type DemoAssignmentGradingState,
  type DemoSemester1Assignment,
} from "@/data/demo-semester1";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/assignments")({
  component: AssignmentsPage,
});

type DataMode = "preview" | "local";
type LocalTaskFilter = "all" | AssignmentStatus;
type DemoTaskFilter = "all" | DemoAssignmentGradingState;
type AssignmentSortOrder = "oldest" | "newest";
type AssignmentViewMode = "list" | "by_course";
type LocalTaskCategory = "Kuis" | "Lab" | "Tugas" | "Ujian";

interface UnifiedLocalTask {
  kind: "assignment" | "gradebook";
  id: string;
  courseId: string | null;
  courseName: string;
  title: string;
  dueAt: string | null;
  status: AssignmentStatus;
  source: DataSource;
  lmsUrl: string | null;
  updatedAt: number;
  category: LocalTaskCategory;
  itemModule: string | null;
  score: number | null;
  maxScore: number | null;
  percentage: number | null;
  assignment: Assignment | null;
}

type TaskRowItem = UnifiedLocalTask | DemoSemester1Assignment;

interface CourseFilterOption {
  key: string;
  label: string;
  code: string;
  count: number;
}

const VIEW_MODE_OPTIONS: ReadonlyArray<{
  key: AssignmentViewMode;
  label: string;
}> = [
  { key: "list", label: "Daftar" },
  { key: "by_course", label: "Per Matkul" },
];

const LOCAL_FILTER_TABS: ReadonlyArray<{
  key: LocalTaskFilter;
  label: string;
}> = [
  { key: "all", label: "Semua" },
  { key: "todo", label: "Belum" },
  { key: "in_progress", label: "Dikerjakan" },
  { key: "done", label: "Selesai" },
];

const DEMO_FILTER_TABS: ReadonlyArray<{
  key: DemoTaskFilter;
  label: string;
}> = [
  { key: "all", label: "Semua" },
  { key: "open", label: "Terbuka" },
  { key: "awaiting_grade", label: "Tunggu Nilai" },
  { key: "unreleased", label: "Belum Rilis" },
  { key: "graded", label: "Dinilai" },
];

const LOCAL_STATUS_LABELS: Record<AssignmentStatus, string> = {
  todo: "Belum dikerjakan",
  in_progress: "Sedang dikerjakan",
  done: "Selesai",
};

const DEMO_FILTER_LABELS: Record<DemoTaskFilter, string> = {
  all: "Semua",
  open: "Terbuka",
  awaiting_grade: "Tunggu Nilai",
  unreleased: "Belum Rilis",
  graded: "Dinilai",
};

const FORTY_EIGHT_HOURS_MS = 48 * 60 * 60 * 1000;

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

function SearchIcon() {
  return (
    <svg
      width="16"
      height="16"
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

function SortIcon() {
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
    >
      <path d="M5 3.25v9.5M5 12.75 2.75 10.5M5 12.75 7.25 10.5" />
      <path d="M11 12.75v-9.5M11 3.25 8.75 5.5M11 3.25 13.25 5.5" />
    </svg>
  );
}

function parseDueTimestamp(dueAt: string | null): number | null {
  if (!dueAt) return null;
  const parsed = Date.parse(dueAt);
  return Number.isFinite(parsed) ? parsed : null;
}

function compareAssignmentsByDate(
  a: Pick<Assignment, "dueAt" | "updatedAt">,
  b: Pick<Assignment, "dueAt" | "updatedAt">,
  sortOrder: AssignmentSortOrder
): number {
  const aDue = parseDueTimestamp(a.dueAt);
  const bDue = parseDueTimestamp(b.dueAt);

  if (aDue !== null && bDue !== null && aDue !== bDue) {
    return sortOrder === "oldest" ? aDue - bDue : bDue - aDue;
  }
  if (aDue !== null && bDue === null) return -1;
  if (aDue === null && bDue !== null) return 1;

  return sortOrder === "oldest"
    ? a.updatedAt - b.updatedAt
    : b.updatedAt - a.updatedAt;
}

function formatDueDate(dueAt: string | null): string {
  if (!dueAt) return "Belum ditentukan";
  const parsed = new Date(dueAt);
  if (Number.isNaN(parsed.getTime())) return "Belum ditentukan";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(parsed);
}

function getDeadlineUrgency(
  task: Pick<Assignment, "status" | "dueAt">,
  nowMs: number
): "overdue" | "soon" | null {
  if (task.status === "done" || !task.dueAt) return null;
  const dueMs = new Date(task.dueAt).getTime();
  if (Number.isNaN(dueMs)) return null;
  const diff = dueMs - nowMs;
  if (diff < 0) return "overdue";
  if (diff <= FORTY_EIGHT_HOURS_MS) return "soon";
  return null;
}

const NON_ASSESSMENT_LMS_MODULES = new Set([
  "hvp",
  "scorm",
  "lesson",
  "page",
  "url",
  "forum",
  "resource",
]);

function normalizeGradebookStem(name: string): string {
  const trimmed = name.replace(/\s+/g, " ").trim().toLowerCase();
  const examPartMatch = /^(uts|uas)\s+bag\.?\s*([ab])\b/i.exec(trimmed);
  if (examPartMatch) {
    return `${examPartMatch[1]} bag ${examPartMatch[2]}`;
  }
  return trimmed
    .replace(
      /\s*[-\u2013\u2014]\s*(?:senin|selasa|rabu|kamis|jumat|sabtu|minggu)\b.*$/i,
      ""
    )
    .replace(/\s+/g, " ")
    .trim();
}

function getAssignmentGradebookCandidates(
  lmsGradeItems: ReadonlyArray<LmsGradeItem>
): LmsGradeItem[] {
  const assessmentItems = lmsGradeItems.filter((item) => {
    const hasScore = item.score !== null || item.percentage !== null;
    if (hasScore) return true;
    const mod = (item.itemModule ?? "").trim().toLowerCase();
    return !NON_ASSESSMENT_LMS_MODULES.has(mod);
  });

  const gradedStems = new Set<string>();
  for (const item of assessmentItems) {
    if (item.score !== null) {
      gradedStems.add(normalizeGradebookStem(item.name));
    }
  }

  return assessmentItems.filter((item) => {
    if (item.score !== null) return true;
    return !gradedStems.has(normalizeGradebookStem(item.name));
  });
}

type ExamKind = "uts" | "uas";

function detectExamKind(title: string): ExamKind | null {
  if (/\b(?:uts|ujian\s+tengah(?:\s+semester)?)\b/i.test(title)) {
    return "uts";
  }
  if (/\b(?:uas|ujian\s+akhir(?:\s+semester)?)\b/i.test(title)) {
    return "uas";
  }
  return null;
}

function examCandidatePriority(task: UnifiedLocalTask): number {
  let score = 0;
  if (task.score !== null && Number.isFinite(task.score)) score += 1000;
  if (!/submission\s*link/i.test(task.title)) score += 200;
  if (task.status === "done") score += 100;
  else if (task.status === "in_progress") score += 50;
  if (task.kind === "assignment") score += 20;
  if (task.dueAt !== null) score += 10;
  return score;
}

function collapseExamDuplicatesPerCourse(
  tasks: ReadonlyArray<UnifiedLocalTask>
): UnifiedLocalTask[] {
  const buckets = new Map<string, UnifiedLocalTask[]>();

  for (const task of tasks) {
    if (isPracticeOrNonGradedItem(task.title, task.itemModule, task.score !== null)) continue;
    const examKind = detectExamKind(task.title);
    if (!examKind) continue;
    const courseKey =
      task.courseId ?? `name:${task.courseName.trim().toLowerCase()}`;
    const bucketKey = `${courseKey}::${examKind}`;
    const list = buckets.get(bucketKey);
    if (list) {
      list.push(task);
    } else {
      buckets.set(bucketKey, [task]);
    }
  }

  const representativeByBucket = new Map<string, UnifiedLocalTask>();
  for (const [bucketKey, candidates] of buckets.entries()) {
    const sorted = [...candidates].sort((a, b) => {
      const diff = examCandidatePriority(b) - examCandidatePriority(a);
      if (diff !== 0) return diff;
      return b.updatedAt - a.updatedAt;
    });
    const best = sorted[0];
    if (!best) continue;

    if (candidates.length === 1) {
      representativeByBucket.set(bucketKey, best);
      continue;
    }

    const examKind = bucketKey.endsWith("::uas") ? "uas" : "uts";
    const cleanTitle =
      examKind === "uts"
        ? "Ujian Tengah Semester (UTS)"
        : "Ujian Akhir Semester (UAS)";

    const gradedParts = candidates.filter(
      (item) =>
        item.score !== null &&
        Number.isFinite(item.score) &&
        item.maxScore !== null &&
        Number.isFinite(item.maxScore) &&
        item.maxScore > 0 &&
        !/submission\s*link/i.test(item.title)
    );
    const seenPartStems = new Set<string>();
    const distinctGradedParts: UnifiedLocalTask[] = [];
    for (const part of gradedParts) {
      const stem = normalizeGradebookStem(part.title);
      if (!seenPartStems.has(stem)) {
        seenPartStems.add(stem);
        distinctGradedParts.push(part);
      }
    }

    let finalScore = best.score;
    let finalMaxScore = best.maxScore;
    let finalPercentage = best.percentage;
    if (distinctGradedParts.length >= 2) {
      const totalScore = distinctGradedParts.reduce(
        (acc, item) => acc + item.score!,
        0
      );
      const totalMax = distinctGradedParts.reduce(
        (acc, item) => acc + item.maxScore!,
        0
      );
      if (totalMax > 0) {
        const pct = Number(
          Math.max(0, Math.min(100, (totalScore / totalMax) * 100)).toFixed(2)
        );
        finalScore = pct;
        finalMaxScore = 100;
        finalPercentage = pct;
      }
    }

    representativeByBucket.set(bucketKey, {
      ...best,
      title: cleanTitle,
      score: finalScore,
      maxScore: finalMaxScore,
      percentage: finalPercentage,
    });
  }

  const emittedBuckets = new Set<string>();
  const result: UnifiedLocalTask[] = [];
  for (const task of tasks) {
    if (isPracticeOrNonGradedItem(task.title, task.itemModule, task.score !== null)) {
      result.push(task);
      continue;
    }
    const examKind = detectExamKind(task.title);
    if (!examKind) {
      result.push(task);
      continue;
    }
    const courseKey =
      task.courseId ?? `name:${task.courseName.trim().toLowerCase()}`;
    const bucketKey = `${courseKey}::${examKind}`;
    if (emittedBuckets.has(bucketKey)) {
      continue;
    }
    emittedBuckets.add(bucketKey);
    result.push(representativeByBucket.get(bucketKey) ?? task);
  }

  return result;
}

function formatCoursePillLabel(rawName: string): string {
  const cleaned = rawName
    .replace(/\s*\(([A-Z](?:\s*,\s*[A-Z])*)\)\s*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned || rawName.trim() || "Lainnya";
}

function normalizeTaskTitleKey(rawTitle: string): string {
  return rawTitle
    .toLowerCase()
    .replace(/\s+(?:is\s+due|closes|opens)\s*$/i, "")
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const TASK_STEM_KIND_PATTERN =
  "(pre class quiz|tugas individu|tugas kelompok|tugas mandiri|lab|kuis|quiz|tugas|tm|pr)";

function taskTitleStems(titleKey: string): Array<{ kind: string; num: number }> {
  const stems: Array<{ kind: string; num: number }> = [];
  for (const match of titleKey.matchAll(
    new RegExp(`\\b${TASK_STEM_KIND_PATTERN}\\s*(\\d+)\\b`, "g")
  )) {
    stems.push({
      kind: match[1] === "quiz" ? "kuis" : match[1],
      num: Number.parseInt(match[2], 10),
    });
  }
  return stems;
}

function isCombinedMultiItemTitle(titleKey: string): boolean {
  if (
    new RegExp(`\\b${TASK_STEM_KIND_PATTERN}\\s+\\d+\\s+\\d+\\b`).test(titleKey)
  ) {
    return true;
  }
  return new Set(taskTitleStems(titleKey).map((s) => `${s.kind}:${s.num}`)).size > 1;
}

function parseAssignmentInstance(lmsAssignmentId: string | null | undefined): {
  module: string;
  instanceId: string;
} | null {
  if (!lmsAssignmentId) return null;
  if (lmsAssignmentId.startsWith("quiz-")) {
    return { module: "quiz", instanceId: lmsAssignmentId.slice("quiz-".length) };
  }
  if (/^\d+$/.test(lmsAssignmentId)) {
    return { module: "assign", instanceId: lmsAssignmentId };
  }
  return null;
}

function moduleCompatible(itemModule: string | null | undefined, expected: string): boolean {
  if (!expected) return true;
  const mod = (itemModule ?? "").trim().toLowerCase();
  return mod === "" || mod === expected;
}

function pickGradedItem(
  candidates: ReadonlyArray<LmsGradeItem>
): LmsGradeItem | undefined {
  let best: LmsGradeItem | undefined;
  for (const candidate of candidates) {
    if (!best || (best.score === null && candidate.score !== null)) {
      best = candidate;
    }
  }
  return best;
}

/**
 * Mirror of the backend `find_matching_grade_item` tiers: stored link →
 * synthetic gradequiz/gradeassign id → Moodle instance (itemInstance) →
 * legacy grade-item id → exact normalized title → word-boundary prefix
 * (either direction) → kind+number stem. Combined/range titles are
 * rejected after the exact tier.
 */
function findGradeItemForAssignment(
  assignment: Assignment,
  candidates: ReadonlyArray<LmsGradeItem>
): LmsGradeItem | undefined {
  const items = candidates.filter(
    (item) => normalizeTaskTitleKey(item.name) !== "course total"
  );
  if (items.length === 0) return undefined;

  const assignmentId = assignment.lmsAssignmentId ?? "";
  const expectedModule = assignmentId.startsWith("quiz-")
    ? "quiz"
    : assignmentId.startsWith("gradeassign-")
      ? "assign"
      : /^\d+$/.test(assignmentId)
        ? "assign"
        : "";

  if (assignment.lmsGradeItemId) {
    const hit = pickGradedItem(
      items.filter((item) => String(item.id) === assignment.lmsGradeItemId)
    );
    if (hit) return hit;
  }

  for (const prefix of ["gradequiz-", "gradeassign-"] as const) {
    if (assignmentId.startsWith(prefix)) {
      const suffix = assignmentId.slice(prefix.length);
      const hit = pickGradedItem(
        items.filter((item) => String(item.id) === suffix)
      );
      if (hit) return hit;
      break;
    }
  }

  const instance = parseAssignmentInstance(assignmentId);
  if (instance) {
    const hit = pickGradedItem(
      items.filter(
        (item) =>
          item.itemInstance !== undefined &&
          item.itemInstance !== null &&
          String(item.itemInstance) === instance.instanceId &&
          moduleCompatible(item.itemModule, expectedModule)
      )
    );
    if (hit) return hit;
  }

  if (assignmentId) {
    const hit = pickGradedItem(
      items.filter((item) => String(item.id) === assignmentId)
    );
    if (hit) return hit;
  }

  const titleKey = normalizeTaskTitleKey(assignment.title);
  if (!titleKey) return undefined;

  const exact = pickGradedItem(
    items.filter((item) => normalizeTaskTitleKey(item.name) === titleKey)
  );
  if (exact) return exact;

  if (isCombinedMultiItemTitle(titleKey)) return undefined;

  let bestOverlap = -1;
  const prefixCandidates: LmsGradeItem[] = [];
  for (const item of items) {
    if (!moduleCompatible(item.itemModule, expectedModule)) continue;
    const nameKey = normalizeTaskTitleKey(item.name);
    if (!nameKey) continue;
    let overlap = -1;
    if (titleKey.startsWith(`${nameKey} `)) overlap = nameKey.length;
    else if (nameKey.startsWith(`${titleKey} `)) overlap = titleKey.length;
    if (overlap > bestOverlap) {
      bestOverlap = overlap;
      prefixCandidates.length = 0;
      prefixCandidates.push(item);
    } else if (overlap === bestOverlap && overlap >= 0) {
      prefixCandidates.push(item);
    }
  }
  const prefixHit = pickGradedItem(prefixCandidates);
  if (prefixHit) return prefixHit;

  const stems = taskTitleStems(titleKey);
  if (stems.length > 0) {
    const wanted = stems[0];
    return pickGradedItem(
      items.filter((item) => {
        if (!moduleCompatible(item.itemModule, expectedModule)) return false;
        const itemStems = taskTitleStems(normalizeTaskTitleKey(item.name));
        return (
          itemStems.length > 0 &&
          itemStems[0].kind === wanted.kind &&
          itemStems[0].num === wanted.num
        );
      })
    );
  }
  return undefined;
}

function inferLocalTaskCategory(
  rawTitle: string,
  itemModule?: string | null
): LocalTaskCategory {
  if (/\b(?:uts|uas|ujian)\b/i.test(rawTitle)) {
    return "Ujian";
  }
  if (
    itemModule === "quiz" ||
    /\b(?:quiz|kuis|pre[- ]?class|preclass)\b/i.test(rawTitle)
  ) {
    return "Kuis";
  }
  if (/\b(?:lab|praktikum)\b/i.test(rawTitle)) {
    return "Lab";
  }
  return "Tugas";
}

function formatScoreValue(value: number): string {
  const rounded = Number(value.toFixed(2));
  return String(rounded);
}

function isDemoTask(task: TaskRowItem): task is DemoSemester1Assignment {
  return "gradingState" in task;
}

function isTaskCompletedOrGraded(task: TaskRowItem): boolean {
  if (isDemoTask(task)) {
    return (
      task.status === "done" ||
      task.gradingState === "graded" ||
      task.gradingState === "awaiting_grade"
    );
  }
  return task.status === "done" || task.score !== null;
}

function getTaskCourseMatch(
  task: Pick<TaskRowItem, "courseId" | "courseName">,
  courseMeta: { byId: Map<string, Course>; byName: Map<string, Course> }
): { key: string; matched: Course | undefined } {
  const matched =
    (task.courseId ? courseMeta.byId.get(task.courseId) : undefined) ??
    courseMeta.byName.get(task.courseName.trim().toLowerCase());
  const key = matched
    ? matched.id
    : `name:${task.courseName.trim().toLowerCase()}`;
  return { key, matched };
}

function AssignmentsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const shouldReduceMotion = useReducedMotion();

  const [modeOverride, setModeOverride] = useState<DataMode | null>(null);
  const [localFilter, setLocalFilter] = useState<LocalTaskFilter>("all");
  const [demoFilter, setDemoFilter] = useState<DemoTaskFilter>("all");
  const [sortOrder, setSortOrder] = useState<AssignmentSortOrder>("oldest");
  const [viewMode, setViewMode] = useState<AssignmentViewMode>("list");
  const [selectedCourseId, setSelectedCourseId] = useState<string>("all");
  const [includePractice, setIncludePractice] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [composerOpen, setComposerOpen] = useState(false);

  const [demoAssignments, setDemoAssignments] = useState<
    DemoSemester1Assignment[]
  >(() => createDemoSemester1Assignments());
  const [demoModified, setDemoModified] = useState(false);

  const [title, setTitle] = useState("");
  const [courseId, setCourseId] = useState("");
  const [courseName, setCourseName] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [manualScore, setManualScore] = useState("");
  const [manualMaxScore, setManualMaxScore] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 60_000);
    return () => window.clearInterval(interval);
  }, []);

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
  const mode: DataMode = authUser
    ? "local"
    : (modeOverride ?? (authQuery.isLoading ? "local" : "preview"));
  const isPreview = mode === "preview";

  const coursesQuery = useQuery({
    queryKey: ["courses"],
    queryFn: api.courses.list,
    enabled: mode === "local" && Boolean(authUser),
    retry: 1,
  });

  const assignmentsQuery = useQuery({
    queryKey: ["assignments"],
    queryFn: () => api.assignments.list(),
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
    mutationFn: (payload: CreateAssignmentInput) =>
      api.assignments.create(payload),
    onSuccess: () => {
      setTitle("");
      setCourseId("");
      setCourseName("");
      setDueAt("");
      setManualScore("");
      setManualMaxScore("");
      setFormError(null);
      setComposerOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["assignments"] });
    },
    onError: (err) => {
      setFormError(err.message);
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: AssignmentStatus }) =>
      api.assignments.update(id, { status }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["assignments"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.assignments.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["assignments"] });
    },
  });

  const activeLocalCourses = useMemo(
    () =>
      (coursesQuery.data?.courses ?? []).filter((course) => !course.isExcluded),
    [coursesQuery.data?.courses]
  );

  const courses: ReadonlyArray<Course> = isPreview
    ? DEMO_SEMESTER1_COURSES
    : activeLocalCourses;

  const {
    unifiedLocalTasks,
    gradedLocalTasks,
    practiceHiddenCount,
  } = useMemo<{
    unifiedLocalTasks: UnifiedLocalTask[];
    gradedLocalTasks: UnifiedLocalTask[];
    practiceHiddenCount: number;
  }>(() => {
    if (isPreview) {
      return {
        unifiedLocalTasks: [],
        gradedLocalTasks: [],
        practiceHiddenCount: 0,
      };
    }

    const rawAssignments = assignmentsQuery.data?.assignments ?? [];
    const courseById = new Map<string, Course>();
    const courseByName = new Map<string, Course>();
    const gradebookCandidatesByCourseId = new Map<string, LmsGradeItem[]>();

    for (const course of activeLocalCourses) {
      courseById.set(course.id, course);
      courseByName.set(course.name.trim().toLowerCase(), course);

      const candidates = getAssignmentGradebookCandidates(course.lmsGradeItems);
      gradebookCandidatesByCourseId.set(course.id, candidates);
    }

    const seenCourseTitleKeys = new Set<string>();
    const matchedGradeItemKeys = new Set<string>();
    const assignmentInstanceKeys = new Set<string>();
    const combined: UnifiedLocalTask[] = [];

    for (const assignment of rawAssignments) {
      const matchedCourse =
        (assignment.courseId
          ? courseById.get(assignment.courseId)
          : undefined) ?? courseByName.get(assignment.courseName.trim().toLowerCase());
      const titleKey = normalizeTaskTitleKey(assignment.title);
      let matchedGradeItem: LmsGradeItem | undefined;

      if (matchedCourse && titleKey) {
        seenCourseTitleKeys.add(`${matchedCourse.id}::${titleKey}`);
        matchedGradeItem = findGradeItemForAssignment(
          assignment,
          gradebookCandidatesByCourseId.get(matchedCourse.id) ?? []
        );
        if (matchedGradeItem) {
          matchedGradeItemKeys.add(
            `${matchedCourse.id}::${matchedGradeItem.id}`
          );
        }
        const instance = parseAssignmentInstance(assignment.lmsAssignmentId);
        if (instance) {
          assignmentInstanceKeys.add(
            `${matchedCourse.id}::${instance.module}:${instance.instanceId}`
          );
        }
      }

      // Prefer the LIVE matched grade item (course.lmsGradeItems) —
      // rubric sub-item edits are synced back into it — and only fall
      // back to the assignment.score/maxScore snapshot when it is null.
      const score = matchedGradeItem?.score ?? assignment.score ?? null;
      const maxScore =
        matchedGradeItem?.maxScore ?? assignment.maxScore ?? null;
      const percentage =
        matchedGradeItem?.percentage ??
        (score !== null && maxScore !== null && maxScore > 0
          ? Number(((score / maxScore) * 100).toFixed(2))
          : null);

      combined.push({
        kind: "assignment",
        id: assignment.id,
        courseId: assignment.courseId ?? matchedCourse?.id ?? null,
        courseName: assignment.courseName,
        title: assignment.title,
        dueAt: assignment.dueAt,
        status: assignment.status,
        source: assignment.source,
        lmsUrl: assignment.lmsUrl,
        updatedAt: assignment.updatedAt,
        category: inferLocalTaskCategory(
          assignment.title,
          matchedGradeItem?.itemModule
        ),
        itemModule: matchedGradeItem?.itemModule ?? null,
        score,
        maxScore,
        percentage,
        assignment,
      });
    }

    for (const course of activeLocalCourses) {
      const candidates = gradebookCandidatesByCourseId.get(course.id) ?? [];
      candidates.forEach((item, index) => {
        const titleKey = normalizeTaskTitleKey(item.name);
        if (!titleKey) return;
        const dedupeKey = `${course.id}::${titleKey}`;
        if (seenCourseTitleKeys.has(dedupeKey)) {
          return;
        }
        if (matchedGradeItemKeys.has(`${course.id}::${item.id}`)) {
          return;
        }
        if (
          item.itemInstance !== undefined &&
          item.itemInstance !== null &&
          assignmentInstanceKeys.has(
            `${course.id}::${(item.itemModule ?? "").trim().toLowerCase()}:${String(item.itemInstance)}`
          )
        ) {
          return;
        }
        seenCourseTitleKeys.add(dedupeKey);

        const hasScore = item.score !== null && Number.isFinite(item.score);
        combined.push({
          kind: "gradebook",
          id: `gradebook-${course.id}-${item.id}`,
          courseId: course.id,
          courseName: course.name,
          title: item.name,
          dueAt: null,
          status: hasScore ? "done" : "todo",
          source: "lms",
          lmsUrl: null,
          updatedAt: course.updatedAt + index,
          category: inferLocalTaskCategory(item.name, item.itemModule),
          itemModule: item.itemModule ?? null,
          score: item.score,
          maxScore: item.maxScore,
          percentage: item.percentage,
          assignment: null,
        });
      });
    }

    let hiddenCount = 0;
    const nonPractice: UnifiedLocalTask[] = [];
    for (const task of combined) {
      if (isPracticeOrNonGradedItem(task.title, task.itemModule, task.score !== null)) {
        hiddenCount += 1;
      } else {
        nonPractice.push(task);
      }
    }

    const dedupedNonPractice = collapseExamDuplicatesPerCourse(nonPractice);

    return {
      unifiedLocalTasks: includePractice ? combined : dedupedNonPractice,
      gradedLocalTasks: dedupedNonPractice,
      practiceHiddenCount: hiddenCount,
    };
  }, [
    activeLocalCourses,
    assignmentsQuery.data?.assignments,
    includePractice,
    isPreview,
  ]);

  const allTasks: ReadonlyArray<TaskRowItem> = isPreview
    ? demoAssignments
    : unifiedLocalTasks;

  const courseMeta = useMemo(() => {
    const byId = new Map<string, Course>();
    const byName = new Map<string, Course>();
    for (const course of courses) {
      byId.set(course.id, course);
      byName.set(course.name.trim().toLowerCase(), course);
    }
    return { byId, byName };
  }, [courses]);

  const courseFilterOptions = useMemo<CourseFilterOption[]>(() => {
    const counts = new Map<string, number>();
    const labels = new Map<string, { label: string; code: string }>();

    for (const course of courses) {
      counts.set(course.id, 0);
      labels.set(course.id, { label: course.name, code: course.code });
    }

    for (const task of allTasks) {
      const { key, matched } = getTaskCourseMatch(task, courseMeta);
      if (!labels.has(key)) {
        labels.set(key, {
          label: matched ? matched.name : task.courseName.trim() || "Lainnya",
          code: matched?.code ?? "",
        });
      }
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }

    const options: CourseFilterOption[] = [];
    for (const [key, count] of counts.entries()) {
      if (count <= 0) continue;
      const meta = labels.get(key);
      if (!meta) continue;
      options.push({
        key,
        label: meta.label,
        code: meta.code,
        count,
      });
    }
    return options;
  }, [allTasks, courseMeta, courses]);

  const effectiveCourseFilter = useMemo(() => {
    if (selectedCourseId === "all") return "all";
    return courseFilterOptions.some((opt) => opt.key === selectedCourseId)
      ? selectedCourseId
      : "all";
  }, [courseFilterOptions, selectedCourseId]);

  function handleCourseSelect(selectedId: string) {
    setCourseId(selectedId);
    const matched = courses.find((c) => c.id === selectedId);
    if (matched) {
      setCourseName(matched.name);
    }
  }

  function handleResetDemo() {
    setDemoAssignments(createDemoSemester1Assignments());
    setDemoModified(false);
    setDemoFilter("all");
    setSortOrder("oldest");
    setSelectedCourseId("all");
    setSearchQuery("");
  }

  function handleDemoStatusChange(id: string, nextStatus: AssignmentStatus) {
    setDemoAssignments((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        if (nextStatus === "done" && item.gradingState === "open") {
          return {
            ...item,
            status: nextStatus,
            gradingState: "awaiting_grade",
            statusNote: "Baru ditandai selesai · Belum dinilai",
            updatedAt: Date.now(),
          };
        }
        if (
          nextStatus !== "done" &&
          item.gradingState === "awaiting_grade" &&
          item.status === "done"
        ) {
          return {
            ...item,
            status: nextStatus,
            gradingState: item.dueAt ? "open" : "unreleased",
            statusNote: item.dueAt
              ? "Dibuka kembali untuk dikerjakan"
              : "Jadwal belum diumumkan",
            updatedAt: Date.now(),
          };
        }
        return {
          ...item,
          status: nextStatus,
          updatedAt: Date.now(),
        };
      })
    );
    setDemoModified(true);
  }

  function handleDemoDelete(id: string) {
    setDemoAssignments((prev) => prev.filter((item) => item.id !== id));
    setDemoModified(true);
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || !courseName.trim()) {
      setFormError("Judul tugas dan nama mata kuliah wajib diisi.");
      return;
    }

    const scoreTrim = manualScore.trim();
    const maxScoreTrim = manualMaxScore.trim();
    let parsedScore: number | null = null;
    let parsedMaxScore: number | null = null;

    if (scoreTrim !== "") {
      parsedScore = Number(scoreTrim.replace(",", "."));
      if (!Number.isFinite(parsedScore) || parsedScore < 0) {
        setFormError("Skor harus berupa angka 0 atau lebih.");
        return;
      }
    }

    if (maxScoreTrim !== "") {
      parsedMaxScore = Number(maxScoreTrim.replace(",", "."));
      if (!Number.isFinite(parsedMaxScore) || parsedMaxScore <= 0) {
        setFormError("Skor maksimal harus berupa angka lebih dari 0.");
        return;
      }
    }

    const effectiveMaxScore =
      parsedMaxScore ?? (parsedScore !== null ? 100 : null);

    if (isPreview) {
      const parsedDueIso = dueAt ? new Date(dueAt).toISOString() : null;
      const hasManualScore = parsedScore !== null;
      const newTask: DemoSemester1Assignment = {
        id: `demo-manual-${Date.now()}`,
        courseId: courseId || null,
        courseName: courseName.trim(),
        title: title.trim(),
        dueAt: parsedDueIso,
        status: hasManualScore ? "done" : "todo",
        source: "manual",
        lmsAssignmentId: null,
        lmsUrl: null,
        updatedAt: Date.now(),
        category: "PR",
        gradingState: hasManualScore
          ? "graded"
          : parsedDueIso
            ? "open"
            : "unreleased",
        score: parsedScore,
        maxScore: effectiveMaxScore,
        statusNote: hasManualScore
          ? `Dinilai manual · ${parsedScore}/${effectiveMaxScore ?? 100}`
          : parsedDueIso
            ? "Tugas simulasi ditambahkan"
            : "Jadwal belum diumumkan",
      };
      setDemoAssignments((prev) => [newTask, ...prev]);
      setDemoModified(true);
      setTitle("");
      setCourseId("");
      setCourseName("");
      setDueAt("");
      setManualScore("");
      setManualMaxScore("");
      setFormError(null);
      setComposerOpen(false);
      return;
    }

    createMutation.mutate({
      title: title.trim(),
      courseId: courseId || null,
      courseName: courseName.trim(),
      dueAt: dueAt ? new Date(dueAt).toISOString() : null,
      status: parsedScore !== null ? "done" : "todo",
      score: parsedScore,
      maxScore: parsedMaxScore ?? (parsedScore !== null ? 100 : null),
    });
  }

  const isGuestAccountView =
    mode === "local" && !authUser && !authQuery.isLoading;
  const isLocalLoading =
    mode === "local" &&
    (authQuery.isLoading ||
      (Boolean(authUser) &&
        (assignmentsQuery.isLoading || coursesQuery.isLoading)));
  const localError =
    mode === "local" && Boolean(authUser)
      ? (assignmentsQuery.error ?? coursesQuery.error)
      : null;
  const isSceleConnected = Boolean(lmsQuery.data?.connected);

  const scopedLocalTasks = useMemo(() => {
    if (effectiveCourseFilter === "all") return gradedLocalTasks;
    return gradedLocalTasks.filter(
      (task) => getTaskCourseMatch(task, courseMeta).key === effectiveCourseFilter
    );
  }, [courseMeta, effectiveCourseFilter, gradedLocalTasks]);

  const scopedDemoTasks = useMemo(() => {
    if (effectiveCourseFilter === "all") return demoAssignments;
    return demoAssignments.filter(
      (task) => getTaskCourseMatch(task, courseMeta).key === effectiveCourseFilter
    );
  }, [courseMeta, demoAssignments, effectiveCourseFilter]);

  const localStats = useMemo(() => {
    let active = 0;
    let urgent = 0;
    let done = 0;

    for (const task of scopedLocalTasks) {
      if (isTaskCompletedOrGraded(task)) {
        done += 1;
      } else {
        active += 1;
        if (getDeadlineUrgency(task, nowMs) !== null) {
          urgent += 1;
        }
      }
    }

    const total = scopedLocalTasks.length;
    const completionPct = total > 0 ? Math.round((done / total) * 100) : 0;

    return { active, urgent, done, total, completionPct };
  }, [nowMs, scopedLocalTasks]);

  const demoStats = useMemo(() => {
    let open = 0;
    let urgent = 0;
    let awaitingGrade = 0;
    let unreleased = 0;
    let graded = 0;

    for (const task of scopedDemoTasks) {
      if (task.gradingState === "open") {
        open += 1;
        if (getDeadlineUrgency(task, nowMs) !== null) {
          urgent += 1;
        }
      } else if (task.gradingState === "awaiting_grade") {
        awaitingGrade += 1;
      } else if (task.gradingState === "graded") {
        graded += 1;
      }

      if (task.gradingState === "unreleased" || task.dueAt === null) {
        unreleased += 1;
      }
    }

    const total = scopedDemoTasks.length;
    const completedCount = awaitingGrade + graded;
    const completionPct =
      total > 0 ? Math.round((completedCount / total) * 100) : 0;

    return {
      open,
      urgent,
      awaitingGrade,
      unreleased,
      graded,
      total,
      completedCount,
      completionPct,
    };
  }, [nowMs, scopedDemoTasks]);

  const filteredAssignments = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLowerCase();
    const filtered = allTasks.filter((task) => {
      if (isPreview) {
        if (
          demoFilter !== "all" &&
          isDemoTask(task) &&
          task.gradingState !== demoFilter
        ) {
          return false;
        }
      } else if (localFilter !== "all" && task.status !== localFilter) {
        return false;
      }

      if (
        effectiveCourseFilter !== "all" &&
        getTaskCourseMatch(task, courseMeta).key !== effectiveCourseFilter
      ) {
        return false;
      }

      if (!normalizedSearch) return true;
      return (
        task.title.toLowerCase().includes(normalizedSearch) ||
        task.courseName.toLowerCase().includes(normalizedSearch) ||
        task.category.toLowerCase().includes(normalizedSearch)
      );
    });

    return [...filtered].sort((a, b) =>
      compareAssignmentsByDate(a, b, sortOrder)
    );
  }, [
    allTasks,
    courseMeta,
    demoFilter,
    effectiveCourseFilter,
    isPreview,
    localFilter,
    searchQuery,
    sortOrder,
  ]);

  const groupedByCourse = useMemo(() => {
    if (viewMode !== "by_course") return [];

    const groupMap = new Map<
      string,
      { key: string; label: string; code: string; tasks: TaskRowItem[] }
    >();

    for (const task of filteredAssignments) {
      const { key, matched } = getTaskCourseMatch(task, courseMeta);
      const label = matched
        ? matched.name
        : task.courseName.trim() || "Lainnya";
      const code = matched?.code ?? "";

      const existing = groupMap.get(key);
      if (existing) {
        existing.tasks.push(task);
      } else {
        groupMap.set(key, { key, label, code, tasks: [task] });
      }
    }

    const orderedKeys = courseFilterOptions.map((opt) => opt.key);
    return [...groupMap.values()].sort((a, b) => {
      const idxA = orderedKeys.indexOf(a.key);
      const idxB = orderedKeys.indexOf(b.key);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.label.localeCompare(b.label, "id");
    });
  }, [courseFilterOptions, courseMeta, filteredAssignments, viewMode]);

  const selectedCourseOption = useMemo(
    () =>
      effectiveCourseFilter === "all"
        ? null
        : (courseFilterOptions.find(
            (opt) => opt.key === effectiveCourseFilter
          ) ?? null),
    [courseFilterOptions, effectiveCourseFilter]
  );

  const activeFilter = isPreview ? demoFilter : localFilter;
  const hasActiveFilters =
    activeFilter !== "all" ||
    effectiveCourseFilter !== "all" ||
    searchQuery.trim().length > 0;

  function resetAllFilters() {
    if (isPreview) {
      setDemoFilter("all");
    } else {
      setLocalFilter("all");
    }
    setSelectedCourseId("all");
    setSearchQuery("");
  }

  function renderTaskRow(task: TaskRowItem, grouped: boolean) {
    const demoItem = isDemoTask(task) ? task : null;
    const localItem = isDemoTask(task) ? null : task;
    const isGradebook = localItem?.kind === "gradebook";
    const isPracticeItem =
      localItem !== null &&
      isPracticeOrNonGradedItem(
        localItem.title,
        localItem.itemModule,
        localItem.score !== null
      );
    const isUnreleased = demoItem?.gradingState === "unreleased";
    const urgency =
      isUnreleased || isGradebook ? null : getDeadlineUrgency(task, nowMs);
    const isUrgent = urgency !== null;
    const urgencyLabel =
      urgency === "soon"
        ? "Tenggat < 48 jam"
        : urgency === "overdue"
          ? "Terlewat"
          : null;
    const isDone = task.status === "done";
    const isStatusPending =
      !isPreview &&
      !isGradebook &&
      updateStatusMutation.isPending &&
      updateStatusMutation.variables?.id === task.id;
    const isDeletePending =
      !isPreview &&
      !isGradebook &&
      deleteMutation.isPending &&
      deleteMutation.variables === task.id;

    const hasLocalScore =
      localItem !== null &&
      localItem.score !== null &&
      Number.isFinite(localItem.score);
    const hasDemoScore =
      demoItem !== null &&
      demoItem.gradingState === "graded" &&
      demoItem.score !== null &&
      Number.isFinite(demoItem.score);

    const scoreValue = hasLocalScore
      ? formatScoreValue(localItem.score!)
      : hasDemoScore
        ? formatScoreValue(demoItem.score!)
        : null;
    const scoreMax = hasLocalScore
      ? formatScoreValue(localItem.maxScore ?? 100)
      : hasDemoScore
        ? formatScoreValue(demoItem.maxScore ?? 100)
        : null;

    let scorePct: number | null = null;
    if (hasLocalScore) {
      if (
        localItem.percentage !== null &&
        Number.isFinite(localItem.percentage)
      ) {
        scorePct = localItem.percentage;
      } else {
        const denom = localItem.maxScore ?? 100;
        scorePct = denom > 0 ? (localItem.score! / denom) * 100 : null;
      }
    } else if (hasDemoScore) {
      const denom = demoItem.maxScore ?? 100;
      scorePct = denom > 0 ? (demoItem.score! / denom) * 100 : null;
    }

    const statusBadgeText =
      scoreValue !== null
        ? null
        : demoItem?.gradingState === "awaiting_grade"
          ? "Menunggu nilai"
          : demoItem?.gradingState === "unreleased"
            ? "Belum rilis"
            : demoItem?.gradingState === "graded"
              ? "Sudah dinilai"
              : task.status === "done" && !isGradebook
                ? "Menunggu nilai"
                : isGradebook
                  ? "Belum dinilai"
                  : null;

    const dueText = isGradebook
      ? "Gradebook SCELE"
      : (demoItem && demoItem.gradingState === "unreleased") ||
          task.dueAt === null
        ? "Jadwal belum ada"
        : `Tenggat: ${formatDueDate(task.dueAt)}`;

    const { matched: matchedCourseForTask } = getTaskCourseMatch(
      task,
      courseMeta
    );
    const focusCourseId = matchedCourseForTask?.id ?? task.courseId ?? null;

    return (
      <TaskRow
        key={task.id}
        id={task.id}
        title={task.title}
        courseLabel={formatCoursePillLabel(task.courseName)}
        courseFullName={task.courseName}
        showCourseLabel={grouped ? false : effectiveCourseFilter === "all"}
        category={task.category}
        source={task.source}
        status={task.status}
        dueText={dueText}
        isUrgent={isUrgent}
        urgencyLabel={urgencyLabel}
        isGradebook={Boolean(isGradebook)}
        isPractice={isPracticeItem}
        isUnreleased={Boolean(isUnreleased)}
        scoreValue={scoreValue}
        scoreMax={scoreMax}
        scorePct={scorePct}
        statusBadgeText={statusBadgeText}
        isStatusPending={isStatusPending}
        isDeletePending={isDeletePending}
        headingLevel={grouped ? "h3" : "h2"}
        onScoreClick={
          focusCourseId
            ? () => {
                try {
                  sessionStorage.setItem("gpa-focus-course-id", focusCourseId);
                } catch {
                  // Storage may be unavailable — still navigate.
                }
                void navigate({ to: "/gpa" });
              }
            : undefined
        }
        onToggleDone={() => {
          const nextStatus: AssignmentStatus = isDone ? "todo" : "done";
          if (isPreview) {
            handleDemoStatusChange(task.id, nextStatus);
          } else {
            updateStatusMutation.mutate({
              id: task.id,
              status: nextStatus,
            });
          }
        }}
        onStatusChange={(nextStatus) => {
          if (isPreview) {
            handleDemoStatusChange(task.id, nextStatus);
          } else {
            updateStatusMutation.mutate({
              id: task.id,
              status: nextStatus,
            });
          }
        }}
        onDelete={() => {
          if (isPreview) {
            handleDemoDelete(task.id);
          } else {
            deleteMutation.mutate(task.id);
          }
        }}
      />
    );
  }

  const scopeLabel = selectedCourseOption
    ? formatCoursePillLabel(selectedCourseOption.label)
    : "Semua Matkul";
  const scopeTitle = selectedCourseOption
    ? selectedCourseOption.label
    : "Semua Mata Kuliah";
  const completionPct = isPreview
    ? demoStats.completionPct
    : localStats.completionPct;

  return (
    <div className="space-y-4">
      <header className="flex flex-col justify-between gap-4 pb-1 lg:flex-row lg:items-center lg:gap-6">
        <div className="min-w-0">
          <h1 className="text-[28px] font-medium leading-[1.12] tracking-[-0.03em] text-[var(--text)] sm:text-[32px] xl:whitespace-nowrap">
            Daftar Tugas{" "}
            <span className="font-normal text-[var(--text-muted)]">
              SCELE &amp; Manual
            </span>
          </h1>
          {!authUser && isPreview ? (
            <p className="mt-1.5 text-[13.5px] text-[var(--text-muted)]">
              Mode Demo ·{" "}
              <Link
                to="/login"
                className="font-medium text-[var(--brand-primary)] underline-offset-4 hover:underline"
              >
                Masuk
              </Link>
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 lg:shrink-0">
          {!authUser && !authQuery.isLoading ? (
            <div
              role="group"
              aria-label="Sumber data daftar tugas"
              className="relative inline-flex h-10 items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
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
                      "relative z-10 h-8 cursor-pointer rounded-lg px-3.5 text-[13px] whitespace-nowrap transition-[color] duration-150 motion-reduce:transition-none",
                      isActive
                        ? "font-semibold text-[var(--text)]"
                        : "font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
                    )}
                  >
                    {isActive ? (
                      <motion.span
                        layoutId="assignments-mode-pill"
                        transition={
                          shouldReduceMotion
                            ? { duration: 0 }
                            : { type: "spring", stiffness: 440, damping: 34 }
                        }
                        aria-hidden="true"
                        className="absolute inset-0 -z-10 rounded-lg bg-[var(--surface-muted)]"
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
              aria-controls="task-composer-panel"
              onClick={() => setComposerOpen((prev) => !prev)}
              className="inline-flex h-10 cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl bg-[var(--accent)] px-4 text-[13px] font-medium text-[var(--accent-fg)] shadow-[0_2px_8px_rgba(15,23,42,0.14)] transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:opacity-92 motion-reduce:transition-none"
            >
              {composerOpen ? (
                <>
                  <CloseIcon />
                  <span>Tutup Form</span>
                </>
              ) : (
                <>
                  <PlusIcon />
                  <span>Tambah Tugas</span>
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
          aria-label="Masuk untuk menyinkronkan daftar tugas kamu"
          className="card-studio flex flex-col justify-between gap-5 border border-[var(--brand-primary)]/20 p-6 sm:flex-row sm:items-center sm:p-7"
        >
          <div className="max-w-xl space-y-1.5">
            <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[var(--text)]">
              Masuk untuk melihat daftar tugas kamu
            </h2>
            <p className="text-[14px] leading-relaxed text-[var(--text-muted)]">
              Hubungkan akun UI kamu untuk menarik tenggat tugas SCELE secara
              otomatis atau mencatat daftar tugas pribadi di akun kamu.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 sm:shrink-0">
            <Link
              to="/login"
              className="inline-flex h-10 items-center justify-center rounded-xl bg-[var(--brand-primary)] px-5 text-[13.5px] font-medium text-white shadow-[0_2px_10px_rgba(37,99,235,0.22)] transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:opacity-95 motion-reduce:transition-none"
            >
              Masuk Akun UI
            </Link>
            <button
              type="button"
              onClick={() => setModeOverride("preview")}
              className="inline-flex h-10 cursor-pointer items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-[13.5px] font-medium text-[var(--text)] transition-[background-color,border-color] duration-150 hover:bg-[var(--surface-muted)] motion-reduce:transition-none"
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
                id="task-composer-panel"
                key="task-composer"
                aria-label="Formulir tambah tugas manual"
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
                          ? "Tambah Tugas Simulasi (Demo)"
                          : "Tambah Tugas Manual"}
                      </h2>
                      <p className="mt-0.5 text-[13px] text-[var(--text-muted)]">
                        {isPreview
                          ? "Tambahkan tugas contoh ke state lokal browser untuk mencoba filter dan tenggat."
                          : "Catat tenggat pribadi di luar jadwal otomatis SCELE."}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setComposerOpen(false);
                        setFormError(null);
                      }}
                      className="inline-flex h-9 cursor-pointer items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-[13px] font-medium text-[var(--text-muted)] transition-[background-color,color] duration-150 hover:bg-[var(--surface-muted)] hover:text-[var(--text)] motion-reduce:transition-none"
                    >
                      Batal
                    </button>
                  </div>

                  <form
                    onSubmit={handleSubmit}
                    className="grid gap-4 border-t border-[var(--border)]/70 pt-4 sm:grid-cols-2"
                  >
                    <div className="space-y-1.5 sm:col-span-2">
                      <label
                        htmlFor="task-title"
                        className="block text-[13px] font-medium text-[var(--text)]"
                      >
                        Judul Tugas
                      </label>
                      <input
                        id="task-title"
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="Contoh: Laporan Praktikum Modul 3"
                        className="min-h-[42px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-[14px] text-[var(--text)] placeholder:text-[var(--text-muted)] transition-[border-color] duration-150 focus:border-[var(--brand-primary)] motion-reduce:transition-none"
                      />
                    </div>

                    {courses.length > 0 ? (
                      <div className="space-y-1.5">
                        <label
                          htmlFor="task-course-select"
                          className="block text-[13px] font-medium text-[var(--text)]"
                        >
                          Pilih Mata Kuliah Tersimpan (Opsional)
                        </label>
                        <select
                          id="task-course-select"
                          value={courseId}
                          onChange={(e) => handleCourseSelect(e.target.value)}
                          className="min-h-[42px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-[14px] text-[var(--text)] transition-[border-color] duration-150 focus:border-[var(--brand-primary)] motion-reduce:transition-none"
                        >
                          <option value="">Ketik manual di samping</option>
                          {courses.map((course) => (
                            <option key={course.id} value={course.id}>
                              {course.code ? `${course.code} - ` : ""}
                              {course.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : null}

                    <div className="space-y-1.5">
                      <label
                        htmlFor="task-course-name"
                        className="block text-[13px] font-medium text-[var(--text)]"
                      >
                        Nama Mata Kuliah
                      </label>
                      <input
                        id="task-course-name"
                        type="text"
                        value={courseName}
                        onChange={(e) => setCourseName(e.target.value)}
                        placeholder="Contoh: Dasar-Dasar Pemrograman 1"
                        className="min-h-[42px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-[14px] text-[var(--text)] placeholder:text-[var(--text-muted)] transition-[border-color] duration-150 focus:border-[var(--brand-primary)] motion-reduce:transition-none"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="task-due"
                        className="block text-[13px] font-medium text-[var(--text)]"
                      >
                        Tenggat Waktu (Opsional)
                      </label>
                      <input
                        id="task-due"
                        type="datetime-local"
                        value={dueAt}
                        onChange={(e) => setDueAt(e.target.value)}
                        className="min-h-[42px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-[14px] text-[var(--text)] transition-[border-color] duration-150 focus:border-[var(--brand-primary)] motion-reduce:transition-none"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="task-manual-score"
                        className="block text-[13px] font-medium text-[var(--text)]"
                      >
                        Skor (Opsional)
                      </label>
                      <input
                        id="task-manual-score"
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="any"
                        value={manualScore}
                        onChange={(e) => setManualScore(e.target.value)}
                        placeholder="Contoh: 85"
                        className="min-h-[42px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-[14px] text-[var(--text)] placeholder:text-[var(--text-muted)] transition-[border-color] duration-150 focus:border-[var(--brand-primary)] motion-reduce:transition-none"
                      />
                      <p className="text-[12px] text-[var(--text-muted)]">
                        Isi untuk langsung menandai tugas ini sudah dinilai.
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="task-manual-max-score"
                        className="block text-[13px] font-medium text-[var(--text)]"
                      >
                        dari (maks) (Opsional)
                      </label>
                      <input
                        id="task-manual-max-score"
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="any"
                        value={manualMaxScore}
                        onChange={(e) => setManualMaxScore(e.target.value)}
                        placeholder="100"
                        className="min-h-[42px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-[14px] text-[var(--text)] placeholder:text-[var(--text-muted)] transition-[border-color] duration-150 focus:border-[var(--brand-primary)] motion-reduce:transition-none"
                      />
                    </div>

                    {formError ? (
                      <p
                        role="alert"
                        className="text-[13px] font-medium text-[var(--danger)] sm:col-span-2"
                      >
                        {formError}
                      </p>
                    ) : null}

                    <div className="flex flex-wrap items-center gap-2.5 sm:col-span-2">
                      <button
                        type="submit"
                        disabled={!isPreview && createMutation.isPending}
                        className="inline-flex h-10 cursor-pointer items-center justify-center rounded-xl bg-[var(--accent)] px-5 text-[13px] font-medium text-[var(--accent-fg)] transition-[opacity] duration-150 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
                      >
                        {!isPreview && createMutation.isPending
                          ? "Menyimpan..."
                          : "Simpan Tugas"}
                      </button>
                    </div>
                  </form>
                </div>
              </motion.section>
            ) : null}
          </AnimatePresence>

          <section
            aria-label="Ringkasan progres tugas"
            className="card-studio p-5 sm:p-6"
          >
            {isPreview ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-0">
                <div className="flex flex-col justify-between gap-1.5 sm:pr-5">
                  <span className="text-[13px] font-medium text-[var(--text-muted)]">
                    Aktif
                  </span>
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="tabular-nums text-[26px] font-semibold leading-none tracking-[-0.03em] text-[var(--text)]">
                      {demoStats.open}
                    </span>
                    <span
                      className={cn(
                        "tabular-nums text-[13px]",
                        demoStats.urgent > 0
                          ? "font-semibold text-[var(--danger)]"
                          : "text-[var(--text-muted)]"
                      )}
                    >
                      {demoStats.urgent > 0
                        ? `${demoStats.urgent} <48j`
                        : "terbuka"}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col justify-between gap-1.5 border-t border-[var(--border)]/70 pt-3 sm:border-t-0 sm:border-l sm:pl-5 sm:pt-0 lg:border-l lg:px-5">
                  <span className="text-[13px] font-medium text-[var(--text-muted)]">
                    Tunggu Nilai
                  </span>
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="tabular-nums text-[26px] font-semibold leading-none tracking-[-0.03em] text-[var(--brand-primary)] dark:text-[var(--brand-tertiary)]">
                      {demoStats.awaitingGrade}
                    </span>
                    <span className="text-[13px] text-[var(--text-muted)]">
                      dikumpulkan
                    </span>
                  </div>
                </div>

                <div className="flex flex-col justify-between gap-1.5 border-t border-[var(--border)]/70 pt-3 sm:pr-5 lg:border-t-0 lg:border-l lg:px-5 lg:pt-0">
                  <span className="text-[13px] font-medium text-[var(--text-muted)]">
                    Belum Rilis
                  </span>
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="tabular-nums text-[26px] font-semibold leading-none tracking-[-0.03em] text-[var(--text)]">
                      {demoStats.unreleased}
                    </span>
                    <span className="text-[13px] text-[var(--text-muted)]">
                      tanpa jadwal
                    </span>
                  </div>
                </div>

                <div className="flex flex-col justify-between gap-1.5 border-t border-[var(--border)]/70 pt-3 sm:border-l sm:pl-5 lg:border-t-0 lg:border-l lg:px-5 lg:pt-0">
                  <span className="text-[13px] font-medium text-[var(--text-muted)]">
                    Dinilai
                  </span>
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="tabular-nums text-[26px] font-semibold leading-none tracking-[-0.03em] text-[var(--success)]">
                      {demoStats.graded}
                    </span>
                    <span className="text-[13px] text-[var(--text-muted)]">
                      keluar nilai
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-0">
                <div className="flex flex-col justify-between gap-1.5 sm:pr-5">
                  <span className="text-[13px] font-medium text-[var(--text-muted)]">
                    Aktif
                  </span>
                  <div className="flex items-baseline gap-2">
                    <span className="tabular-nums text-[26px] font-semibold leading-none tracking-[-0.03em] text-[var(--text)]">
                      {localStats.active}
                    </span>
                    <span className="text-[13px] text-[var(--text-muted)]">
                      terbuka
                    </span>
                  </div>
                </div>

                <div className="flex flex-col justify-between gap-1.5 border-t border-[var(--border)]/70 pt-3 sm:border-t-0 sm:border-l sm:px-5 sm:pt-0">
                  <span className="text-[13px] font-medium text-[var(--text-muted)]">
                    &lt; 48 Jam
                  </span>
                  <div className="flex items-baseline gap-2">
                    <span
                      className={cn(
                        "tabular-nums text-[26px] font-semibold leading-none tracking-[-0.03em]",
                        localStats.urgent > 0
                          ? "text-[var(--danger)]"
                          : "text-[var(--text)]"
                      )}
                    >
                      {localStats.urgent}
                    </span>
                    <span className="text-[13px] text-[var(--text-muted)]">
                      prioritas
                    </span>
                  </div>
                </div>

                <div className="flex flex-col justify-between gap-1.5 border-t border-[var(--border)]/70 pt-3 sm:border-t-0 sm:border-l sm:pl-5 sm:pt-0">
                  <span className="text-[13px] font-medium text-[var(--text-muted)]">
                    Selesai
                  </span>
                  <div className="flex items-baseline gap-2">
                    <span className="tabular-nums text-[26px] font-semibold leading-none tracking-[-0.03em] text-[var(--brand-primary)] dark:text-[var(--brand-tertiary)]">
                      {localStats.done}
                    </span>
                    <span className="tabular-nums text-[13px] text-[var(--text-muted)]">
                      dari {localStats.total}
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div className="mt-4 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[12px]">
                <span
                  title={scopeTitle}
                  className="truncate font-medium text-[var(--text-muted)]"
                >
                  {scopeLabel}
                </span>
                <span className="tabular-nums shrink-0 font-semibold text-[var(--text)]">
                  {completionPct}%
                </span>
              </div>
              <div
                className="bg-hatch-track relative h-2.5 w-full overflow-hidden rounded-full"
                role="progressbar"
                aria-valuenow={completionPct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`Persentase progres tugas (${scopeLabel})`}
              >
                <motion.div
                  initial={shouldReduceMotion ? false : { width: 0 }}
                  animate={{
                    width: `${completionPct}%`,
                  }}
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

          {isLocalLoading ? (
            <div className="card-studio p-6">
              <p className="text-[14px] text-[var(--text-muted)]">
                Memuat daftar tugas...
              </p>
            </div>
          ) : localError ? (
            <div
              role="alert"
              className="card-studio flex flex-col justify-between gap-3 border border-[var(--danger)]/40 p-5 sm:flex-row sm:items-center"
            >
              <div>
                <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[var(--text)]">
                  Gagal memuat daftar tugas
                </h2>
                <p className="mt-0.5 text-[14px] text-[var(--text-muted)]">
                  {localError.message}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void assignmentsQuery.refetch();
                    void coursesQuery.refetch();
                  }}
                  className="inline-flex h-9 shrink-0 cursor-pointer items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-[13px] font-medium text-[var(--text)] transition-[background-color] duration-150 hover:bg-[var(--surface-muted)] motion-reduce:transition-none"
                >
                  Coba Lagi
                </button>
                {!authUser ? (
                  <button
                    type="button"
                    onClick={() => setModeOverride("preview")}
                    className="inline-flex h-9 shrink-0 cursor-pointer items-center rounded-xl bg-[var(--accent)] px-4 text-[13px] font-medium text-[var(--accent-fg)] transition-[opacity] duration-150 hover:opacity-90 motion-reduce:transition-none"
                  >
                    Kembali ke Demo
                  </button>
                ) : null}
              </div>
            </div>
          ) : allTasks.length === 0 ? (
            <div className="card-studio flex flex-col items-center justify-center px-6 py-10 text-center">
              <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[var(--text)]">
                {!isPreview && Boolean(authUser) && !isSceleConnected
                  ? "Sinkronisasi SCELE belum aktif"
                  : "Belum ada tugas tercatat"}
              </h2>
              <p className="mt-1.5 max-w-md text-[14px] leading-relaxed text-[var(--text-muted)]">
                {isPreview
                  ? "Semua item simulasi telah dihapus. Muat ulang data demo atau tambahkan tugas baru."
                  : Boolean(authUser)
                    ? isSceleConnected
                      ? "SCELE terhubung, tetapi belum ada mata kuliah/tugas ditemukan pada sinkronisasi terakhir."
                      : "Akun SSO UI kamu sudah masuk, tetapi sinkronisasi SCELE belum aktif."
                    : "Tambahkan tugas manual baru atau tunggu sinkronisasi otomatis dari jadwal SCELE."}
              </p>
              {!isPreview && syncMutation.error ? (
                <p
                  role="alert"
                  className="mt-3 text-[13px] font-medium text-[var(--danger)]"
                >
                  {syncMutation.error.message}
                </p>
              ) : null}
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                {isPreview ? (
                  <>
                    <button
                      type="button"
                      onClick={handleResetDemo}
                      className="inline-flex h-10 cursor-pointer items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-[13px] font-medium text-[var(--text)] transition-[background-color] duration-150 hover:bg-[var(--surface-muted)] motion-reduce:transition-none"
                    >
                      Reset Demo
                    </button>
                    <button
                      type="button"
                      onClick={() => setComposerOpen(true)}
                      className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-[13px] font-medium text-[var(--accent-fg)] transition-[opacity] duration-150 hover:opacity-90 motion-reduce:transition-none"
                    >
                      <PlusIcon />
                      <span>Tambah Tugas</span>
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
                          className="inline-flex h-10 cursor-pointer items-center justify-center rounded-xl bg-[var(--accent)] px-5 text-[13.5px] font-medium text-[var(--accent-fg)] transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:opacity-92 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
                        >
                          {syncMutation.isPending
                            ? "Menyinkronkan..."
                            : "Sinkronkan Sekarang"}
                        </button>
                      ) : (
                        <Link
                          to="/"
                          className="inline-flex h-10 items-center justify-center rounded-xl bg-[var(--brand-primary)] px-5 text-[13.5px] font-medium text-white shadow-[0_2px_10px_rgba(37,99,235,0.22)] transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:opacity-95 motion-reduce:transition-none"
                        >
                          Aktifkan Auto-Sync SCELE
                        </Link>
                      )
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setComposerOpen(true)}
                      className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-[13.5px] font-medium text-[var(--text)] transition-[background-color,border-color] duration-150 hover:bg-[var(--surface-muted)] motion-reduce:transition-none"
                    >
                      <PlusIcon />
                      <span>Tambah Manual</span>
                    </button>
                    {!authUser ? (
                      <button
                        type="button"
                        onClick={() => setModeOverride("preview")}
                        className="inline-flex h-10 cursor-pointer items-center justify-center rounded-xl px-3.5 text-[13.5px] font-medium text-[var(--text-muted)] transition-[color,background-color] duration-150 hover:bg-[var(--surface-muted)] hover:text-[var(--text)] motion-reduce:transition-none"
                      >
                        Lihat Demo
                      </button>
                    ) : null}
                  </>
                )}
              </div>
            </div>
          ) : (
            <section
              aria-label="Papan daftar tugas"
              className="card-studio overflow-hidden"
            >
              {courseFilterOptions.length > 0 ? (
                <div
                  role="group"
                  aria-label="Pilih mata kuliah"
                  className="flex items-center gap-1 overflow-x-auto border-b border-[var(--border)]/75 px-3 sm:px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                >
                  <button
                    type="button"
                    aria-pressed={effectiveCourseFilter === "all"}
                    onClick={() => setSelectedCourseId("all")}
                    className={cn(
                      "relative inline-flex min-h-[44px] shrink-0 cursor-pointer items-center px-3 text-[13px] whitespace-nowrap transition-colors duration-150 motion-reduce:transition-none",
                      effectiveCourseFilter === "all"
                        ? "font-semibold text-[var(--text)]"
                        : "font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
                    )}
                  >
                    <span>Semua Matkul</span>
                    <span className="tabular-nums ml-1.5 text-[11.5px] font-medium text-[var(--text-muted)]">
                      {allTasks.length}
                    </span>
                    {effectiveCourseFilter === "all" ? (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-3 bottom-0 h-[2px] rounded-full bg-[var(--brand-primary)]"
                      />
                    ) : null}
                  </button>

                  {courseFilterOptions.map((option) => {
                    const isActive = effectiveCourseFilter === option.key;
                    const shortLabel = formatCoursePillLabel(option.label);
                    return (
                      <button
                        key={option.key}
                        type="button"
                        aria-pressed={isActive}
                        title={option.label}
                        onClick={() => setSelectedCourseId(option.key)}
                        className={cn(
                          "relative inline-flex min-h-[44px] shrink-0 cursor-pointer items-center px-3 text-[13px] whitespace-nowrap transition-colors duration-150 motion-reduce:transition-none",
                          isActive
                            ? "font-semibold text-[var(--text)]"
                            : "font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
                        )}
                      >
                        <span>{shortLabel}</span>
                        <span className="tabular-nums ml-1.5 text-[11.5px] font-medium text-[var(--text-muted)]">
                          {option.count}
                        </span>
                        {isActive ? (
                          <span
                            aria-hidden="true"
                            className="absolute inset-x-3 bottom-0 h-[2px] rounded-full bg-[var(--brand-primary)]"
                          />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              ) : null}

              <div className="flex flex-col gap-2.5 border-b border-[var(--border)]/70 bg-[var(--surface-muted)]/20 px-4 py-3 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                  <div
                    role="group"
                    aria-label={
                      isPreview
                        ? "Filter status penilaian tugas demo"
                        : "Filter status tugas"
                    }
                    className="relative inline-flex max-w-full flex-wrap items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1"
                  >
                    {isPreview
                      ? DEMO_FILTER_TABS.map((tab) => {
                          const isActive = demoFilter === tab.key;
                          return (
                            <button
                              key={tab.key}
                              type="button"
                              aria-pressed={isActive}
                              onClick={() => setDemoFilter(tab.key)}
                              className={cn(
                                "relative z-10 h-7 cursor-pointer rounded-lg px-2.5 text-[12.5px] whitespace-nowrap transition-[color] duration-150 motion-reduce:transition-none sm:px-3",
                                isActive
                                  ? "font-semibold text-[var(--text)]"
                                  : "font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
                              )}
                            >
                              {isActive ? (
                                <motion.span
                                  layoutId="tasks-filter-pill-demo"
                                  transition={
                                    shouldReduceMotion
                                      ? { duration: 0 }
                                      : {
                                          type: "spring",
                                          stiffness: 440,
                                          damping: 34,
                                        }
                                  }
                                  aria-hidden="true"
                                  className="absolute inset-0 -z-10 rounded-lg bg-[var(--surface-muted)]"
                                />
                              ) : null}
                              {tab.label}
                            </button>
                          );
                        })
                      : LOCAL_FILTER_TABS.map((tab) => {
                          const isActive = localFilter === tab.key;
                          return (
                            <button
                              key={tab.key}
                              type="button"
                              aria-pressed={isActive}
                              onClick={() => setLocalFilter(tab.key)}
                              className={cn(
                                "relative z-10 h-7 cursor-pointer rounded-lg px-2.5 text-[12.5px] whitespace-nowrap transition-[color] duration-150 motion-reduce:transition-none sm:px-3",
                                isActive
                                  ? "font-semibold text-[var(--text)]"
                                  : "font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
                              )}
                            >
                              {isActive ? (
                                <motion.span
                                  layoutId="tasks-filter-pill-local"
                                  transition={
                                    shouldReduceMotion
                                      ? { duration: 0 }
                                      : {
                                          type: "spring",
                                          stiffness: 440,
                                          damping: 34,
                                        }
                                  }
                                  aria-hidden="true"
                                  className="absolute inset-0 -z-10 rounded-lg bg-[var(--surface-muted)]"
                                />
                              ) : null}
                              {tab.label}
                            </button>
                          );
                        })}
                  </div>

                  {!isPreview && practiceHiddenCount > 0 ? (
                    <button
                      type="button"
                      aria-pressed={includePractice}
                      title={
                        includePractice
                          ? "Sembunyikan item latihan dan non-nilai"
                          : "Tampilkan item latihan dan non-nilai"
                      }
                      onClick={() => setIncludePractice((prev) => !prev)}
                      className={cn(
                        "tabular-nums inline-flex h-9 cursor-pointer items-center rounded-lg border px-3 text-[12.5px] whitespace-nowrap transition-[background-color,border-color,color] duration-150 motion-reduce:transition-none",
                        includePractice
                          ? "border-[var(--brand-primary)]/45 bg-[var(--brand-aura)] font-semibold text-[var(--brand-tertiary)]"
                          : "border-[var(--border)] bg-[var(--surface)] font-medium text-[var(--text-muted)] hover:border-[var(--brand-primary)]/30 hover:text-[var(--text)]"
                      )}
                    >
                      Latihan ({practiceHiddenCount})
                    </button>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-2 lg:ml-auto lg:flex-nowrap">
                  <div className="flex h-9 min-w-0 flex-1 basis-full items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 transition-[border-color] duration-150 focus-within:border-[var(--brand-primary)] motion-reduce:transition-none sm:w-44 sm:flex-none sm:basis-auto xl:w-56">
                    <SearchIcon />
                    <input
                      id="assignments-inline-search"
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      aria-label="Cari tugas berdasarkan judul atau mata kuliah"
                      placeholder="Filter judul atau matkul..."
                      className="w-full min-w-0 bg-transparent text-[13px] text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none"
                    />
                    {searchQuery ? (
                      <button
                        type="button"
                        onClick={() => setSearchQuery("")}
                        aria-label="Bersihkan filter pencarian"
                        className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[var(--text-muted)] transition-[background-color,color] duration-150 hover:bg-[var(--surface-muted)] hover:text-[var(--text)] motion-reduce:transition-none"
                      >
                        <CloseIcon />
                      </button>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setSortOrder((prev) =>
                        prev === "oldest" ? "newest" : "oldest"
                      )
                    }
                    aria-label={
                      sortOrder === "oldest"
                        ? "Urutan saat ini: Terlama. Klik untuk urutkan Terbaru"
                        : "Urutan saat ini: Terbaru. Klik untuk urutkan Terlama"
                    }
                    title={
                      sortOrder === "oldest"
                        ? "Urutkan dari terbaru ke paling lama"
                        : "Urutkan dari paling lama ke terbaru"
                    }
                    className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-[12.5px] font-medium whitespace-nowrap text-[var(--text)] transition-[background-color,border-color] duration-150 hover:bg-[var(--surface-muted)] motion-reduce:transition-none"
                  >
                    <SortIcon />
                    <span>
                      {sortOrder === "oldest" ? "Terlama" : "Terbaru"}
                    </span>
                  </button>

                  <div
                    role="group"
                    aria-label="Mode tampilan daftar tugas"
                    className="relative inline-flex shrink-0 items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1"
                  >
                    {VIEW_MODE_OPTIONS.map((option) => {
                      const isActive = viewMode === option.key;
                      return (
                        <button
                          key={option.key}
                          type="button"
                          aria-pressed={isActive}
                          onClick={() => setViewMode(option.key)}
                          className={cn(
                            "relative z-10 h-7 cursor-pointer rounded-lg px-2.5 text-[12.5px] whitespace-nowrap transition-[color] duration-150 motion-reduce:transition-none sm:px-3",
                            isActive
                              ? "font-semibold text-[var(--text)]"
                              : "font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
                          )}
                        >
                          {isActive ? (
                            <motion.span
                              layoutId="tasks-view-pill"
                              transition={
                                shouldReduceMotion
                                  ? { duration: 0 }
                                  : {
                                      type: "spring",
                                      stiffness: 440,
                                      damping: 34,
                                    }
                              }
                              aria-hidden="true"
                              className="absolute inset-0 -z-10 rounded-lg bg-[var(--surface-muted)]"
                            />
                          ) : null}
                          {option.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {filteredAssignments.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                  <p className="text-[14px] font-medium text-[var(--text)]">
                    Tidak ada tugas yang cocok dengan filter saat ini
                  </p>
                  <p className="mt-1 text-[13px] text-[var(--text-muted)]">
                    {selectedCourseOption
                      ? `Mata kuliah "${selectedCourseOption.label}" tidak memiliki item pada filter ini.`
                      : isPreview && demoFilter !== "all"
                        ? `Kategori "${DEMO_FILTER_LABELS[demoFilter]}" tidak memiliki item yang sesuai.`
                        : !isPreview && localFilter !== "all"
                          ? `Status "${LOCAL_STATUS_LABELS[localFilter]}" tidak memiliki tugas yang sesuai.`
                          : `Kata kunci "${searchQuery}" tidak ditemukan pada judul atau mata kuliah.`}
                  </p>
                  {hasActiveFilters ? (
                    <button
                      type="button"
                      onClick={resetAllFilters}
                      className="mt-4 inline-flex h-9 cursor-pointer items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-[13px] font-medium text-[var(--text)] transition-[background-color] duration-150 hover:bg-[var(--surface-muted)] motion-reduce:transition-none"
                    >
                      Reset Filter
                    </button>
                  ) : null}
                </div>
              ) : viewMode === "by_course" ? (
                <div className="divide-y divide-[var(--border)]/75">
                  {groupedByCourse.map((group) => {
                    const doneOrGradedCount = group.tasks.filter(
                      isTaskCompletedOrGraded
                    ).length;

                    return (
                      <section key={group.key} aria-label={group.label}>
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)]/60 bg-[var(--surface-muted)]/30 px-4 py-2.5 sm:px-5">
                          <div className="min-w-0 flex flex-wrap items-center gap-2">
                            <h2
                              title={group.label}
                              className="text-[13.5px] font-semibold tracking-[-0.01em] text-[var(--text)]"
                            >
                              {formatCoursePillLabel(group.label)}
                            </h2>
                            {group.code ? (
                              <span className="rounded-md border border-[var(--border)]/80 bg-[var(--surface)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-muted)]">
                                {group.code}
                              </span>
                            ) : null}
                          </div>

                          <div className="flex items-center gap-3">
                            <span className="tabular-nums text-[12px] font-medium text-[var(--text-muted)]">
                              {doneOrGradedCount}/{group.tasks.length} selesai
                            </span>
                            {!isPreview ? (
                              <Link
                                to="/gpa"
                                className="text-[12px] font-medium text-[var(--brand-primary)] underline-offset-4 hover:underline"
                              >
                                Lihat di /gpa
                              </Link>
                            ) : null}
                          </div>
                        </div>

                        <div className="divide-y divide-[var(--border)]/65">
                          {group.tasks.map((task) => renderTaskRow(task, true))}
                        </div>
                      </section>
                    );
                  })}
                </div>
              ) : (
                <div className="divide-y divide-[var(--border)]/65">
                  {filteredAssignments.map((task) => renderTaskRow(task, false))}
                </div>
              )}

              <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)]/70 px-4 py-2.5 text-[12.5px] text-[var(--text-muted)] sm:px-5">
                <span className="tabular-nums">
                  Menampilkan {filteredAssignments.length} dari {allTasks.length}{" "}
                  item
                </span>
                <div className="flex items-center gap-3">
                  {hasActiveFilters ? (
                    <button
                      type="button"
                      onClick={resetAllFilters}
                      className="cursor-pointer font-medium text-[var(--brand-primary)] underline-offset-4 hover:underline"
                    >
                      Reset filter
                    </button>
                  ) : null}
                  {isPreview && demoModified ? (
                    <button
                      type="button"
                      onClick={handleResetDemo}
                      className="cursor-pointer font-medium text-[var(--text-muted)] underline-offset-4 hover:text-[var(--text)] hover:underline"
                    >
                      Reset demo
                    </button>
                  ) : null}
                </div>
              </footer>
            </section>
          )}
        </>
      ) : null}
    </div>
  );
}
