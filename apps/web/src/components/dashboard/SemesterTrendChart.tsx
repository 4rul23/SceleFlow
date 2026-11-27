import { motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useState } from "react";
import type { SemesterTrendPoint } from "@/data/preview-all-time";
import { cn } from "@/lib/utils";

interface SemesterTrendChartProps {
  semesters: ReadonlyArray<SemesterTrendPoint>;
  selectedSemesterKey: string;
  onSelectSemester: (semesterKey: string) => void;
}

function buildSmoothPath(points: ReadonlyArray<{ x: number; y: number }>): string {
  if (points.length === 0) return "";
  if (points.length === 1) {
    return `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  }

  let path = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    path += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return path;
}

export function SemesterTrendChart({
  semesters,
  selectedSemesterKey,
  onSelectSemester,
}: SemesterTrendChartProps) {
  const uid = useId().replace(/:/g, "");
  const trackHatchId = `sem-track-hatch-${uid}`;
  const barHatchId = `sem-bar-hatch-${uid}`;
  const shouldReduceMotion = useReducedMotion();

  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  useEffect(() => {
    setHoveredIndex(null);
  }, [semesters]);

  const selectedIndex =
    selectedSemesterKey === "all"
      ? -1
      : semesters.findIndex((item) => item.key === selectedSemesterKey);

  const fallbackIndex = Math.max(0, semesters.length - 1);
  const activeIndex =
    hoveredIndex !== null
      ? hoveredIndex
      : selectedIndex >= 0
        ? selectedIndex
        : fallbackIndex;

  const activePoint = semesters[activeIndex];

  const minRawGpa = semesters.reduce((min, item) => {
    const low = Math.min(item.ips, item.ipk);
    return low < min ? low : min;
  }, 4.0);

  const useZoomedScale = semesters.length > 0 && minRawGpa >= 2.2;
  const minScale = useZoomedScale ? 2.0 : 0.0;
  const maxScale = 4.0;
  const yTicks = useZoomedScale
    ? [4.0, 3.5, 3.0, 2.5, 2.0]
    : [4.0, 3.0, 2.0, 1.0, 0.0];

  const svgWidth = 760;
  const svgHeight = 282;
  const chartTop = 18;
  const chartBottom = 232;
  const plotHeight = chartBottom - chartTop;
  const leftPad = 42;
  const rightPad = 14;
  const plotWidth = svgWidth - leftPad - rightPad;
  const colStep = plotWidth / Math.max(1, semesters.length);
  const barWidth = Math.min(52, Math.max(26, colStep * 0.44));

  const valueToY = (gpa: number) => {
    const clamped = Math.max(minScale, Math.min(maxScale, gpa));
    const ratio = (clamped - minScale) / (maxScale - minScale);
    return chartBottom - ratio * plotHeight;
  };

  const ipkPoints = semesters.map((sem, idx) => ({
    x: leftPad + (idx + 0.5) * colStep,
    y: valueToY(sem.ipk),
  }));
  const smoothIpkPath = buildSmoothPath(ipkPoints);

  const activeCx = leftPad + (activeIndex + 0.5) * colStep;
  const activeBarLeft = activeCx - barWidth / 2;
  const activeBarRight = activeCx + barWidth / 2;
  const flipTooltipLeft = activeIndex >= Math.ceil(semesters.length / 2);

  const activeBarY = activePoint ? valueToY(activePoint.ips) : chartBottom;
  const activeIpkY = activePoint ? valueToY(activePoint.ipk) : chartBottom;
  const tooltipAnchorX = flipTooltipLeft
    ? activeBarLeft - 12
    : activeBarRight + 12;
  const tooltipLeftPercent = (tooltipAnchorX / svgWidth) * 100;
  const highestY = Math.min(activeBarY, activeIpkY);
  const tooltipTopPercent = Math.max(
    4,
    Math.min(54, (highestY / svgHeight) * 100 + 2)
  );

  return (
    <section
      aria-label="Tren IPS per semester dan IPK kumulatif"
      className="card-studio flex flex-col justify-between p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[var(--text)]">
            Tren IPS &amp; IPK Kumulatif
          </h2>
          <p className="mt-1 text-[13px] text-[var(--text-muted)]">
            {semesters.length === 1
              ? "Semester 1 berjalan."
              : "Klik semester untuk filter."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[13px]">
          <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-full bg-[var(--brand-primary)]"
            />
            <span>IPS Semester</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-full border-2 border-[var(--brand-tertiary)] bg-[var(--surface)]"
            />
            <span>IPK Kumulatif</span>
          </span>
          {selectedSemesterKey !== "all" ? (
            <button
              type="button"
              onClick={() => onSelectSemester("all")}
              className="cursor-pointer rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-[13px] font-medium text-[var(--text)] transition-[background-color,border-color] duration-150 hover:bg-[var(--surface-muted)] motion-reduce:transition-none"
            >
              Tampilkan All-Time
            </button>
          ) : null}
        </div>
      </div>

      {semesters.length === 0 ? (
        <div className="mt-6 flex min-h-[240px] flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-muted)]/40 px-6 py-10 text-center">
          <p className="text-[14px] font-medium text-[var(--text)]">
            Belum ada data semester lokal
          </p>
          <p className="mt-1 max-w-md text-[13px] text-[var(--text-muted)]">
            Sinkronkan akun SCELE atau tambahkan mata kuliah di Nilai &amp; IPK
            untuk menampilkan tren IPS dan IPK kumulatif.
          </p>
        </div>
      ) : (
        <div className="mt-4 sm:mt-5">
          {activePoint ? (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/60 px-3.5 py-2 text-[13px] sm:hidden">
              <span className="font-medium text-[var(--text)]">
                {activePoint.fullLabel}
              </span>
              <div className="flex items-center gap-3 tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[var(--brand-primary)]" />
                  <span className="font-semibold text-[var(--text)]">
                    IPS {activePoint.ips.toFixed(2)}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[var(--brand-tertiary)]" />
                  <span className="font-semibold text-[var(--text)]">
                    IPK {activePoint.ipk.toFixed(2)}
                  </span>
                </span>
              </div>
            </div>
          ) : null}

          <div className="relative aspect-[760/282] w-full">
            {activePoint ? (
              <motion.div
                initial={false}
                animate={{
                  left: `${tooltipLeftPercent}%`,
                  top: `${tooltipTopPercent}%`,
                  x: flipTooltipLeft ? "-100%" : "0%",
                }}
                transition={
                  shouldReduceMotion
                    ? { duration: 0 }
                    : { type: "spring", stiffness: 360, damping: 30 }
                }
                className="pointer-events-none absolute z-20 hidden w-max min-w-[196px] rounded-2xl border border-[var(--border)]/90 bg-[var(--surface)] px-3.5 py-2.5 shadow-[0_10px_28px_rgba(15,23,42,0.10)] dark:shadow-[0_12px_30px_rgba(0,0,0,0.45)] sm:block"
              >
                <div className="text-[13px] font-semibold text-[var(--text)]">
                  {activePoint.fullLabel}
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-4 text-[13px]">
                  <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
                    <span className="h-2 w-2 rounded-full bg-[var(--brand-primary)]" />
                    <span>IPS</span>
                  </span>
                  <span className="tabular-nums font-semibold text-[var(--text)]">
                    {activePoint.ips.toFixed(2)}
                  </span>
                </div>
                <div className="mt-0.5 flex items-center justify-between gap-4 text-[13px]">
                  <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
                    <span className="h-2 w-2 rounded-full border border-[var(--brand-tertiary)] bg-[var(--surface)]" />
                    <span>IPK Kumulatif</span>
                  </span>
                  <span className="tabular-nums font-semibold text-[var(--text)]">
                    {activePoint.ipk.toFixed(2)}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-4 border-t border-[var(--border)]/70 pt-1.5 text-[13px] text-[var(--text-muted)]">
                  <span className="tabular-nums">{activePoint.credits} SKS</span>
                  <span className="tabular-nums">{activePoint.courseCount} MK</span>
                </div>
              </motion.div>
            ) : null}

            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              className="block h-full w-full select-none"
              role="img"
              aria-label="Grafik batang IPS per semester dan garis tren IPK kumulatif"
            >
              <defs>
                <pattern
                  id={trackHatchId}
                  width="8"
                  height="8"
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(45)"
                >
                  <rect
                    width="8"
                    height="8"
                    fill="var(--surface-muted)"
                    fillOpacity="0.68"
                  />
                  <line
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="8"
                    stroke="var(--border)"
                    strokeWidth="3.2"
                  />
                </pattern>
                <pattern
                  id={barHatchId}
                  width="8"
                  height="8"
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(45)"
                >
                  <rect width="8" height="8" fill="var(--brand-primary)" />
                  <line
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="8"
                    stroke="#FFFFFF"
                    strokeOpacity="0.22"
                    strokeWidth="2.6"
                  />
                </pattern>
              </defs>

              {yTicks.map((tick) => {
                const y = valueToY(tick);
                return (
                  <g key={tick}>
                    <line
                      x1={leftPad}
                      y1={y}
                      x2={svgWidth - rightPad}
                      y2={y}
                      stroke="var(--border)"
                      strokeOpacity="0.45"
                      strokeDasharray="4 4"
                    />
                    <text
                      x="0"
                      y={y + 4}
                      className="tabular-nums fill-[var(--text-muted)] text-[12px]"
                    >
                      {tick.toFixed(1)}
                    </text>
                  </g>
                );
              })}

              {semesters.map((sem, index) => {
                const cx = leftPad + (index + 0.5) * colStep;
                const x = cx - barWidth / 2;
                const radius = barWidth / 2;
                const barTop = valueToY(sem.ips);
                const rawHeight = Math.max(0, chartBottom - barTop);
                const barHeight =
                  sem.gradedCredits > 0 ? Math.max(barWidth * 0.85, rawHeight) : 0;
                const finalBarY = chartBottom - barHeight;
                const isSelected = sem.key === selectedSemesterKey;
                const isActive = index === activeIndex;
                const barOpacity =
                  hoveredIndex !== null && !isActive && !isSelected ? 0.72 : 1;

                return (
                  <g
                    key={sem.key}
                    role="button"
                    tabIndex={0}
                    aria-pressed={isSelected}
                    aria-label={`${sem.fullLabel}: IPS ${sem.ips.toFixed(2)}, IPK ${sem.ipk.toFixed(2)}, ${sem.credits} SKS`}
                    onMouseEnter={() => setHoveredIndex(index)}
                    onMouseLeave={() => setHoveredIndex(null)}
                    onClick={() =>
                      onSelectSemester(
                        selectedSemesterKey === sem.key ? "all" : sem.key
                      )
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelectSemester(
                          selectedSemesterKey === sem.key ? "all" : sem.key
                        );
                      }
                    }}
                    className="cursor-pointer outline-none focus:outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-[var(--brand-primary)] focus-visible:outline-offset-2"
                  >
                    <rect
                      x={x - 10}
                      y={chartTop}
                      width={barWidth + 20}
                      height={plotHeight + 44}
                      fill="transparent"
                    />

                    <rect
                      x={x}
                      y={chartTop}
                      width={barWidth}
                      height={plotHeight}
                      rx={radius}
                      ry={radius}
                      fill={`url(#${trackHatchId})`}
                    />

                    <motion.rect
                      x={x}
                      width={barWidth}
                      rx={radius}
                      ry={radius}
                      fill={`url(#${barHatchId})`}
                      initial={
                        shouldReduceMotion
                          ? false
                          : { y: chartBottom, height: 0 }
                      }
                      animate={{
                        y: finalBarY,
                        height: barHeight,
                        opacity: barOpacity,
                      }}
                      transition={
                        shouldReduceMotion
                          ? { duration: 0 }
                          : {
                              duration: 0.45,
                              delay: index * 0.04,
                              ease: [0.22, 1, 0.36, 1],
                            }
                      }
                    />

                    {isSelected ? (
                      <rect
                        x={x - 2}
                        y={finalBarY - 2}
                        width={barWidth + 4}
                        height={Math.max(barHeight + 4, 8)}
                        rx={radius + 2}
                        ry={radius + 2}
                        fill="none"
                        stroke="var(--brand-tertiary)"
                        strokeWidth="2"
                      />
                    ) : null}

                    <text
                      x={cx}
                      y={chartBottom + 20}
                      textAnchor="middle"
                      className={cn(
                        "tabular-nums text-[12px] transition-[fill] duration-150 motion-reduce:transition-none",
                        isSelected || isActive
                          ? "fill-[var(--text)] font-semibold"
                          : "fill-[var(--text-muted)] font-medium"
                      )}
                    >
                      {sem.shortLabel}
                    </text>

                    <text
                      x={cx}
                      y={chartBottom + 36}
                      textAnchor="middle"
                      className="tabular-nums fill-[var(--text-muted)] text-[11px]"
                    >
                      {sem.fullLabel.replace("20", "")}
                    </text>

                    {isSelected || isActive ? (
                      <circle
                        cx={cx}
                        cy={chartBottom + 46}
                        r="2.5"
                        fill="var(--brand-primary)"
                      />
                    ) : null}
                  </g>
                );
              })}

              {semesters.length > 1 ? (
                <motion.path
                  d={smoothIpkPath}
                  fill="none"
                  stroke="var(--brand-tertiary)"
                  strokeWidth="2.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={
                    shouldReduceMotion ? false : { pathLength: 0, opacity: 0.4 }
                  }
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={
                    shouldReduceMotion
                      ? { duration: 0 }
                      : { duration: 0.7, ease: [0.22, 1, 0.36, 1] }
                  }
                  className="pointer-events-none"
                />
              ) : null}

              {ipkPoints.map((pt, index) => {
                const sem = semesters[index];
                const isHighlighted =
                  index === activeIndex || sem.key === selectedSemesterKey;
                return (
                  <motion.circle
                    key={`node-${sem.key}`}
                    cx={pt.x}
                    cy={pt.y}
                    r={isHighlighted ? 6.5 : 5}
                    fill="var(--surface)"
                    stroke="var(--brand-tertiary)"
                    strokeWidth={isHighlighted ? 3.5 : 2.75}
                    initial={shouldReduceMotion ? false : { scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={
                      shouldReduceMotion
                        ? { duration: 0 }
                        : {
                            duration: 0.28,
                            delay: 0.15 + index * 0.05,
                            ease: [0.22, 1, 0.36, 1],
                          }
                    }
                    className="pointer-events-none"
                  />
                );
              })}
            </svg>
          </div>
        </div>
      )}
    </section>
  );
}
