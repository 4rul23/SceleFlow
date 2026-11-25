import { Link } from "@tanstack/react-router";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { RadialQualityData } from "@/data/preview-dashboard";

interface RadialTickDonutCardProps {
  data: RadialQualityData;
}

const TOTAL_TICKS = 60;

function AnimatedCenterNumber({ value }: { value: string }) {
  const shouldReduceMotion = useReducedMotion();
  const [displayValue, setDisplayValue] = useState(value);
  const prevRef = useRef<number | null>(null);

  useEffect(() => {
    const parsed = Number.parseFloat(value);
    const decimals = value.includes(".") ? value.split(".")[1].length : 2;
    if (!Number.isFinite(parsed)) {
      setDisplayValue(value);
      return;
    }

    const prev = prevRef.current;
    prevRef.current = parsed;

    if (shouldReduceMotion || prev === null || prev === parsed) {
      setDisplayValue(value);
      return;
    }

    const startTime = performance.now();
    const duration = 420;
    let frameId = 0;

    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = prev + (parsed - prev) * eased;
      setDisplayValue(current.toFixed(decimals));
      if (progress < 1) {
        frameId = requestAnimationFrame(step);
      } else {
        setDisplayValue(value);
      }
    };

    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [value, shouldReduceMotion]);

  return <>{displayValue}</>;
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

export function RadialTickDonutCard({ data }: RadialTickDonutCardProps) {
  const shouldReduceMotion = useReducedMotion();

  const tickColors: string[] = [];
  for (const segment of data.segments) {
    const count = Math.round((segment.percent / 100) * TOTAL_TICKS);
    for (let i = 0; i < count && tickColors.length < TOTAL_TICKS; i += 1) {
      tickColors.push(segment.color);
    }
  }
  while (tickColors.length < TOTAL_TICKS) {
    tickColors.push("var(--border)");
  }

  const size = 188;
  const center = size / 2;
  const innerRadius = 56;
  const outerRadius = 78;

  return (
    <section
      aria-label={data.title}
      className="card-studio flex flex-col justify-between p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[var(--text)]">
          {data.title}
        </h2>
        <Link
          to="/gpa"
          aria-label="Lihat rincian nilai di Nilai & IPK"
          className="group inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] transition-[background-color,color] duration-150 hover:bg-[var(--surface-muted)] hover:text-[var(--text)] motion-reduce:transition-none"
        >
          <ArrowUpRightIcon />
        </Link>
      </div>

      <div className="relative mx-auto my-2 flex h-[176px] w-[176px] items-center justify-center">
        <svg
          viewBox={`0 0 ${size} ${size}`}
          className="h-full w-full"
          role="img"
          aria-label={`${data.centerCaption} ${data.centerValue}`}
        >
          {tickColors.map((color, idx) => {
            const angleDeg = -90 + (idx * 360) / TOTAL_TICKS;
            const angleRad = (angleDeg * Math.PI) / 180;
            const x1 = center + innerRadius * Math.cos(angleRad);
            const y1 = center + innerRadius * Math.sin(angleRad);
            const x2 = center + outerRadius * Math.cos(angleRad);
            const y2 = center + outerRadius * Math.sin(angleRad);
            const midX = ((x1 + x2) / 2).toFixed(2);
            const midY = ((y1 + y2) / 2).toFixed(2);

            return (
              <motion.line
                key={idx}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={color}
                strokeWidth="3"
                strokeLinecap="round"
                style={{ transformOrigin: `${midX}px ${midY}px` }}
                initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.72 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={
                  shouldReduceMotion
                    ? { duration: 0 }
                    : {
                        duration: 0.24,
                        delay: idx * 0.008,
                        ease: [0.22, 1, 0.36, 1],
                      }
                }
              />
            );
          })}
        </svg>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="tabular-nums text-[28px] font-semibold leading-none tracking-[-0.03em] text-[var(--text)]">
            <AnimatedCenterNumber value={data.centerValue} />
          </span>
          <span className="mt-1 text-[13px] font-medium text-[var(--text-muted)]">
            {data.centerCaption}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 pt-1">
        {data.segments.map((segment) => (
          <div key={segment.id} className="min-w-0">
            <div className="tabular-nums text-[18px] font-semibold leading-tight text-[var(--text)]">
              {segment.percent}%
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-[13px] text-[var(--text-muted)]">
              <span
                style={{ backgroundColor: segment.color }}
                className="h-2 w-2 shrink-0 rounded-full"
              />
              <span className="truncate">{segment.label}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
