import type {
  CurriculumCourseStatus,
  EvaluatedCurriculumCourse,
} from "@ddp/shared";
import { cn } from "@/lib/utils";

export interface CurriculumCardProps {
  item: EvaluatedCurriculumCourse;
  currentSemester?: number;
  selected: boolean;
  highlightedRelation: "self" | "prereq" | "unlock" | null;
  dimmed: boolean;
  missingPrereqShortNames: string[];
  missingSoftPrereqShortNames?: string[];
  onSelect: (courseId: string) => void;
  onHoverChange: (courseId: string | null) => void;
  cardRef?: (el: HTMLElement | null) => void;
}

function formatNumericScore(score: number): string {
  return Number.isInteger(score)
    ? String(score)
    : score.toFixed(1).replace(/\.0$/, "");
}

function getGradeColorClass(letterGrade: string): string {
  if (letterGrade === "A" || letterGrade === "A-" || letterGrade === "B+" || letterGrade === "B") {
    return "text-[var(--success)]";
  }
  if (letterGrade === "D" || letterGrade === "E") {
    return "text-[var(--danger)]";
  }
  return "text-[var(--text)]";
}

function getStatusLine(
  item: EvaluatedCurriculumCourse,
  missingPrereqShortNames: string[],
  missingSoftPrereqShortNames: string[]
): { text: string; className: string } {
  const {
    course,
    status,
    missingMinCredits,
    missingMinSemester,
    isNextSemesterCompulsory,
    isDeferredCompulsory,
    isSodokBlockedSem6Plus,
    offeredTerm,
    blockedByTermParity,
    atRiskPrereqIds,
    failedPrereqIds,
  } = item;

  switch (status) {
    case "completed":
      return {
        text: `${course.code} · Selesai`,
        className: "text-[var(--success)]",
      };
    case "taking":
      return {
        text: `${course.code} · Sedang diambil`,
        className: "text-[var(--brand-primary)] font-medium",
      };
    case "sodok":
      return atRiskPrereqIds.length > 0
        ? {
            text: `${course.code} · Sodok (prasyarat D)`,
            className: "text-amber-600 dark:text-amber-400 font-medium",
          }
        : {
            text: `${course.code} · Bisa disodok`,
            className: "text-[var(--brand-secondary)] font-medium",
          };
    case "available":
      if (isNextSemesterCompulsory) {
        return {
          text: `${course.code} · ${isDeferredCompulsory ? "Ditunda (simulasi)" : "Wajib sem depan"}`,
          className: isDeferredCompulsory
            ? "text-amber-600 dark:text-amber-400 font-medium"
            : "text-[var(--text-muted)]",
        };
      }
      return {
        text: `${course.code} · Tersedia`,
        className: "text-[var(--text-muted)]",
      };
    case "locked": {
      if (isSodokBlockedSem6Plus) {
        return {
          text:
            missingMinCredits > 0 && course.minCredits
              ? `${course.code} · Tidak bisa disodok (Sem ${course.recommendedSemester}+, Min ${course.minCredits} SKS)`
              : `${course.code} · Tidak bisa disodok (Sem ${course.recommendedSemester}+)`,
          className: "text-[var(--text-muted)]",
        };
      }
      if (blockedByTermParity) {
        return {
          text: `${course.code} · Hanya ${offeredTerm === "odd" ? "Gasal" : "Genap"}`,
          className: "text-[var(--text-muted)]",
        };
      }
      if (failedPrereqIds.length > 0) {
        return {
          text: `${course.code} · Prasyarat D/E belum lulus`,
          className: "text-[var(--danger)] font-medium",
        };
      }
      if (
        missingPrereqShortNames.length > 0 &&
        missingSoftPrereqShortNames.length > 0
      ) {
        return {
          text: `${course.code} · Butuh ${missingPrereqShortNames[0]} + prasyarat lunak ${missingSoftPrereqShortNames[0]}`,
          className: "text-[var(--text-muted)]",
        };
      }
      if (missingPrereqShortNames.length > 0) {
        return {
          text: `${course.code} · Butuh ${missingPrereqShortNames.slice(0, 2).join(", ")}`,
          className: "text-[var(--text-muted)]",
        };
      }
      if (missingSoftPrereqShortNames.length > 0) {
        return {
          text: `${course.code} · Prasyarat lunak: ${missingSoftPrereqShortNames.slice(0, 2).join(", ")}`,
          className: "text-[var(--text-muted)]",
        };
      }
      if (missingMinCredits > 0 && missingMinSemester && course.minSemester && course.minCredits) {
        return {
          text: `${course.code} · Minimal ${course.minCredits} SKS · Minimal Sem ${course.minSemester}`,
          className: "text-[var(--text-muted)]",
        };
      }
      if (missingMinCredits > 0) {
        return {
          text: course.minCredits
            ? `${course.code} · Minimal ${course.minCredits} SKS`
            : `${course.code} · Butuh ${missingMinCredits} SKS`,
          className: "text-[var(--text-muted)]",
        };
      }
      if (missingMinSemester && course.minSemester) {
        return {
          text: `${course.code} · Minimal Sem ${course.minSemester}`,
          className: "text-[var(--text-muted)]",
        };
      }
      return {
        text: `${course.code} · Terkunci`,
        className: "text-[var(--text-muted)]",
      };
    }
  }
}

function StatusGlyph({
  status,
  isPlannedSodok,
}: {
  status: CurriculumCourseStatus;
  isPlannedSodok: boolean;
}) {
  if (status === "completed") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 16 16"
        fill="none"
        className="h-3.5 w-3.5 text-[var(--success)]"
      >
        <path
          d="M3.25 8.5L6.5 11.75L12.75 4.5"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (status === "taking") {
    return (
      <span
        aria-hidden="true"
        className="h-2 w-2 rounded-full bg-[var(--brand-primary)]"
      />
    );
  }

  if (isPlannedSodok) {
    return (
      <span
        aria-hidden="true"
        className="h-2.5 w-2.5 rounded-full border-2 border-[var(--brand-primary)] bg-[var(--brand-secondary)]"
      />
    );
  }

  if (status === "locked") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 16 16"
        fill="none"
        className="h-3.5 w-3.5 text-[var(--text-muted)]"
      >
        <rect
          x="3.75"
          y="7.25"
          width="8.5"
          height="6"
          rx="1.5"
          stroke="currentColor"
          strokeWidth="1.4"
        />
        <path
          d="M5.75 7.25V5.5C5.75 4.25736 6.75736 3.25 8 3.25C9.24264 3.25 10.25 4.25736 10.25 5.5V7.25"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <span
      aria-hidden="true"
      className="h-2 w-2 rounded-full bg-[var(--text-muted)]/55"
    />
  );
}

const STATUS_SURFACE_CLASSES: Record<CurriculumCourseStatus, string> = {
  completed:
    "border-[var(--border)] border-l-[var(--success)] bg-[var(--success)]/[0.04]",
  taking:
    "border-[var(--brand-primary)]/35 border-l-[var(--brand-primary)] bg-[var(--brand-aura)]/35",
  sodok:
    "border-[var(--brand-secondary)]/45 border-l-[var(--brand-secondary)] bg-[var(--surface)] hover:bg-[var(--brand-aura)]/25",
  available:
    "border-[var(--border)] border-l-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)]/35",
  locked:
    "border-[var(--border)]/70 border-l-[var(--border)] bg-[var(--surface-muted)]/45",
};

export function CurriculumCard({
  item,
  selected,
  highlightedRelation,
  dimmed,
  missingPrereqShortNames,
  missingSoftPrereqShortNames = [],
  onSelect,
  onHoverChange,
  cardRef,
}: CurriculumCardProps) {
  const { course, status, matchedAccountCourse, isPlannedSodok } = item;

  const statusLine = getStatusLine(
    item,
    missingPrereqShortNames,
    missingSoftPrereqShortNames
  );

  const hasLetterGrade = Boolean(matchedAccountCourse?.letterGrade);
  const hasNumericScore =
    matchedAccountCourse !== null &&
    matchedAccountCourse.numericScore !== null &&
    Number.isFinite(matchedAccountCourse.numericScore);

  const gradeText = hasLetterGrade
    ? hasNumericScore
      ? `${matchedAccountCourse!.letterGrade} · ${formatNumericScore(matchedAccountCourse!.numericScore!)}`
      : matchedAccountCourse!.letterGrade!
    : null;

  const relationCue =
    highlightedRelation === "prereq"
      ? { label: "Prasyarat", className: "text-[var(--brand-secondary)] font-medium" }
      : highlightedRelation === "unlock"
        ? { label: "Membuka", className: "text-[var(--success)] font-medium" }
        : isPlannedSodok
          ? { label: "Direncanakan", className: "text-[var(--brand-primary)] font-medium" }
          : null;

  const ringClass =
    highlightedRelation === "self"
      ? "ring-2 ring-[var(--brand-primary)]"
      : highlightedRelation === "prereq"
        ? "ring-2 ring-[var(--brand-secondary)]"
        : highlightedRelation === "unlock"
          ? "ring-2 ring-[var(--success)]"
          : selected
            ? "ring-2 ring-[var(--brand-primary)]"
            : null;

  return (
    <button
      ref={cardRef}
      type="button"
      data-course-id={course.id}
      data-status={status}
      aria-pressed={selected}
      onClick={() => onSelect(course.id)}
      onMouseEnter={() => onHoverChange(course.id)}
      onMouseLeave={() => onHoverChange(null)}
      onFocus={() => onHoverChange(course.id)}
      onBlur={() => onHoverChange(null)}
      className={cn(
        "w-full cursor-pointer text-left rounded-xl border border-l-[3px] px-3.5 py-3 transition-[background-color,border-color,opacity,box-shadow] duration-150 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)]",
        STATUS_SURFACE_CLASSES[status],
        ringClass,
        dimmed && "opacity-35"
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2">
          <span className="mt-[3px] flex h-3.5 w-3.5 shrink-0 items-center justify-center">
            <StatusGlyph status={status} isPlannedSodok={isPlannedSodok} />
          </span>
          <span className="text-[14px] font-semibold leading-snug text-[var(--text)]">
            {course.name}
          </span>
        </div>

        {gradeText ? (
          <span
            className={cn(
              "shrink-0 tabular-nums text-[13px] font-semibold",
              getGradeColorClass(matchedAccountCourse!.letterGrade!)
            )}
          >
            {gradeText}
          </span>
        ) : (
          <span className="shrink-0 tabular-nums text-[13px] font-medium text-[var(--text-muted)]">
            {course.credits} SKS
          </span>
        )}
      </div>

      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 pl-5 text-[13px]">
        <span className={statusLine.className}>{statusLine.text}</span>
        {relationCue ? (
          <span className={relationCue.className}>{relationCue.label}</span>
        ) : null}
      </div>
    </button>
  );
}
