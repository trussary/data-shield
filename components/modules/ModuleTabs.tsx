"use client";

import React from "react";

export interface ModuleTab<T extends string> {
  id: T;
  label: string;
  badge?: React.ReactNode;
}

interface ModuleTabsProps<T extends string> {
  tabs: ModuleTab<T>[];
  active: T;
  onChange: (tab: T) => void;
  ariaLabel: string;
  actions?: React.ReactNode;
}

/**
 * Thanh tab cấp trang cho các phân hệ có nhiều màn hình con.
 * Kiểu gạch chân, cuộn ngang được để không vỡ layout ở màn hẹp.
 */
export function ModuleTabs<T extends string>({
  tabs,
  active,
  onChange,
  ariaLabel,
  actions,
}: ModuleTabsProps<T>) {
  return (
    <div className="ds-panel flex flex-wrap items-center gap-2 px-2 py-1.5 sm:px-2.5">
      <div
        role="tablist"
        aria-label={ariaLabel}
        className="ds-scroll flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto"
      >
        {tabs.map((tab) => {
          const selected = tab.id === active;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onChange(tab.id)}
              className={`relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11.5px] font-semibold transition-colors cursor-pointer ${
                selected
                  ? "bg-[#EFF6FF] text-[#1D4ED8]"
                  : "text-[#5B6B84] hover:bg-[#F8FAFC] hover:text-[#0B1220]"
              }`}
            >
              {tab.label}
              {tab.badge !== undefined && (
                <span
                  className={`ds-num rounded-full px-1.5 text-[9.5px] font-bold tabular-nums ${
                    selected ? "bg-white text-[#1D4ED8]" : "bg-[#F1F5F9] text-[#64748B]"
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}
