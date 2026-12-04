import { Link } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { type MouseEvent as ReactMouseEvent, useEffect, useId, useRef, useState } from "react";
import type {
  ChartMetricFilter,
  WeeklyBarPoint,
} from "@/data/preview-dashboard";
import { cn } from "@/lib/utils";

interface HatchedBarChartCardProps {
  title: string;
  deltaText: string;
  deltaTone: "success" | "danger";
  series: ReadonlyArray<WeeklyBarPoint>;
  defaultSelectedIndex?: number;
}

const Y_TICKS = [100, 80, 60, 40, 20, 0] as const;

function ArrowUpRightIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className="transition-transform duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-[1.5px] group-hover:-translate-y-[1.5px] motion-reduce:transition-none motion-reduce:group-hover:translate-x-0 motion-reduce:group-hover:translate-y-0"
    >
      <path
        d="M4.75 11.25L11.25 4.75M11.25 4.75H6.25M11.25 4.75V9.75"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function DeltaUpIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path
        d="M6 9.5V2.5M6 2.5L3 5.5M6 2.5L9 5.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function HatchedBarChartCard({
  title,
  deltaText,
  deltaTone,
  series,
}: HatchedBarChartCardProps) {
  const patternId = useId().replace(/:/g, "");
  const shouldReduceMotion = useReducedMotion();
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const [tappedIndex, setTappedIndex] = useState<number | null>(null);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);
  const [plotSize, setPlotSize] = useState<{ width: number; height: number }>({
    width: 820,
    height: 264,
  });
  const [metricFilter, setMetricFilter] = useState<ChartMetricFilter>("all");
  const hasEnteredRef = useRef(false);
  const plotContainerRef = useRef<HTMLDivElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setHoveredIndex(null);
    setFocusedIndex(null);
    setTappedIndex(null);
    setCursorPos(null);
  }, [series]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      hasEnteredRef.current = true;
    }, 650);
    return () => window.clearTimeout(id);
  }, []);

  const getBarValue = (point: WeeklyBarPoint) => {
    if (point.isEmpty) return 0;
    if (metricFilter === "tasks") {
      const ratio = point.tasksTarget > 0 ? (point.tasksDone / point.tasksTarget) * 100 : 0;
      return Math.min(100, Math.round(ratio));
    }
    return Math.min(100, Math.max(0, point.score));
  };

  const svgWidth = 820;
  const svgHeight = 264;
  const chartTop = 10;
  const chartBottom = 232;
  const plotHeight = chartBottom - chartTop;
  const leftPad = 36;
  const rightPad = 8;
  const plotWidth = svgWidth - leftPad - rightPad;
  const colStep = plotWidth / Math.max(1, series.length);
  const barWidth = Math.min(38, colStep * 0.62);

  const activeIndex = hoveredIndex ?? focusedIndex;
  const activePoint = activeIndex !== null ? series[activeIndex] : undefined;
  const tappedPoint = tappedIndex !== null ? series[tappedIndex] : undefined;
  const isTooltipVisible =
    activePoint !== undefined &&
    ((hoveredIndex !== null && cursorPos !== null) || focusedIndex !== null);

  const updateCursorFromEvent = (e: ReactMouseEvent<Element>) => {
    const container = plotContainerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    setPlotSize({ width: rect.width, height: rect.height });
    setCursorPos({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
  };

  const handlePlotMouseLeave = () => {
    setHoveredIndex(null);
    setCursorPos(null);
  };

  const containerWidth = plotSize.width || svgWidth;
  const containerHeight = plotSize.height || svgHeight;
  const tw = tooltipRef.current?.offsetWidth ?? 196;
  const th = tooltipRef.current?.offsetHeight ?? 88;
  const pad = 8;

  let anchorX = 0;
  let anchorY = 0;
  if (hoveredIndex !== null && cursorPos !== null) {
    anchorX = cursorPos.x;
    anchorY = cursorPos.y;
  } else if (focusedIndex !== null && activePoint) {
    const focusValue = getBarValue(activePoint);
    const focusBarHeight =
      focusValue > 0 ? Math.max(barWidth, (focusValue / 100) * plotHeight) : 0;
    const focusBarTop = chartBottom - focusBarHeight;
    const focusCx = leftPad + (focusedIndex + 0.5) * colStep;
    anchorX = (focusCx / svgWidth) * containerWidth;
    anchorY = (focusBarTop / svgHeight) * containerHeight;
  }

  const flipLeft = anchorX + 14 + tw > containerWidth - pad;
  const rawX = flipLeft ? anchorX - tw - 14 : anchorX + 14;
  const clampedX = Math.max(
    pad,
    Math.min(rawX, Math.max(pad, containerWidth - tw - pad))
  );
  const clampedY = Math.max(
    pad,
    Math.min(anchorY - 18, Math.max(pad, containerHeight - th - pad))
  );

  return (
    <section
      aria-label={title}
      className="card-studio flex flex-col justify-between p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[var(--text)]">
            {title}
          </h2>
          <p
            className={cn(
              "mt-1 inline-flex items-center gap-1 text-[13px] font-medium",
              deltaTone === "success"
                ? "text-[var(--success)]"
                : "text-[var(--danger)]"
            )}
          >
            <DeltaUpIcon />
            <span>{deltaText}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/gpa"
            className="group inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 text-[13px] font-medium text-[var(--text)] transition-[background-color,border-color] duration-150 hover:bg-[var(--surface-muted)] motion-reduce:transition-none"
          >
            <span>Lihat Nilai</span>
            <ArrowUpRightIcon />
          </Link>

          <label className="sr-only" htmlFor="chart-metric-filter">
            Filter metrik grafik
          </label>
          <select
            id="chart-metric-filter"
            value={metricFilter}
            onChange={(e) => setMetricFilter(e.target.value as ChartMetricFilter)}
            className="h-9 cursor-pointer rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 text-[13px] font-medium text-[var(--text)] transition-[background-color,border-color] duration-150 hover:bg-[var(--surface-muted)] motion-reduce:transition-none"
          >
            <option value="all">Tugas &amp; Skor</option>
            <option value="score">Skor</option>
            <option value="tasks">Tugas</option>
          </select>
        </div>
      </div>

      <div className="mt-4 sm:mt-5">
        {tappedPoint ? (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/60 px-3.5 py-2 text-[13px] sm:hidden">
            <span className="font-medium text-[var(--text)]">
              {tappedPoint.fullLabel}
            </span>
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[var(--brand-primary)]" />
                <span className="tabular-nums font-semibold text-[var(--text)]">
                  {tappedPoint.tasksDone}/{tappedPoint.tasksTarget}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[var(--brand-secondary)]" />
                <span className="tabular-nums font-semibold text-[var(--text)]">
                  {tappedPoint.isEmpty ? (tappedPoint.note ?? "0") : tappedPoint.score}
                </span>
              </span>
            </div>
          </div>
        ) : null}

        <div
          ref={plotContainerRef}
          onMouseMove={updateCursorFromEvent}
          onMouseLeave={handlePlotMouseLeave}
          className="relative aspect-[820/264] w-full"
        >
          <AnimatePresence>
            {isTooltipVisible && activePoint ? (
              <motion.div
                key="bar-chart-tooltip"
                ref={tooltipRef}
                data-testid="bar-chart-tooltip"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={
                  shouldReduceMotion
                    ? { duration: 0 }
                    : { duration: 0.11, ease: [0.22, 1, 0.36, 1] }
                }
                style={{
                  transform: `translate3d(${clampedX}px, ${clampedY}px, 0)`,
                }}
                className="pointer-events-none absolute left-0 top-0 z-20 hidden sm:block"
              >
                <motion.div
                  initial={shouldReduceMotion ? false : { scale: 0.96 }}
                  animate={{ scale: 1 }}
                  exit={shouldReduceMotion ? undefined : { scale: 0.96 }}
                  transition={
                    shouldReduceMotion
                      ? { duration: 0 }
                      : { duration: 0.11, ease: [0.22, 1, 0.36, 1] }
                  }
                  className="w-max max-w-[205px] rounded-2xl border border-[var(--border)]/90 bg-[var(--surface)] px-3.5 py-2.5 shadow-[0_10px_28px_rgba(17,18,20,0.10)] dark:shadow-[0_12px_30px_rgba(0,0,0,0.45)]"
                >
                  <div className="text-[12px] font-medium text-[var(--text-muted)]">
                    {activePoint.fullLabel}
                  </div>
                  <div className="mt-1.5 flex items-center gap-1.5 text-[13px] text-[var(--text)]">
                    <span className="h-2 w-2 rounded-full bg-[var(--brand-primary)]" />
                    <span className="text-[var(--text-muted)]">Tugas:</span>
                    <span className="tabular-nums font-semibold">
                      {activePoint.tasksDone}/{activePoint.tasksTarget}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[13px] text-[var(--text)]">
                    <span className="h-2 w-2 rounded-full bg-[var(--brand-secondary)]" />
                    <span className="text-[var(--text-muted)]">Skor:</span>
                    <span className="tabular-nums font-semibold">
                      {activePoint.isEmpty ? (activePoint.note ?? "0") : activePoint.score}
                    </span>
                  </div>
                </motion.div>
              </motion.div>
            ) : null}
          </AnimatePresence>

          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="block h-full w-full select-none"
            role="img"
            aria-label="Grafik batang mingguan tugas dan skor nilai"
          >
          <defs>
            <pattern
              id={`bar-hatch-${patternId}`}
              width="8"
              height="8"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect width="8" height="8" fill="var(--surface-muted)" fillOpacity="0.65" />
              <line
                x1="0"
                y1="0"
                x2="0"
                y2="8"
                stroke="var(--border)"
                strokeWidth="3.2"
              />
            </pattern>
          </defs>

          {Y_TICKS.map((tick) => {
            const y = chartBottom - (tick / 100) * plotHeight;
            return (
              <g key={tick}>
                {tick > 0 ? (
                  <line
                    x1={leftPad}
                    y1={y}
                    x2={svgWidth - rightPad}
                    y2={y}
                    stroke="var(--border)"
                    strokeOpacity="0.55"
                    strokeWidth="1"
                  />
                ) : null}
                <text
                  x="0"
                  y={y + 4}
                  className="tabular-nums fill-[var(--text-muted)] text-[12px]"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {series.map((point, index) => {
            const cx = leftPad + (index + 0.5) * colStep;
            const x = cx - barWidth / 2;
            const radius = barWidth / 2;
            const value = getBarValue(point);
            const rawBarHeight = (value / 100) * plotHeight;
            const barHeight = value > 0 ? Math.max(barWidth, rawBarHeight) : 0;
            const barY = chartBottom - barHeight;

            const isActive = activeIndex === index;
            const baseColor =
              point.primaryColor === "secondary"
                ? "var(--brand-secondary)"
                : "var(--brand-primary)";
            const barTransition = shouldReduceMotion
              ? { duration: 0 }
              : {
                  y: {
                    duration: 0.45,
                    delay: hasEnteredRef.current ? index * 0.01 : index * 0.022,
                    ease: [0.22, 1, 0.36, 1] as const,
                  },
                  height: {
                    duration: 0.45,
                    delay: hasEnteredRef.current ? index * 0.01 : index * 0.022,
                    ease: [0.22, 1, 0.36, 1] as const,
                  },
                  opacity: {
                    duration: 0.15,
                    ease: [0.22, 1, 0.36, 1] as const,
                  },
                };
            const barOpacity =
              barHeight === 0
                ? 0
                : activeIndex !== null && !isActive
                  ? 0.45
                  : 1;

            return (
              <g
                key={`${patternId}-${index}`}
                role="button"
                tabIndex={0}
                aria-label={`${point.fullLabel}: ${point.tasksDone} dari ${point.tasksTarget} tugas, skor ${point.score}`}
                onMouseEnter={(e) => {
                  updateCursorFromEvent(e);
                  setHoveredIndex(index);
                }}
                onMouseLeave={() => {
                  setHoveredIndex((prev) => (prev === index ? null : prev));
                }}
                onFocus={() => {
                  const container = plotContainerRef.current;
                  if (container) {
                    const rect = container.getBoundingClientRect();
                    setPlotSize({ width: rect.width, height: rect.height });
                  }
                  setFocusedIndex(index);
                }}
                onBlur={() => {
                  setFocusedIndex((prev) => (prev === index ? null : prev));
                }}
                onClick={() => {
                  setTappedIndex((prev) => (prev === index ? null : index));
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setTappedIndex((prev) => (prev === index ? null : index));
                  } else if (e.key === "Escape") {
                    setFocusedIndex(null);
                    setHoveredIndex(null);
                    setCursorPos(null);
                    setTappedIndex(null);
                  }
                }}
                className="cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--brand-primary)] focus-visible:outline-offset-2"
              >
                <rect
                  x={cx - colStep / 2}
                  y={chartTop}
                  width={colStep}
                  height={plotHeight + 28}
                  fill="transparent"
                />

                <rect
                  x={x}
                  y={chartTop}
                  width={barWidth}
                  height={plotHeight}
                  rx={radius}
                  ry={radius}
                  fill={`url(#bar-hatch-${patternId})`}
                />

                <motion.rect
                  x={x}
                  width={barWidth}
                  rx={radius}
                  ry={radius}
                  fill={baseColor}
                  initial={
                    shouldReduceMotion
                      ? false
                      : { y: chartBottom, height: 0 }
                  }
                  animate={{
                    y: barY,
                    height: barHeight,
                    opacity: barOpacity,
                  }}
                  transition={barTransition}
                />

                <text
                  x={cx}
                  y={chartBottom + 20}
                  textAnchor="middle"
                  className={cn(
                    "tabular-nums text-[12px] transition-[fill] duration-150 motion-reduce:transition-none",
                    isActive
                      ? "fill-[var(--text)] font-semibold"
                      : "fill-[var(--text-muted)] font-normal"
                  )}
                >
                  {point.label}
                </text>

                {isActive ? (
                  <circle cx={cx} cy={chartBottom + 28} r="2.5" fill="var(--text)" />
                ) : null}
              </g>
            );
          })}
          </svg>
        </div>
      </div>
    </section>
  );
}
