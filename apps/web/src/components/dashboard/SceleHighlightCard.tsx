import type { LmsStatusResponse } from "@ddp/shared";
import { Link } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import type { SceleHighlightData } from "@/data/preview-dashboard";
import { cn } from "@/lib/utils";

interface SceleHighlightCardProps {
  data: SceleHighlightData;
  lmsStatus?: LmsStatusResponse;
  isAuthenticated?: boolean;
}

interface PixelSquareSpec {
  x: number;
  y: number;
  size: number;
  baseOpacity: number;
  hoverOpacity: number;
  tone: "white" | "sky" | "azure";
  delayMs?: number;
}

const TOP_LEFT_PIXEL_CLUSTER: ReadonlyArray<PixelSquareSpec> = [
  { x: 0, y: 0, size: 6, baseOpacity: 0.72, hoverOpacity: 0.92, tone: "white", delayMs: 0 },
  { x: 8, y: 0, size: 6, baseOpacity: 0.56, hoverOpacity: 0.8, tone: "sky", delayMs: 25 },
  { x: 16, y: 0, size: 6, baseOpacity: 0.64, hoverOpacity: 0.88, tone: "white", delayMs: 50 },
  { x: 24, y: 0, size: 5, baseOpacity: 0.36, hoverOpacity: 0.6, tone: "azure", delayMs: 75 },
  { x: 32, y: 0, size: 5, baseOpacity: 0.44, hoverOpacity: 0.68, tone: "white", delayMs: 40 },
  { x: 48, y: 0, size: 5, baseOpacity: 0.28, hoverOpacity: 0.52, tone: "sky", delayMs: 90 },
  { x: 0, y: 8, size: 6, baseOpacity: 0.58, hoverOpacity: 0.82, tone: "white", delayMs: 20 },
  { x: 8, y: 8, size: 6, baseOpacity: 0.72, hoverOpacity: 0.94, tone: "white", delayMs: 45 },
  { x: 16, y: 8, size: 5, baseOpacity: 0.38, hoverOpacity: 0.66, tone: "azure", delayMs: 70 },
  { x: 24, y: 8, size: 6, baseOpacity: 0.5, hoverOpacity: 0.76, tone: "sky", delayMs: 35 },
  { x: 32, y: 8, size: 5, baseOpacity: 0.3, hoverOpacity: 0.56, tone: "white", delayMs: 85 },
  { x: 40, y: 8, size: 5, baseOpacity: 0.24, hoverOpacity: 0.48, tone: "azure", delayMs: 110 },
  { x: 56, y: 8, size: 5, baseOpacity: 0.2, hoverOpacity: 0.42, tone: "white", delayMs: 65 },
  { x: 0, y: 16, size: 5, baseOpacity: 0.42, hoverOpacity: 0.68, tone: "sky", delayMs: 55 },
  { x: 8, y: 16, size: 6, baseOpacity: 0.52, hoverOpacity: 0.78, tone: "white", delayMs: 30 },
  { x: 24, y: 16, size: 5, baseOpacity: 0.34, hoverOpacity: 0.58, tone: "white", delayMs: 95 },
  { x: 32, y: 16, size: 5, baseOpacity: 0.22, hoverOpacity: 0.46, tone: "sky", delayMs: 60 },
  { x: 48, y: 16, size: 5, baseOpacity: 0.16, hoverOpacity: 0.38, tone: "azure", delayMs: 120 },
  { x: 0, y: 24, size: 5, baseOpacity: 0.32, hoverOpacity: 0.56, tone: "white", delayMs: 80 },
  { x: 16, y: 24, size: 5, baseOpacity: 0.28, hoverOpacity: 0.52, tone: "azure", delayMs: 50 },
  { x: 24, y: 24, size: 5, baseOpacity: 0.2, hoverOpacity: 0.44, tone: "sky", delayMs: 100 },
  { x: 40, y: 24, size: 5, baseOpacity: 0.14, hoverOpacity: 0.34, tone: "white", delayMs: 75 },
  { x: 8, y: 32, size: 5, baseOpacity: 0.24, hoverOpacity: 0.46, tone: "white", delayMs: 65 },
  { x: 16, y: 32, size: 5, baseOpacity: 0.16, hoverOpacity: 0.36, tone: "sky", delayMs: 115 },
  { x: 32, y: 32, size: 5, baseOpacity: 0.12, hoverOpacity: 0.3, tone: "azure", delayMs: 90 },
  { x: 0, y: 40, size: 5, baseOpacity: 0.18, hoverOpacity: 0.38, tone: "azure", delayMs: 105 },
  { x: 16, y: 40, size: 5, baseOpacity: 0.12, hoverOpacity: 0.28, tone: "white", delayMs: 130 },
];

const BOTTOM_RIGHT_PIXEL_CLUSTER: ReadonlyArray<PixelSquareSpec> = [
  { x: 96, y: 56, size: 6, baseOpacity: 0.72, hoverOpacity: 0.92, tone: "white", delayMs: 0 },
  { x: 88, y: 56, size: 6, baseOpacity: 0.54, hoverOpacity: 0.78, tone: "sky", delayMs: 25 },
  { x: 80, y: 56, size: 6, baseOpacity: 0.62, hoverOpacity: 0.86, tone: "white", delayMs: 50 },
  { x: 72, y: 56, size: 5, baseOpacity: 0.36, hoverOpacity: 0.6, tone: "azure", delayMs: 75 },
  { x: 64, y: 56, size: 5, baseOpacity: 0.42, hoverOpacity: 0.66, tone: "white", delayMs: 40 },
  { x: 48, y: 56, size: 5, baseOpacity: 0.22, hoverOpacity: 0.44, tone: "sky", delayMs: 95 },
  { x: 96, y: 48, size: 6, baseOpacity: 0.6, hoverOpacity: 0.84, tone: "white", delayMs: 20 },
  { x: 88, y: 48, size: 6, baseOpacity: 0.68, hoverOpacity: 0.9, tone: "white", delayMs: 45 },
  { x: 80, y: 48, size: 5, baseOpacity: 0.4, hoverOpacity: 0.66, tone: "azure", delayMs: 70 },
  { x: 72, y: 48, size: 6, baseOpacity: 0.48, hoverOpacity: 0.74, tone: "sky", delayMs: 35 },
  { x: 64, y: 48, size: 5, baseOpacity: 0.28, hoverOpacity: 0.52, tone: "white", delayMs: 85 },
  { x: 56, y: 48, size: 5, baseOpacity: 0.18, hoverOpacity: 0.4, tone: "azure", delayMs: 110 },
  { x: 96, y: 40, size: 5, baseOpacity: 0.42, hoverOpacity: 0.66, tone: "sky", delayMs: 55 },
  { x: 88, y: 40, size: 6, baseOpacity: 0.48, hoverOpacity: 0.74, tone: "white", delayMs: 30 },
  { x: 72, y: 40, size: 5, baseOpacity: 0.3, hoverOpacity: 0.54, tone: "white", delayMs: 90 },
  { x: 64, y: 40, size: 5, baseOpacity: 0.2, hoverOpacity: 0.42, tone: "sky", delayMs: 60 },
  { x: 48, y: 40, size: 5, baseOpacity: 0.14, hoverOpacity: 0.34, tone: "azure", delayMs: 120 },
  { x: 96, y: 32, size: 5, baseOpacity: 0.3, hoverOpacity: 0.54, tone: "white", delayMs: 80 },
  { x: 80, y: 32, size: 5, baseOpacity: 0.24, hoverOpacity: 0.48, tone: "azure", delayMs: 50 },
  { x: 72, y: 32, size: 5, baseOpacity: 0.18, hoverOpacity: 0.38, tone: "sky", delayMs: 100 },
  { x: 88, y: 24, size: 5, baseOpacity: 0.22, hoverOpacity: 0.42, tone: "white", delayMs: 65 },
  { x: 80, y: 24, size: 5, baseOpacity: 0.14, hoverOpacity: 0.32, tone: "sky", delayMs: 115 },
  { x: 96, y: 16, size: 5, baseOpacity: 0.16, hoverOpacity: 0.34, tone: "azure", delayMs: 105 },
];

function getPixelFill(tone: PixelSquareSpec["tone"]) {
  if (tone === "azure") return "var(--brand-primary)";
  if (tone === "sky") return "var(--brand-secondary)";
  return "#FFFFFF";
}

function formatLastSynced(lastSyncedAt: number | null): string {
  if (!lastSyncedAt || !Number.isFinite(lastSyncedAt)) {
    return "Belum disinkronkan";
  }

  const diffSeconds = Math.max(0, Math.floor((Date.now() - lastSyncedAt) / 1000));
  if (diffSeconds < 60) {
    return "Baru saja";
  }
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) {
    return `${diffMinutes} mnt lalu`;
  }
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return `${diffHours} jam lalu`;
  }
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(lastSyncedAt));
}

function PixelMosaicCluster({
  squares,
  width,
  height,
  isHovered,
  shouldReduceMotion,
  className,
}: {
  squares: ReadonlyArray<PixelSquareSpec>;
  width: number;
  height: number;
  isHovered: boolean;
  shouldReduceMotion: boolean | null;
  className: string;
}) {
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      fill="none"
      aria-hidden="true"
      shapeRendering="crispEdges"
      className={cn("pointer-events-none absolute", className)}
    >
      {squares.map((sq, idx) => (
        <rect
          key={idx}
          x={sq.x}
          y={sq.y}
          width={sq.size}
          height={sq.size}
          rx="0.75"
          fill={getPixelFill(sq.tone)}
          fillOpacity={
            isHovered && !shouldReduceMotion ? sq.hoverOpacity : sq.baseOpacity
          }
          style={{
            transition: shouldReduceMotion
              ? "none"
              : `fill-opacity 220ms cubic-bezier(0.22, 1, 0.36, 1) ${sq.delayMs ?? 0}ms`,
          }}
        />
      ))}
    </svg>
  );
}

function SparkSyncIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M10 2.5L11.8 7.6L17 9.5L11.8 11.4L10 16.5L8.2 11.4L3 9.5L8.2 7.6L10 2.5Z"
        fill="var(--brand-primary)"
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

export function SceleHighlightCard({
  data,
  lmsStatus,
  isAuthenticated = false,
}: SceleHighlightCardProps) {
  const shouldReduceMotion = useReducedMotion();
  const [promptIndex, setPromptIndex] = useState(0);
  const [isStageHovered, setIsStageHovered] = useState(false);

  const isConnected = Boolean(lmsStatus?.connected);
  const intervalLabel =
    lmsStatus && lmsStatus.autoSyncIntervalMinutes > 0
      ? `Auto-sync ${lmsStatus.autoSyncIntervalMinutes} mnt`
      : "Sinkron manual";

  const stagePills = isConnected && lmsStatus
    ? [
        {
          id: "live-semester",
          text: lmsStatus.activeSemesterLabel || "Semester aktif",
          muted: true,
        },
        {
          id: "live-schedule",
          text: intervalLabel,
          muted: false,
        },
      ]
    : data.stagePills;

  const activePrompt =
    data.interactivePrompts[promptIndex % data.interactivePrompts.length] ??
    "Prediksi IPS aktif";

  const cardTitle = isConnected
    ? lmsStatus?.lastError
      ? "Periksa Koneksi SCELE"
      : "Auto-Sync SCELE"
    : data.title;

  const cardStatusLine = isConnected && lmsStatus
    ? lmsStatus.lastError
      ? lmsStatus.lastError
      : lmsStatus.fullName || lmsStatus.username
        ? `Terhubung · ${lmsStatus.fullName || lmsStatus.username}`
        : "Terhubung ke SCELE"
    : data.description;

  return (
    <section
      aria-label={cardTitle}
      className="card-studio flex flex-col justify-between p-4 sm:p-5"
    >
      <div
        onMouseEnter={() => setIsStageHovered(true)}
        onMouseLeave={() => setIsStageHovered(false)}
        className="relative overflow-hidden rounded-[18px] border border-[#C7DCFF]/80 bg-[linear-gradient(145deg,#DCEBFF_0%,#EFF6FF_100%)] p-4 dark:border-[#243866]/85 dark:bg-[linear-gradient(145deg,#13203D_0%,#18284A_100%)]"
      >
        <div
          aria-hidden="true"
          style={{ backgroundColor: "var(--brand-primary)" }}
          className="pointer-events-none absolute -top-10 -right-10 h-32 w-32 rounded-full opacity-14 blur-2xl dark:opacity-20"
        />
        <div
          aria-hidden="true"
          style={{ backgroundColor: "var(--brand-secondary)" }}
          className="pointer-events-none absolute -bottom-10 -left-8 h-28 w-28 rounded-full opacity-16 blur-2xl dark:opacity-18"
        />

        <PixelMosaicCluster
          squares={TOP_LEFT_PIXEL_CLUSTER}
          width={104}
          height={52}
          isHovered={isStageHovered}
          shouldReduceMotion={shouldReduceMotion}
          className="top-2.5 left-2.5 dark:opacity-80"
        />
        <PixelMosaicCluster
          squares={BOTTOM_RIGHT_PIXEL_CLUSTER}
          width={104}
          height={64}
          isHovered={isStageHovered}
          shouldReduceMotion={shouldReduceMotion}
          className="right-2.5 bottom-2 dark:opacity-75"
        />

        <div className="relative flex flex-col items-end gap-2">
          {stagePills.map((pill, idx) => (
            <motion.div
              key={pill.id}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : {
                      duration: 0.34,
                      delay: 0.08 + idx * 0.07,
                      ease: [0.22, 1, 0.36, 1],
                    }
              }
              className={cn(
                "max-w-[92%] truncate rounded-full border border-white/75 bg-[var(--surface)]/95 px-3.5 py-1.5 text-[13px] shadow-[0_2px_10px_rgba(15,23,42,0.06)] dark:border-[#2E4372]/80 dark:bg-[#1B253B]/95",
                pill.muted
                  ? "text-[var(--text-muted)]"
                  : "font-medium text-[var(--text)]"
              )}
            >
              {pill.text}
            </motion.div>
          ))}
        </div>

        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={
            shouldReduceMotion
              ? { duration: 0 }
              : { duration: 0.36, delay: 0.22, ease: [0.22, 1, 0.36, 1] }
          }
          className="relative mt-3.5 flex items-center gap-2"
        >
          {isConnected && lmsStatus ? (
            <div className="flex w-full items-center justify-between gap-2 rounded-full border border-[var(--brand-primary)]/25 bg-[var(--surface)] py-2 pr-3.5 pl-3 shadow-[0_4px_16px_rgba(37,99,235,0.14)] dark:border-[#3B82F6]/35 dark:bg-[#1B253B]">
              <div className="flex min-w-0 items-center gap-2">
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--brand-aura)]/65">
                  <SparkSyncIcon />
                </span>
                <span className="truncate text-[13px] font-medium text-[var(--text)]">
                  Sinkron: {formatLastSynced(lmsStatus.lastSyncedAt)}
                </span>
              </div>
              <span
                aria-hidden="true"
                className={cn(
                  "h-2.5 w-2.5 shrink-0 rounded-full",
                  lmsStatus.lastError ? "bg-[var(--danger)]" : "bg-[var(--success)]"
                )}
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() =>
                setPromptIndex((prev) => (prev + 1) % data.interactivePrompts.length)
              }
              aria-label="Ganti status pratinjau sinkronisasi SCELE"
              className="flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-full border border-[var(--brand-primary)]/25 bg-[var(--surface)] px-3.5 py-2 text-left text-[13px] font-medium text-[var(--text)] shadow-[0_4px_16px_rgba(37,99,235,0.14)] transition-[border-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[var(--brand-primary)]/55 active:scale-[0.99] motion-reduce:transition-none dark:border-[#3B82F6]/35 dark:bg-[#1B253B]"
            >
              <span className="flex min-w-0 items-center gap-2">
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--brand-aura)]/65">
                  <SparkSyncIcon />
                </span>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={activePrompt}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 3 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0, y: -3 }}
                    transition={
                      shouldReduceMotion
                        ? { duration: 0 }
                        : { duration: 0.16, ease: [0.22, 1, 0.36, 1] }
                    }
                    className="truncate"
                  >
                    {activePrompt}
                  </motion.span>
                </AnimatePresence>
              </span>
              <span className="shrink-0 text-[var(--brand-primary)]">
                <SendArrowIcon />
              </span>
            </button>
          )}
        </motion.div>
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[var(--text)]">
            {cardTitle}
          </h2>
          {isConnected ? (
            <Link
              to="/assignments"
              className="group inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 text-[13px] font-medium text-[var(--text)] transition-[background-color,border-color,color] duration-150 hover:bg-[var(--surface-muted)] motion-reduce:transition-none"
            >
              <span>Lihat Tugas</span>
              <ArrowUpRightIcon />
            </Link>
          ) : isAuthenticated ? (
            <button
              type="button"
              onClick={() =>
                document
                  .getElementById("scele-activation-card")
                  ?.scrollIntoView({
                    behavior: shouldReduceMotion ? "auto" : "smooth",
                    block: "center",
                  })
              }
              className="group inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 text-[13px] font-medium text-[var(--text)] transition-[background-color,border-color,color] duration-150 hover:bg-[var(--surface-muted)] motion-reduce:transition-none"
            >
              <span>Aktifkan SCELE</span>
              <ArrowUpRightIcon />
            </button>
          ) : (
            <Link
              to={data.href}
              className="group inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 text-[13px] font-medium text-[var(--text)] transition-[background-color,border-color,color] duration-150 hover:bg-[var(--surface-muted)] motion-reduce:transition-none"
            >
              <span>{data.ctaLabel}</span>
              <ArrowUpRightIcon />
            </Link>
          )}
        </div>
        <p className="mt-1.5 truncate text-[13px] text-[var(--text-muted)]">
          {cardStatusLine}
        </p>
      </div>
    </section>
  );
}
