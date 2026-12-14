"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ShieldCheck,
  ScanSearch,
  FileSpreadsheet,
  SlidersHorizontal,
  Terminal,
  FileCheck2,
  QrCode,
  Lock,
  Unlock,
} from "lucide-react";
import XRayPlayground from "@/features/pii-shield/components/XRayPlayground";
import FileSanitizerTab from "@/features/pii-shield/components/FileSanitizerTab";
import DlpExtensionConsole from "@/features/pii-shield/components/DlpExtensionConsole";
import ApiGatewayTab from "@/features/pii-shield/components/ApiGatewayTab";
import ComplianceHubTab from "@/features/pii-shield/components/ComplianceHubTab";
import {
  PricingCalculatorSection,
  VietQrCheckoutDialog,
  PRICING_TIERS,
  type PricingTier,
} from "@/features/pii-shield/components/PricingAndVietQR";

type ActiveTab = "firewall" | "files" | "dlp" | "gateway" | "compliance" | "pricing";

export type PiiShieldTab = ActiveTab;

interface PiiShieldProxyWorkspaceProps {
  embedded?: boolean;
  activeTab?: ActiveTab;
  onTabChange?: (tab: ActiveTab) => void;
}

export function PiiShieldProxyWorkspace({
  embedded = false,
  activeTab: controlledTab,
  onTabChange,
}: PiiShieldProxyWorkspaceProps = {}) {
  const [internalTab, setInternalTab] = useState<ActiveTab>("firewall");
  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = (tab: ActiveTab) => {
    setInternalTab(tab);
    onTabChange?.(tab);
  };
  const [paywallPreview, setPaywallPreview] = useState<boolean>(false);
  const [activeLicenseTier, setActiveLicenseTier] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState<boolean>(false);

  const [telemetry, setTelemetry] = useState({
    maskLatencyMs: 0.34,
    detectedCount: 8,
    sensitiveCount: 3,
  });

  const [qrDialogOpen, setQrDialogOpen] = useState<boolean>(false);
  const [checkoutTier, setCheckoutTier] = useState<PricingTier>(PRICING_TIERS[1]);
  const [checkoutCycle, setCheckoutCycle] = useState<"monthly" | "annual">("monthly");

  useEffect(() => {
    setHydrated(true);
  }, []);

  const handleTelemetryUpdate = useCallback(
    (stats: { maskLatencyMs: number; detectedCount: number; sensitiveCount: number }) => {
      setTelemetry(stats);
    },
    []
  );

  const openCheckout = (tier: PricingTier, cycle: "monthly" | "annual") => {
    setCheckoutTier(tier);
    setCheckoutCycle(cycle);
    setQrDialogOpen(true);
  };

  const mainContent = (
    <>
      {activeTab === "firewall" && (
        <XRayPlayground
          paywallPreview={paywallPreview}
          onOpenPricing={() => openCheckout(PRICING_TIERS[1], "monthly")}
          onTelemetryUpdate={handleTelemetryUpdate}
        />
      )}

      {activeTab === "files" && <FileSanitizerTab />}

      {activeTab === "dlp" && <DlpExtensionConsole />}

      {activeTab === "gateway" && <ApiGatewayTab />}

      {activeTab === "compliance" && <ComplianceHubTab />}

      {activeTab === "pricing" && (
        <div className="no-print">
          <PricingCalculatorSection
            onSelectTierForCheckout={openCheckout}
            activeLicenseTier={activeLicenseTier}
          />
        </div>
      )}
    </>
  );

  if (embedded) {
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10.5px] text-[#475569]">
            <span className="flex items-center gap-1.5 font-semibold text-emerald-700">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              SGN-01 / HAN-01
            </span>
            <span className="text-[#CBD5E1]">·</span>
            <span>NĐ 356/2025 &amp; Luật 91/2025</span>
            <span className="text-[#CBD5E1]">·</span>
            <span>
              <strong className="text-emerald-700">
                {hydrated ? telemetry.maskLatencyMs : "0.34"}ms
              </strong>
            </span>
            <span className="font-semibold text-emerald-700">0B leak</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPaywallPreview((v) => !v)}
              title="Chuyển chế độ Demo / Paywall Preview"
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[10.5px] font-medium transition-colors cursor-pointer ${
                paywallPreview
                  ? "border-amber-200 bg-amber-50 text-amber-800"
                  : "border-emerald-200 bg-emerald-50 text-emerald-700"
              }`}
            >
              {paywallPreview ? (
                <>
                  <Lock className="h-3 w-3" />
                  Paywall
                </>
              ) : (
                <>
                  <Unlock className="h-3 w-3" />
                  Demo
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => openCheckout(PRICING_TIERS[1], "monthly")}
              className="flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-2.5 py-1 text-[10.5px] font-semibold text-white transition-colors hover:bg-[#1E293B] cursor-pointer"
            >
              <QrCode className="h-3 w-3 text-emerald-400" />
              VietQR
            </button>
          </div>
        </div>

        {mainContent}

        <VietQrCheckoutDialog
          open={qrDialogOpen}
          tier={checkoutTier}
          billingCycle={checkoutCycle}
          onClose={() => setQrDialogOpen(false)}
          onPaymentConfirmed={(tierName) => {
            setActiveLicenseTier(tierName);
            setPaywallPreview(false);
          }}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col rounded-2xl border border-[#E3E9F2] bg-[#F8FAFC] text-[#0F172A] overflow-hidden">
      {/* ================= TOP HEADER ================= */}
      <header className="no-print sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          {/* Compact Brand */}
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700">
              <ShieldCheck className="h-4.5 w-4.5" />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold tracking-tight text-[#0F172A]">
                PII Shield Proxy
              </span>
              <span className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#64748B]">
                VN-Edge
              </span>
            </div>
          </div>

          {/* 5-Tab Switcher (Concise Labels) */}
          <nav
            aria-label="Chế độ vận hành"
            className="flex flex-wrap items-center gap-0.5 rounded-lg border border-[#E2E8F0] bg-[#F1F5F9] p-0.5"
          >
            <button
              type="button"
              onClick={() => setActiveTab("firewall")}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                activeTab === "firewall"
                  ? "bg-white text-[#0F172A] shadow-xs"
                  : "text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              <ScanSearch className="h-3.5 w-3.5 text-emerald-600" />
              <span>AI Firewall</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("files")}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                activeTab === "files"
                  ? "bg-white text-[#0F172A] shadow-xs"
                  : "text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
              <span>Quét File</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("dlp")}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                activeTab === "dlp"
                  ? "bg-white text-[#0F172A] shadow-xs"
                  : "text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-amber-600" />
              <span>DLP Console</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("gateway")}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                activeTab === "gateway"
                  ? "bg-white text-[#0F172A] shadow-xs"
                  : "text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              <Terminal className="h-3.5 w-3.5 text-sky-600" />
              <span>API Gateway</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("compliance")}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                activeTab === "compliance"
                  ? "bg-white text-[#0F172A] shadow-xs"
                  : "text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              <FileCheck2 className="h-3.5 w-3.5 text-emerald-600" />
              <span>Hồ Sơ NĐ 356</span>
            </button>
          </nav>

          {/* Compact Right Actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPaywallPreview((v) => !v)}
              title="Chuyển chế độ Demo / Paywall Preview"
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-[11px] font-medium transition-colors cursor-pointer ${
                paywallPreview
                  ? "border-amber-200 bg-amber-50 text-amber-800"
                  : "border-emerald-200 bg-emerald-50 text-emerald-700"
              }`}
            >
              {paywallPreview ? (
                <>
                  <Lock className="h-3 w-3" />
                  <span>Paywall</span>
                </>
              ) : (
                <>
                  <Unlock className="h-3 w-3" />
                  <span>Demo</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => openCheckout(PRICING_TIERS[1], "monthly")}
              className="flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1E293B] cursor-pointer"
            >
              <QrCode className="h-3.5 w-3.5 text-emerald-400" />
              <span>VietQR</span>
            </button>
          </div>
        </div>

        {/* Ultra-Clean Compliance & Telemetry Bar */}
        <div className="border-t border-[#F1F5F9] bg-[#F8FAFC] bg-precision-grid">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-1.5 font-mono text-[11px] text-[#475569] sm:px-6">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="flex items-center gap-1.5 font-semibold text-emerald-700">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                SGN-01 / HAN-01
              </span>
              <span className="text-[#CBD5E1]">·</span>
              <span>
                <strong className="text-[#0F172A]">NĐ 356/2025</strong> &amp;{" "}
                <strong className="text-[#0F172A]">Luật 91/2025</strong>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
              <span>RAM Vault</span>
              <span className="text-[#CBD5E1]">·</span>
              <span>
                <strong className="text-emerald-700">
                  {hydrated ? telemetry.maskLatencyMs : "0.34"}ms
                </strong>
              </span>
              <span className="text-[#CBD5E1]">·</span>
              <span className="font-semibold text-emerald-700">0B leak</span>
            </div>
          </div>
        </div>
      </header>

      {/* ================= MAIN WORKSPACE ================= */}
      <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-5 px-4 py-5 sm:px-6">
        {mainContent}
      </main>

      {/* ================= MINIMAL FOOTER ================= */}
      <footer className="no-print border-t border-[#E2E8F0] bg-white py-3.5">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 font-mono text-[11px] text-[#64748B] sm:px-6">
          <span>PII Shield Proxy · Zero-Retention VN Gateway</span>
          <span>Điều 2 &amp; Điều 10 NĐ 356/2025/NĐ-CP · Luật 91/2025/QH15</span>
        </div>
      </footer>

      {/* Native <dialog> VietQR Modal */}
      <VietQrCheckoutDialog
        open={qrDialogOpen}
        tier={checkoutTier}
        billingCycle={checkoutCycle}
        onClose={() => setQrDialogOpen(false)}
        onPaymentConfirmed={(tierName) => {
          setActiveLicenseTier(tierName);
          setPaywallPreview(false);
        }}
      />
    </div>
  );
}
