import { useId } from "react";
import { cn } from "@/lib/utils";

interface SceleFlowMarkProps {
  className?: string;
  size?: number;
}

interface SceleFlowLogoProps {
  className?: string;
  markSize?: number;
  showWordmark?: boolean;
}

/**
 * Geometric Azure rounded-square mark containing two interlocking modular
 * S-flow ribbons and a 3x3 pixel-square spark node at the upper-right tip.
 */
export function SceleFlowMark({ className, size = 36 }: SceleFlowMarkProps) {
  const rawId = useId();
  const gradientId = `sceleflow-mark-grad-${rawId.replace(/:/g, "")}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={cn(
        "shrink-0 rounded-[10px] shadow-[0_6px_18px_rgba(37,99,235,0.26)]",
        className
      )}
    >
      <defs>
        <linearGradient
          id={gradientId}
          x1="0"
          y1="0"
          x2="36"
          y2="36"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
      </defs>

      <rect width="36" height="36" rx="10" fill={`url(#${gradientId})`} />
      <rect
        x="0.5"
        y="0.5"
        width="35"
        height="35"
        rx="9.5"
        stroke="rgba(255,255,255,0.18)"
      />

      {/* Upper modular S-flow ribbon */}
      <path
        d="M20.8 10.35H13.85A3.5 3.5 0 0 0 13.85 17.35H15.2"
        stroke="#FFFFFF"
        strokeWidth="3.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Lower interlocking S-flow ribbon */}
      <path
        d="M20.8 18.65H22.15A3.5 3.5 0 0 1 22.15 25.65H10.6"
        stroke="#FFFFFF"
        strokeWidth="3.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Crisp 3x3 pixel-square spark node at the upper-right flow tip */}
      <rect x="24.5" y="8.5" width="3" height="3" fill="#FFFFFF" />
    </svg>
  );
}

/**
 * SceleFlow brand lockup combining the geometric mark and tight-tracked wordmark.
 */
export function SceleFlowLogo({
  className,
  markSize = 36,
  showWordmark = true,
}: SceleFlowLogoProps) {
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-2.5", className)}>
      <SceleFlowMark size={markSize} />
      {showWordmark ? (
        <span className="text-[21px] font-bold tracking-[-0.03em] text-[var(--text)]">
          SceleFlow
        </span>
      ) : null}
    </span>
  );
}
