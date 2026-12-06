import {
  getDependencyGraphForCourse,
  type CurriculumCourseStatus,
  type CurriculumProgramCatalog,
  type EvaluatedCurriculumCourse,
} from "@ddp/shared";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { cn } from "@/lib/utils";

export interface CurriculumGraphCanvasProps {
  catalog: CurriculumProgramCatalog;
  items: EvaluatedCurriculumCourse[];
  byId: ReadonlyMap<string, EvaluatedCurriculumCourse>;
  currentSemester: number;
  selectedCourseId: string | null;
  hoveredCourseId: string | null;
  matchedFilterIds: ReadonlySet<string> | null;
  focusRequest: { courseId: string; nonce: number } | null;
  onSelectCourse: (courseId: string) => void;
  onHoverCourse: (courseId: string | null) => void;
  onClearSelection?: () => void;
}

const NODE_W = 228;
const NODE_H = 84;
const COL_GAP = 88;
const ROW_GAP = 18;
const HEADER_H = 52;
const PAD_X = 40;
const PAD_Y = 24;

const SEMESTER_COUNT = 8;
const PILIHAN_COL = 9;
const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

const MIN_SCALE = 0.45;
const MAX_SCALE = 1.6;
const DRAG_THRESHOLD_PX = 4;

interface CameraState {
  tx: number;
  ty: number;
  scale: number;
}

interface PositionedNode {
  item: EvaluatedCurriculumCourse;
  semester: number;
  row: number;
  x: number;
  y: number;
}

interface GraphEdge {
  id: string;
  srcId: string;
  dstId: string;
  kind: "hard" | "soft";
  path: string;
}

interface DragSession {
  pointerId: number;
  startX: number;
  startY: number;
  startTx: number;
  startTy: number;
  moved: boolean;
  startedOnNode: boolean;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function computeNormalizedPositions(
  columns: ReadonlyArray<ReadonlyArray<EvaluatedCurriculumCourse>>
): Map<string, number> {
  const positions = new Map<string, number>();
  for (const col of columns) {
    const denom = Math.max(1, col.length - 1);
    col.forEach((item, idx) => {
      positions.set(item.course.id, col.length <= 1 ? 0.5 : idx / denom);
    });
  }
  return positions;
}

function getAllPrereqIds(item: EvaluatedCurriculumCourse): string[] {
  const soft = item.course.softPrerequisites;
  if (!soft || soft.length === 0) return item.course.prerequisites;
  return [...item.course.prerequisites, ...soft];
}

function buildGraphLayout(
  catalog: CurriculumProgramCatalog,
  items: ReadonlyArray<EvaluatedCurriculumCourse>
): {
  nodes: PositionedNode[];
  nodeById: Map<string, PositionedNode>;
  edges: GraphEdge[];
  hasPilihan: boolean;
  columnCount: number;
  columnRowCounts: number[];
  stageWidth: number;
  stageHeight: number;
} {
  const catalogIndex = new Map<string, number>();
  catalog.courses.forEach((course, idx) => {
    catalogIndex.set(course.id, idx);
  });

  const hasPilihan = items.some((item) => item.course.category === "pilihan");
  const columnCount = hasPilihan ? SEMESTER_COUNT + 1 : SEMESTER_COUNT;

  const columns: EvaluatedCurriculumCourse[][] = Array.from(
    { length: columnCount },
    () => []
  );

  const electiveGroupOrder = new Map<string, number>();
  for (const course of catalog.courses) {
    if (course.category !== "pilihan") continue;
    const group = course.electiveGroup ?? "Lainnya";
    if (!electiveGroupOrder.has(group)) {
      electiveGroupOrder.set(group, electiveGroupOrder.size);
    }
  }

  const semesterOfId = new Map<string, number>();
  for (const item of items) {
    if (hasPilihan && item.course.category === "pilihan") {
      semesterOfId.set(item.course.id, PILIHAN_COL);
      columns[SEMESTER_COUNT]!.push(item);
    } else {
      const sem = clamp(Math.round(item.course.recommendedSemester), 1, SEMESTER_COUNT);
      semesterOfId.set(item.course.id, sem);
      columns[sem - 1]!.push(item);
    }
  }

  for (const col of columns) {
    col.sort(
      (a, b) =>
        (catalogIndex.get(a.course.id) ?? 0) -
        (catalogIndex.get(b.course.id) ?? 0)
    );
  }

  const sortPilihanColumn = () => {
    if (!hasPilihan) return;
    const normPos = computeNormalizedPositions(columns.slice(0, SEMESTER_COUNT));
    const col = columns[SEMESTER_COUNT]!;
    const scored = col.map((item) => {
      const group = item.course.electiveGroup ?? "Lainnya";
      const groupRank = electiveGroupOrder.get(group) ?? 999;
      const prereqPos: number[] = [];
      for (const prereqId of getAllPrereqIds(item)) {
        const pos = normPos.get(prereqId);
        if (pos !== undefined) {
          prereqPos.push(pos);
        }
      }
      const proximity =
        prereqPos.length > 0
          ? prereqPos.reduce((sum, p) => sum + p, 0) / prereqPos.length
          : 0.5;
      return { item, groupRank, proximity };
    });
    scored.sort((a, b) => {
      if (a.groupRank !== b.groupRank) return a.groupRank - b.groupRank;
      if (Math.abs(a.proximity - b.proximity) > 1e-6) {
        return a.proximity - b.proximity;
      }
      return (
        (catalogIndex.get(a.item.course.id) ?? 0) -
        (catalogIndex.get(b.item.course.id) ?? 0)
      );
    });
    columns[SEMESTER_COUNT] = scored.map((entry) => entry.item);
  };

  sortPilihanColumn();

  // 2-pass topological barycenter heuristic across Sem 1..8 to minimize edge crossings
  for (let pass = 0; pass < 2; pass++) {
    for (let colIdx = 1; colIdx < SEMESTER_COUNT; colIdx++) {
      const normPos = computeNormalizedPositions(columns);
      const col = columns[colIdx]!;
      const targetSem = colIdx + 1;
      const scored = col.map((item) => {
        const prereqPos: number[] = [];
        for (const prereqId of getAllPrereqIds(item)) {
          const prereqSem = semesterOfId.get(prereqId);
          const pos = normPos.get(prereqId);
          if (prereqSem !== undefined && prereqSem < targetSem && pos !== undefined) {
            prereqPos.push(pos);
          }
        }
        const currentPos = normPos.get(item.course.id) ?? 0.5;
        const isIsolated =
          getAllPrereqIds(item).length === 0 && item.unlocksIds.length === 0;
        const score =
          prereqPos.length > 0
            ? prereqPos.reduce((sum, p) => sum + p, 0) / prereqPos.length
            : isIsolated
              ? 2 + currentPos
              : currentPos;
        return { item, score };
      });
      scored.sort((a, b) => {
        if (Math.abs(a.score - b.score) > 1e-6) return a.score - b.score;
        return (
          (catalogIndex.get(a.item.course.id) ?? 0) -
          (catalogIndex.get(b.item.course.id) ?? 0)
        );
      });
      columns[colIdx] = scored.map((entry) => entry.item);
    }

    sortPilihanColumn();

    for (let colIdx = SEMESTER_COUNT - 2; colIdx >= 0; colIdx--) {
      const normPos = computeNormalizedPositions(columns);
      const col = columns[colIdx]!;
      const sourceSem = colIdx + 1;
      const scored = col.map((item) => {
        const unlockPos: number[] = [];
        for (const unlockId of item.unlocksIds) {
          const unlockSem = semesterOfId.get(unlockId);
          const pos = normPos.get(unlockId);
          if (unlockSem !== undefined && unlockSem > sourceSem && pos !== undefined) {
            unlockPos.push(pos);
          }
        }
        const currentPos = normPos.get(item.course.id) ?? 0.5;
        const isIsolated =
          getAllPrereqIds(item).length === 0 && item.unlocksIds.length === 0;
        const score =
          unlockPos.length > 0
            ? unlockPos.reduce((sum, p) => sum + p, 0) / unlockPos.length
            : isIsolated
              ? 2 + currentPos
              : currentPos;
        return { item, score };
      });
      scored.sort((a, b) => {
        if (Math.abs(a.score - b.score) > 1e-6) return a.score - b.score;
        return (
          (catalogIndex.get(a.item.course.id) ?? 0) -
          (catalogIndex.get(b.item.course.id) ?? 0)
        );
      });
      columns[colIdx] = scored.map((entry) => entry.item);
    }

    sortPilihanColumn();
  }

  let maxRows = 1;
  const columnRowCounts = columns.map((col) => {
    if (col.length > maxRows) maxRows = col.length;
    return col.length;
  });

  const nodes: PositionedNode[] = [];
  const nodeById = new Map<string, PositionedNode>();

  columns.forEach((col, colIdx) => {
    const sem = colIdx + 1;
    const x = PAD_X + colIdx * (NODE_W + COL_GAP);
    col.forEach((item, row) => {
      const y = HEADER_H + PAD_Y + row * (NODE_H + ROW_GAP);
      const positioned: PositionedNode = {
        item,
        semester: sem,
        row,
        x,
        y,
      };
      nodes.push(positioned);
      nodeById.set(item.course.id, positioned);
    });
  });

  const edges: GraphEdge[] = [];
  const createEdgePath = (src: PositionedNode, dst: PositionedNode): string => {
    const startX = src.x + NODE_W;
    const startY = src.y + NODE_H / 2;
    const endX = dst.x;
    const endY = dst.y + NODE_H / 2;
    const dx = Math.max(36, Math.abs(endX - startX) * 0.45);
    const c1x = startX + dx;
    const c2x = endX - dx;
    return `M ${startX} ${startY} C ${c1x} ${startY}, ${c2x} ${endY}, ${endX} ${endY}`;
  };

  for (const course of catalog.courses) {
    const dst = nodeById.get(course.id);
    if (!dst) continue;
    const hardSet = new Set(course.prerequisites);
    for (const prereqId of course.prerequisites) {
      const src = nodeById.get(prereqId);
      if (!src) continue;
      edges.push({
        id: `hard:${prereqId}->${course.id}`,
        srcId: prereqId,
        dstId: course.id,
        kind: "hard",
        path: createEdgePath(src, dst),
      });
    }
    for (const softId of course.softPrerequisites ?? []) {
      if (hardSet.has(softId)) continue;
      const src = nodeById.get(softId);
      if (!src) continue;
      edges.push({
        id: `soft:${softId}->${course.id}`,
        srcId: softId,
        dstId: course.id,
        kind: "soft",
        path: createEdgePath(src, dst),
      });
    }
  }

  const stageWidth =
    PAD_X * 2 + columnCount * NODE_W + (columnCount - 1) * COL_GAP;
  const stageHeight =
    HEADER_H +
    PAD_Y * 2 +
    maxRows * NODE_H +
    Math.max(0, maxRows - 1) * ROW_GAP;

  return {
    nodes,
    nodeById,
    edges,
    hasPilihan,
    columnCount,
    columnRowCounts,
    stageWidth,
    stageHeight,
  };
}

function getColumnBox(
  startCol: number,
  endCol: number,
  columnCount: number,
  stageWidth: number
): { left: number; right: number } {
  const s = clamp(startCol, 1, columnCount);
  const e = clamp(endCol, s, columnCount);
  const left =
    s === 1 ? 0 : PAD_X + (s - 1) * (NODE_W + COL_GAP) - COL_GAP / 2;
  const right =
    e === columnCount
      ? stageWidth
      : PAD_X + (e - 1) * (NODE_W + COL_GAP) + NODE_W + COL_GAP / 2;
  return { left, right };
}

function computePresetCamera(
  startCol: number,
  endCol: number,
  viewW: number,
  viewH: number,
  columnCount: number,
  columnRowCounts: ReadonlyArray<number>,
  stageWidth: number,
  stageHeight: number
): CameraState {
  const s = clamp(startCol, 1, columnCount);
  const e = clamp(endCol, s, columnCount);
  const { left, right } = getColumnBox(s, e, columnCount, stageWidth);
  const boxW = Math.max(1, right - left);

  let sectionRows = 1;
  for (let col = s; col <= e; col++) {
    const count = columnRowCounts[col - 1] ?? 0;
    if (count > sectionRows) sectionRows = count;
  }
  const isSinglePilihanFocus = s === PILIHAN_COL && e === PILIHAN_COL;
  const effectiveRows = isSinglePilihanFocus ? Math.min(sectionRows, 7) : sectionRows;
  const boxH = Math.max(
    1,
    Math.min(
      stageHeight,
      HEADER_H +
        PAD_Y * 2 +
        effectiveRows * NODE_H +
        Math.max(0, effectiveRows - 1) * ROW_GAP
    )
  );

  const padX = viewW < 640 ? 12 : 16;
  const padY = viewW < 640 ? 12 : 14;
  const availW = Math.max(160, viewW - padX * 2);
  const availH = Math.max(160, viewH - padY * 2);

  const maxPresetScale = isSinglePilihanFocus ? 0.92 : 1.05;
  const scale = clamp(
    Math.min(availW / boxW, availH / boxH),
    MIN_SCALE,
    maxPresetScale
  );
  const scaledW = boxW * scale;
  const scaledH = boxH * scale;

  const tx =
    scaledW <= viewW
      ? (viewW - scaledW) / 2 - left * scale
      : padX - left * scale;
  const ty =
    !isSinglePilihanFocus && scaledH <= viewH
      ? Math.max(8, (viewH - scaledH) / 2)
      : padY;

  return { tx, ty, scale };
}

const NODE_STATUS_CLASSES: Record<CurriculumCourseStatus, string> = {
  completed:
    "border-[var(--success)]/35 border-l-[var(--success)] bg-[var(--success)]/[0.06] hover:bg-[var(--success)]/[0.11] dark:bg-[var(--success)]/[0.11] dark:hover:bg-[var(--success)]/[0.16]",
  taking:
    "border-[var(--brand-primary)]/45 border-l-[var(--brand-primary)] bg-[var(--brand-aura)]/55 hover:bg-[var(--brand-aura)]/75 dark:bg-[var(--brand-aura)]/60 dark:hover:bg-[var(--brand-aura)]/80",
  sodok:
    "border-[var(--brand-secondary)]/45 border-l-[var(--brand-secondary)] bg-[var(--surface)] hover:bg-[var(--brand-aura)]/25",
  available:
    "border-[var(--border)] border-l-[var(--text-muted)]/60 bg-[var(--surface)] hover:bg-[var(--surface-muted)]/60",
  locked:
    "border-[var(--border)] border-l-[var(--border)] bg-[var(--surface-muted)]/65 hover:bg-[var(--surface-muted)]/85",
};

function getNodeMetaLine(
  item: EvaluatedCurriculumCourse
): { text: string; className: string } {
  const {
    course,
    status,
    matchedAccountCourse,
    isPlannedSodok,
    isNextSemesterCompulsory,
    isDeferredCompulsory,
    isSodokBlockedSem6Plus,
    offeredTerm,
    blockedByTermParity,
    atRiskPrereqIds,
    failedPrereqIds,
    missingMinCredits,
    missingMinSemester,
    missingPrereqIds,
    missingSoftPrereqIds,
  } = item;
  const sksPrefix = `${course.credits} SKS`;

  switch (status) {
    case "completed": {
      const grade = matchedAccountCourse?.letterGrade?.trim();
      return {
        text: grade ? `${sksPrefix} · Nilai ${grade}` : `${sksPrefix} · Lulus`,
        className: "text-[var(--success)] font-medium",
      };
    }
    case "taking":
      return {
        text: `${sksPrefix} · Diambil`,
        className: "text-[var(--brand-primary)] font-medium",
      };
    case "sodok": {
      if (isPlannedSodok) {
        return {
          text: `${sksPrefix} · Direncanakan`,
          className: "text-[var(--brand-primary)] font-medium",
        };
      }
      if (atRiskPrereqIds.length > 0) {
        return {
          text: `${sksPrefix} · Sodok (prasyarat D)`,
          className: "text-amber-600 dark:text-amber-400 font-medium",
        };
      }
      return {
        text: `${sksPrefix} · Bisa disodok`,
        className: "text-[var(--brand-secondary)] font-medium",
      };
    }
    case "available":
      if (isNextSemesterCompulsory) {
        return {
          text: `${sksPrefix} · ${isDeferredCompulsory ? "Ditunda (simulasi)" : "Wajib sem depan"}`,
          className: isDeferredCompulsory
            ? "text-amber-600 dark:text-amber-400 font-medium"
            : "text-[var(--text-muted)]",
        };
      }
      return {
        text: `${sksPrefix} · Tersedia`,
        className: "text-[var(--text-muted)]",
      };
    case "locked": {
      if (isSodokBlockedSem6Plus) {
        return {
          text: `${sksPrefix} · Mulai Sem ${course.recommendedSemester}`,
          className: "text-[var(--text-muted)]",
        };
      }
      if (blockedByTermParity) {
        return {
          text: `${sksPrefix} · Hanya ${offeredTerm === "odd" ? "Gasal" : "Genap"}`,
          className: "text-[var(--text-muted)]",
        };
      }
      if (failedPrereqIds.length > 0) {
        return {
          text: `${sksPrefix} · Ulang prasyarat D/E`,
          className: "text-[var(--danger)] font-medium",
        };
      }
      if (missingPrereqIds.length === 0 && missingSoftPrereqIds.length === 0) {
        if (missingMinCredits > 0 && course.minCredits) {
          return {
            text: `${sksPrefix} · Min ${course.minCredits} SKS`,
            className: "text-[var(--text-muted)]",
          };
        }
        if (missingMinSemester && course.minSemester) {
          return {
            text: `${sksPrefix} · Min Sem ${course.minSemester}`,
            className: "text-[var(--text-muted)]",
          };
        }
      }
      return {
        text: `${sksPrefix} · Terkunci`,
        className: "text-[var(--text-muted)]",
      };
    }
  }
}

export function CurriculumGraphCanvas({
  catalog,
  items,
  byId,
  currentSemester,
  selectedCourseId,
  hoveredCourseId,
  matchedFilterIds,
  focusRequest,
  onSelectCourse,
  onHoverCourse,
  onClearSelection,
}: CurriculumGraphCanvasProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });
  const [camera, setCamera] = useState<CameraState>({ tx: 0, ty: 0, scale: 1 });
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const cameraRef = useRef(camera);
  cameraRef.current = camera;

  const hasInitializedCameraRef = useRef(false);
  const lastProgramKeyRef = useRef<string>(catalog.key);
  const lastFocusNonceRef = useRef<number | null>(null);
  const dragSessionRef = useRef<DragSession | null>(null);
  const suppressNextClickRef = useRef(false);

  const layout = useMemo(
    () => buildGraphLayout(catalog, items),
    [catalog, items]
  );

  // Measure viewport dimensions with ResizeObserver
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setViewportSize({ width: rect.width, height: rect.height });
      }
    };

    updateSize();
    const observer = new ResizeObserver(() => {
      updateSize();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Initialize default camera framing (Sem 1-4 on desktop, Sem 1-2 on mobile)
  useEffect(() => {
    if (viewportSize.width <= 0 || viewportSize.height <= 0) return;

    const programChanged = lastProgramKeyRef.current !== catalog.key;
    if (!hasInitializedCameraRef.current || programChanged) {
      hasInitializedCameraRef.current = true;
      lastProgramKeyRef.current = catalog.key;
      const endSem = viewportSize.width < 640 ? 2 : 4;
      const initial = computePresetCamera(
        1,
        endSem,
        viewportSize.width,
        viewportSize.height,
        layout.columnCount,
        layout.columnRowCounts,
        layout.stageWidth,
        layout.stageHeight
      );
      setIsTransitioning(false);
      setCamera(initial);
    }
  }, [
    catalog.key,
    layout.columnCount,
    layout.columnRowCounts,
    layout.stageHeight,
    layout.stageWidth,
    viewportSize.height,
    viewportSize.width,
  ]);

  // Handle focusRequest (smoothly pan/zoom to center requested course)
  useEffect(() => {
    if (!focusRequest) return;
    if (viewportSize.width <= 0 || viewportSize.height <= 0) return;
    if (lastFocusNonceRef.current === focusRequest.nonce) return;

    const targetNode = layout.nodeById.get(focusRequest.courseId);
    if (!targetNode) return;

    lastFocusNonceRef.current = focusRequest.nonce;

    const minReadableScale = viewportSize.width < 640 ? 0.65 : 0.92;
    const nextScale = clamp(
      Math.max(cameraRef.current.scale, minReadableScale),
      MIN_SCALE,
      MAX_SCALE
    );
    const centerX = targetNode.x + NODE_W / 2;
    const centerY = targetNode.y + NODE_H / 2;

    setIsTransitioning(true);
    setCamera({
      tx: viewportSize.width / 2 - centerX * nextScale,
      ty: viewportSize.height / 2 - centerY * nextScale,
      scale: nextScale,
    });
  }, [focusRequest, layout.nodeById, viewportSize.height, viewportSize.width]);

  // Native non-passive wheel listener: Ctrl/Meta + Wheel zooms toward cursor,
  // normal wheel scrolls the outer page naturally.
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();

      const rect = el.getBoundingClientRect();
      const cursorX = e.clientX - rect.left;
      const cursorY = e.clientY - rect.top;

      const factor = Math.exp(-e.deltaY * 0.0022);
      const prev = cameraRef.current;
      const nextScale = clamp(prev.scale * factor, MIN_SCALE, MAX_SCALE);
      if (Math.abs(nextScale - prev.scale) < 1e-4) return;

      const worldX = (cursorX - prev.tx) / prev.scale;
      const worldY = (cursorY - prev.ty) / prev.scale;

      setIsTransitioning(false);
      setCamera({
        scale: nextScale,
        tx: cursorX - worldX * nextScale,
        ty: cursorY - worldY * nextScale,
      });
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, []);

  // Pointer drag-to-pan with >4px movement threshold
  useEffect(() => {
    const handleWindowPointerMove = (e: PointerEvent) => {
      const session = dragSessionRef.current;
      if (!session || e.pointerId !== session.pointerId) return;

      const dx = e.clientX - session.startX;
      const dy = e.clientY - session.startY;
      if (!session.moved && Math.hypot(dx, dy) > DRAG_THRESHOLD_PX) {
        session.moved = true;
        setIsDragging(true);
        setIsTransitioning(false);
      }

      if (session.moved) {
        setCamera((prev) => ({
          ...prev,
          tx: session.startTx + dx,
          ty: session.startTy + dy,
        }));
      }
    };

    const finishDrag = (e: PointerEvent) => {
      const session = dragSessionRef.current;
      if (!session || e.pointerId !== session.pointerId) return;

      if (session.moved) {
        suppressNextClickRef.current = true;
        window.requestAnimationFrame(() => {
          suppressNextClickRef.current = false;
        });
      }
      dragSessionRef.current = null;
      setIsDragging(false);
    };

    window.addEventListener("pointermove", handleWindowPointerMove);
    window.addEventListener("pointerup", finishDrag);
    window.addEventListener("pointercancel", finishDrag);
    return () => {
      window.removeEventListener("pointermove", handleWindowPointerMove);
      window.removeEventListener("pointerup", finishDrag);
      window.removeEventListener("pointercancel", finishDrag);
    };
  }, []);

  const handleViewportPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (e.button !== 0) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("[data-graph-controls]")) return;

      dragSessionRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        startTx: cameraRef.current.tx,
        startTy: cameraRef.current.ty,
        moved: false,
        startedOnNode: Boolean(target?.closest("[data-graph-node]")),
      };
    },
    []
  );

  const handleViewportClickCapture = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (suppressNextClickRef.current) {
        e.stopPropagation();
        e.preventDefault();
        suppressNextClickRef.current = false;
      }
    },
    []
  );

  const handleViewportClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("[data-graph-node]")) return;
      if (target?.closest("[data-graph-controls]")) return;
      onClearSelection?.();
    },
    [onClearSelection]
  );

  const applyPreset = useCallback(
    (startCol: number, endCol: number) => {
      if (viewportSize.width <= 0 || viewportSize.height <= 0) return;
      const next = computePresetCamera(
        startCol,
        endCol,
        viewportSize.width,
        viewportSize.height,
        layout.columnCount,
        layout.columnRowCounts,
        layout.stageWidth,
        layout.stageHeight
      );
      setIsTransitioning(true);
      setCamera(next);
    },
    [
      layout.columnCount,
      layout.columnRowCounts,
      layout.stageHeight,
      layout.stageWidth,
      viewportSize.height,
      viewportSize.width,
    ]
  );

  const zoomAroundCenter = useCallback(
    (delta: number) => {
      const prev = cameraRef.current;
      const nextScale = clamp(
        Math.round((prev.scale + delta) * 100) / 100,
        MIN_SCALE,
        MAX_SCALE
      );
      if (Math.abs(nextScale - prev.scale) < 1e-4) return;

      const viewW = viewportSize.width || 800;
      const viewH = viewportSize.height || 600;
      const cx = viewW / 2;
      const cy = viewH / 2;
      const worldX = (cx - prev.tx) / prev.scale;
      const worldY = (cy - prev.ty) / prev.scale;

      setIsTransitioning(true);
      setCamera({
        scale: nextScale,
        tx: cx - worldX * nextScale,
        ty: cy - worldY * nextScale,
      });
    },
    [viewportSize.height, viewportSize.width]
  );

  // Transitive circuit highlighting + search/filter state
  const activeFocusId = hoveredCourseId ?? selectedCourseId;
  const hasHoverOverride = hoveredCourseId !== null;

  const circuit = useMemo(() => {
    if (!activeFocusId || !byId.has(activeFocusId)) {
      return null;
    }
    const graph = getDependencyGraphForCourse(catalog, activeFocusId);
    return {
      focusId: activeFocusId,
      prereqSet: new Set(graph.allPrereqs),
      unlockSet: new Set(graph.allUnlocks),
    };
  }, [activeFocusId, byId, catalog]);

  const zoomPercent = Math.round(camera.scale * 100);

  return (
    <div
      ref={viewportRef}
      data-testid="curriculum-graph-viewport"
      onPointerDown={handleViewportPointerDown}
      onClickCapture={handleViewportClickCapture}
      onClick={handleViewportClick}
      className={cn(
        "relative w-full min-h-[480px] h-[520px] lg:min-h-[600px] lg:h-[calc(100vh-220px)] lg:max-h-[840px] overflow-hidden select-none bg-[var(--surface)]",
        isDragging ? "cursor-grabbing" : "cursor-grab"
      )}
      style={{
        backgroundImage:
          "radial-gradient(circle, var(--border) 1px, transparent 1px)",
        backgroundSize: "24px 24px",
        touchAction: "none",
      }}
    >
      {/* Unified GPU-transformed stage containing swimlanes, SVG edges, and HTML course buttons */}
      <div
        data-testid="curriculum-graph-stage"
        style={{
          width: layout.stageWidth,
          height: layout.stageHeight,
          transform: `translate3d(${camera.tx}px, ${camera.ty}px, 0) scale(${camera.scale})`,
          transformOrigin: "0 0",
          transition: isTransitioning
            ? "transform 280ms cubic-bezier(0.22, 1, 0.36, 1)"
            : "none",
        }}
        className="relative will-change-transform"
      >
        {/* Swimlane Bands, Hairline Dividers & Headers (Sem 1..8 + optional Pilihan) */}
        {Array.from({ length: layout.columnCount }, (_, colIdx) => {
          const isPilihanCol = colIdx === SEMESTER_COUNT;
          const sem = colIdx + 1;
          const colX = PAD_X + colIdx * (NODE_W + COL_GAP);
          const bandLeft = colIdx === 0 ? 0 : colX - COL_GAP / 2;
          const bandRight =
            colIdx === layout.columnCount - 1
              ? layout.stageWidth
              : colX + NODE_W + COL_GAP / 2;
          const bandWidth = bandRight - bandLeft;
          const isCurrent = !isPilihanCol && sem === currentSemester;
          const headerLabel = isPilihanCol
            ? "Matkul Pilihan"
            : isCurrent
              ? `Sem ${sem} · Aktif`
              : `Sem ${sem}`;

          return (
            <div
              key={isPilihanCol ? "pilihan" : sem}
              data-graph-column={isPilihanCol ? "pilihan" : `sem-${sem}`}
              style={{
                left: bandLeft,
                top: 0,
                width: bandWidth,
                height: layout.stageHeight,
              }}
              className={cn(
                "pointer-events-none absolute top-0",
                isCurrent && "bg-[var(--brand-primary)]/[0.035] dark:bg-[var(--brand-primary)]/[0.07]"
              )}
            >
              {/* Swimlane Header */}
              <div
                style={{ height: HEADER_H }}
                className="flex items-center justify-center border-b border-[var(--border)] px-3"
              >
                <span
                  className={cn(
                    "tabular-nums text-[13px] font-semibold tracking-tight",
                    isCurrent
                      ? "text-[var(--brand-primary)]"
                      : "text-[var(--text-muted)]"
                  )}
                >
                  {headerLabel}
                </span>
              </div>

              {/* Hairline vertical divider between columns */}
              {colIdx < layout.columnCount - 1 ? (
                <div
                  aria-hidden="true"
                  className="absolute right-0 top-0 h-full w-px bg-[var(--border)]/80"
                />
              ) : null}
            </div>
          );
        })}

        {/* SVG Bezier Prerequisite Edges */}
        <svg
          width={layout.stageWidth}
          height={layout.stageHeight}
          viewBox={`0 0 ${layout.stageWidth} ${layout.stageHeight}`}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-visible"
        >
          <defs>
            <marker
              id="graph-arrow-default"
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="6.5"
              markerHeight="6.5"
              orient="auto"
            >
              <path d="M 1 1.5 L 9 5 L 1 8.5 z" fill="var(--text-muted)" fillOpacity="0.65" />
            </marker>
            <marker
              id="graph-arrow-prereq"
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto"
            >
              <path d="M 1 1.5 L 9 5 L 1 8.5 z" fill="var(--brand-primary)" />
            </marker>
            <marker
              id="graph-arrow-unlock"
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto"
            >
              <path d="M 1 1.5 L 9 5 L 1 8.5 z" fill="var(--success)" />
            </marker>
            <marker
              id="graph-arrow-dim"
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto"
            >
              <path d="M 1 1.5 L 9 5 L 1 8.5 z" fill="var(--border)" />
            </marker>
          </defs>

          {layout.edges.map((edge) => {
            let stroke = "var(--border)";
            let strokeOpacity = 0.9;
            let strokeWidth = 1.5;
            let markerEnd = "url(#graph-arrow-default)";

            if (circuit) {
              const isUpstream =
                circuit.prereqSet.has(edge.srcId) &&
                (edge.dstId === circuit.focusId ||
                  circuit.prereqSet.has(edge.dstId));
              const isDownstream =
                (edge.srcId === circuit.focusId ||
                  circuit.unlockSet.has(edge.srcId)) &&
                circuit.unlockSet.has(edge.dstId);

              if (isUpstream) {
                stroke = "var(--brand-primary)";
                strokeOpacity = 1;
                strokeWidth = 2.25;
                markerEnd = "url(#graph-arrow-prereq)";
              } else if (isDownstream) {
                stroke = "var(--success)";
                strokeOpacity = 1;
                strokeWidth = 2.25;
                markerEnd = "url(#graph-arrow-unlock)";
              } else {
                stroke = "var(--border)";
                strokeOpacity = 0.25;
                strokeWidth = 1.25;
                markerEnd = "url(#graph-arrow-dim)";
              }
            } else if (matchedFilterIds !== null) {
              const srcMatched = matchedFilterIds.has(edge.srcId);
              const dstMatched = matchedFilterIds.has(edge.dstId);
              if (srcMatched && dstMatched) {
                stroke = "var(--brand-primary)";
                strokeOpacity = 0.7;
                strokeWidth = 1.8;
                markerEnd = "url(#graph-arrow-prereq)";
              } else if (srcMatched || dstMatched) {
                stroke = "var(--border)";
                strokeOpacity = 0.55;
                strokeWidth = 1.4;
                markerEnd = "url(#graph-arrow-default)";
              } else {
                stroke = "var(--border)";
                strokeOpacity = 0.22;
                strokeWidth = 1.2;
                markerEnd = "url(#graph-arrow-dim)";
              }
            }

            return (
              <path
                key={edge.id}
                data-edge-kind={edge.kind}
                d={edge.path}
                fill="none"
                stroke={stroke}
                strokeOpacity={strokeOpacity}
                strokeWidth={strokeWidth}
                strokeDasharray={edge.kind === "soft" ? "6 4" : undefined}
                strokeLinecap={edge.kind === "soft" ? "butt" : "round"}
                markerEnd={markerEnd}
              />
            );
          })}
        </svg>

        {/* Course Nodes */}
        {layout.nodes.map(({ item, x, y }) => {
          const { course, status } = item;
          const isSelected = selectedCourseId === course.id;
          const isFocus = circuit?.focusId === course.id;
          const isPrereq = circuit?.prereqSet.has(course.id) ?? false;
          const isUnlock = circuit?.unlockSet.has(course.id) ?? false;
          const isInCircuit = isFocus || isPrereq || isUnlock;

          const isFilterMatched =
            matchedFilterIds === null || matchedFilterIds.has(course.id);

          let dimmed = false;
          if (circuit) {
            dimmed = !isInCircuit;
          } else if (matchedFilterIds !== null && !hasHoverOverride) {
            dimmed = !isFilterMatched;
          }

          const ringClass = isFocus
            ? "ring-2 ring-[var(--brand-primary)] shadow-md"
            : isPrereq
              ? "ring-2 ring-[var(--brand-primary)]/80 shadow-sm"
              : isUnlock
                ? "ring-2 ring-[var(--success)]/80 shadow-sm"
                : matchedFilterIds !== null && isFilterMatched && !circuit
                  ? "ring-1 ring-[var(--brand-primary)]/45"
                  : item.isPlannedSodok
                    ? "ring-1 ring-[var(--brand-primary)]/45"
                    : null;

          const meta = getNodeMetaLine(item);

          return (
            <button
              key={course.id}
              type="button"
              data-graph-node={course.id}
              data-status={status}
              aria-pressed={isSelected}
              onClick={(e) => {
                e.stopPropagation();
                onSelectCourse(course.id);
              }}
              onMouseEnter={() => onHoverCourse(course.id)}
              onMouseLeave={() => onHoverCourse(null)}
              onFocus={() => onHoverCourse(course.id)}
              onBlur={() => onHoverCourse(null)}
              style={{
                left: x,
                top: y,
                width: NODE_W,
                height: NODE_H,
              }}
              className={cn(
                "absolute flex flex-col justify-between rounded-xl border border-l-[3px] px-3 py-2.5 text-left cursor-pointer transition-[background-color,border-color,opacity,box-shadow] duration-150 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)]",
                NODE_STATUS_CLASSES[status],
                ringClass,
                dimmed && "opacity-25"
              )}
            >
              <span
                className={cn(
                  "line-clamp-2 text-[13.5px] font-semibold leading-[1.24] tracking-[-0.01em]",
                  status === "locked"
                    ? "text-[var(--text)]/80"
                    : "text-[var(--text)]"
                )}
              >
                {course.name}
              </span>
              <span
                className={cn(
                  "truncate tabular-nums text-[13px] leading-[1.2]",
                  meta.className
                )}
              >
                {meta.text}
              </span>
            </button>
          );
        })}
      </div>

      {/* Floating Bottom-Left Camera & Zoom Dock */}
      <div
        data-graph-controls="true"
        className="card-studio !rounded-2xl absolute bottom-3 left-3 z-10 flex max-w-[calc(100%-24px)] items-center gap-1 border border-[var(--border)] px-2 py-1.5 sm:bottom-4 sm:left-4"
      >
        <button
          type="button"
          onClick={() => applyPreset(1, 4)}
          className="rounded-lg px-2 py-1 text-[13px] font-medium text-[var(--text)] transition-[background-color,color] duration-150 hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--brand-primary)]"
        >
          Sem 1-4
        </button>
        <button
          type="button"
          onClick={() => applyPreset(5, 8)}
          className="rounded-lg px-2 py-1 text-[13px] font-medium text-[var(--text)] transition-[background-color,color] duration-150 hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--brand-primary)]"
        >
          Sem 5-8
        </button>
        {layout.hasPilihan ? (
          <button
            type="button"
            data-testid="graph-preset-pilihan"
            onClick={() => applyPreset(PILIHAN_COL, PILIHAN_COL)}
            className="rounded-lg px-2 py-1 text-[13px] font-medium text-[var(--text)] transition-[background-color,color] duration-150 hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--brand-primary)]"
          >
            Pilihan
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => applyPreset(1, layout.columnCount)}
          className="rounded-lg px-2 py-1 text-[13px] font-medium text-[var(--text)] transition-[background-color,color] duration-150 hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--brand-primary)]"
        >
          Fit Semua
        </button>

        <span
          aria-hidden="true"
          className="mx-1 h-4 w-px shrink-0 bg-[var(--border)]"
        />

        <button
          type="button"
          aria-label="Perkecil kanvas"
          onClick={() => zoomAroundCenter(-0.15)}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-[14px] font-semibold text-[var(--text)] transition-[background-color] duration-150 hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--brand-primary)]"
        >
          -
        </button>
        <span
          data-testid="graph-zoom-readout"
          className="min-w-[44px] text-center tabular-nums text-[13px] font-medium text-[var(--text-muted)]"
        >
          {zoomPercent}%
        </span>
        <button
          type="button"
          aria-label="Perbesar kanvas"
          onClick={() => zoomAroundCenter(0.15)}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-[14px] font-semibold text-[var(--text)] transition-[background-color] duration-150 hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--brand-primary)]"
        >
          +
        </button>
      </div>
    </div>
  );
}
