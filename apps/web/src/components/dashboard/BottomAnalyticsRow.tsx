import { Link } from "@tanstack/react-router";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useRef, useState } from "react";
import type {
  AssignmentStatusData,
  CoursePerformanceItem,
  CreditSliceItem,
} from "@/data/preview-dashboard";
import { cn } from "@/lib/utils";

interface BottomAnalyticsRowProps {
  coursePerformance: ReadonlyArray<CoursePerformanceItem>;
  assignmentStatus: AssignmentStatusData;
  creditComposition: ReadonlyArray<CreditSliceItem>;
}

function useAnimatedInteger(target: number) {
  const shouldReduceMotion = useReducedMotion();
  const [display, setDisplay] = useState(target);
  const prevRef = useRef<number | null>(null);

  useEffect(() => {
    const prev = prevRef.current;
    prevRef.current = target;

    if (shouldReduceMotion || prev === null || prev === target) {
      setDisplay(target);
      return;
    }

    const startTime = performance.now();
    const duration = 420;
    let frameId = 0;

    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(prev + (target - prev) * eased));
      if (progress < 1) {
        frameId = requestAnimationFrame(step);
      } else {
        setDisplay(target);
      }
    };

    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [target, shouldReduceMotion]);

  return display;
}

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

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeDonutArc(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  startAngle: number,
  endAngle: number
) {
  const span = Math.max(0.5, endAngle - startAngle);
  const largeArc = span > 180 ? 1 : 0;
  const p1 = polarToCartesian(cx, cy, outerR, startAngle);
  const p2 = polarToCartesian(cx, cy, outerR, endAngle);
  const p3 = polarToCartesian(cx, cy, innerR, endAngle);
  const p4 = polarToCartesian(cx, cy, innerR, startAngle);

  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    "Z",
  ].join(" ");
}

const SEMI_BANDS = [
  { outerR: 118, midR: 102, width: 32 },
  { outerR: 86, midR: 71, width: 30 },
  { outerR: 56, midR: 28, width: 56 },
] as const;

export function BottomAnalyticsRow({
  coursePerformance,
  assignmentStatus,
  creditComposition,
}: BottomAnalyticsRowProps) {
  const uid = useId().replace(/:/g, "");
  const semiHatchId = `semi-hatch-${uid}`;
  const semiClipId = `semi-clip-${uid}`;
  const sliceHatchId = `slice-hatch-${uid}`;
  const arcGlowId = `arc-glow-${uid}`;
  const shouldReduceMotion = useReducedMotion();

  const top3 = coursePerformance.slice(0, 3);

  const taskRatio =
    assignmentStatus.total > 0
      ? Math.min(1, assignmentStatus.completed / assignmentStatus.total)
      : 0;
  const taskPercent = Math.round(taskRatio * 100);
  const animatedCompleted = useAnimatedInteger(assignmentStatus.completed);
  const animatedTotal = useAnimatedInteger(assignmentStatus.total);
  const animatedTaskPercent = useAnimatedInteger(taskPercent);

  const taskRadius = 62;
  const taskCircumference = 2 * Math.PI * taskRadius;
  const taskDashOffset = taskCircumference * (1 - taskRatio);

  const positiveSlices = creditComposition.filter((slice) => slice.credits > 0);
  const totalCredits = positiveSlices.reduce(
    (sum, slice) => sum + slice.credits,
    0
  );
  const gapDeg = positiveSlices.length > 1 ? 4 : 0;
  const availableDeg = 360 - gapDeg * positiveSlices.length;
  let runningAngle = 10;
  const computedSlices = positiveSlices.map((slice) => {
    const share = totalCredits > 0 ? slice.credits / totalCredits : 0;
    const sweep = Math.max(8, share * availableDeg);
    const startAngle = runningAngle;
    const endAngle = runningAngle + sweep;
    runningAngle = endAngle + gapDeg;
    const midAngle = (startAngle + endAngle) / 2;
    return { ...slice, startAngle, endAngle, midAngle };
  });

  const calloutSlice =
    computedSlices.find((s) => s.highlightCallout) ?? computedSlices[0];
  const calloutPos = calloutSlice
    ? polarToCartesian(80, 80, 56, calloutSlice.midAngle)
    : { x: 120, y: 80 };

  return (
    <section
      aria-label="Analitik matkul, status tugas, dan komposisi SKS"
      className="grid grid-cols-1 gap-4 md:grid-cols-3"
    >
      {/* Card 1: Performa per Matkul */}
      <article className="card-studio flex flex-col justify-between p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[var(--text)]">
            Performa per Matkul
          </h2>
          <Link
            to="/gpa"
            aria-label="Lihat performa mata kuliah"
            className="group inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] transition-[background-color,color] duration-150 hover:bg-[var(--surface-muted)] hover:text-[var(--text)] motion-reduce:transition-none"
          >
            <ArrowUpRightIcon />
          </Link>
        </div>

        <div className="mt-3 flex items-end justify-center">
          <svg
            viewBox="0 0 280 156"
            className="h-[154px] w-full max-w-[280px]"
            role="img"
            aria-label="Grafik lengkung performa tiga mata kuliah teratas"
          >
            <defs>
              <pattern
                id={semiHatchId}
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
                  strokeWidth="3"
                />
              </pattern>
              <clipPath id={semiClipId}>
                <rect x="0" y="0" width="280" height="150" />
              </clipPath>
            </defs>

            <path
              d="M 8 150 A 132 132 0 0 1 272 150 Z"
              fill={`url(#${semiHatchId})`}
            />

            <g clipPath={`url(#${semiClipId})`}>
              {top3.map((item, idx) => {
                const band = SEMI_BANDS[idx] ?? SEMI_BANDS[2];
                const arcLength = Math.PI * band.midR;
                const yLabel = 150 - band.outerR + 17;

                return (
                  <g key={item.id}>
                    <motion.path
                      d={`M ${140 - band.midR} 150 A ${band.midR} ${band.midR} 0 0 1 ${140 + band.midR} 150`}
                      fill="none"
                      stroke={item.color}
                      strokeWidth={band.width}
                      strokeDasharray={arcLength}
                      initial={
                        shouldReduceMotion
                          ? false
                          : { strokeDashoffset: arcLength }
                      }
                      animate={{ strokeDashoffset: 0 }}
                      transition={
                        shouldReduceMotion
                          ? { duration: 0 }
                          : {
                              duration: 0.62,
                              delay: idx * 0.08,
                              ease: [0.22, 1, 0.36, 1],
                            }
                      }
                    />
                    <text
                      x="140"
                      y={yLabel}
                      textAnchor="middle"
                      className={cn(
                        "tabular-nums text-[12px] font-semibold",
                        idx === 2
                          ? "fill-[var(--accent-fg)]"
                          : "fill-[var(--text)]"
                      )}
                    >
                      {item.percent}%
                    </text>
                    <text
                      x="140"
                      y={yLabel + 13}
                      textAnchor="middle"
                      className={cn(
                        "text-[11px] font-medium",
                        idx === 2
                          ? "fill-[var(--accent-fg)]"
                          : "fill-[var(--text)] opacity-85"
                      )}
                    >
                      {item.code}
                    </text>
                  </g>
                );
              })}
            </g>
          </svg>
        </div>
      </article>

      {/* Card 2: Status Tugas SCELE */}
      <article className="card-studio flex flex-col justify-between p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[var(--text)]">
            Status Tugas SCELE
          </h2>
          <Link
            to="/assignments"
            aria-label="Kelola semua tugas SCELE"
            className="group inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] transition-[background-color,color] duration-150 hover:bg-[var(--surface-muted)] hover:text-[var(--text)] motion-reduce:transition-none"
          >
            <ArrowUpRightIcon />
          </Link>
        </div>

        <div className="mt-3 flex items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-[14px] font-medium text-[var(--text-muted)]">
              <span className="h-2.5 w-2.5 rounded-full bg-[var(--brand-primary)]" />
              <span>{assignmentStatus.statusLabel}</span>
            </div>
            <div className="mt-2 tabular-nums text-[32px] font-semibold leading-none tracking-[-0.03em] text-[var(--text)]">
              {animatedCompleted}/{animatedTotal}
            </div>
            <p className="mt-2 text-[13px] text-[var(--text-muted)]">
              {assignmentStatus.caption}
            </p>
          </div>

          <div className="relative h-[136px] w-[136px] shrink-0">
            <svg
              viewBox="0 0 160 160"
              className="h-full w-full -rotate-90"
              role="img"
              aria-label={`${assignmentStatus.completed} dari ${assignmentStatus.total} tugas selesai`}
            >
              <defs>
                <linearGradient id={arcGlowId} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop
                    offset="0%"
                    stopColor="color-mix(in srgb, var(--brand-primary) 55%, var(--brand-aura))"
                  />
                  <stop offset="100%" stopColor="var(--brand-primary)" />
                </linearGradient>
              </defs>
              <circle
                cx="80"
                cy="80"
                r={taskRadius}
                fill="none"
                stroke="var(--surface-muted)"
                strokeWidth="18"
              />
              <motion.circle
                cx="80"
                cy="80"
                r={taskRadius}
                fill="none"
                stroke={`url(#${arcGlowId})`}
                strokeWidth="18"
                strokeLinecap="round"
                strokeDasharray={taskCircumference}
                initial={
                  shouldReduceMotion
                    ? false
                    : { strokeDashoffset: taskCircumference }
                }
                animate={{ strokeDashoffset: taskDashOffset }}
                transition={
                  shouldReduceMotion
                    ? { duration: 0 }
                    : { duration: 0.65, ease: [0.22, 1, 0.36, 1] }
                }
              />
            </svg>
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <span className="tabular-nums text-[16px] font-semibold text-[var(--text)]">
                {animatedTaskPercent}%
              </span>
            </div>
          </div>
        </div>
      </article>

      {/* Card 3: Komposisi SKS */}
      <article className="card-studio flex flex-col justify-between p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[var(--text)]">
            Komposisi SKS
          </h2>
          <Link
            to="/gpa"
            aria-label="Lihat rincian komposisi SKS"
            className="group inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] transition-[background-color,color] duration-150 hover:bg-[var(--surface-muted)] hover:text-[var(--text)] motion-reduce:transition-none"
          >
            <ArrowUpRightIcon />
          </Link>
        </div>

        <div className="mt-3 flex items-center justify-between gap-3">
          <ul className="space-y-2 text-[13px]">
            {creditComposition.map((item) => (
              <li key={item.id} className="flex items-center gap-2">
                <span
                  style={{ backgroundColor: item.color }}
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                />
                <span className="text-[var(--text-muted)]">{item.label}</span>
              </li>
            ))}
          </ul>

          <div className="relative h-[156px] w-[156px] shrink-0">
            <motion.svg
              viewBox="0 0 160 160"
              className="h-full w-full"
              role="img"
              aria-label="Donut komposisi SKS berdasarkan kategori"
              initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : { duration: 0.45, ease: [0.22, 1, 0.36, 1] }
              }
            >
              <defs>
                <pattern
                  id={sliceHatchId}
                  width="7"
                  height="7"
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(45)"
                >
                  <rect
                    width="7"
                    height="7"
                    fill="var(--brand-tertiary)"
                    fillOpacity="0.22"
                  />
                  <line
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="7"
                    stroke="var(--brand-tertiary)"
                    strokeWidth="2.6"
                  />
                </pattern>
              </defs>

              {computedSlices.length === 0 ? (
                <circle
                  cx="80"
                  cy="80"
                  r="56"
                  fill="none"
                  stroke="var(--surface-muted)"
                  strokeWidth="32"
                />
              ) : computedSlices.length === 1 ? (
                <circle
                  cx="80"
                  cy="80"
                  r="56"
                  fill="none"
                  stroke={
                    computedSlices[0].hatched
                      ? `url(#${sliceHatchId})`
                      : computedSlices[0].color
                  }
                  strokeWidth="32"
                />
              ) : (
                computedSlices.map((slice) => (
                  <path
                    key={slice.id}
                    d={describeDonutArc(
                      80,
                      80,
                      72,
                      40,
                      slice.startAngle,
                      slice.endAngle
                    )}
                    fill={slice.hatched ? `url(#${sliceHatchId})` : slice.color}
                  />
                ))
              )}
            </motion.svg>

            {calloutSlice ? (
              <motion.div
                initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={
                  shouldReduceMotion
                    ? { duration: 0 }
                    : { duration: 0.3, delay: 0.18, ease: [0.22, 1, 0.36, 1] }
                }
                style={{
                  left: `${(calloutPos.x / 160) * 100}%`,
                  top: `${(calloutPos.y / 160) * 100}%`,
                }}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 tabular-nums text-[12px] font-semibold text-[var(--text)] shadow-sm"
              >
                {calloutSlice.percent}%
              </motion.div>
            ) : null}
          </div>
        </div>
      </article>
    </section>
  );
}
