"use client";

import React from "react";
import { COMPANY_PRESETS } from "@/lib/presets";
import { ComplianceEvaluation, DossierState } from "@/lib/types";
import { NAV_GROUPS, MODULE_META } from "@/components/navigation";
import type { PlatformModuleId } from "@/components/modules/OverviewModule";
import { Switch } from "@/components/ui/switch";
import { ArrowUpRight, Building2, ChevronsUpDown, Lock, ShieldCheck, X } from "lucide-react";

interface AppSidebarProps {
  state: DossierState;
  evaluation: ComplianceEvaluation;
  activeModule: PlatformModuleId;
  consentRecordCount: number;
  dsarOpenCount: number;
  openExpertCount: number;
  simulatePaywall: boolean;
  onTogglePaywall: (checked: boolean) => void;
  onSelectModule: (module: PlatformModuleId) => void;
  onSelectPreset: (presetId: string) => void;
  onClose?: () => void;
}

type ChipTone = "emerald" | "amber" | "rose" | "blue" | "neutral";

const CHIP_TONES: Record<ChipTone, string> = {
  emerald: "bg-[#ECFDF5] text-[#047857] ring-1 ring-inset ring-[#A7F3D0]",
  amber: "bg-[#FFFBEB] text-[#B45309] ring-1 ring-inset ring-[#FDE68A]",
  rose: "bg-[#FFF1F2] text-[#BE123C] ring-1 ring-inset ring-[#FECDD3]",
  blue: "bg-[#EFF6FF] text-[#1D4ED8] ring-1 ring-inset ring-[#BFDBFE]",
  neutral: "bg-[#F1F5F9] text-[#475569] ring-1 ring-inset ring-[#E2E8F0]",
};

export function AppSidebar({
  state,
  evaluation,
  activeModule,
  consentRecordCount,
  dsarOpenCount,
  openExpertCount,
  simulatePaywall,
  onTogglePaywall,
  onSelectModule,
  onSelectPreset,
  onClose,
}: AppSidebarProps) {
  const presetFieldId = React.useId();
  const scoreTone: ChipTone =
    evaluation.score >= 85 ? "emerald" : evaluation.score >= 60 ? "blue" : "rose";
  const deadlineTone =
    evaluation.isOverdue || evaluation.daysRemaining <= 15
      ? "text-[#BE123C] font-semibold"
      : "text-[#64748B]";
  const deadlineLabel = evaluation.isOverdue
    ? `Quá hạn ${Math.abs(evaluation.daysRemaining)} ngày`
    : `Còn ${evaluation.daysRemaining} ngày`;

  const badges: Partial<Record<PlatformModuleId, { text: string; tone: ChipTone }>> = {
    dpia: { text: `${evaluation.score}`, tone: scoreTone },
    contract:
      evaluation.crossBorderVendors.length > 0
        ? { text: `${evaluation.crossBorderVendors.length}`, tone: "blue" }
        : undefined,
    consent:
      consentRecordCount > 0 ? { text: `${consentRecordCount}`, tone: "neutral" } : undefined,
    dsar: dsarOpenCount > 0 ? { text: `${dsarOpenCount}`, tone: "amber" } : undefined,
    pii: undefined,
    marketplace:
      openExpertCount > 0 ? { text: `${openExpertCount}`, tone: "amber" } : undefined,
  };

  return (
    <div className="flex h-full flex-col bg-white text-[#0F172A]">
      {/* Brand header — aligned with the 58px top bar */}
      <div className="flex h-[58px] shrink-0 items-center justify-between gap-2 border-b border-[#EEF2F7] px-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] text-white shadow-[0_6px_14px_-6px_rgba(37,99,235,0.65)]">
            <ShieldCheck className="h-[17px] w-[17px]" />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="text-[14px] font-bold tracking-tight text-[#0B1220]">
                DataShield
              </span>
              <span className="rounded-md bg-[#EFF6FF] px-1.5 py-[1px] text-[9.5px] font-bold tracking-wide text-[#1D4ED8]">
                VN
              </span>
            </div>
            <div className="text-[10px] font-medium text-[#64748B]">
              Tuân thủ Luật 91/2025
            </div>
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng menu"
            className="rounded-lg p-1.5 text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A] lg:hidden cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Active workspace / preset switcher */}
      <div className="px-3 pt-3">
        <div className="rounded-xl border border-[#E6ECF5] bg-[#F8FAFC] p-2.5">
          <div className="flex items-start gap-2">
            <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white text-[#2563EB] ring-1 ring-[#E2E8F0]">
              <Building2 className="h-3.5 w-3.5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[12px] font-semibold leading-snug text-[#0F172A]">
                {state.company.companyName || "Chưa đặt tên doanh nghiệp"}
              </div>
              <div className="mt-0.5 flex items-center gap-1 text-[10.5px] text-[#64748B]">
                <span className="ds-num shrink-0">MST {state.company.taxCode || "—"}</span>
                <span aria-hidden="true">·</span>
                <span className="truncate">
                  {state.company.industry?.split(",")[0] || "Chưa rõ lĩnh vực"}
                </span>
              </div>
            </div>
          </div>

          <label className="sr-only" htmlFor={presetFieldId}>
            Đổi kịch bản doanh nghiệp mẫu
          </label>
          <div className="relative mt-2">
            <select
              id={presetFieldId}
              value={state.presetId}
              onChange={(e) => onSelectPreset(e.target.value)}
              className="w-full appearance-none cursor-pointer rounded-lg border border-[#DCE4F0] bg-white py-1.5 pl-2.5 pr-7 text-[11px] font-medium text-[#334155] shadow-[0_1px_2px_rgba(15,23,42,0.03)] outline-none transition-all hover:border-[#94A3B8] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
            >
              {COMPANY_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.badge}
                </option>
              ))}
            </select>
            <ChevronsUpDown
              aria-hidden="true"
              className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]"
            />
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav
        aria-label="Các phân hệ tuân thủ"
        className="ds-scroll mt-3 min-h-0 flex-1 overflow-y-auto px-3 pb-3"
      >
        {NAV_GROUPS.map((group) => (
          <div key={group.id} className="mb-3.5 last:mb-0">
            <div className="mb-1 px-2.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-[#94A3B8]">
              {group.label}
            </div>
            <ul className="space-y-0.5">
              {group.items.map((id) => {
                const meta = MODULE_META[id];
                const Icon = meta.icon;
                const isActive = activeModule === id;
                const badge = badges[id];
                return (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => onSelectModule(id)}
                      aria-current={isActive ? "page" : undefined}
                      title={meta.hint}
                      className={`group relative flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left transition-all cursor-pointer ${
                        isActive
                          ? "bg-[#EFF6FF] text-[#1D4ED8] font-semibold ring-1 ring-inset ring-[#DBEAFE]"
                          : "text-[#475569] font-medium hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                      }`}
                    >
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-r-full bg-[#2563EB]"
                        />
                      )}
                      <Icon
                        className={`h-4 w-4 shrink-0 transition-colors ${
                          isActive
                            ? "text-[#2563EB]"
                            : "text-[#94A3B8] group-hover:text-[#475569]"
                        }`}
                      />
                      <span className="min-w-0 flex-1 truncate text-[12.5px] leading-tight">
                        {meta.label}
                      </span>
                      {badge && (
                        <span
                          className={`ds-num rounded-full px-1.5 py-[1px] text-[10px] font-semibold leading-tight ${CHIP_TONES[badge.tone]}`}
                        >
                          {badge.text}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Footer: compliance snapshot + paywall simulation */}
      <div className="shrink-0 space-y-2.5 border-t border-[#EEF2F7] bg-[#FAFBFD] px-3 py-3">
        <button
          type="button"
          onClick={() => onSelectModule("dpia")}
          className="group w-full rounded-xl border border-[#E6ECF5] bg-white p-2.5 text-left shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all hover:border-[#BFDBFE] hover:shadow-[0_4px_12px_-6px_rgba(37,99,235,0.28)] cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10.5px] font-semibold text-[#475569]">
              Mức hoàn thiện
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="ds-num text-[12px] font-bold text-[#0F172A]">
                {evaluation.score}
                <span className="font-medium text-[#94A3B8]">/100</span>
              </span>
              <ArrowUpRight className="h-3 w-3 text-[#94A3B8] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#2563EB]" />
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#EEF2F7]">
            <div
              className={`h-full rounded-full transition-[width] duration-500 ${
                evaluation.score >= 85
                  ? "bg-[#10B981]"
                  : evaluation.score >= 60
                  ? "bg-[#2563EB]"
                  : "bg-[#E11D48]"
              }`}
              style={{ width: `${Math.max(4, evaluation.score)}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between gap-2 text-[10.5px]">
            <span
              className={
                evaluation.missingFields.length === 0
                  ? "font-medium text-[#047857]"
                  : "text-[#64748B]"
              }
            >
              {evaluation.missingFields.length === 0
                ? "Đủ điều kiện nộp A05"
                : `Còn ${evaluation.missingFields.length} mục thiếu`}
            </span>
            <span className={`ds-num shrink-0 ${deadlineTone}`}>{deadlineLabel}</span>
          </div>
        </button>

        <div className="flex items-center justify-between gap-2 px-1">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#64748B]">
            <Lock className="h-3.5 w-3.5 text-[#94A3B8]" />
            Mô phỏng paywall
          </span>
          <Switch
            id={`${presetFieldId}-paywall`}
            label="Bật chế độ Paywall"
            checked={simulatePaywall}
            activeColorClass="bg-[#E11D48]"
            onCheckedChange={onTogglePaywall}
          />
        </div>
      </div>
    </div>
  );
}
