import React from "react";

export type BadgeVariant = "crimson" | "amber" | "emerald" | "neutral" | "obsidian";

interface BadgeProps {
  variant?: BadgeVariant;
  children: React.ReactNode;
  className?: string;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  crimson: "bg-crimson-soft text-crimson border-crimson/25",
  amber: "bg-amber-soft text-amber border-amber/25",
  emerald: "bg-emerald-soft text-emerald border-emerald/25",
  neutral: "bg-canvas text-obsidian-muted border-hairline",
  obsidian: "bg-obsidian text-white border-obsidian",
};

export function Badge({ variant = "neutral", children, className = "" }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-tight whitespace-nowrap ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
