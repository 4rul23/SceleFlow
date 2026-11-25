import { Link } from "@tanstack/react-router";
import type { RadialQualityData } from "@/data/preview-dashboard";

interface RadialTickDonutCardProps {
  data: RadialQualityData;
}

const TOTAL_TICKS = 60;

function ArrowUpRightIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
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
          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] transition-[background-color,color,transform] duration-150 hover:-translate-y-0.5 hover:bg-[var(--surface-muted)] hover:text-[var(--text)] motion-reduce:transition-none"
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

            return (
              <line
                key={idx}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={color}
                strokeWidth="3"
                strokeLinecap="round"
              />
            );
          })}
        </svg>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="tabular-nums text-[28px] font-semibold leading-none tracking-[-0.03em] text-[var(--text)]">
            {data.centerValue}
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
