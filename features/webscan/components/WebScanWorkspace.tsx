"use client";

import React, { useEffect, useState } from "react";
import {
  FileText,
  Globe,
  History,
  Loader2,
  Lock,
  LockOpen,
  Plus,
  Send,
  Shield,
  ShieldAlert,
  FileSpreadsheet,
  UserCheck,
  Wrench,
} from "lucide-react";
import type {
  PaywallPlanId,
  PolicyConfig,
  PresetId,
  ProspectBranding,
  ScanReport,
  WorkspaceTab,
} from "@/features/webscan/types/scanner";
import { PRESET_LIST } from "@/features/webscan/lib/pdpd-rules-2026";
import {
  BASIC_DATA_OPTIONS,
  SENSITIVE_DATA_OPTIONS,
  THIRD_PARTY_CLOUD_OPTIONS,
} from "@/features/webscan/lib/policy-generator";
import {
  clearScanHistory,
  deleteScanFromHistory,
  loadScanHistory,
  saveScanToHistory,
} from "@/features/webscan/lib/scan-history";
import { Button } from "@/features/webscan/components/ui/Button";
import { Badge } from "@/features/webscan/components/ui/Badge";
import { RiskCockpitTab } from "@/features/webscan/components/scanner/RiskCockpitTab";
import { FixKitTab } from "@/features/webscan/components/fixkit/FixKitTab";
import { PolicyGeneratorTab } from "@/features/webscan/components/policy/PolicyGeneratorTab";
import { SalesPitchTab } from "@/features/webscan/components/pitch/SalesPitchTab";
import { ReportAndDpiaTab } from "@/features/webscan/components/report/ReportAndDpiaTab";
import { PitchModeModal } from "@/features/webscan/components/pitch/PitchModeModal";
import { ScanHistoryDrawer } from "@/features/webscan/components/scanner/ScanHistoryDrawer";

interface WebScanWorkspaceProps {
  initialReport: ScanReport;
  /** Render only the working area (no own brand header / footer). */
  embedded?: boolean;
}

function buildPolicyConfigFromReport(
  report: ScanReport,
  prospect: ProspectBranding
): PolicyConfig {
  const isDental = report.presetId === "dental" || /nha khoa|y tế/i.test(report.industryLabel);
  const isEdtech = report.presetId === "edtech" || /edtech|saas/i.test(report.industryLabel);

  const sensitiveDefaults: string[] = [];
  if (isDental) {
    sensitiveDefaults.push(SENSITIVE_DATA_OPTIONS[0], SENSITIVE_DATA_OPTIONS[1]);
  }
  if (isEdtech) {
    sensitiveDefaults.push(SENSITIVE_DATA_OPTIONS[4]);
  }

  const clouds: string[] = [];
  if (report.trackers.some((t) => /meta/i.test(t.vendor))) {
    clouds.push(THIRD_PARTY_CLOUD_OPTIONS[0]);
  }
  if (report.trackers.some((t) => /google/i.test(t.vendor))) {
    clouds.push(THIRD_PARTY_CLOUD_OPTIONS[1]);
  }
  if (report.trackers.some((t) => /tiktok/i.test(t.vendor))) {
    clouds.push(THIRD_PARTY_CLOUD_OPTIONS[2]);
  }
  if (report.trackers.some((t) => /openai/i.test(t.vendor))) {
    clouds.push(THIRD_PARTY_CLOUD_OPTIONS[3]);
  }
  if (clouds.length === 0) {
    clouds.push(THIRD_PARTY_CLOUD_OPTIONS[4], THIRD_PARTY_CLOUD_OPTIONS[5]);
  }

  return {
    companyName: prospect.companyName.trim() || `Đơn vị chủ quản ${report.domain}`,
    taxCode: "0318294012",
    domain: report.domain,
    dpoEmail: `dpo@${report.domain}`,
    dpoPhone: "1900 633 330",
    headquarters: "Quận 1, TP. Hồ Chí Minh, Việt Nam",
    basicDataFields: [
      BASIC_DATA_OPTIONS[0],
      BASIC_DATA_OPTIONS[1],
      BASIC_DATA_OPTIONS[3],
      BASIC_DATA_OPTIONS[4],
    ],
    sensitiveDataFields: sensitiveDefaults,
    thirdPartyClouds: clouds,
    retentionPeriod: isDental
      ? "60 tháng đối với hồ sơ y tế / tài chính theo luật chuyên ngành"
      : "24 tháng kể từ lần tương tác cuối hoặc đến khi có yêu cầu xóa",
    withdrawalChannel: `https://${report.domain}/yeu-cau-du-lieu-ca-nhan hoặc dpo@${report.domain}`,
    crossBorderTransfer: report.trackers.length > 0,
  };
}

export function WebScanWorkspace({ initialReport, embedded = false }: WebScanWorkspaceProps) {
  const [report, setReport] = useState<ScanReport>(initialReport);
  const [urlInput, setUrlInput] = useState<string>(initialReport.domain);
  const [deepScan, setDeepScan] = useState<boolean>(true);
  const [scanning, setScanning] = useState<boolean>(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("cockpit");

  // Demo Mode unlocked by default; toggle simulates Real Customer Paywall
  const [paywallPreviewMode, setPaywallPreviewMode] = useState<boolean>(false);
  const [unlockedTxId, setUnlockedTxId] = useState<string | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<PaywallPlanId>("audit-fix");

  const [pitchModalOpen, setPitchModalOpen] = useState<boolean>(false);
  const [historyModalOpen, setHistoryModalOpen] = useState<boolean>(false);
  const [scanHistory, setScanHistory] = useState<ScanReport[]>([]);

  // Hydration-safe load of saved scan history from localStorage
  useEffect(() => {
    const existing = loadScanHistory();
    if (existing.length === 0) {
      setScanHistory(saveScanToHistory(initialReport));
    } else {
      setScanHistory(existing);
    }
  }, [initialReport]);
  const [prospect, setProspect] = useState<ProspectBranding>({
    companyName: "Công ty TNHH Thời Trang Levents Demo",
    ceoName: "Nguyễn Minh Khoa",
    ceoTitle: "Anh",
    senderName: "Minh Quân",
    senderRole: "Tư vấn Tuân thủ BVDLCN",
    active: false,
  });

  const [policyConfig, setPolicyConfig] = useState<PolicyConfig>(() =>
    buildPolicyConfigFromReport(initialReport, {
      companyName: "Công ty TNHH Thời Trang Levents Demo",
      ceoName: "Nguyễn Minh Khoa",
      ceoTitle: "Anh",
      senderName: "Minh Quân",
      senderRole: "Tư vấn Tuân thủ BVDLCN",
      active: false,
    })
  );

  const isPaywallLocked = paywallPreviewMode && !unlockedTxId;

  const runLiveScan = async (target: string, customProspect?: ProspectBranding) => {
    const clean = target.trim();
    if (!clean) return;
    setScanning(true);
    setScanError(null);
    try {
      const res = await fetch("/api/webscan/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: clean, deepScan }),
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || "Không thể hoàn tất quét tên miền.");
      }
      const nextReport = (await res.json()) as ScanReport;
      setReport(nextReport);
      setUrlInput(nextReport.domain);
      const effectiveProspect = customProspect ?? prospect;
      setPolicyConfig(buildPolicyConfigFromReport(nextReport, effectiveProspect));
      setScanHistory(saveScanToHistory(nextReport));
      setUnlockedTxId(null);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : "Lỗi kết nối máy chủ quét.");
    } finally {
      setScanning(false);
    }
  };

  const handleSelectPreset = async (presetId: PresetId) => {
    const meta = PRESET_LIST.find((p) => p.id === presetId);
    setScanning(true);
    setScanError(null);
    try {
      const res = await fetch(`/api/webscan/scan?preset=${presetId}`);
      if (!res.ok) throw new Error("Không thể tải mẫu ngành.");
      const nextReport = (await res.json()) as ScanReport;
      setReport(nextReport);
      setUrlInput(nextReport.domain);

      const nextProspect: ProspectBranding = {
        ...prospect,
        companyName: meta?.defaultCompany || prospect.companyName,
        ceoName: meta?.defaultCeo || prospect.ceoName,
      };
      setProspect(nextProspect);
      setPolicyConfig(buildPolicyConfigFromReport(nextReport, nextProspect));
      setScanHistory(saveScanToHistory(nextReport));
      setUnlockedTxId(null);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : "Lỗi tải mẫu ngành.");
    } finally {
      setScanning(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runLiveScan(urlInput);
  };

  const handleSavePitch = (nextProspect: ProspectBranding, targetUrlToScan?: string) => {
    setProspect(nextProspect);
    setPolicyConfig((prev) => ({
      ...prev,
      companyName: nextProspect.companyName || prev.companyName,
    }));
    if (targetUrlToScan) {
      setUrlInput(targetUrlToScan);
      void runLiveScan(targetUrlToScan, nextProspect);
    }
  };

  const handleTogglePaywallMode = () => {
    if (paywallPreviewMode) {
      setPaywallPreviewMode(false);
    } else {
      setUnlockedTxId(null);
      setPaywallPreviewMode(true);
    }
  };

  const handleWebhookUnlocked = (txId: string) => {
    setUnlockedTxId(txId);
  };

  const handleLoadFromHistory = (savedReport: ScanReport) => {
    setReport(savedReport);
    setUrlInput(savedReport.domain);
    setPolicyConfig(buildPolicyConfigFromReport(savedReport, prospect));
    setScanError(null);
  };

  const handleDeleteFromHistory = (id: string) => {
    setScanHistory(deleteScanFromHistory(id));
  };

  const handleClearHistory = () => {
    setScanHistory(clearScanHistory());
  };

  const tabs: { id: WorkspaceTab; label: string; icon: React.ReactNode; badge?: string }[] = [
    {
      id: "cockpit",
      label: "Rủi Ro & Vi Phạm",
      icon: <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />,
      badge: String(report.violations.length),
    },
    {
      id: "fixkit",
      label: "Bộ Vá Lỗi Nhanh",
      icon: <Wrench className="h-3.5 w-3.5" aria-hidden="true" />,
      badge: "Mới",
    },
    {
      id: "policy",
      label: "Chính Sách NĐ 356",
      icon: <FileText className="h-3.5 w-3.5" aria-hidden="true" />,
    },
    {
      id: "pitch",
      label: "Thẻ Pitch CEO",
      icon: <Send className="h-3.5 w-3.5" aria-hidden="true" />,
    },
    {
      id: "report",
      label: "Báo Cáo & DPIA",
      icon: <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />,
    },
  ];

  return (
    <div
      className={
        embedded
          ? "text-obsidian"
          : "rounded-2xl border border-[#E3E9F2] bg-canvas text-obsidian overflow-hidden"
      }
    >
      {/* Subtle Technical Grid Header */}
      <header className={embedded ? "" : "bg-tech-grid border-b border-hairline"}>
        {/* Top Utility Navigation Bar */}
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          {!embedded && (
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-obsidian text-white">
              <Shield className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold tracking-tight text-obsidian">
                  WebScan 330
                </span>
                <span className="rounded border border-hairline bg-surface px-1.5 py-0.5 font-mono text-[10px] font-medium text-obsidian-muted">
                  NĐ 330/2026
                </span>
              </div>
              <div className="text-[11px] text-obsidian-subtle">
                Rà soát Luật 91/2025/QH15 &amp; NĐ 356/2025/NĐ-CP
              </div>
            </div>
          </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {/* Scan History & Side-by-Side Comparison CTA */}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setHistoryModalOpen(true)}
            >
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Lịch sử &amp; So sánh ({scanHistory.length})</span>
            </Button>

            {/* Pitch Mode 5-second Branding CTA */}
            <Button
              variant={prospect.active ? "primary" : "secondary"}
              size="sm"
              onClick={() => setPitchModalOpen(true)}
            >
              {prospect.active ? (
                <>
                  <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Đang Pitch: {prospect.companyName.slice(0, 22)}
                </>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Quét Nhanh Tên Khách
                </>
              )}
            </Button>

            {/* Demo Mode vs Real Customer Paywall Toggle */}
            <button
              type="button"
              role="switch"
              aria-checked={paywallPreviewMode}
              onClick={handleTogglePaywallMode}
              className={`inline-flex min-h-[32px] items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                paywallPreviewMode
                  ? "border-amber/40 bg-amber-soft text-obsidian"
                  : "border-hairline bg-surface text-obsidian-muted hover:text-obsidian"
              }`}
            >
              {isPaywallLocked ? (
                <Lock className="h-3.5 w-3.5 text-amber" aria-hidden="true" />
              ) : (
                <LockOpen className="h-3.5 w-3.5 text-emerald" aria-hidden="true" />
              )}
              <span>Xem giao diện Paywall Khách thật</span>
              <span
                className={`inline-flex h-4 w-7 items-center rounded-full p-0.5 transition-colors ${
                  paywallPreviewMode ? "bg-obsidian" : "bg-[#D4D4CE]"
                }`}
              >
                <span
                  className={`h-3 w-3 rounded-full bg-white transition-transform ${
                    paywallPreviewMode ? "translate-x-3" : "translate-x-0"
                  }`}
                />
              </span>
            </button>
          </div>
        </div>

        {/* Scanner Hero Bar */}
        <div className="mx-auto max-w-6xl px-4 pb-5 pt-2 sm:px-6">
          <div className="rounded-lg border border-hairline bg-surface p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {!embedded && (
                <h1 className="text-base font-semibold tracking-tight text-obsidian sm:text-lg">
                  Quét Tuân Thủ Dữ Liệu Cá Nhân Website &amp; Ứng Dụng
                </h1>
              )}
              <div className="flex items-center gap-2 text-xs">
                {isPaywallLocked ? (
                  <Badge variant="amber">Chế độ Paywall Khách thật</Badge>
                ) : unlockedTxId ? (
                  <Badge variant="emerald">Đã mở khóa · {unlockedTxId}</Badge>
                ) : (
                  <Badge variant="emerald">Demo Mode · Mở khóa 100%</Badge>
                )}
              </div>
            </div>

            {/* Real Live URL Input Form */}
            <form
              onSubmit={handleFormSubmit}
              className="mt-3 flex flex-col gap-2 sm:flex-row"
            >
              <label htmlFor="live-url-input" className="visually-hidden">
                Nhập đường dẫn website cần quét tuân thủ
              </label>
              <div className="relative flex-1">
                <Globe
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-obsidian-subtle"
                  aria-hidden="true"
                />
                <input
                  id="live-url-input"
                  type="text"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="Nhập bất kỳ tên miền Việt Nam nào (vd: tiki.vn, nhakhoakim.com, coolmate.me...)"
                  className="w-full rounded-md border border-hairline bg-canvas py-2.5 pl-9 pr-3 font-mono text-xs text-obsidian placeholder:font-sans placeholder:text-obsidian-subtle focus:border-obsidian focus:bg-surface focus:outline-none sm:text-sm"
                />
              </div>
              <Button type="submit" variant="primary" disabled={scanning} className="shrink-0">
                {scanning ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    {deepScan ? "Đang quét đa trang..." : "Đang phân tích HTML..."}
                  </>
                ) : (
                  "Quét Live Ngay"
                )}
              </Button>
            </form>

            {scanError ? (
              <div role="alert" className="mt-2 text-xs font-medium text-crimson">
                {scanError}
              </div>
            ) : null}

            {/* 1-Click Industry Presets + Multi-Page Deep Scan Toggle */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-obsidian-subtle">
                  Mẫu ngành 1-Click:
                </span>
                {PRESET_LIST.map((preset) => {
                  const isActive = report.presetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      disabled={scanning}
                      onClick={() => void handleSelectPreset(preset.id)}
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                        isActive
                          ? "border-obsidian bg-obsidian text-white"
                          : "border-hairline bg-canvas text-obsidian-muted hover:border-obsidian/40 hover:text-obsidian"
                      }`}
                    >
                      <span>{preset.shortLabel}</span>
                      <span
                        className={`font-mono text-[10px] ${
                          isActive ? "text-white/75" : "text-obsidian-subtle"
                        }`}
                      >
                        ({preset.domain})
                      </span>
                    </button>
                  );
                })}
              </div>

              <label
                htmlFor="deep-scan-toggle"
                className={`inline-flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                  deepScan
                    ? "border-emerald/35 bg-emerald-soft/70 text-obsidian"
                    : "border-hairline bg-canvas text-obsidian-muted hover:text-obsidian"
                }`}
              >
                <input
                  id="deep-scan-toggle"
                  type="checkbox"
                  checked={deepScan}
                  disabled={scanning}
                  onChange={(e) => setDeepScan(e.target.checked)}
                  className="h-3.5 w-3.5 accent-obsidian"
                />
                <span>Quét đa trang (Checkout / Form / Chính sách)</span>
              </label>
            </div>
          </div>
        </div>
      </header>

      {/* 5-Tab Workspace Navigation */}
      <nav
        aria-label="Khu vực làm việc WebScan 330"
        className={`${
          embedded ? "relative" : "sticky top-0"
        } z-20 border-b border-hairline bg-surface/95 backdrop-blur-sm`}
      >
        <div className="mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto px-4 sm:px-6">
          <div role="tablist" aria-label="Các phân hệ báo cáo" className="flex items-center gap-1">
            {tabs.map((tab) => {
              const selected = activeTab === tab.id;
              const badgeTone =
                tab.id === "fixkit"
                  ? "bg-emerald-soft text-emerald"
                  : selected
                  ? "bg-crimson-soft text-crimson"
                  : "bg-canvas text-obsidian-muted";
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  id={`tab-${tab.id}`}
                  aria-selected={selected}
                  aria-controls={`panel-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative inline-flex items-center gap-1.5 whitespace-nowrap px-3.5 py-3 text-xs font-semibold transition-colors ${
                    selected
                      ? "text-obsidian"
                      : "text-obsidian-muted hover:text-obsidian"
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                  {tab.badge ? (
                    <span
                      className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${badgeTone}`}
                    >
                      {tab.badge}
                    </span>
                  ) : null}
                  {selected ? (
                    <span className="absolute inset-x-0 bottom-0 h-[2px] bg-obsidian" />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      {/* Main Content Area */}
      <main
        id="main-workspace"
        tabIndex={-1}
        className={`mx-auto max-w-6xl ${embedded ? "py-0" : "px-4 py-6 sm:px-6"}`}
      >
        {activeTab === "cockpit" ? (
          <div role="tabpanel" id="panel-cockpit" aria-labelledby="tab-cockpit">
            <RiskCockpitTab
              report={report}
              isPaywallLocked={isPaywallLocked}
              selectedPlan={selectedPlan}
              onSelectPlan={setSelectedPlan}
              onUnlocked={handleWebhookUnlocked}
            />
          </div>
        ) : null}

        {activeTab === "fixkit" ? (
          <div role="tabpanel" id="panel-fixkit" aria-labelledby="tab-fixkit">
            <FixKitTab
              report={report}
              policyConfig={policyConfig}
              isPaywallLocked={isPaywallLocked}
              selectedPlan={selectedPlan}
              onSelectPlan={setSelectedPlan}
              onUnlocked={handleWebhookUnlocked}
            />
          </div>
        ) : null}

        {activeTab === "policy" ? (
          <div role="tabpanel" id="panel-policy" aria-labelledby="tab-policy">
            <PolicyGeneratorTab
              config={policyConfig}
              onChange={setPolicyConfig}
              isPaywallLocked={isPaywallLocked}
              selectedPlan={selectedPlan}
              onSelectPlan={setSelectedPlan}
              onUnlocked={handleWebhookUnlocked}
            />
          </div>
        ) : null}

        {activeTab === "pitch" ? (
          <div role="tabpanel" id="panel-pitch" aria-labelledby="tab-pitch">
            <SalesPitchTab
              report={report}
              prospect={prospect}
              onOpenPitchModal={() => setPitchModalOpen(true)}
            />
          </div>
        ) : null}

        {activeTab === "report" ? (
          <div role="tabpanel" id="panel-report" aria-labelledby="tab-report">
            <ReportAndDpiaTab
              report={report}
              prospect={prospect}
              policyConfig={policyConfig}
              isPaywallLocked={isPaywallLocked}
              unlockedTxId={unlockedTxId}
              selectedPlan={selectedPlan}
              onSelectPlan={setSelectedPlan}
              onUnlocked={handleWebhookUnlocked}
              onOpenPitchModal={() => setPitchModalOpen(true)}
            />
          </div>
        ) : null}
      </main>

      {!embedded && (
        <footer className="mt-10 border-t border-hairline bg-surface">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-[11px] text-obsidian-subtle sm:px-6">
            <span>
              WebScan 330 · Hệ thống Đánh giá Kỹ thuật Tuân thủ Luật 91/2025/QH15, NĐ 356/2025 &amp; NĐ 330/2026
            </span>
            <span className="font-mono">
              Kết quả dùng cho rà soát kỹ thuật &amp; đối chiếu nội bộ
            </span>
          </div>
        </footer>
      )}

      <PitchModeModal
        open={pitchModalOpen}
        onClose={() => setPitchModalOpen(false)}
        prospect={prospect}
        currentDomain={report.domain}
        onSave={handleSavePitch}
      />

      <ScanHistoryDrawer
        open={historyModalOpen}
        onClose={() => setHistoryModalOpen(false)}
        history={scanHistory}
        activeReportId={report.id}
        onLoadReport={handleLoadFromHistory}
        onDeleteReport={handleDeleteFromHistory}
        onClearHistory={handleClearHistory}
      />
    </div>
  );
}
