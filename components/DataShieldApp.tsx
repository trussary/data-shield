"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { COMPANY_PRESETS, INITIAL_EXPERT_QUEUE } from "@/lib/presets";
import {
  buildExpertQueueItemFromSession,
  evaluateCompliance,
  evaluateRiskAudit,
} from "@/lib/compliance-engine";
import {
  ConsentLedgerRecord,
  createConsentRecord,
  GENESIS_HASH,
} from "@/lib/consent-crypto";
import { downloadDossierDocx, exportDossierPrintA4 } from "@/lib/dossier-exporter";
import { DossierState, ExpertQueueItem, PricingTierId } from "@/lib/types";
import { QuestionnairePane, QuestionnaireStep } from "@/components/QuestionnairePane";
import { DataFlowDiagram } from "@/components/DataFlowDiagram";
import { DossierPreviewA4 } from "@/components/DossierPreviewA4";
import { SubmissionGuidePanel } from "@/components/SubmissionGuidePanel";
import { PolicyAndBannerStudio } from "@/components/PolicyAndBannerStudio";
import { MarketplaceWorkspace } from "@/components/MarketplaceWorkspace";
import { PaywallModal } from "@/components/PaywallModal";
import { OverviewModule, PlatformModuleId } from "@/components/modules/OverviewModule";
import { WebScanModule } from "@/components/modules/WebScanModule";
import { ConsentVaultModule } from "@/components/modules/ConsentVaultModule";
import { DsarDeskModule, DsarTicket } from "@/components/modules/DsarDeskModule";
import { PiiShieldModule } from "@/components/modules/PiiShieldModule";
import { DpaContractModule } from "@/components/modules/DpaContractModule";
import { AppSidebar } from "@/components/AppSidebar";
import { MODULE_META } from "@/components/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Cookie,
  Download,
  FileDown,
  FileText,
  GitBranch,
  Menu,
  Save,
  Scale,
  Upload,
} from "lucide-react";

type PreviewSubTab = "dossier" | "diagram" | "guide" | "policy";

const DRAFT_STORAGE_KEY = "data_shield_vn_draft_v1";

const INITIAL_DSAR_TICKETS: DsarTicket[] = [
  {
    id: "DSAR-2026-101",
    requesterName: "Lê Minh Hoàng",
    requesterEmail: "hoang.le@gmail.com",
    type: "delete",
    createdAt: "Hôm nay, 09:20",
    hoursRemaining: 31,
    status: "open",
    note: "Yêu cầu xóa tài khoản, số điện thoại và lịch sử giao dịch sau khi ngừng dịch vụ.",
  },
  {
    id: "DSAR-2026-100",
    requesterName: "Nguyễn Thảo Vy",
    requesterEmail: "vy.nguyen@company.vn",
    type: "access",
    createdAt: "Hôm qua, 15:10",
    hoursRemaining: 0,
    status: "completed",
    note: "Đã xuất bản sao dữ liệu cá nhân và gửi qua email có mật khẩu bảo vệ.",
  },
];

const PREVIEW_TABS: {
  id: PreviewSubTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "dossier", label: "Hồ sơ A4", icon: FileText },
  { id: "diagram", label: "Sơ đồ luồng", icon: GitBranch },
  { id: "guide", label: "Rủi ro & nộp A05", icon: ClipboardCheck },
  { id: "policy", label: "Chính sách web", icon: Cookie },
];

export function DataShieldApp() {
  const [dossierState, setDossierState] = useState<DossierState>(COMPANY_PRESETS[0].state);
  const [hydrated, setHydrated] = useState(false);
  const [activeModule, setActiveModule] = useState<PlatformModuleId>("overview");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [previewSubTab, setPreviewSubTab] = useState<PreviewSubTab>("dossier");
  const [activeStep, setActiveStep] = useState<QuestionnaireStep>("company");

  // Unified Module Shared States
  const [consentRecords, setConsentRecords] = useState<ConsentLedgerRecord[]>([]);
  const [dsarTickets, setDsarTickets] = useState<DsarTicket[]>(INITIAL_DSAR_TICKETS);

  // Demo Mode vs Customer Paywall
  const [simulatePaywall, setSimulatePaywall] = useState(false);
  const [paidUnlocked, setPaidUnlocked] = useState(false);
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [paywallTier, setPaywallTier] = useState<PricingTierId>("self_serve");
  const [pendingExpertName, setPendingExpertName] = useState<string | null>(null);

  // Two-sided Marketplace Queue state
  const [expertQueue, setExpertQueue] = useState<ExpertQueueItem[]>(() =>
    INITIAL_EXPERT_QUEUE.map((item) => ({
      ...item,
      slaDeadlineMs: Date.now() + item.slaSecondsRemaining * 1000,
    }))
  );
  const [lawyerApprovedBy, setLawyerApprovedBy] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Restore saved draft from localStorage + seed initial real SHA-256 Consent Ledger
  useEffect(() => {
    try {
      const saved = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<DossierState>;
        if (parsed && parsed.company && Array.isArray(parsed.selectedDataCategoryIds)) {
          setDossierState({
            ...COMPANY_PRESETS[0].state,
            ...parsed,
            company: { ...COMPANY_PRESETS[0].state.company, ...parsed.company },
            dpo: { ...COMPANY_PRESETS[0].state.dpo, ...(parsed.dpo ?? {}) },
            customVendors: Array.isArray(parsed.customVendors) ? parsed.customVendors : [],
          });
        }
      }
    } catch {
      // Ignore malformed local draft
    } finally {
      setHydrated(true);
    }

    // Seed 2 genuine SHA-256 hash-chained records
    (async () => {
      try {
        const rec1 = await createConsentRecord({
          subjectRef: "minh.nguyen@khachhang.vn",
          action: "OPT_IN",
          purposes: [
            { id: "essential", label: "Vận hành thiết yếu", granted: true },
            { id: "analytics", label: "Phân tích hiệu năng (GA4/Sentry)", granted: true },
            { id: "ads", label: "Quảng cáo & Đo lường (Meta/TikTok)", granted: false },
          ],
          policyVersion: "v2026.1-ND356",
          previousHash: GENESIS_HASH,
        });
        const rec2 = await createConsentRecord({
          subjectRef: "lan.tran@doanhnghiep.vn",
          action: "ESSENTIAL_ONLY",
          purposes: [
            { id: "essential", label: "Vận hành thiết yếu", granted: true },
            { id: "analytics", label: "Phân tích hiệu năng (GA4/Sentry)", granted: false },
            { id: "ads", label: "Quảng cáo & Đo lường (Meta/TikTok)", granted: false },
          ],
          policyVersion: "v2026.1-ND356",
          previousHash: rec1.recordHash,
        });
        setConsentRecords([rec1, rec2]);
      } catch {
        // Web Crypto fallback ignored
      }
    })();
  }, []);

  // Auto-save draft silently whenever dossierState changes
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(dossierState));
    } catch {
      // Ignore quota errors
    }
  }, [dossierState, hydrated]);

  const evaluation = useMemo(() => evaluateCompliance(dossierState), [dossierState]);
  const riskIssueCount = useMemo(
    () => evaluateRiskAudit(dossierState, evaluation).filter((r) => r.severity !== "ok").length,
    [dossierState, evaluation]
  );
  const dsarOpenCount = useMemo(
    () => dsarTickets.filter((t) => t.status !== "completed").length,
    [dsarTickets]
  );
  const openExpertCount = useMemo(
    () => expertQueue.filter((item) => item.status !== "signed_off").length,
    [expertQueue]
  );
  const piiShieldEnabled = useMemo(
    () =>
      dossierState.securityMeasures.some((m) =>
        m.toLowerCase().includes("pii") || m.toLowerCase().includes("ẩn danh")
      ),
    [dossierState.securityMeasures]
  );

  const isPaywallLocked = simulatePaywall && !paidUnlocked;
  const moduleMeta = MODULE_META[activeModule];

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3400);
  };

  const goToModule = (module: PlatformModuleId) => {
    setActiveModule(module);
    setMobileNavOpen(false);
  };

  const openDpiaStep = (step: QuestionnaireStep) => {
    setActiveStep(step);
    goToModule("dpia");
  };

  const handleSelectPreset = (presetId: string) => {
    const preset = COMPANY_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setDossierState({ ...structuredClone(preset.state), customVendors: [] });
    setLawyerApprovedBy(null);
    showToast(`Đã tải mẫu: ${preset.badge}`);
  };

  const handleExportJsonDraft = () => {
    const blob = new Blob([JSON.stringify(dossierState, null, 2)], {
      type: "application/json",
    });
    const safeTax = (dossierState.company.taxCode || "draft").replace(/[^0-9A-Za-z_-]/g, "");
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `data-shield-${safeTax}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    showToast("Đã xuất bản nháp .JSON để chia sẻ nhóm");
  };

  const handleImportJsonDraft = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<DossierState>;
        if (!parsed.company || !Array.isArray(parsed.selectedDataCategoryIds)) {
          showToast("File .JSON không đúng cấu trúc bản nháp");
          return;
        }
        setDossierState({
          ...COMPANY_PRESETS[0].state,
          ...parsed,
          company: { ...COMPANY_PRESETS[0].state.company, ...parsed.company },
          dpo: { ...COMPANY_PRESETS[0].state.dpo, ...(parsed.dpo ?? {}) },
          customVendors: Array.isArray(parsed.customVendors) ? parsed.customVendors : [],
        });
        setLawyerApprovedBy(null);
        showToast("Đã mở bản nháp hồ sơ từ file .JSON");
      } catch {
        showToast("Không đọc được file .JSON — vui lòng kiểm tra lại");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleAddSecurityMeasure = (measure: string) => {
    setDossierState((prev) => {
      if (prev.securityMeasures.includes(measure)) return prev;
      return {
        ...prev,
        securityMeasures: [...prev.securityMeasures, measure],
      };
    });
    showToast("Đã đồng bộ biện pháp bảo vệ vào Mẫu 02 DPIA");
  };

  const handleSyncFromWebScan = (vendorIds: string[], scannedDomain: string) => {
    setDossierState((prev) => ({
      ...prev,
      selectedVendorIds: Array.from(new Set([...prev.selectedVendorIds, ...vendorIds])),
      selectedDataCategoryIds: Array.from(new Set([...prev.selectedDataCategoryIds, "device-ip"])),
    }));
    setActiveModule("dpia");
    setActiveStep("vendors");
    showToast(`Đã đồng bộ ${vendorIds.length} dịch vụ từ ${scannedDomain} sang Hồ sơ DPIA`);
  };

  const handleExportDocx = () => {
    if (isPaywallLocked) {
      setPaywallTier("self_serve");
      setPaywallOpen(true);
      return;
    }
    downloadDossierDocx(dossierState, evaluation);
    showToast("Đã xuất trọn bộ 4 biểu mẫu A05 (.DOCX)");
  };

  const handleExportPdf = () => {
    if (isPaywallLocked) {
      setPaywallTier("self_serve");
      setPaywallOpen(true);
      return;
    }
    const ok = exportDossierPrintA4(dossierState, evaluation);
    if (ok) {
      showToast("Đã mở bản in khổ A4 chuẩn NĐ 30/2020");
    } else {
      showToast("Vui lòng cho phép popup để mở trang in A4");
    }
  };

  const handleEscalateToExpert = (expertName: string, tier: "review_4990" | "vdpo_2500") => {
    const newCase = buildExpertQueueItemFromSession(dossierState, evaluation, expertName, tier);
    const enrichedCase: ExpertQueueItem = {
      ...newCase,
      isFromCurrentSession: true,
      slaDeadlineMs: Date.now() + newCase.slaSecondsRemaining * 1000,
    };
    setExpertQueue((prev) => [enrichedCase, ...prev]);
    showToast(`Đã gửi hồ sơ tới ${expertName} (SLA 24h)`);
  };

  const handleUpdateClauseStatus = (
    caseId: string,
    clauseId: string,
    status: "pending" | "approved" | "redline",
    comment?: string
  ) => {
    setExpertQueue((prev) =>
      prev.map((item) => {
        if (item.id !== caseId) return item;
        return {
          ...item,
          clauses: item.clauses.map((c) =>
            c.id === clauseId ? { ...c, status, comment: comment ?? c.comment } : c
          ),
        };
      })
    );
  };

  const handleSignOffCase = (caseId: string) => {
    const target = expertQueue.find((c) => c.id === caseId);
    setExpertQueue((prev) =>
      prev.map((item) =>
        item.id === caseId
          ? {
              ...item,
              status: "signed_off",
              clauses: item.clauses.map((c) => ({ ...c, status: "approved" })),
            }
          : item
      )
    );
    const isCurrentCompany =
      target &&
      (target.isFromCurrentSession ||
        (Boolean(target.taxCode) && target.taxCode === dossierState.company.taxCode) ||
        target.companyName === dossierState.company.companyName);
    if (isCurrentCompany && target) {
      setLawyerApprovedBy(target.assignedExpert);
      showToast("Đã ký duyệt & đồng bộ sang bản xem trước A4");
    } else {
      showToast("Đã ký duyệt hồ sơ trong hàng đợi chuyên gia");
    }
  };

  const handlePaymentConfirmed = (tier: PricingTierId) => {
    setPaidUnlocked(true);
    setPaywallOpen(false);
    if (tier === "self_serve") {
      setPendingExpertName(null);
      downloadDossierDocx(dossierState, evaluation);
      showToast("Thanh toán thành công — Đang tải bộ hồ sơ .DOCX");
    } else {
      const targetExpert = pendingExpertName || "LS. Nguyễn Minh Quân";
      setPendingExpertName(null);
      handleEscalateToExpert(
        targetExpert,
        tier === "expert_review" ? "review_4990" : "vdpo_2500"
      );
      setActiveModule("marketplace");
    }
  };

  /* ---------------------------------------------------------------- */
  /* Module status chips shown in each page header                     */
  /* ---------------------------------------------------------------- */
  const renderHeaderStatus = () => {
    switch (activeModule) {
      case "webscan":
        return (
          <Badge tone="steel" dot>
            Kết quả tự đồng bộ sang hồ sơ DPIA
          </Badge>
        );
      case "dpia":
        return (
          <>
            <Badge tone={evaluation.score >= 85 ? "emerald" : "steel"} dot>
              {evaluation.score}/100 điểm
            </Badge>
            <Badge tone={evaluation.missingFields.length === 0 ? "emerald" : "crimson"}>
              {evaluation.missingFields.length === 0
                ? "Đủ 4 biểu mẫu"
                : `Còn ${evaluation.missingFields.length} mục`}
            </Badge>
          </>
        );
      case "contract":
        return (
          <Badge tone={evaluation.crossBorderVendors.length > 0 ? "amber" : "emerald"} dot>
            {evaluation.crossBorderVendors.length > 0
              ? `${evaluation.crossBorderVendors.length} đối tác cần DPA`
              : "Không có đối tác nước ngoài"}
          </Badge>
        );
      case "consent":
        return (
          <Badge tone={consentRecords.length > 0 ? "emerald" : "slate"} dot>
            {consentRecords.length} biên nhận đã niêm phong
          </Badge>
        );
      case "dsar":
        return (
          <Badge tone={dsarOpenCount > 0 ? "amber" : "emerald"} dot>
            {dsarOpenCount > 0 ? `${dsarOpenCount} yêu cầu đang mở` : "Không còn yêu cầu tồn"}
          </Badge>
        );
      case "pii":
        return (
          <Badge tone={piiShieldEnabled ? "emerald" : "amber"} dot>
            {piiShieldEnabled ? "Đã ghi nhận vào hồ sơ" : "Chưa ghi nhận vào hồ sơ"}
          </Badge>
        );
      case "marketplace":
        return (
          <Badge tone={openExpertCount > 0 ? "steel" : "slate"} dot>
            {openExpertCount > 0
              ? `${openExpertCount} hồ sơ đang được xử lý`
              : "Sẵn sàng gửi hồ sơ"}
          </Badge>
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-dvh">
      {/* ================================================================= */}
      {/* MOBILE DRAWER                                                     */}
      {/* ================================================================= */}
      <div
        className={`fixed inset-0 z-50 lg:hidden ${mobileNavOpen ? "" : "pointer-events-none"}`}
        aria-hidden={!mobileNavOpen}
      >
        <div
          onClick={() => setMobileNavOpen(false)}
          className={`absolute inset-0 bg-[#0B1220]/50 backdrop-blur-[2px] transition-opacity duration-200 ${
            mobileNavOpen ? "opacity-100" : "opacity-0"
          }`}
        />
        <div
          className={`absolute inset-y-0 left-0 w-[286px] max-w-[86vw] overflow-hidden shadow-2xl transition-transform duration-200 ${
            mobileNavOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <AppSidebar
            state={dossierState}
            evaluation={evaluation}
            activeModule={activeModule}
            consentRecordCount={consentRecords.length}
            dsarOpenCount={dsarOpenCount}
            openExpertCount={openExpertCount}
            simulatePaywall={simulatePaywall}
            onTogglePaywall={(checked) => {
              setSimulatePaywall(checked);
              if (checked) setPaidUnlocked(false);
            }}
            onSelectModule={goToModule}
            onSelectPreset={handleSelectPreset}
            onClose={() => setMobileNavOpen(false)}
          />
        </div>
      </div>

      {/* ================================================================= */}
      {/* DESKTOP NAVIGATION RAIL                                           */}
      {/* ================================================================= */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[264px] border-r border-[#E3E9F2] bg-white lg:block">
        <AppSidebar
          state={dossierState}
          evaluation={evaluation}
          activeModule={activeModule}
          consentRecordCount={consentRecords.length}
          dsarOpenCount={dsarOpenCount}
          openExpertCount={openExpertCount}
          simulatePaywall={simulatePaywall}
          onTogglePaywall={(checked) => {
            setSimulatePaywall(checked);
            if (checked) setPaidUnlocked(false);
          }}
          onSelectModule={goToModule}
          onSelectPreset={handleSelectPreset}
        />
      </aside>

      <div className="lg:pl-[264px]">
        {/* =============================================================== */}
        {/* TOP BAR                                                         */}
        {/* =============================================================== */}
        <header className="sticky top-0 z-30 border-b border-[#E3E9F2] bg-white/85 backdrop-blur-md">
          <div className="flex h-[58px] items-center justify-between gap-2 px-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Mở menu điều hướng"
                className="-ml-1 rounded-lg p-2 text-[#5B6B84] transition-colors hover:bg-[#F1F5F9] hover:text-[#0B1220] lg:hidden cursor-pointer"
              >
                <Menu className="h-[18px] w-[18px]" />
              </button>

              <nav
                aria-label="Vị trí hiện tại"
                className="hidden min-w-0 items-center gap-1.5 sm:flex"
              >
                <span className="whitespace-nowrap text-[11.5px] font-medium text-[#94A3B8]">
                  DataShield
                </span>
                <ChevronRight className="h-3 w-3 shrink-0 text-[#CBD5E1]" />
                <span className="whitespace-nowrap text-[11.5px] font-semibold text-[#0B1220]">
                  {moduleMeta.label}
                </span>
                <span
                  className="mx-1 hidden h-3 w-px shrink-0 bg-[#E3E9F2] xl:block"
                  aria-hidden="true"
                />
                <span className="hidden max-w-[320px] truncate text-[11.5px] text-[#5B6B84] xl:inline">
                  {dossierState.company.companyName}
                </span>
              </nav>

              <span className="truncate text-[12.5px] font-semibold text-[#0B1220] sm:hidden">
                {moduleMeta.label}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {hydrated && (
                <span className="mr-1 hidden items-center gap-1.5 whitespace-nowrap text-[10.5px] font-medium text-[#5B6B84] xl:inline-flex">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" aria-hidden="true" />
                  Đã lưu tự động
                </span>
              )}

              <button
                type="button"
                onClick={handleExportJsonDraft}
                title="Lưu bản nháp .JSON về máy"
                aria-label="Lưu bản nháp JSON về máy"
                className="inline-flex items-center gap-1 rounded-lg border border-[#E3E9F2] bg-white px-2 py-1.5 text-[11px] font-medium text-[#5B6B84] transition-colors hover:border-[#CBD5E1] hover:text-[#0B1220] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Lưu nháp</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Mở bản nháp .JSON từ máy"
                aria-label="Mở bản nháp JSON từ máy"
                className="inline-flex items-center gap-1 rounded-lg border border-[#E3E9F2] bg-white px-2 py-1.5 text-[11px] font-medium text-[#5B6B84] transition-colors hover:border-[#CBD5E1] hover:text-[#0B1220] cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Mở nháp</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportJsonDraft}
                className="hidden"
              />

              <Button size="sm" variant="primary" onClick={handleExportDocx}>
                <FileDown className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Xuất hồ sơ .DOCX</span>
                <span className="sm:hidden">Xuất</span>
              </Button>
            </div>
          </div>
        </header>

        {/* =============================================================== */}
        {/* MAIN                                                             */}
        {/* =============================================================== */}
        <main className="mx-auto w-full max-w-[1440px] space-y-4 px-3 py-4 sm:px-6 sm:py-5">
          {/* Page header for every module except the dashboard */}
          {activeModule !== "overview" && (
            <section className="ds-panel flex flex-wrap items-start justify-between gap-3 px-4 py-4 sm:px-5">
              <div className="flex min-w-0 items-start gap-3">
                <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#DBEAFE] bg-[#EFF6FF] text-[#2563EB]">
                  <moduleMeta.icon className="h-[18px] w-[18px]" />
                </div>
                <div className="min-w-0">
                  <div className="ds-eyebrow">{moduleMeta.eyebrow}</div>
                  <h1 className="ds-display mt-0.5 text-[19px] leading-tight sm:text-[21px]">
                    {moduleMeta.title}
                  </h1>
                  <p className="mt-1 max-w-[82ch] text-[12px] leading-relaxed text-[#5B6B84]">
                    {moduleMeta.description}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
                {renderHeaderStatus()}
              </div>
            </section>
          )}

          {/* ------------------------- OVERVIEW ------------------------- */}
          {activeModule === "overview" && (
            <OverviewModule
              state={dossierState}
              evaluation={evaluation}
              consentRecordCount={consentRecords.length}
              dsarOpenCount={dsarOpenCount}
              piiShieldEnabled={piiShieldEnabled}
              onSelectModule={goToModule}
              onOpenDpiaStep={openDpiaStep}
              onExportDocx={handleExportDocx}
            />
          )}

          {/* ------------------------- WEBSCAN -------------------------- */}
          {activeModule === "webscan" && (
            <WebScanModule
              existingVendorIds={dossierState.selectedVendorIds}
              onSyncVendorsToDpia={handleSyncFromWebScan}
              onJumpToModule={goToModule}
            />
          )}

          {/* ------------------------- DPIA ----------------------------- */}
          {activeModule === "dpia" && (
            <>
              {evaluation.missingFields.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#FECDD3] bg-[#FFF7F8] px-3.5 py-2">
                  <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#9F1239]">
                    <AlertTriangle className="h-3.5 w-3.5 text-[#E11D48]" />
                    Cần bổ sung để đủ điều kiện nộp:
                  </span>
                  {evaluation.missingFields.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveStep(item.section)}
                      className="inline-flex items-center gap-1 rounded-full border border-[#FECDD3] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#BE123C] transition-colors hover:bg-[#FFE4E6] cursor-pointer"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-12">
                <div className="xl:col-span-5">
                  <QuestionnairePane
                    state={dossierState}
                    evaluation={evaluation}
                    activeStep={activeStep}
                    onStepChange={setActiveStep}
                    onChange={setDossierState}
                    onJumpToMarketplace={() => goToModule("marketplace")}
                    onOpenWebScan={() => goToModule("webscan")}
                    onNotify={showToast}
                  />
                </div>

                <div className="space-y-3 xl:sticky xl:top-[74px] xl:col-span-7">
                  <div className="ds-panel flex flex-wrap items-center justify-between gap-2 px-2.5 py-2">
                    <div
                      className="ds-scroll -mx-0.5 flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto rounded-xl bg-[#F1F5F9] p-1"
                      role="tablist"
                      aria-label="Chế độ xem"
                    >
                      {PREVIEW_TABS.map((tab) => {
                        const Icon = tab.icon;
                        const selected = previewSubTab === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={selected}
                            onClick={() => setPreviewSubTab(tab.id)}
                            className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11.5px] font-semibold transition-all cursor-pointer ${
                              selected
                                ? "bg-white text-[#1D4ED8] shadow-[0_1px_2px_rgba(11,18,32,0.08)]"
                                : "text-[#5B6B84] hover:text-[#0B1220]"
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5" />
                            <span>
                              {tab.id === "diagram"
                                ? `${tab.label} (${evaluation.crossBorderVendors.length})`
                                : tab.label}
                            </span>
                            {tab.id === "guide" && riskIssueCount > 0 && (
                              <span className="rounded-full border border-[#FECDD3] bg-[#FFF1F2] px-1.5 text-[9.5px] font-bold tabular-nums text-[#E11D48]">
                                {riskIssueCount}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <Button size="sm" variant="secondary" onClick={() => goToModule("marketplace")}>
                      <Scale className="h-3.5 w-3.5" />
                      <span>Gửi luật sư</span>
                    </Button>
                  </div>

                  {previewSubTab === "diagram" ? (
                    <DataFlowDiagram state={dossierState} evaluation={evaluation} />
                  ) : previewSubTab === "guide" ? (
                    <SubmissionGuidePanel
                      state={dossierState}
                      evaluation={evaluation}
                      onAddSecurityMeasure={handleAddSecurityMeasure}
                      onExportDocx={handleExportDocx}
                      onSwitchModule={goToModule}
                    />
                  ) : previewSubTab === "policy" ? (
                    <PolicyAndBannerStudio
                      state={dossierState}
                      evaluation={evaluation}
                      onNotify={showToast}
                      onSwitchModule={goToModule}
                    />
                  ) : (
                    <DossierPreviewA4
                      state={dossierState}
                      evaluation={evaluation}
                      paywallLocked={isPaywallLocked}
                      lawyerApprovedBy={lawyerApprovedBy}
                      onExportDocx={handleExportDocx}
                      onExportPdf={handleExportPdf}
                      onOpenPaywall={() => {
                        setPaywallTier("self_serve");
                        setPaywallOpen(true);
                      }}
                      onEscalateToExpert={() => goToModule("marketplace")}
                    />
                  )}
                </div>
              </div>
            </>
          )}

          {/* ------------------------- CONSENT -------------------------- */}
          {activeModule === "consent" && (
            <ConsentVaultModule
              state={dossierState}
              evaluation={evaluation}
              records={consentRecords}
              onAppendRecord={(rec) => {
                setConsentRecords((prev) => [...prev, rec]);
                showToast(`Đã ghi nhận biên nhận ${rec.id} (SHA-256)`);
              }}
              onSyncMeasureToDpia={handleAddSecurityMeasure}
            />
          )}

          {/* ------------------------- DSAR ----------------------------- */}
          {activeModule === "dsar" && (
            <DsarDeskModule
              state={dossierState}
              tickets={dsarTickets}
              onCreateTicket={(ticket) => setDsarTickets((prev) => [ticket, ...prev])}
              onUpdateTicketStatus={(id, status) =>
                setDsarTickets((prev) =>
                  prev.map((t) => (t.id === id ? { ...t, status } : t))
                )
              }
              onNotify={showToast}
            />
          )}

          {/* ------------------------- PII SHIELD ----------------------- */}
          {activeModule === "pii" && (
            <PiiShieldModule
              evaluation={evaluation}
              onSyncMeasureToDpia={handleAddSecurityMeasure}
              onNotify={showToast}
            />
          )}

          {/* ------------------------- DPA CONTRACT --------------------- */}
          {activeModule === "contract" && (
            <DpaContractModule
              evaluation={evaluation}
              onSyncMeasureToDpia={handleAddSecurityMeasure}
              onNotify={showToast}
            />
          )}

          {/* ------------------------- MARKETPLACE ---------------------- */}
          {activeModule === "marketplace" && (
            <MarketplaceWorkspace
              state={dossierState}
              evaluation={evaluation}
              paywallLocked={isPaywallLocked}
              queue={expertQueue}
              onEscalate={handleEscalateToExpert}
              onUpdateClauseStatus={handleUpdateClauseStatus}
              onSignOffCase={handleSignOffCase}
              onOpenPaywallWithTier={(tier, expertName) => {
                setPendingExpertName(expertName ?? null);
                setPaywallTier(tier);
                setPaywallOpen(true);
              }}
              onExportDocx={handleExportDocx}
            />
          )}
        </main>

        {/* =============================================================== */}
        {/* FOOTER                                                          */}
        {/* =============================================================== */}
        <footer className="mt-6 border-t border-[#E3E9F2] bg-white/70 px-4 py-4 sm:px-6">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 text-[10.5px] text-[#94A3B8]">
            <span className="inline-flex items-center gap-1.5">
              <Save className="h-3 w-3" />
              Bản nháp được lưu trên trình duyệt này. Xuất .DOCX để chia sẻ với nhóm hoặc luật sư.
            </span>
            <span>DataShield VN · Luật 91/2025/QH15 &amp; NĐ 356/2025/NĐ-CP</span>
          </div>
        </footer>
      </div>

      {/* ================================================================= */}
      {/* TOAST                                                             */}
      {/* ================================================================= */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="ds-rise fixed bottom-5 left-1/2 z-[60] flex max-w-[92vw] -translate-x-1/2 items-center gap-2 rounded-xl border border-[#1E293B] bg-[#0B1220] px-4 py-2.5 text-[12px] font-medium text-white shadow-[0_18px_40px_-20px_rgba(11,18,32,0.7)] lg:left-auto lg:right-6 lg:translate-x-0"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#34D399]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* VietQR + Simulated SePay Modal */}
      <PaywallModal
        open={paywallOpen}
        onClose={() => setPaywallOpen(false)}
        selectedTier={paywallTier}
        onSelectTier={setPaywallTier}
        companyTaxCode={dossierState.company.taxCode}
        onPaymentConfirmed={handlePaymentConfirmed}
      />
    </div>
  );
}
