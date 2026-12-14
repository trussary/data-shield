"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  Inbox,
  Pencil,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { SCENARIO_LIST } from "@/features/dsar/lib/scenarios";
import { DsarProvider, useDsarStore } from "@/features/dsar/lib/dsar-store";
import type { DsarTicket, ScenarioId } from "@/features/dsar/lib/types";
import { A05AuditDialog } from "./A05AuditDialog";
import { BrandCustomizerDialog } from "./BrandCustomizerDialog";
import { ComplianceHubTab } from "./ComplianceHubTab";
import { CustomerPortalView } from "./CustomerPortalView";
import { DeletionCertificateDialog } from "./DeletionCertificateDialog";
import { DpoComplianceTab } from "./DpoComplianceTab";
import { DpoDeskView } from "./DpoDeskView";
import { EmbedKitDialog } from "./EmbedKitDialog";
import { TicketChecklistDialog } from "./TicketChecklistDialog";
import { VietQrModal, type PricingTierId } from "./VietQrModal";

type ActiveTab = "workspace" | "hub" | "dpo";
type MobileView = "portal" | "desk";

const SCENARIO_PILL_LABELS: Record<ScenarioId, string> = {
  dental: "Nha khoa",
  fintech: "Fintech",
  edtech: "EdTech",
};

interface DsarWorkspaceInnerProps {
  standaloneMode?: "portal" | "desk" | null;
  embedded?: boolean;
  activeTab?: ActiveTab;
  onTabChange?: (tab: ActiveTab) => void;
}

function DsarWorkspaceInner({
  standaloneMode = null,
  embedded = false,
  activeTab: controlledTab,
  onTabChange,
}: DsarWorkspaceInnerProps) {
  const { scenarioId, brand, tickets, syncStatus, setScenarioId } =
    useDsarStore();

  const [internalTab, setInternalTab] = useState<ActiveTab>("workspace");
  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = (tab: ActiveTab) => {
    setInternalTab(tab);
    onTabChange?.(tab);
  };
  const [mobileView, setMobileView] = useState<MobileView>("portal");
  const [brandModalOpen, setBrandModalOpen] = useState(false);
  const [embedKitOpen, setEmbedKitOpen] = useState(false);
  const [a05AuditOpen, setA05AuditOpen] = useState(false);
  const [activeTicketId, setActiveTicketId] = useState<string | null>(null);
  const [certificateTicketId, setCertificateTicketId] = useState<string | null>(
    null
  );
  const [vietQrTier, setVietQrTier] = useState<PricingTierId | null>(null);

  const activeTicket = useMemo(
    () => tickets.find((t) => t.id === activeTicketId) ?? null,
    [tickets, activeTicketId]
  );

  const certificateTicket = useMemo(
    () => tickets.find((t) => t.id === certificateTicketId) ?? null,
    [tickets, certificateTicketId]
  );

  const pendingCount = useMemo(
    () => tickets.filter((t) => t.status !== "completed").length,
    [tickets]
  );

  const hasLiveArrival = useMemo(
    () => tickets.some((t) => t.isLiveArrival),
    [tickets]
  );

  const handleOpenCertificate = (ticket: DsarTicket) => {
    setCertificateTicketId(ticket.id);
  };

  return (
    <div
      className={
        embedded
          ? "flex flex-col text-[#0F172A]"
          : "min-h-dvh flex flex-col bg-[#F8FAFC] text-[#0F172A]"
      }
    >
      {!embedded && (
        <>
      {/* Single-Row Airy Light Header (no stacked bars) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#E6EAF0]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          {/* Left: Brand + 2 Primary Tabs */}
          <div className="flex items-center gap-4 min-w-0">
            <div className="flex items-center gap-2 shrink-0">
              <span className="w-7 h-7 rounded-lg bg-sky-50 border border-sky-200 text-[#0284C7] flex items-center justify-center">
                <ShieldCheck className="w-4 h-4" />
              </span>
              <span className="text-sm font-bold tracking-tight text-[#0F172A]">
                DSAR 48h
              </span>
            </div>

            {!standaloneMode && (
              <nav
                aria-label="Điều hướng chính"
                className="flex items-center gap-1 bg-[#F1F5F9] p-0.5 rounded-lg"
              >
                <button
                  type="button"
                  onClick={() => setActiveTab("workspace")}
                  className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                    activeTab === "workspace"
                      ? "bg-white text-[#0F172A] shadow-xs"
                      : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  <span>SLA Desk</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("hub")}
                  className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                    activeTab === "hub"
                      ? "bg-white text-[#0F172A] shadow-xs"
                      : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  <span>Kết nối &amp; Hồ sơ</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("dpo")}
                  className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                    activeTab === "dpo"
                      ? "bg-white text-[#0F172A] shadow-xs"
                      : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  <span>DPO &amp; Giá</span>
                </button>
              </nav>
            )}
          </div>

          {/* Center: Compact 1-Word Scenario Switcher (Desktop) */}
          <div
            aria-label="Chọn ngành mẫu"
            className="hidden md:flex items-center gap-1 bg-[#F1F5F9] p-0.5 rounded-lg"
          >
            {SCENARIO_LIST.map((item) => {
              const active = item.id === scenarioId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setScenarioId(item.id)}
                  title={item.fullTitle}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer ${
                    active
                      ? "bg-white text-[#0284C7] font-semibold shadow-xs"
                      : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  {SCENARIO_PILL_LABELS[item.id]}
                </button>
              );
            })}
          </div>

          {/* Right: 5s Brand Pill + Live Dot */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setBrandModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E6EAF0] bg-white hover:bg-[#F8FAFC] hover:border-[#CBD5E1] text-xs font-medium text-[#334155] max-w-[155px] sm:max-w-[210px] transition-colors cursor-pointer"
              title="Đổi tên doanh nghiệp trong 5 giây"
            >
              <span className="truncate">{brand.brandName}</span>
              <Pencil className="w-3 h-3 text-[#94A3B8] shrink-0" />
            </button>

            <span
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50/80 text-[11px] font-medium text-[#059669]"
              title="Đồng bộ trực tiếp giữa Cổng Khách Hàng và Bàn DPO"
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  syncStatus === "syncing"
                    ? "bg-amber-500 animate-pulse"
                    : "bg-[#059669]"
                }`}
              />
              Live
            </span>
          </div>
        </div>
      </header>

      {/* Mobile-only compact scenario pills (scroll-free) */}
      <div className="md:hidden px-4 pt-3 flex items-center justify-center">
        <div className="inline-flex items-center gap-1 bg-[#F1F5F9] p-0.5 rounded-lg">
          {SCENARIO_LIST.map((item) => {
            const active = item.id === scenarioId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setScenarioId(item.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer ${
                  active
                    ? "bg-white text-[#0284C7] font-semibold shadow-xs"
                    : "text-[#64748B]"
                }`}
              >
                {SCENARIO_PILL_LABELS[item.id]}
              </button>
            );
          })}
        </div>
      </div>
        </>
      )}

      {embedded && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div
            aria-label="Chọn ngành mẫu"
            className="flex items-center gap-1 rounded-lg bg-[#F1F5F9] p-0.5"
          >
            {SCENARIO_LIST.map((item) => {
              const active = item.id === scenarioId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setScenarioId(item.id)}
                  title={item.fullTitle}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-all cursor-pointer ${
                    active
                      ? "bg-white font-semibold text-[#0284C7] shadow-xs"
                      : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  {SCENARIO_PILL_LABELS[item.id]}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setBrandModalOpen(true)}
              className="inline-flex max-w-[220px] items-center gap-1.5 rounded-lg border border-[#E6EAF0] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#334155] transition-colors hover:border-[#CBD5E1] hover:bg-[#F8FAFC] cursor-pointer"
              title="Đổi tên doanh nghiệp trong 5 giây"
            >
              <span className="truncate">{brand.brandName}</span>
              <Pencil className="h-3 w-3 shrink-0 text-[#94A3B8]" />
            </button>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50/80 px-2.5 py-1.5 text-[10.5px] font-medium text-[#059669]">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  syncStatus === "syncing"
                    ? "animate-pulse bg-amber-500"
                    : "bg-[#059669]"
                }`}
              />
              Live
            </span>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main
        className={
          embedded
            ? "w-full pb-16 lg:pb-0"
            : "flex-1 max-w-[1360px] w-full mx-auto px-4 sm:px-6 py-5 sm:py-6 pb-24 lg:pb-10"
        }
      >
        {standaloneMode === "portal" ? (
          <div className="max-w-md mx-auto">
            <CustomerPortalView
              onOpenBrandEditor={() => setBrandModalOpen(true)}
              onOpenEmbedKit={() => setEmbedKitOpen(true)}
              onInspectCertificate={handleOpenCertificate}
            />
          </div>
        ) : standaloneMode === "desk" ? (
          <DpoDeskView
            onSelectTicket={(t) => setActiveTicketId(t.id)}
            onInspectCertificate={handleOpenCertificate}
            onGoToDpoTab={() => setActiveTab("dpo")}
            onOpenA05Audit={() => setA05AuditOpen(true)}
            onOpenEmbedKit={() => setEmbedKitOpen(true)}
          />
        ) : activeTab === "workspace" ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* View A — Customer Privacy Portal */}
            <div
              className={`lg:col-span-5 xl:col-span-4 space-y-2.5 ${
                mobileView === "portal" ? "block" : "hidden lg:block"
              }`}
            >
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-sky-100 text-[#0284C7] font-mono text-[11px] font-bold flex items-center justify-center">
                    1
                  </span>
                  <span className="text-xs font-semibold text-[#334155]">
                    Khách hàng gửi yêu cầu
                  </span>
                </div>
                <span className="hidden lg:inline-flex items-center gap-1 text-[11px] text-[#94A3B8]">
                  <span>Đồng bộ sang DPO</span>
                  <ArrowRight className="w-3 h-3" />
                </span>
              </div>

              <CustomerPortalView
                onOpenBrandEditor={() => setBrandModalOpen(true)}
                onOpenEmbedKit={() => setEmbedKitOpen(true)}
                onInspectCertificate={handleOpenCertificate}
                onSwitchToDeskMobile={() => setMobileView("desk")}
              />
            </div>

            {/* View B — Merchant / DPO SLA 48h Desk */}
            <div
              className={`lg:col-span-7 xl:col-span-8 space-y-2.5 ${
                mobileView === "desk" ? "block" : "hidden lg:block"
              }`}
            >
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-emerald-100 text-[#059669] font-mono text-[11px] font-bold flex items-center justify-center">
                    2
                  </span>
                  <span className="text-xs font-semibold text-[#334155]">
                    DPO xử lý trong 48h (NĐ 356)
                  </span>
                </div>
                <span className="text-[11px] text-[#94A3B8] hidden sm:inline">
                  Tự động trừ T7 &amp; CN
                </span>
              </div>

              <DpoDeskView
                onSelectTicket={(t) => setActiveTicketId(t.id)}
                onInspectCertificate={handleOpenCertificate}
                onGoToDpoTab={() => setActiveTab("dpo")}
                onOpenA05Audit={() => setA05AuditOpen(true)}
                onOpenEmbedKit={() => setEmbedKitOpen(true)}
              />
            </div>
          </div>
        ) : activeTab === "hub" ? (
          <ComplianceHubTab />
        ) : (
          <DpoComplianceTab onOpenVietQr={(tier) => setVietQrTier(tier)} />
        )}
      </main>

      {/* Mobile Instant Floating Switch (Bright Light Pill) */}
      {!standaloneMode && activeTab === "workspace" && (
        <div className="lg:hidden fixed bottom-0 inset-x-0 z-20 px-4 pb-safe pointer-events-none">
          <div className="max-w-xs mx-auto mb-3 pointer-events-auto">
            <div className="grid grid-cols-2 p-1 rounded-full bg-white shadow-[0_8px_28px_rgba(15,23,42,0.12)] border border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => setMobileView("portal")}
                className={`min-h-[42px] px-3 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  mobileView === "portal"
                    ? "bg-sky-50 text-[#0284C7]"
                    : "text-[#64748B] hover:text-[#0F172A]"
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Khách hàng</span>
              </button>

              <button
                type="button"
                onClick={() => setMobileView("desk")}
                className={`min-h-[42px] px-3 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  mobileView === "desk"
                    ? "bg-sky-50 text-[#0284C7]"
                    : "text-[#64748B] hover:text-[#0F172A]"
                }`}
              >
                <Inbox className="w-3.5 h-3.5" />
                <span>DPO Desk</span>
                <span
                  className={`font-mono text-[10.5px] px-1.5 py-0.2 rounded-full tabular-nums ${
                    hasLiveArrival
                      ? "bg-[#059669] text-white"
                      : "bg-[#F1F5F9] text-[#334155]"
                  }`}
                >
                  {pendingCount}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Native <dialog> Modals & Mobile Bottom Sheets */}
      <BrandCustomizerDialog
        open={brandModalOpen}
        onClose={() => setBrandModalOpen(false)}
      />

      <EmbedKitDialog
        open={embedKitOpen}
        onClose={() => setEmbedKitOpen(false)}
      />

      <A05AuditDialog
        open={a05AuditOpen}
        onClose={() => setA05AuditOpen(false)}
      />

      <TicketChecklistDialog
        ticket={activeTicket}
        onClose={() => setActiveTicketId(null)}
        onCertificateReady={(completed) => setCertificateTicketId(completed.id)}
      />

      <DeletionCertificateDialog
        ticket={certificateTicket}
        onClose={() => setCertificateTicketId(null)}
      />

      <VietQrModal tierId={vietQrTier} onClose={() => setVietQrTier(null)} />
    </div>
  );
}

export function DsarWorkspace({
  standaloneMode = null,
  embedded = false,
  activeTab,
  onTabChange,
}: {
  standaloneMode?: "portal" | "desk" | null;
  embedded?: boolean;
  activeTab?: "workspace" | "hub" | "dpo";
  onTabChange?: (tab: "workspace" | "hub" | "dpo") => void;
}) {
  return (
    <DsarProvider>
      <DsarWorkspaceInner
        standaloneMode={standaloneMode}
        embedded={embedded}
        activeTab={activeTab}
        onTabChange={onTabChange}
      />
    </DsarProvider>
  );
}
