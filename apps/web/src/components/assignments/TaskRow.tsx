import { Link } from "@tanstack/react-router";
import { useId } from "react";
import { cn } from "@/lib/utils";

export interface TaskRowProps {
  id: string;
  title: string;
  courseLabel: string;
  courseFullName: string;
  showCourseLabel: boolean;
  category: string;
  source: "manual" | "lms" | string;
  status: "todo" | "in_progress" | "done";
  dueText: string;
  isUrgent: boolean;
  urgencyLabel: string | null;
  isGradebook: boolean;
  isPractice: boolean;
  isUnreleased: boolean;
  scoreValue: string | null;
  scoreMax: string | null;
  scorePct: number | null;
  statusBadgeText: string | null;
  isStatusPending: boolean;
  isDeletePending: boolean;
  headingLevel?: "h2" | "h3";
  onScoreClick?: () => void;
  onToggleDone: () => void;
  onStatusChange: (next: "todo" | "in_progress" | "done") => void;
  onDelete: () => void;
}

function CheckIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      className="h-3 w-3"
    >
      <path
        d="M3.5 8.5L6.5 11.5L12.5 4.5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      className="h-4 w-4"
    >
      <path
        d="M4.5 5.5H15.5M8 5.5V4C8 3.44772 8.44772 3 9 3H11C11.5523 3 12 3.44772 12 4V5.5M6.5 5.5L7.1 15.1C7.13428 15.6051 7.5539 16 8.06019 16H11.9398C12.4461 16 12.8657 15.6051 12.9 15.1L13.5 5.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function TaskRow({
  title,
  courseLabel,
  courseFullName,
  showCourseLabel,
  category,
  source,
  status,
  dueText,
  isUrgent,
  urgencyLabel,
  isGradebook,
  isPractice,
  isUnreleased,
  scoreValue,
  scoreMax,
  scorePct,
  statusBadgeText,
  isStatusPending,
  isDeletePending,
  headingLevel = "h2",
  onScoreClick,
  onToggleDone,
  onStatusChange,
  onDelete,
}: TaskRowProps) {
  const selectId = useId();
  const TitleTag = headingLevel;
  const isDone = status === "done";
  const isMutedTitle = isDone && scoreValue === null && !isGradebook;
  const isAwaitingBadge =
    statusBadgeText === "Menunggu nilai" ||
    statusBadgeText === "Dikumpulkan" ||
    Boolean(statusBadgeText?.startsWith("Dikumpulkan"));
  const showInputNilai =
    scoreValue === null && Boolean(onScoreClick) && !isGradebook;

  return (
    <article
      className={cn(
        "flex flex-col gap-2.5 px-4 py-3.5 transition-colors duration-150 hover:bg-[var(--surface-muted)]/35 motion-reduce:transition-none sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5",
        isUrgent && "bg-[var(--danger)]/[0.035]"
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        {isGradebook || isUnreleased ? (
          <span
            aria-hidden="true"
            className="inline-flex h-10 w-10 -ml-1.5 -mt-2 shrink-0 items-center justify-center sm:h-8 sm:w-8 sm:-mt-1.5"
          >
            {isGradebook && (isDone || scoreValue !== null) ? (
              <span className="flex h-5 w-5 items-center justify-center rounded-full border border-[var(--success)]/35 bg-[var(--success)]/12 text-[var(--success)]">
                <CheckIcon />
              </span>
            ) : (
              <span className="h-2.5 w-2.5 rounded-full bg-[var(--text-muted)]/40" />
            )}
          </span>
        ) : (
          <button
            type="button"
            disabled={isStatusPending}
            onClick={onToggleDone}
            aria-pressed={isDone}
            aria-label={
              isDone
                ? `Tandai belum selesai: ${title}`
                : `Tandai selesai: ${title}`
            }
            className="group inline-flex h-10 w-10 -ml-1.5 -mt-2 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none sm:h-8 sm:w-8 sm:-mt-1.5"
          >
            <span
              className={cn(
                "flex h-5 w-5 items-center justify-center rounded-full transition-colors duration-150 motion-reduce:transition-none",
                status === "done"
                  ? "border border-[var(--success)] bg-[var(--success)] text-white dark:text-[#0B0F17]"
                  : status === "in_progress"
                    ? "border-2 border-[var(--brand-primary)] bg-[var(--brand-aura)]"
                    : isUrgent
                      ? "border-2 border-[var(--danger)]/75 bg-transparent group-hover:border-[var(--danger)]"
                      : "border-[1.75px] border-[var(--border)] bg-transparent group-hover:border-[var(--brand-primary)]"
              )}
            >
              {status === "done" ? (
                <CheckIcon />
              ) : status === "in_progress" ? (
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-[var(--brand-primary)]"
                />
              ) : null}
            </span>
          </button>
        )}

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <TitleTag
              className={cn(
                "min-w-0 break-words text-[14px] font-semibold leading-snug tracking-[-0.01em] text-[var(--text)]",
                isMutedTitle && "line-through text-[var(--text-muted)]"
              )}
            >
              {title}
            </TitleTag>

            {source !== "lms" ? (
              <span className="inline-flex items-center rounded-md border border-[var(--border)] bg-[var(--surface-muted)]/70 px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-muted)]">
                Manual
              </span>
            ) : null}

            {isPractice ? (
              <span className="inline-flex items-center rounded-md border border-dashed border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-muted)]">
                Latihan
              </span>
            ) : null}

            {urgencyLabel ? (
              <span className="tabular-nums inline-flex items-center rounded-md border border-[var(--danger)]/30 bg-[var(--danger)]/10 px-1.5 py-0.5 text-[11px] font-semibold text-[var(--danger)]">
                {urgencyLabel}
              </span>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12.5px] text-[var(--text-muted)]">
            {category ? (
              <span className="inline-flex items-center rounded-md border border-[var(--border)]/80 bg-[var(--surface-muted)]/55 px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-muted)]">
                {category}
              </span>
            ) : null}

            {showCourseLabel && courseLabel ? (
              <span
                title={courseFullName}
                className="max-w-[220px] truncate font-medium text-[var(--text)]/85 sm:max-w-[260px]"
              >
                {courseLabel}
              </span>
            ) : null}

            {showCourseLabel && courseLabel && dueText ? (
              <span aria-hidden="true" className="text-[var(--text-muted)]/70">
                ·
              </span>
            ) : null}

            {dueText ? (
              <span
                className={cn(
                  "tabular-nums",
                  isUrgent && "font-medium text-[var(--danger)]"
                )}
              >
                {dueText}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 sm:shrink-0 sm:gap-3">
        <div
          className={cn(
            "min-w-[82px] text-right tabular-nums",
            scoreValue === null &&
            !statusBadgeText &&
            !showInputNilai &&
            "hidden sm:block"
          )}
        >
          {scoreValue !== null ? (
            onScoreClick ? (
              <button
                type="button"
                onClick={onScoreClick}
                title="Lihat di Nilai & IPK"
                className="inline-flex cursor-pointer items-baseline justify-end gap-0.5 underline-offset-2 hover:underline"
              >
                <span
                  className={cn(
                    "text-[14px] font-bold tracking-[-0.01em]",
                    (scorePct ?? 100) >= 80
                      ? "text-[var(--success)]"
                      : (scorePct ?? 100) >= 60
                        ? "text-[var(--text)]"
                        : "text-[var(--danger)]"
                  )}
                >
                  {scoreValue}
                </span>
                <span className="text-[12px] font-medium text-[var(--text-muted)]">
                  /{scoreMax ?? "100"}
                </span>
              </button>
            ) : (
              <span className="inline-flex items-baseline justify-end gap-0.5">
                <span
                  className={cn(
                    "text-[14px] font-bold tracking-[-0.01em]",
                    (scorePct ?? 100) >= 80
                      ? "text-[var(--success)]"
                      : (scorePct ?? 100) >= 60
                        ? "text-[var(--text)]"
                        : "text-[var(--danger)]"
                  )}
                >
                  {scoreValue}
                </span>
                <span className="text-[12px] font-medium text-[var(--text-muted)]">
                  /{scoreMax ?? "100"}
                </span>
              </span>
            )
          ) : (
            <div className="flex flex-col items-end gap-1">
              {statusBadgeText ? (
                <span
                  className={cn(
                    "text-[12px] font-medium",
                    isAwaitingBadge
                      ? "text-[var(--brand-tertiary)]"
                      : "text-[var(--text-muted)]"
                  )}
                >
                  {statusBadgeText}
                </span>
              ) : null}

              {showInputNilai ? (
                <button
                  type="button"
                  onClick={onScoreClick}
                  title="Input nilai di Nilai & IPK"
                  className="inline-flex min-h-[28px] cursor-pointer items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-muted)]/60 px-2.5 py-1 text-[11.5px] font-medium text-[var(--brand-primary)] transition-colors duration-150 hover:border-[var(--brand-primary)]/50 hover:bg-[var(--surface-muted)] motion-reduce:transition-none"
                >
                  Input nilai
                </button>
              ) : null}
            </div>
          )}
        </div>

        {isGradebook ? (
          <Link
            to="/gpa"
            className="inline-flex min-h-[36px] items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-[12px] font-medium text-[var(--text)] transition-colors duration-150 hover:bg-[var(--surface-muted)] motion-reduce:transition-none sm:h-8"
          >
            Lihat di /gpa
          </Link>
        ) : (
          <>
            <select
              id={selectId}
              aria-label={`Status ${title}`}
              value={status}
              disabled={isStatusPending}
              onChange={(event) =>
                onStatusChange(
                  event.target.value as "todo" | "in_progress" | "done"
                )
              }
              className="min-h-[36px] cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 text-[12px] font-medium text-[var(--text)] transition-colors duration-150 hover:border-[var(--text-muted)]/60 focus:border-[var(--brand-primary)] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none sm:h-8"
            >
              <option value="todo">Belum</option>
              <option value="in_progress">Dikerjakan</option>
              <option value="done">Selesai</option>
            </select>

            <button
              type="button"
              disabled={isDeletePending}
              onClick={onDelete}
              aria-label={`Hapus tugas ${title}`}
              title={`Hapus tugas ${title}`}
              className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors duration-150 hover:bg-[var(--danger)]/10 hover:text-[var(--danger)] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none sm:h-8 sm:w-8"
            >
              <TrashIcon />
            </button>
          </>
        )}
      </div>
    </article>
  );
}
