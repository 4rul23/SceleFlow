import { Link } from "@tanstack/react-router";
import { useState } from "react";
import type { SceleHighlightData } from "@/data/preview-dashboard";
import { cn } from "@/lib/utils";

interface SceleHighlightCardProps {
  data: SceleHighlightData;
}

function SparkSyncIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M10 2.5L11.8 7.6L17 9.5L11.8 11.4L10 16.5L8.2 11.4L3 9.5L8.2 7.6L10 2.5Z"
        fill="#2689F5"
      />
    </svg>
  );
}

function SendArrowIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M13.5 2.5L6.5 9.5M13.5 2.5L9.5 13.5L6.5 9.5L2.5 6.5L13.5 2.5Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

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

export function SceleHighlightCard({ data }: SceleHighlightCardProps) {
  const [promptIndex, setPromptIndex] = useState(0);
  const activePrompt =
    data.interactivePrompts[promptIndex % data.interactivePrompts.length] ??
    "Prediksi IPK aktif...";

  return (
    <section
      aria-label={data.title}
      className="card-studio flex flex-col justify-between p-4 sm:p-5"
    >
      <div className="relative overflow-hidden rounded-[18px] bg-[linear-gradient(145deg,#DCEBFF_0%,#EFF6FF_62%,#E1EDFF_100%)] p-4 dark:bg-[linear-gradient(145deg,#152338_0%,#111927_65%,#17263D_100%)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-10 -right-10 h-32 w-32 rounded-full bg-[#2689F5]/20 blur-2xl"
        />

        <div className="relative flex flex-col items-end gap-2">
          {data.stagePills.map((pill) => (
            <div
              key={pill.id}
              className={cn(
                "max-w-[92%] truncate rounded-full bg-[var(--surface)]/95 px-3.5 py-1.5 text-[13px] shadow-[0_2px_10px_rgba(38,137,245,0.08)]",
                pill.muted
                  ? "text-[var(--text-muted)]"
                  : "font-medium text-[var(--text)]"
              )}
            >
              {pill.text}
            </div>
          ))}
        </div>

        <div className="relative mt-3.5 flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setPromptIndex((prev) => (prev + 1) % data.interactivePrompts.length)
            }
            aria-label="Ganti status pratinjau sinkronisasi SCELE"
            className="flex w-full items-center justify-between gap-2.5 rounded-full border border-[#2689F5]/25 bg-[var(--surface)] px-3.5 py-2 text-left text-[13px] font-medium text-[var(--text)] shadow-[0_4px_16px_rgba(38,137,245,0.12)] transition-[border-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#2689F5]/55 active:scale-[0.99] motion-reduce:transition-none"
          >
            <span className="flex min-w-0 items-center gap-2">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] dark:bg-[#1E3250]">
                <SparkSyncIcon />
              </span>
              <span className="truncate">{activePrompt}</span>
            </span>
            <span className="shrink-0 text-[#2689F5]">
              <SendArrowIcon />
            </span>
          </button>
        </div>
      </div>

      <div className="mt-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[var(--text)]">
            {data.title}
          </h2>
          <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-muted)]">
            {data.description}
          </p>
        </div>
        <Link
          to={data.href}
          aria-label={data.ctaLabel}
          className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] transition-[background-color,color,transform] duration-150 hover:-translate-y-0.5 hover:bg-[var(--surface-muted)] hover:text-[var(--text)] motion-reduce:transition-none"
        >
          <ArrowUpRightIcon />
        </Link>
      </div>
    </section>
  );
}
