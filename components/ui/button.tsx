"use client";

import React from "react";

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "crimson" | "emerald";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-[#2563EB] text-white hover:bg-[#1D4ED8] border border-[#2563EB] shadow-[0_1px_2px_rgba(11,18,32,0.12)] active:bg-[#1E40AF]",
  secondary:
    "bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#DBEAFE] border border-[#C7DCFE]",
  outline:
    "bg-white text-[#334155] hover:bg-[#F8FAFC] hover:text-[#0F172A] hover:border-[#B8C5D6] border border-[#D8E0EA] shadow-[0_1px_1px_rgba(11,18,32,0.04)]",
  ghost:
    "bg-transparent text-[#475569] hover:bg-[#EEF3F9] hover:text-[#0F172A] border border-transparent",
  crimson:
    "bg-[#E11D48] text-white hover:bg-[#BE123C] border border-[#E11D48] shadow-[0_1px_2px_rgba(11,18,32,0.12)]",
  emerald:
    "bg-[#059669] text-white hover:bg-[#047857] border border-[#059669] shadow-[0_1px_2px_rgba(11,18,32,0.12)]",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-[12px] gap-1.5 rounded-[9px]",
  md: "h-9 px-3.5 text-[12.5px] gap-2 rounded-[10px]",
  lg: "h-11 px-5 text-[13.5px] gap-2 rounded-xl",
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
      className={`inline-flex items-center justify-center font-semibold whitespace-nowrap transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    />
  );
}
