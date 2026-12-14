"use client";

import React from "react";
import { MODULE_META, getNavGroupForModule } from "@/components/navigation";
import type { PlatformModuleId } from "@/components/modules/OverviewModule";
import { ModuleTabs, type ModuleTab } from "@/components/modules/ModuleTabs";

export interface ModuleMetricItem {
  label: string;
  value: string;
  meta: string;
  alert?: boolean;
  ok?: boolean;
}

interface ModuleWorkspaceShellProps<T extends string> {
  moduleId: PlatformModuleId;
  statusBadges?: React.ReactNode;
  headerActions?: React.ReactNode;
  tabs?: ModuleTab<T>[];
  activeTab?: T;
  onTabChange?: (tab: T) => void;
  tabAriaLabel?: string;
  tabActions?: React.ReactNode;
  banner?: React.ReactNode;
  metrics?: ModuleMetricItem[];
  children: React.ReactNode;
}

const GROUP_STYLES = {
  filing: {
    pill: "border-[#DBEAFE] bg-[#EFF6FF] text-[#1D4ED8]",
    dot: "bg-[#2563EB]",
    iconBox: "border-[#DBEAFE] bg-[#EFF6FF] text-[#2563EB]",
  },
  ops: {
    pill: "border-[#CCFBF1] bg-[#F0FDFA] text-[#0F766E]",
    dot: "bg-[#0D9488]",
    iconBox: "border-[#CCFBF1] bg-[#F0FDFA] text-[#0F766E]",
  },
} as const;

export function ModuleMetricStrip({ items }: { items: ModuleMetricItem[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {items.map((item) => {
        const accentColor = item.alert
          ? "bg-[#E11D48]"
          : item.ok
            ? "bg-[#059669]"
            : "bg-[#CBD5E1]";
        return (
          <div
            key={item.label}
            className="ds-panel relative overflow-hidden px-3.5 py-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-[11px] font-medium text-[#64748B]">
                {item.label}
              </div>
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${accentColor}`}
              />
            </div>
            <div
              className={`ds-num mt-1.5 text-[18px] font-semibold leading-none ${
                item.alert ? "text-[#E11D48]" : "text-[#0B1220]"
              }`}
            >
              {item.value}
            </div>
            <div className="mt-1.5 truncate text-[11px] text-[#5B6B84]">
              {item.meta}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Khung giao diện thống nhất cho toàn bộ các màn hình thuộc nhóm
 * "Hồ sơ & pháp lý" và "Vận hành dữ liệu".
 *
 * Cấu trúc 3 tầng liền mạch:
 * 1. Header trắng toàn chiều rộng (nhãn nhóm, tiêu đề, mô tả, chip trạng thái)
 * 2. Thanh tab gạch chân dính sát top bar (sticky top-[58px]) không tách hộp rời
 * 3. Vùng làm việc chuẩn max-w-[1440px] (cảnh báo, thanh KPI tóm tắt, nội dung)
 */
export function ModuleWorkspaceShell<T extends string>({
  moduleId,
  statusBadges,
  headerActions,
  tabs,
  activeTab,
  onTabChange,
  tabAriaLabel,
  tabActions,
  banner,
  metrics,
  children,
}: ModuleWorkspaceShellProps<T>) {
  const meta = MODULE_META[moduleId];
  const group = getNavGroupForModule(moduleId);
  const groupTheme =
    group?.id === "ops" ? GROUP_STYLES.ops : GROUP_STYLES.filing;
  const hasTabs = Boolean(tabs && tabs.length > 0 && activeTab !== undefined && onTabChange);

  return (
    <>
      <section
        className={`bg-white ${hasTabs ? "border-b border-[#EEF2F7]" : "border-b border-[#E3E9F2]"}`}
      >
        <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-start justify-between gap-3 px-3 py-4 sm:px-6 sm:py-5">
          <div className="flex min-w-0 items-start gap-3">
            <div
              className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${groupTheme.iconBox}`}
            >
              <meta.icon className="h-[18px] w-[18px]" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                {group && (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-[1px] text-[10px] font-semibold tracking-wide ${groupTheme.pill}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`h-1.5 w-1.5 rounded-full ${groupTheme.dot}`}
                    />
                    {group.label}
                  </span>
                )}
                <span className="ds-eyebrow">{meta.eyebrow}</span>
              </div>
              <h1 className="ds-display mt-1 text-[19px] leading-tight sm:text-[21px]">
                {meta.title}
              </h1>
              <p className="mt-1 max-w-[82ch] text-[12px] leading-relaxed text-[#5B6B84]">
                {meta.description}
              </p>
            </div>
          </div>

          {(statusBadges || headerActions) && (
            <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
              {statusBadges}
              {headerActions}
            </div>
          )}
        </div>
      </section>

      {hasTabs && tabs && activeTab !== undefined && onTabChange && (
        <ModuleTabs
          tabs={tabs}
          active={activeTab}
          onChange={onTabChange}
          ariaLabel={tabAriaLabel ?? `Các màn hình ${meta.label}`}
          actions={tabActions}
        />
      )}

      <div className="mx-auto w-full max-w-[1440px] space-y-4 px-3 py-4 sm:px-6 sm:py-5">
        {banner}
        {metrics && metrics.length > 0 && <ModuleMetricStrip items={metrics} />}
        {children}
      </div>
    </>
  );
}
