import React from "react";

interface BrandMarkProps {
  compact?: boolean;
  className?: string;
}

export function BrandMark({ compact = false, className = "" }: BrandMarkProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg
        width="28"
        height="28"
        viewBox="0 0 28 28"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="28" height="28" rx="7" fill="#111827" />
        <circle cx="14" cy="14" r="4.5" stroke="#ffffff" strokeWidth="1.5" />
        <ellipse
          cx="14"
          cy="14"
          rx="10"
          ry="4"
          transform="rotate(-28 14 14)"
          stroke="#ffffff"
          strokeOpacity="0.45"
          strokeWidth="1.35"
        />
        <circle cx="21.5" cy="9.8" r="2" fill="#0066cc" />
      </svg>
      {!compact && (
        <span className="text-[16px] font-medium tracking-[-0.01em] text-[#111827] whitespace-nowrap leading-none">
          Antariksh OS
        </span>
      )}
    </span>
  );
}

