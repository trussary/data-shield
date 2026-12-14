"use client";

import React from "react";

export interface ModuleTab<T extends string> {
  id: T;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  badge?: React.ReactNode;
  badgeTone?: "neutral" | "alert";
}

interface ModuleTabsProps<T extends string> {
  tabs: ModuleTab<T>[];
  active: T;
  onChange: (tab: T) => void;
  ariaLabel: string;
  actions?: React.ReactNode;
}

/**
 * Thanh tab gạch chân tích hợp vào khung đầu trang của ModuleWorkspaceShell.
 * Bám sát thanh điều hướng trên cùng (top-[58px]) khi cuộn, không tạo hộp nổi rời rạc.
 */
export function ModuleTabs<T extends string>({
  tabs,
  active,
  onChange,
  ariaLabel,
  actions,
}: ModuleTabsProps<T>) {
  return (
    <div className="sticky top-[58px] z-20 border-b border-[#E3E9F2] bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between gap-3 px-3 sm:px-6">
        <div
          role="tablist"
          aria-label={ariaLabel}
          className="no-scrollbar -mb-px flex min-w-0 flex-1 items-center gap-1 overflow-x-auto sm:gap-2"
        >
          {tabs.map((tab) => {
            const selected = tab.id === active;
            const Icon = tab.icon;
            const badgeTone = tab.badgeTone ?? "neutral";
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => onChange(tab.id)}
                className={`group relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap px-2.5 py-2.5 text-[12px] transition-colors cursor-pointer sm:px-3 sm:py-3 ${
                  selected
                    ? "font-semibold text-[#1D4ED8]"
                    : "font-medium text-[#5B6B84] hover:text-[#0B1220]"
                }`}
              >
                {Icon && (
                  <Icon
                    className={`h-3.5 w-3.5 shrink-0 transition-colors ${
                      selected
                        ? "text-[#2563EB]"
                        : "text-[#94A3B8] group-hover:text-[#475569]"
                    }`}
                  />
                )}
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span
                    className={`ds-num inline-flex items-center justify-center rounded-full px-1.5 py-[1px] text-[10px] font-bold tabular-nums leading-tight ${
                      badgeTone === "alert"
                        ? "border border-[#FECDD3] bg-[#FFF1F2] text-[#E11D48]"
                        : selected
                          ? "bg-[#EFF6FF] text-[#1D4ED8] ring-1 ring-inset ring-[#BFDBFE]"
                          : "bg-[#F1F5F9] text-[#64748B]"
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-x-1 bottom-0 h-[2px] rounded-t-full transition-all ${
                    selected
                      ? "bg-[#2563EB] opacity-100"
                      : "bg-[#CBD5E1] opacity-0 group-hover:opacity-60"
                  }`}
                />
              </button>
            );
          })}
        </div>

        {actions && (
          <div className="flex shrink-0 items-center gap-2 py-1.5">{actions}</div>
        )}
      </div>
    </div>
  );
}
