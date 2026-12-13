import React from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const VARIANT_STYLES: Record<ButtonVariant, string> = {
  primary:
    "bg-obsidian text-white border-obsidian hover:bg-[#23262C] active:bg-obsidian disabled:opacity-50",
  secondary:
    "bg-surface text-obsidian border-hairline hover:bg-canvas active:bg-[#ECECE8] disabled:opacity-50",
  ghost:
    "bg-transparent text-obsidian-muted border-transparent hover:bg-canvas hover:text-obsidian disabled:opacity-50",
  danger:
    "bg-crimson text-white border-crimson hover:bg-[#B91C1C] disabled:opacity-50",
};

const SIZE_STYLES: Record<ButtonSize, string> = {
  sm: "min-h-[32px] px-3 py-1.5 text-xs",
  md: "min-h-[38px] px-4 py-2 text-sm",
};

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-1.5 rounded-md border font-medium transition-colors cursor-pointer disabled:cursor-not-allowed ${VARIANT_STYLES[variant]} ${SIZE_STYLES[size]} ${className}`}
      {...props}
    />
  );
}
