import React from "react";

export type BadgeTone = "slate" | "crimson" | "emerald" | "steel" | "amber" | "navy";

const TONE_CLASSES: Record<BadgeTone, string> = {
  slate: "bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]",
  crimson: "bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3]",
  emerald: "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]",
  steel: "bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]",
  amber: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]",
  navy: "bg-[#0B1220] text-white border-[#0B1220]",
};

const DOT_CLASSES: Record<BadgeTone, string> = {
  slate: "bg-[#94A3B8]",
  crimson: "bg-[#E11D48]",
  emerald: "bg-[#059669]",
  steel: "bg-[#2563EB]",
  amber: "bg-[#D97706]",
  navy: "bg-white",
};

export function Badge({
  tone = "slate",
  className = "",
  children,
  dot = false,
}: {
  tone?: BadgeTone;
  className?: string;
  children: React.ReactNode;
  dot?: boolean;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-medium leading-tight border ${TONE_CLASSES[tone]} ${className}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${DOT_CLASSES[tone]}`} aria-hidden="true" />}
      {children}
    </span>
  );
}
