import type {
  CurriculumCategory,
  CurriculumCourseStatus,
  EvaluatedCurriculumCourse,
} from "@ddp/shared";
import { Link } from "@tanstack/react-router";
import { useEffect, useId, useState } from "react";
import { cn } from "@/lib/utils";

export interface CourseDetailPanelProps {
  variant?: "docked" | "floating";
  onClose?: () => void;
  item: EvaluatedCurriculumCourse | null;
  byId: Record<string, EvaluatedCurriculumCourse>;
  currentSemester?: number;
  targetSemester?: number;
  plannedItems: ReadonlyArray<EvaluatedCurriculumCourse>;
  plannedCredits: number;
  nextSemesterCompulsoryCredits?: number;
  totalNextSemesterCredits?: number;
  deferredCompulsoryIds?: ReadonlySet<string>;
  maxSks: number;
  currentIps: number | null;
  unlockedByPlanCount: number;
  isAuthenticated: boolean;
  isAddingToAccount: boolean;
  isBulkAdding: boolean;
  addError: string | null;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectCourse: (courseId: string) => void;
  onToggleManualComplete: (courseId: string) => void;
  onTogglePlanSodok: (courseId: string) => void;
  onToggleDeferCompulsory?: (courseId: string) => void;
  onClearPlan: () => void;
  onAddToAccount: (
    item: EvaluatedCurriculumCourse,
    asCurrentSemester: boolean
  ) => void;
  onBulkAddPlanToAccount: () => void;
}

const CATEGORY_LABELS: Record<CurriculumCategory, string> = {
  wajib_prodi: "Wajib Prodi",
  wajib_fasilkom: "Wajib Fasilkom",
  wajib_ui: "Wajib UI",
  pilihan: "Pilihan",
};

const STATUS_DETAILS: Record<
  CurriculumCourseStatus,
  { label: string; className: string }
> = {
  completed: {
    label: "Sudah lulus",
    className: "text-[var(--success)]",
  },
  taking: {
    label: "Sedang diambil",
    className: "text-[var(--brand-primary)]",
  },
  sodok: {
    label: "Bisa disodok",
    className: "text-[var(--brand-secondary)]",
  },
  available: {
    label: "Prasyarat aman",
    className: "text-[var(--text-muted)]",
  },
  locked: {
    label: "Masih terkunci",
    className: "text-[var(--text-muted)]",
  },
};

function formatScore(score: number): string {
  return Number.isInteger(score)
    ? String(score)
    : score.toFixed(1).replace(/\.0$/, "");
}

function CloseIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      className="h-4 w-4"
    >
      <path
        d="M5 5L15 15M15 5L5 15"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ArrowRightIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      className="h-3.5 w-3.5 shrink-0"
    >
      <path
        d="M3.5 8H12.5M9 4.5L12.5 8L9 11.5"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface SwitchRowProps {
  label: string;
  checked: boolean;
  disabled?: boolean;
  accent?: "primary" | "success";
  onToggle: () => void;
}

function SwitchRow({
  label,
  checked,
  disabled = false,
  accent = "primary",
  onToggle,
}: SwitchRowProps) {
  const trackActiveClass =
    accent === "success"
      ? "border-[var(--success)] bg-[var(--success)]"
      : "border-[var(--brand-primary)] bg-[var(--brand-primary)]";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={onToggle}
      className={cn(
        "flex w-full items-center justify-between gap-3 rounded-lg py-1.5 text-left transition-opacity duration-150 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)]",
        disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"
      )}
    >
      <span className="text-[13px] font-medium text-[var(--text)]">
        {label}
      </span>
      <span
        aria-hidden="true"
        className={cn(
          "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-[background-color,border-color] duration-150 motion-reduce:transition-none",
          checked
            ? trackActiveClass
            : "border-[var(--border)] bg-[var(--surface-muted)]"
        )}
      >
        <span
          className={cn(
            "inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform duration-150 motion-reduce:transition-none",
            checked ? "translate-x-[17px]" : "translate-x-[2px]"
          )}
        />
      </span>
    </button>
  );
}

interface PanelBodyProps {
  item: EvaluatedCurriculumCourse | null;
  byId: Record<string, EvaluatedCurriculumCourse>;
  targetSem: number;
  plannedItems: ReadonlyArray<EvaluatedCurriculumCourse>;
  plannedCredits: number;
  nextCompulsoryCredits: number;
  totalNextCredits: number;
  deferredCompulsoryIds?: ReadonlySet<string>;
  maxSks: number;
  currentIps: number | null;
  unlockedByPlanCount: number;
  isAuthenticated: boolean;
  isAddingToAccount: boolean;
  isBulkAdding: boolean;
  addError: string | null;
  asCurrentSemester: boolean;
  setAsCurrentSemester: (value: boolean) => void;
  titleId?: string;
  onClose?: () => void;
  closeAriaLabel?: string;
  onSelectCourse: (courseId: string) => void;
  onToggleManualComplete: (courseId: string) => void;
  onTogglePlanSodok: (courseId: string) => void;
  onToggleDeferCompulsory?: (courseId: string) => void;
  onClearPlan: () => void;
  onAddToAccount: (
    item: EvaluatedCurriculumCourse,
    asCurrentSemester: boolean
  ) => void;
  onBulkAddPlanToAccount: () => void;
}

function PanelBody({
  item,
  byId,
  targetSem,
  plannedItems,
  plannedCredits,
  nextCompulsoryCredits,
  totalNextCredits,
  deferredCompulsoryIds,
  maxSks,
  currentIps,
  unlockedByPlanCount,
  isAuthenticated,
  isAddingToAccount,
  isBulkAdding,
  addError,
  asCurrentSemester,
  setAsCurrentSemester,
  titleId,
  onClose,
  closeAriaLabel = "Tutup panel detail mata kuliah",
  onSelectCourse,
  onToggleManualComplete,
  onTogglePlanSodok,
  onToggleDeferCompulsory,
  onClearPlan,
  onAddToAccount,
  onBulkAddPlanToAccount,
}: PanelBodyProps) {
  const isOverLimit = maxSks > 0 && totalNextCredits > maxSks;
  const planPercentage =
    maxSks > 0 ? Math.min(100, Math.round((totalNextCredits / maxSks) * 100)) : 0;

  if (!item) {
    return (
      <div className="divide-y divide-[var(--border)]/70">
        <div className="px-5 py-6">
          <p className="text-[14px] font-medium text-[var(--text)]">
            Pilih mata kuliah
          </p>
          <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-muted)]">
            Klik salah satu kartu mata kuliah di sebelah kiri untuk melihat
            prasyarat, koneksi akun, dan simulasi rencana sodok.
          </p>
        </div>

        <SodokPlanSection
          targetSem={targetSem}
          plannedItems={plannedItems}
          plannedCredits={plannedCredits}
          nextCompulsoryCredits={nextCompulsoryCredits}
          totalNextCredits={totalNextCredits}
          maxSks={maxSks}
          currentIps={currentIps}
          unlockedByPlanCount={unlockedByPlanCount}
          isOverLimit={isOverLimit}
          planPercentage={planPercentage}
          isAuthenticated={isAuthenticated}
          isBulkAdding={isBulkAdding}
          onSelectCourse={onSelectCourse}
          onTogglePlanSodok={onTogglePlanSodok}
          onClearPlan={onClearPlan}
          onBulkAddPlanToAccount={onBulkAddPlanToAccount}
        />
      </div>
    );
  }

  const {
    course,
    status,
    matchedAccountCourse,
    isManuallyCompleted,
    isPlannedSodok,
    isNextSemesterCompulsory,
    isSodokBlockedSem6Plus,
    offeredTerm,
    blockedByTermParity,
    metPrereqIds,
    takingPrereqIds,
    metSoftPrereqIds,
    takingSoftPrereqIds,
    atRiskPrereqIds,
    failedPrereqIds,
    hasTakingPrereq,
    missingMinCredits,
    missingMinSemester,
    unlocksIds,
  } = item;

  const isDeferredCompulsory =
    item.isDeferredCompulsory || Boolean(deferredCompulsoryIds?.has(course.id));

  const offeredTermLabel =
    offeredTerm === "odd"
      ? "Hanya Gasal"
      : offeredTerm === "even"
        ? "Hanya Genap"
        : "Gasal & Genap";

  const statusDetail =
    status === "sodok"
      ? {
          label: hasTakingPrereq
            ? `Bisa disodok di IRS Sem ${targetSem} (menunggu lulus prasyarat sem ini)`
            : `Bisa disodok di IRS Sem ${targetSem}`,
          className: "text-[var(--brand-secondary)]",
        }
      : status === "available" && isNextSemesterCompulsory
        ? isDeferredCompulsory
          ? {
              label: `Ditunda dari rencana Sem ${targetSem} (simulasi)`,
              className: "text-amber-600 dark:text-amber-400",
            }
          : {
              label: `Wajib Sem ${targetSem} (bukan sodok)`,
              className: "text-[var(--text-muted)]",
            }
        : status === "locked" && isSodokBlockedSem6Plus
          ? {
              label: `Khusus Sem ${course.recommendedSemester}+ (tidak bisa disodok)`,
              className: "text-[var(--text-muted)]",
            }
          : status === "locked" && blockedByTermParity
            ? {
                label: `Tidak ditawarkan di Sem ${targetSem} (khusus ${offeredTerm === "odd" ? "Gasal" : "Genap"})`,
                className: "text-[var(--text-muted)]",
              }
            : STATUS_DETAILS[status];

  const atRiskNames = atRiskPrereqIds
    .map((id) => byId[id]?.course.name ?? id.toUpperCase())
    .join(", ");
  const atRiskGrades = atRiskPrereqIds
    .map((id) => byId[id]?.matchedAccountCourse?.letterGrade?.trim() || "D/E")
    .join(", ");
  const failedNames = failedPrereqIds
    .map((id) => byId[id]?.course.name ?? id.toUpperCase())
    .join(", ");

  const softPrereqs = course.softPrerequisites ?? [];
  const metSet = new Set(metPrereqIds);
  const takingSet = new Set(takingPrereqIds);
  const atRiskSet = new Set(atRiskPrereqIds);
  const failedSet = new Set(failedPrereqIds);
  const metSoftSet = new Set(metSoftPrereqIds);
  const takingSoftSet = new Set(takingSoftPrereqIds);
  const canPlanSodok = status === "sodok";

  return (
    <div className="divide-y divide-[var(--border)]/70">
      {/* Course Header */}
      <section className="px-5 py-4">
        <div className="flex items-start justify-between gap-3">
          <p className="tabular-nums text-[13px] text-[var(--text-muted)]">
            {course.code} · {course.credits} SKS · Sem{" "}
            {course.recommendedSemester} · {CATEGORY_LABELS[course.category]} ·{" "}
            Ditawarkan: {offeredTermLabel}
          </p>
          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              aria-label={closeAriaLabel}
              title="Tutup"
              className="-mr-1.5 -mt-1.5 inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-[var(--text-muted)] transition-[background-color,color] duration-150 hover:bg-[var(--surface-muted)] hover:text-[var(--text)] motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)]"
            >
              <CloseIcon />
            </button>
          ) : null}
        </div>

        <h2
          id={titleId}
          className="mt-1.5 text-[20px] font-semibold leading-snug tracking-[-0.02em] text-[var(--text)]"
        >
          {course.name}
        </h2>

        <p className="mt-2 text-[14px] leading-relaxed text-[var(--text-muted)]">
          {course.description}
        </p>

        {course.category === "pilihan" && course.electiveGroup ? (
          <p className="mt-1.5 text-[13px] text-[var(--text-muted)]">
            Kelompok: {course.electiveGroup}
          </p>
        ) : null}

        <p className={cn("mt-2.5 text-[13px] font-medium", statusDetail.className)}>
          {statusDetail.label}
        </p>

        {status === "sodok" && atRiskPrereqIds.length > 0 ? (
          <div
            role="status"
            className="mt-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-[13px] font-medium leading-snug text-amber-700 dark:text-amber-300"
          >
            Nilai sementara {atRiskNames} masih {atRiskGrades} (butuh minimal C
            untuk lulus prasyarat).
          </div>
        ) : null}

        {status === "locked" && failedPrereqIds.length > 0 ? (
          <div
            role="alert"
            className="mt-2.5 rounded-xl border border-[var(--danger)]/35 bg-[var(--danger)]/10 px-3 py-2 text-[13px] font-medium leading-snug text-[var(--danger)]"
          >
            Perlu mengulang {failedNames} (nilai D/E, minimal lulus C).
          </div>
        ) : null}
      </section>

      {/* Koneksi Akun SceleFlow */}
      <section
        aria-label="Koneksi Akun SceleFlow"
        className="space-y-3 px-5 py-4"
      >
        <h3 className="text-[14px] font-semibold text-[var(--text)]">
          Koneksi Akun SceleFlow
        </h3>

        {matchedAccountCourse ? (
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[14px] font-medium text-[var(--text)]">
                  {matchedAccountCourse.name}
                </p>
                <p className="tabular-nums mt-0.5 text-[13px] text-[var(--text-muted)]">
                  Semester {matchedAccountCourse.semester} ·{" "}
                  {matchedAccountCourse.isCurrentSemester
                    ? "Semester ini"
                    : "Lulus / Arsip"}
                </p>
              </div>

              {matchedAccountCourse.letterGrade ||
              matchedAccountCourse.numericScore !== null ? (
                <div className="tabular-nums shrink-0 text-right">
                  {matchedAccountCourse.letterGrade ? (
                    <p className="text-[14px] font-semibold text-[var(--text)]">
                      {matchedAccountCourse.letterGrade}
                    </p>
                  ) : null}
                  {matchedAccountCourse.numericScore !== null ? (
                    <p className="text-[13px] text-[var(--text-muted)]">
                      Skor {formatScore(matchedAccountCourse.numericScore)}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>

            <Link
              to="/gpa"
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--brand-primary)] transition-opacity duration-150 hover:opacity-80 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)]"
            >
              <span>Buka di Nilai &amp; IPK</span>
              <ArrowRightIcon />
            </Link>
          </div>
        ) : isAuthenticated ? (
          <div className="space-y-3">
            <div
              role="group"
              aria-label="Mode penambahan ke akun"
              className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-1"
            >
              <button
                type="button"
                aria-pressed={asCurrentSemester}
                onClick={() => setAsCurrentSemester(true)}
                className={cn(
                  "cursor-pointer rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-[background-color,color,box-shadow] duration-150 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--brand-primary)]",
                  asCurrentSemester
                    ? "bg-[var(--surface)] font-semibold text-[var(--text)] shadow-xs"
                    : "text-[var(--text-muted)] hover:text-[var(--text)]"
                )}
              >
                Semester ini
              </button>
              <button
                type="button"
                aria-pressed={!asCurrentSemester}
                onClick={() => setAsCurrentSemester(false)}
                className={cn(
                  "cursor-pointer rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-[background-color,color,box-shadow] duration-150 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--brand-primary)]",
                  !asCurrentSemester
                    ? "bg-[var(--surface)] font-semibold text-[var(--text)] shadow-xs"
                    : "text-[var(--text-muted)] hover:text-[var(--text)]"
                )}
              >
                Lulus / Arsip
              </button>
            </div>

            <button
              type="button"
              disabled={isAddingToAccount}
              onClick={() => onAddToAccount(item, asCurrentSemester)}
              className="inline-flex min-h-[40px] w-full cursor-pointer items-center justify-center rounded-xl bg-[#2563EB] px-4 py-2 text-[14px] font-semibold text-white transition-[background-color,opacity] duration-150 hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)]"
            >
              {isAddingToAccount
                ? "Menyimpan ke Nilai & IPK..."
                : "Tambah ke Nilai & IPK"}
            </button>

            {addError ? (
              <p
                role="alert"
                className="text-[13px] font-medium text-[var(--danger)]"
              >
                {addError}
              </p>
            ) : null}
          </div>
        ) : (
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--brand-primary)] transition-opacity duration-150 hover:opacity-80 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)]"
          >
            <span>Masuk akun UI untuk sinkron otomatis</span>
            <ArrowRightIcon />
          </Link>
        )}
      </section>

      {/* Simulasi & Rencana */}
      <section aria-label="Simulasi dan Rencana" className="space-y-2 px-5 py-4">
        <h3 className="text-[14px] font-semibold text-[var(--text)]">
          Simulasi &amp; Rencana
        </h3>

        <div className="space-y-1">
          <SwitchRow
            label={`Rencanakan sodok di Sem ${targetSem}`}
            checked={isPlannedSodok}
            disabled={!canPlanSodok}
            accent="primary"
            onToggle={() => onTogglePlanSodok(course.id)}
          />
          {isNextSemesterCompulsory &&
          status === "available" &&
          onToggleDeferCompulsory ? (
            <SwitchRow
              label={`Tunda dari rencana Sem ${targetSem} (simulasi)`}
              checked={isDeferredCompulsory}
              accent="primary"
              onToggle={() => onToggleDeferCompulsory(course.id)}
            />
          ) : null}
          <SwitchRow
            label="Tandai sudah lulus (lokal)"
            checked={isManuallyCompleted}
            disabled={matchedAccountCourse !== null}
            accent="success"
            onToggle={() => onToggleManualComplete(course.id)}
          />
        </div>
      </section>

      {/* Prasyarat & Kelanjutan */}
      <section
        aria-label="Prasyarat dan Kelanjutan"
        className="space-y-4 px-5 py-4"
      >
        <div className="space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h3 className="text-[13px] font-semibold text-[var(--text)]">
              Prasyarat
            </h3>
            {course.minCredits || course.minSemester ? (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 tabular-nums text-[13px] font-medium">
                {course.minCredits ? (
                  <span
                    className={cn(
                      missingMinCredits > 0
                        ? "text-[var(--danger)]"
                        : "text-[var(--success)]"
                    )}
                  >
                    Minimal {course.minCredits} SKS
                    {missingMinCredits > 0
                      ? ` (Kurang ${missingMinCredits})`
                      : " (Terpenuhi)"}
                  </span>
                ) : null}
                {course.minSemester ? (
                  <span
                    className={cn(
                      missingMinSemester
                        ? "text-[var(--danger)]"
                        : "text-[var(--success)]"
                    )}
                  >
                    Minimal Sem {course.minSemester}
                    {missingMinSemester ? " (Belum)" : " (Terpenuhi)"}
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>

          {isSodokBlockedSem6Plus ? (
            <p className="text-[13px] text-[var(--text-muted)]">
              Mata kuliah semester 6 ke atas tidak dapat disodok lebih awal.
            </p>
          ) : null}

          {course.prerequisites.length === 0 && softPrereqs.length === 0 ? (
            <p className="text-[13px] text-[var(--text-muted)]">
              Tidak ada prasyarat mata kuliah.
            </p>
          ) : null}

          {course.prerequisites.length > 0 ? (
            <div className="flex flex-col">
              {course.prerequisites.map((prereqId) => {
                const prereqItem = byId[prereqId];
                const prereqName = prereqItem
                  ? prereqItem.course.name
                  : prereqId.toUpperCase();
                const isMet = metSet.has(prereqId);
                const isTaking = takingSet.has(prereqId);
                const isAtRisk = atRiskSet.has(prereqId);
                const isFailed = failedSet.has(prereqId);
                const prereqGrade =
                  prereqItem?.matchedAccountCourse?.letterGrade?.trim() ?? null;

                const prereqStatusText = isMet
                  ? "Terpenuhi"
                  : isAtRisk
                    ? `Diambil (${prereqGrade ?? "D/E"})`
                    : isTaking
                      ? "Diambil"
                      : isFailed
                        ? `Nilai ${prereqGrade ?? "D/E"} (< C)`
                        : "Belum";

                const prereqStatusClass = isMet
                  ? "text-[var(--success)]"
                  : isAtRisk
                    ? "text-amber-600 dark:text-amber-400"
                    : isTaking
                      ? "text-[var(--brand-primary)]"
                      : isFailed
                        ? "text-[var(--danger)]"
                        : "text-[var(--text-muted)]";

                return (
                  <button
                    key={prereqId}
                    type="button"
                    onClick={() => onSelectCourse(prereqId)}
                    className="-mx-2.5 flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left transition-[background-color] duration-150 hover:bg-[var(--surface-muted)]/60 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--brand-primary)]"
                  >
                    <span className="text-[13px] font-medium text-[var(--text)]">
                      {prereqName}
                    </span>
                    <span
                      className={cn(
                        "shrink-0 text-[13px] font-medium",
                        prereqStatusClass
                      )}
                    >
                      {prereqStatusText}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}

          {softPrereqs.length > 0 ? (
            <div
              className={cn(
                "space-y-1",
                course.prerequisites.length > 0 &&
                  "mt-2 border-t border-dashed border-[var(--border)]/80 pt-2.5"
              )}
            >
              <div className="flex items-center gap-2">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 20 6"
                  className="h-1.5 w-5 shrink-0"
                >
                  <line
                    x1="0"
                    y1="3"
                    x2="20"
                    y2="3"
                    stroke="var(--text-muted)"
                    strokeWidth="1.75"
                    strokeDasharray="4 3"
                  />
                </svg>
                <span className="text-[13px] font-medium text-[var(--text-muted)]">
                  Prasyarat lunak (cukup pernah ambil)
                </span>
              </div>
              <div className="flex flex-col">
                {softPrereqs.map((softId) => {
                  const softItem = byId[softId];
                  const softName = softItem
                    ? softItem.course.name
                    : softId.toUpperCase();
                  const isMet = metSoftSet.has(softId);
                  const isTaking = takingSoftSet.has(softId);

                  const softStatusText = isMet
                    ? "Terpenuhi"
                    : isTaking
                      ? "Diambil"
                      : "Belum";

                  const softStatusClass = isMet
                    ? "text-[var(--success)]"
                    : isTaking
                      ? "text-[var(--brand-primary)]"
                      : "text-[var(--text-muted)]";

                  return (
                    <button
                      key={softId}
                      type="button"
                      onClick={() => onSelectCourse(softId)}
                      className="-mx-2.5 flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left transition-[background-color] duration-150 hover:bg-[var(--surface-muted)]/60 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--brand-primary)]"
                    >
                      <span className="text-[13px] font-medium text-[var(--text)]">
                        {softName}
                      </span>
                      <span
                        className={cn(
                          "shrink-0 text-[13px] font-medium",
                          softStatusClass
                        )}
                      >
                        {softStatusText}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <h3 className="text-[13px] font-semibold text-[var(--text)]">
            Membuka mata kuliah
          </h3>

          {unlocksIds.length === 0 ? (
            <p className="text-[13px] text-[var(--text-muted)]">
              Mata kuliah akhir pada jalur prasyarat ini.
            </p>
          ) : (
            <div className="flex flex-col">
              {unlocksIds.map((unlockId) => {
                const unlockItem = byId[unlockId];
                const unlockName = unlockItem
                  ? unlockItem.course.name
                  : unlockId.toUpperCase();
                const unlockStatusLabel = unlockItem
                  ? unlockItem.status === "completed"
                    ? "Terpenuhi"
                    : unlockItem.status === "taking"
                      ? "Diambil"
                      : `Sem ${unlockItem.course.recommendedSemester}`
                  : "";
                const unlockStatusClass =
                  unlockItem?.status === "completed"
                    ? "text-[var(--success)]"
                    : unlockItem?.status === "taking"
                      ? "text-[var(--brand-primary)]"
                      : "text-[var(--text-muted)]";

                return (
                  <button
                    key={unlockId}
                    type="button"
                    onClick={() => onSelectCourse(unlockId)}
                    className="-mx-2.5 flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left transition-[background-color] duration-150 hover:bg-[var(--surface-muted)]/60 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--brand-primary)]"
                  >
                    <span className="text-[13px] font-medium text-[var(--text)]">
                      {unlockName}
                    </span>
                    {unlockStatusLabel ? (
                      <span
                        className={cn(
                          "tabular-nums shrink-0 text-[13px] font-medium",
                          unlockStatusClass
                        )}
                      >
                        {unlockStatusLabel}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Rencana IRS Semester Target */}
      <SodokPlanSection
        targetSem={targetSem}
        plannedItems={plannedItems}
        plannedCredits={plannedCredits}
        nextCompulsoryCredits={nextCompulsoryCredits}
        totalNextCredits={totalNextCredits}
        maxSks={maxSks}
        currentIps={currentIps}
        unlockedByPlanCount={unlockedByPlanCount}
        isOverLimit={isOverLimit}
        planPercentage={planPercentage}
        isAuthenticated={isAuthenticated}
        isBulkAdding={isBulkAdding}
        onSelectCourse={onSelectCourse}
        onTogglePlanSodok={onTogglePlanSodok}
        onClearPlan={onClearPlan}
        onBulkAddPlanToAccount={onBulkAddPlanToAccount}
      />
    </div>
  );
}

interface SodokPlanSectionProps {
  targetSem: number;
  plannedItems: ReadonlyArray<EvaluatedCurriculumCourse>;
  plannedCredits: number;
  nextCompulsoryCredits: number;
  totalNextCredits: number;
  maxSks: number;
  currentIps: number | null;
  unlockedByPlanCount: number;
  isOverLimit: boolean;
  planPercentage: number;
  isAuthenticated: boolean;
  isBulkAdding: boolean;
  onSelectCourse: (courseId: string) => void;
  onTogglePlanSodok: (courseId: string) => void;
  onClearPlan: () => void;
  onBulkAddPlanToAccount: () => void;
}

function SodokPlanSection({
  targetSem,
  plannedItems,
  plannedCredits,
  nextCompulsoryCredits,
  totalNextCredits,
  maxSks,
  currentIps,
  unlockedByPlanCount,
  isOverLimit,
  planPercentage,
  isAuthenticated,
  isBulkAdding,
  onSelectCourse,
  onTogglePlanSodok,
  onClearPlan,
  onBulkAddPlanToAccount,
}: SodokPlanSectionProps) {
  return (
    <section
      aria-label={`Rencana IRS Sem ${targetSem}`}
      className="space-y-3 bg-[var(--surface-muted)]/20 px-5 py-4"
    >
      <div className="space-y-0.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[14px] font-semibold text-[var(--text)]">
            Rencana IRS Sem {targetSem}
          </h3>
          <span
            className={cn(
              "tabular-nums text-[13px] font-semibold",
              isOverLimit ? "text-[var(--danger)]" : "text-[var(--text)]"
            )}
          >
            {totalNextCredits} / {maxSks} SKS
          </span>
        </div>
        <p className="tabular-nums text-[12px] text-[var(--text-muted)]">
          Wajib {nextCompulsoryCredits} SKS + Sodok {plannedCredits} SKS
        </p>
      </div>

      <div
        aria-hidden="true"
        className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]"
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width,background-color] duration-150 motion-reduce:transition-none",
            isOverLimit ? "bg-[var(--danger)]" : "bg-[var(--brand-primary)]"
          )}
          style={{ width: `${planPercentage}%` }}
        />
      </div>

      {isOverLimit ? (
        <p className="tabular-nums text-[13px] font-medium text-[var(--danger)]">
          Melebihi jatah {maxSks} SKS
          {currentIps !== null ? ` (IPS ${currentIps.toFixed(2)})` : ""}. Butuh
          IPS &gt;= 3.50 (24 SKS) atau tunda matkul wajib Sem {targetSem}.
        </p>
      ) : null}

      {plannedItems.length > 0 ? (
        <div className="space-y-3">
          <ul className="divide-y divide-[var(--border)]/60">
            {plannedItems.map((planned) => (
              <li
                key={planned.course.id}
                className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0"
              >
                <button
                  type="button"
                  onClick={() => onSelectCourse(planned.course.id)}
                  className="min-w-0 flex-1 cursor-pointer text-left text-[13px] font-medium text-[var(--text)] transition-colors duration-150 hover:text-[var(--brand-primary)] motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--brand-primary)]"
                >
                  {planned.course.name}
                </button>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="tabular-nums text-[13px] text-[var(--text-muted)]">
                    {planned.course.credits} SKS
                  </span>
                  <button
                    type="button"
                    onClick={() => onTogglePlanSodok(planned.course.id)}
                    aria-label={`Hapus ${planned.course.name} dari rencana sodok`}
                    className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[var(--text-muted)] transition-[background-color,color] duration-150 hover:bg-[var(--surface-muted)] hover:text-[var(--text)] motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--brand-primary)]"
                  >
                    <span aria-hidden="true" className="text-[14px] leading-none">
                      ×
                    </span>
                  </button>
                </div>
              </li>
            ))}
          </ul>

          {unlockedByPlanCount > 0 ? (
            <p className="tabular-nums text-[13px] font-medium text-[var(--success)]">
              Membuka {unlockedByPlanCount} matkul lanjutan
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={onClearPlan}
              className="cursor-pointer text-[13px] font-medium text-[var(--text-muted)] transition-colors duration-150 hover:text-[var(--text)] motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)]"
            >
              Bersihkan
            </button>

            {isAuthenticated ? (
              <button
                type="button"
                disabled={isBulkAdding}
                onClick={onBulkAddPlanToAccount}
                className="inline-flex cursor-pointer items-center justify-center rounded-xl bg-[#2563EB] px-3.5 py-2 text-[13px] font-semibold text-white transition-[background-color,opacity] duration-150 hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)]"
              >
                {isBulkAdding
                  ? "Menyimpan..."
                  : "Simpan semua ke Nilai & IPK"}
              </button>
            ) : null}
          </div>
        </div>
      ) : (
        <p className="text-[13px] leading-relaxed text-[var(--text-muted)]">
          Pilih Rencanakan sodok di Sem {targetSem} pada matkul yang tersedia
          untuk simulasi SKS.
        </p>
      )}
    </section>
  );
}

export function CourseDetailPanel({
  variant = "docked",
  onClose,
  item,
  byId,
  currentSemester,
  targetSemester,
  plannedItems,
  plannedCredits,
  nextSemesterCompulsoryCredits,
  totalNextSemesterCredits,
  deferredCompulsoryIds,
  maxSks,
  currentIps,
  unlockedByPlanCount,
  isAuthenticated,
  isAddingToAccount,
  isBulkAdding,
  addError,
  mobileOpen,
  onCloseMobile,
  onSelectCourse,
  onToggleManualComplete,
  onTogglePlanSodok,
  onToggleDeferCompulsory,
  onClearPlan,
  onAddToAccount,
  onBulkAddPlanToAccount,
}: CourseDetailPanelProps) {
  const targetSem = targetSemester ?? Math.min(8, (currentSemester ?? 1) + 1);
  const nextCompulsoryCredits = nextSemesterCompulsoryCredits ?? 0;
  const totalNextCredits =
    totalNextSemesterCredits ?? nextCompulsoryCredits + plannedCredits;
  const baseId = useId();
  const desktopTitleId = `${baseId}-desktop-title`;
  const mobileTitleId = `${baseId}-mobile-title`;
  const [asCurrentSemester, setAsCurrentSemester] = useState(true);

  useEffect(() => {
    setAsCurrentSemester(true);
  }, [item?.course.id]);

  useEffect(() => {
    if (variant === "floating") {
      if (!item) return;
      const handleClose = () => {
        if (onClose) {
          onClose();
        } else {
          onCloseMobile();
        }
      };

      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === "Escape") {
          event.preventDefault();
          handleClose();
        }
      };

      window.addEventListener("keydown", handleKeyDown);
      return () => {
        window.removeEventListener("keydown", handleKeyDown);
      };
    }

    if (!mobileOpen || !item) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseMobile();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [variant, mobileOpen, item, onClose, onCloseMobile]);

  if (variant === "floating" && !item) {
    return null;
  }

  const sharedProps = {
    item,
    byId,
    targetSem,
    plannedItems,
    plannedCredits,
    nextCompulsoryCredits,
    totalNextCredits,
    deferredCompulsoryIds,
    maxSks,
    currentIps,
    unlockedByPlanCount,
    isAuthenticated,
    isAddingToAccount,
    isBulkAdding,
    addError,
    asCurrentSemester,
    setAsCurrentSemester,
    onSelectCourse,
    onToggleManualComplete,
    onTogglePlanSodok,
    onToggleDeferCompulsory,
    onClearPlan,
    onAddToAccount,
    onBulkAddPlanToAccount,
  };

  if (variant === "floating" && item) {
    const handleFloatingClose = () => {
      if (onClose) {
        onClose();
      } else {
        onCloseMobile();
      }
    };

    return (
      <>
        {/* Desktop Non-Blocking Floating Graph Inspector */}
        <aside
          aria-label="Inspektor mata kuliah"
          className="card-studio hidden border border-[var(--border)] lg:absolute lg:top-4 lg:right-4 lg:bottom-4 lg:z-20 lg:flex lg:w-[348px] lg:flex-col lg:overflow-y-auto"
        >
          <PanelBody
            {...sharedProps}
            titleId={desktopTitleId}
            onClose={handleFloatingClose}
            closeAriaLabel="Tutup panel matkul"
          />
        </aside>

        {/* Mobile Bottom Sheet Drawer */}
        {mobileOpen ? (
          <div className="fixed inset-0 z-50 flex items-end lg:hidden">
            <button
              type="button"
              tabIndex={-1}
              aria-label="Tutup panel matkul"
              onClick={handleFloatingClose}
              className="fixed inset-0 cursor-default bg-slate-950/45"
            />

            <aside
              role="dialog"
              aria-modal="true"
              aria-labelledby={mobileTitleId}
              className="relative z-10 flex max-h-[88dvh] w-full flex-col overflow-y-auto rounded-t-[24px] border-t border-[var(--border)] bg-[var(--surface)] shadow-2xl"
            >
              <PanelBody
                {...sharedProps}
                titleId={mobileTitleId}
                onClose={handleFloatingClose}
                closeAriaLabel="Tutup panel matkul"
              />
            </aside>
          </div>
        ) : null}
      </>
    );
  }

  return (
    <>
      {/* Desktop Docked Workbench */}
      <aside
        aria-label="Inspektor mata kuliah"
        className="card-studio sticky top-5 hidden overflow-hidden lg:flex lg:flex-col"
      >
        <PanelBody {...sharedProps} titleId={desktopTitleId} />
      </aside>

      {/* Mobile Bottom Sheet Drawer */}
      {mobileOpen && item ? (
        <div className="fixed inset-0 z-50 flex items-end lg:hidden">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Tutup panel detail mata kuliah"
            onClick={onCloseMobile}
            className="fixed inset-0 cursor-default bg-slate-950/45"
          />

          <aside
            role="dialog"
            aria-modal="true"
            aria-labelledby={mobileTitleId}
            className="relative z-10 flex max-h-[88dvh] w-full flex-col overflow-y-auto rounded-t-[24px] border-t border-[var(--border)] bg-[var(--surface)] shadow-2xl"
          >
            <PanelBody
              {...sharedProps}
              titleId={mobileTitleId}
              onClose={onCloseMobile}
              closeAriaLabel="Tutup panel detail mata kuliah"
            />
          </aside>
        </div>
      ) : null}
    </>
  );
}
