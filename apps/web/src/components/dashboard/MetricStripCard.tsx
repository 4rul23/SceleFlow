import { Link } from "@tanstack/react-router";
import type {
  MetricStripItem,
  ProgressRailSegment,
} from "@/data/preview-dashboard";
import { cn } from "@/lib/utils";

interface MetricStripCardProps {
  metrics: ReadonlyArray<MetricStripItem>;
  progressRail: ReadonlyArray<ProgressRailSegment>;
}

function ArrowUpRightIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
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

function DeltaArrowIcon({ direction }: { direction: "up" | "down" | "neutral" }) {
  if (direction === "neutral") return null;
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden="true"
      className={cn(direction === "down" && "rotate-180")}
    >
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

export function MetricStripCard({
  metrics,
  progressRail,
}: MetricStripCardProps) {
  const totalRailPercent = progressRail.reduce(
    (sum, seg) => sum + Math.max(0, seg.percent),
    0
  );
  const clampedScale = totalRailPercent > 100 ? 100 / totalRailPercent : 1;
  const remainderPercent = Math.max(0, 100 - totalRailPercent * clampedScale);

  return (
    <section
      aria-label="Ringkasan metrik akademik utama"
      className="card-studio p-5 sm:p-6"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-4 md:gap-0">
        {metrics.map((metric, idx) => {
          const deltaColorClass =
            metric.deltaTone === "emerald"
              ? "text-[var(--brand-emerald)]"
              : metric.deltaTone === "orange"
                ? "text-[var(--brand-orange)]"
                : "text-[var(--text-muted)]";

          return (
            <div
              key={metric.id}
              className={cn(
                "flex flex-col justify-between gap-2.5",
                idx > 0 && "border-t border-[var(--border)]/70 pt-3 sm:border-t-0 sm:pt-0",
                idx % 2 === 1 && "sm:border-l sm:border-[var(--border)]/70 sm:pl-5",
                idx > 0 && "md:border-l md:border-[var(--border)]/70 md:pl-5",
                idx < metrics.length - 1 && "md:pr-4"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-medium text-[var(--text-muted)]">
                  {metric.label}
                </span>
                <Link
                  to={metric.href}
                  aria-label={`Buka detail ${metric.label}`}
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--border)]/80 bg-[var(--surface)] text-[var(--text-muted)] transition-[background-color,color,border-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:border-[var(--text)]/30 hover:bg-[var(--surface-muted)] hover:text-[var(--text)] motion-reduce:transition-none"
                >
                  <ArrowUpRightIcon />
                </Link>
              </div>

              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                <span className="tabular-nums text-[26px] font-semibold leading-none tracking-[-0.03em] text-[var(--text)] sm:text-[28px]">
                  {metric.value}
                </span>
                <span
                  className={cn(
                    "inline-flex items-center gap-0.5 tabular-nums text-[13px] font-medium",
                    deltaColorClass
                  )}
                >
                  <DeltaArrowIcon direction={metric.deltaDirection} />
                  <span>{metric.delta}</span>
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <div
        className="mt-5 flex h-3 w-full items-center overflow-visible rounded-full"
        role="img"
        aria-label="Progres SKS dan milestone akademik"
      >
        {progressRail.map((segment, index) => {
          const widthPercent = Math.max(0, segment.percent * clampedScale);
          if (widthPercent <= 0) return null;
          return (
            <div
              key={segment.id}
              title={`${segment.label}: ${segment.percent}%`}
              style={{
                width: `${widthPercent}%`,
                backgroundColor: segment.color,
              }}
              className={cn(
                "relative flex h-2.5 items-center transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                index === 0 && "rounded-l-full"
              )}
            >
              <span
                style={{ borderColor: segment.color }}
                className="absolute -right-2 z-10 h-4 w-4 rounded-full border-[3.5px] bg-[var(--surface)] shadow-xs"
              />
            </div>
          );
        })}

        <div
          style={{ width: `${remainderPercent}%` }}
          className="bg-hatch-track h-2.5 rounded-r-full transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
          title={`Sisa target: ${Math.round(remainderPercent)}%`}
        />
      </div>
    </section>
  );
}
