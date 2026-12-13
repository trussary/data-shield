"use client";

import { useEffect, useState } from "react";
import {
  Clock,
  CreditCard,
  Database,
  FileBadge2,
  GitBranch,
  Lock,
  Radar,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import {
  GENESIS_HASH,
  createCryptographicReceipt,
  formatVietnamTimestamp,
} from "@/features/consent-vault/lib/crypto";
import {
  POLICY_DELTA_RELEASES,
  PRODUCT_SCENARIOS,
  generateInitialAuditReceipts,
  getScenarioWithDelta,
} from "@/features/consent-vault/lib/scenarios";
import type {
  ActiveSubscription,
  ConsentAction,
  ConsentReceipt,
  DsrDownstreamTarget,
  DsrTicket,
  ScenarioId,
  StudioConfig,
} from "@/features/consent-vault/lib/types";
import { A05CertificateModal } from "./A05CertificateModal";
import { AuditVault } from "./AuditVault";
import { ComplianceScanner } from "./ComplianceScanner";
import { DsrSlaPortal } from "./DsrSlaPortal";
import { LifecycleAnalytics } from "./LifecycleAnalytics";
import { LiveStudio } from "./LiveStudio";
import { PricingVietQR } from "./PricingVietQR";

export type ActiveTab =
  | "studio"
  | "scanner"
  | "lifecycle"
  | "vault"
  | "dsr"
  | "pricing";

interface ConsentVaultAppProps {
  /** Render only the working area (no own sidebar / brand header). */
  embedded?: boolean;
  activeTab?: ActiveTab;
  onTabChange?: (tab: ActiveTab) => void;
}

const STORAGE_KEY = "consentvault_vn_state_v3";
const LEGACY_STORAGE_KEY_V2 = "consentvault_vn_state_v2";

const DEFAULT_CONFIG: StudioConfig = {
  scenarioId: "zalo-fnb",
  platform: "zalo-mini-app",
  accentColor: "#0A0A0B",
  policyVersion: "v2.4 - 12/2026",
  guardrails: {
    blockDefaultOptIn: true,
    requireGranularPurposes: true,
    blockForeignTrackersPrior: true,
    smartQuarantineReplay: true,
    googleConsentModeV2: true,
  },
};

function buildDownstreamTargets(scenarioId: ScenarioId): DsrDownstreamTarget[] {
  if (scenarioId === "fintech-saas") {
    return [
      {
        id: "zalo-zns-oa",
        name: "Zalo ZNS OA",
        channel: "Zalo Business Notification",
        endpoint: "business.openapi.zalo.me/v3/zns/optout",
        status: "PENDING",
      },
      {
        id: "meta-tiktok-audience",
        name: "Amplitude / Ads Custom Audience",
        channel: "Cross-Border Suppression Hook",
        endpoint: "api2.amplitude.com/2/userprivacy/delete",
        status: "PENDING",
      },
      {
        id: "crm-partner-sync",
        name: "CRM / Partner Bank Sync",
        channel: "3rd-Party Partner Revoke API",
        endpoint: "partners.finpulse.vn/v1/consent/revoke",
        status: "PENDING",
      },
    ];
  }

  return [
    {
      id: "zalo-zns-oa",
      name: "Zalo ZNS OA",
      channel: "Zalo Business Notification",
      endpoint: "business.openapi.zalo.me/v3/zns/optout",
      status: "PENDING",
    },
    {
      id: "meta-tiktok-audience",
      name: "Meta / TikTok Custom Audience",
      channel: "Ads Suppression Webhook",
      endpoint: "graph.facebook.com/v21.0/audiences/suppress",
      status: "PENDING",
    },
    {
      id: "crm-partner-sync",
      name: "CRM / Partner Sync",
      channel: "Omnichannel Data Bus",
      endpoint: "crm.consentvault-merchant.vn/v2/consent/revoke",
      status: "PENDING",
    },
  ];
}

function createDsrTicketFromReceipt(
  receipt: ConsentReceipt,
  customId?: string
): DsrTicket {
  const createdMs = Number.isNaN(new Date(receipt.timestampIso).getTime())
    ? Date.now()
    : new Date(receipt.timestampIso).getTime();
  const createdAt = new Date(createdMs);
  const responseDue = new Date(createdMs + 48 * 60 * 60 * 1000);
  const executionDue = new Date(createdMs + 15 * 24 * 60 * 60 * 1000);
  const suffix = Math.floor(1000 + Math.random() * 9000);

  return {
    id: customId ?? `DSR-${createdAt.getFullYear()}-${suffix}`,
    receiptId: receipt.id,
    subjectId: receipt.subjectId,
    merchantName: receipt.merchantName,
    scenarioId: receipt.scenarioId,
    platform: receipt.platform,
    createdAtIso: formatVietnamTimestamp(createdAt).iso,
    responseDueIso: formatVietnamTimestamp(responseDue).iso,
    executionDueIso: formatVietnamTimestamp(executionDue).iso,
    status: "OPEN",
    targets: buildDownstreamTargets(receipt.scenarioId),
  };
}

interface PersistedVaultState {
  receipts: ConsentReceipt[];
  dsrTickets: DsrTicket[];
  activeSubscription: ActiveSubscription | null;
  deltaReleaseActive?: boolean;
}

function hydrateReceiptGuardrailsSafe(
  receipts: ConsentReceipt[]
): ConsentReceipt[] {
  return receipts.map((r) => ({
    ...r,
    // Merge missing v3 guardrail booleans on top-level only; NEVER mutate canonicalPayload so existing SHA-256 hashes stay valid!
    guardrails: {
      blockDefaultOptIn: r.guardrails?.blockDefaultOptIn ?? true,
      requireGranularPurposes: r.guardrails?.requireGranularPurposes ?? true,
      blockForeignTrackersPrior:
        r.guardrails?.blockForeignTrackersPrior ?? true,
      smartQuarantineReplay: r.guardrails?.smartQuarantineReplay ?? true,
      googleConsentModeV2: r.guardrails?.googleConsentModeV2 ?? true,
    },
  }));
}

export function ConsentVaultApp({
  embedded = false,
  activeTab: controlledTab,
  onTabChange,
}: ConsentVaultAppProps = {}) {
  const [internalTab, setInternalTab] = useState<ActiveTab>("studio");
  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = (tab: ActiveTab) => {
    setInternalTab(tab);
    onTabChange?.(tab);
  };
  const [config, setConfig] = useState<StudioConfig>(DEFAULT_CONFIG);
  const [deltaReleaseActive, setDeltaReleaseActive] = useState(false);
  const [selectedPurposes, setSelectedPurposes] = useState<string[]>([]);
  const [subjectInput, setSubjectInput] = useState(
    PRODUCT_SCENARIOS["zalo-fnb"].sampleSubject.id
  );
  const [hasSubmittedConsent, setHasSubmittedConsent] = useState(false);
  const [lastAction, setLastAction] = useState<ConsentAction | null>(null);
  const [isMinting, setIsMinting] = useState(false);
  const [receipts, setReceipts] = useState<ConsentReceipt[]>([]);
  const [dsrTickets, setDsrTickets] = useState<DsrTicket[]>([]);
  const [latestMintedReceipt, setLatestMintedReceipt] =
    useState<ConsentReceipt | null>(null);
  const [inspectingReceipt, setInspectingReceipt] =
    useState<ConsentReceipt | null>(null);
  const [activeSubscription, setActiveSubscription] =
    useState<ActiveSubscription | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  const seedFreshDemoData = async () => {
    const seededReceipts = await generateInitialAuditReceipts();
    const revokedSeed = seededReceipts.find(
      (r) => r.id === "CVR-2026-A1045" || r.action === "REVOKED"
    );
    const seededTickets = revokedSeed
      ? [createDsrTicketFromReceipt(revokedSeed, "DSR-2026-1045")]
      : [];
    return { seededReceipts, seededTickets };
  };

  // Hydrate from localStorage (v3 with graceful v2 fallback) or seed real Web Crypto SHA-256 receipts on mount
  useEffect(() => {
    let mounted = true;

    const hydrate = async () => {
      try {
        const raw =
          window.localStorage.getItem(STORAGE_KEY) ??
          window.localStorage.getItem(LEGACY_STORAGE_KEY_V2);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<PersistedVaultState>;
          if (
            Array.isArray(parsed.receipts) &&
            parsed.receipts.length > 0 &&
            Array.isArray(parsed.dsrTickets)
          ) {
            if (mounted) {
              const safeReceipts = hydrateReceiptGuardrailsSafe(parsed.receipts);
              const restoredDelta = Boolean(parsed.deltaReleaseActive);
              setReceipts(safeReceipts);
              setDsrTickets(parsed.dsrTickets);
              setActiveSubscription(parsed.activeSubscription ?? null);
              setDeltaReleaseActive(restoredDelta);
              if (restoredDelta) {
                setConfig((prev) => ({
                  ...prev,
                  policyVersion:
                    POLICY_DELTA_RELEASES[prev.scenarioId].toVersion,
                }));
              }
              setIsHydrated(true);
            }
            return;
          }
        }
      } catch {
        // Ignore corrupt localStorage and re-seed cleanly
      }

      const { seededReceipts, seededTickets } = await seedFreshDemoData();
      if (mounted) {
        setReceipts(seededReceipts);
        setDsrTickets(seededTickets);
        setActiveSubscription(null);
        setDeltaReleaseActive(false);
        setIsHydrated(true);
      }
    };

    hydrate();
    return () => {
      mounted = false;
    };
  }, []);

  // Persist receipts, dsrTickets, activeSubscription & deltaReleaseActive safely after hydration
  useEffect(() => {
    if (!isHydrated) return;
    try {
      const stateToPersist: PersistedVaultState = {
        receipts,
        dsrTickets,
        activeSubscription,
        deltaReleaseActive,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stateToPersist));
    } catch {
      // Ignore storage quota errors
    }
  }, [isHydrated, receipts, dsrTickets, activeSubscription, deltaReleaseActive]);

  const currentScenario = getScenarioWithDelta(
    config.scenarioId,
    deltaReleaseActive
  );

  const handleResetDemoData = async () => {
    setIsResetting(true);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem(LEGACY_STORAGE_KEY_V2);
      const { seededReceipts, seededTickets } = await seedFreshDemoData();
      setReceipts(seededReceipts);
      setDsrTickets(seededTickets);
      setActiveSubscription(null);
      setDeltaReleaseActive(false);
      setLatestMintedReceipt(null);
      setInspectingReceipt(null);
      setConfig(DEFAULT_CONFIG);
      setSelectedPurposes([]);
      setSubjectInput(PRODUCT_SCENARIOS["zalo-fnb"].sampleSubject.id);
      setHasSubmittedConsent(false);
      setLastAction(null);
    } finally {
      setIsResetting(false);
    }
  };

  const handleSwitchScenario = (scenarioId: ScenarioId) => {
    const nextScenario = getScenarioWithDelta(scenarioId, deltaReleaseActive);
    const nextBlockDefault = config.guardrails.blockDefaultOptIn;
    setConfig((prev) => ({
      ...prev,
      scenarioId,
      platform: nextScenario.defaultPlatform,
      policyVersion: nextScenario.defaultPolicyVersion,
    }));
    setSubjectInput(nextScenario.sampleSubject.id);
    // Enforce NĐ 356: all checkboxes unchecked by default when blockDefaultOptIn is true
    setSelectedPurposes(
      nextBlockDefault ? [] : nextScenario.purposes.map((p) => p.id)
    );
    setHasSubmittedConsent(false);
    setLastAction(null);
  };

  const handleActivateDeltaRelease = (scenarioId: ScenarioId) => {
    const nextScenario = getScenarioWithDelta(scenarioId, true);
    setDeltaReleaseActive(true);
    setConfig((prev) => ({
      ...prev,
      scenarioId,
      platform: nextScenario.defaultPlatform,
      policyVersion: POLICY_DELTA_RELEASES[scenarioId].toVersion,
    }));
    setSubjectInput(nextScenario.sampleSubject.id);
    setSelectedPurposes([]);
    setHasSubmittedConsent(false);
    setLastAction(null);
    setActiveTab("studio");
  };

  const handleRevertDeltaRelease = () => {
    const baseScenario = PRODUCT_SCENARIOS[config.scenarioId];
    setDeltaReleaseActive(false);
    setConfig((prev) => ({
      ...prev,
      policyVersion: baseScenario.defaultPolicyVersion,
    }));
    setSelectedPurposes((prev) =>
      prev.filter((id) => baseScenario.purposes.some((p) => p.id === id))
    );
    setHasSubmittedConsent(false);
    setLastAction(null);
  };

  const handleApplyStudioFix = (scenarioId: ScenarioId) => {
    const nextScenario = getScenarioWithDelta(scenarioId, deltaReleaseActive);
    setConfig({
      scenarioId,
      platform: nextScenario.defaultPlatform,
      accentColor: nextScenario.defaultAccent,
      policyVersion: nextScenario.defaultPolicyVersion,
      guardrails: {
        blockDefaultOptIn: true,
        requireGranularPurposes: true,
        blockForeignTrackersPrior: true,
        smartQuarantineReplay: true,
        googleConsentModeV2: true,
      },
    });
    setSubjectInput(nextScenario.sampleSubject.id);
    setSelectedPurposes([]);
    setHasSubmittedConsent(false);
    setLastAction(null);
    setActiveTab("studio");
  };

  const handleConfigChange = (next: StudioConfig) => {
    if (next.guardrails.blockDefaultOptIn !== config.guardrails.blockDefaultOptIn) {
      setSelectedPurposes(
        next.guardrails.blockDefaultOptIn
          ? []
          : currentScenario.purposes.map((p) => p.id)
      );
      setHasSubmittedConsent(false);
      setLastAction(null);
    }
    setConfig(next);
  };

  const handleTogglePurpose = (purposeId: string) => {
    setSelectedPurposes((prev) =>
      prev.includes(purposeId)
        ? prev.filter((id) => id !== purposeId)
        : [...prev, purposeId]
    );
    if (lastAction === "REVOKED") {
      setLastAction(null);
      setHasSubmittedConsent(false);
    }
  };

  const handleSubmitConsent = async (action: ConsentAction) => {
    setIsMinting(true);
    try {
      const previousHash = receipts[0]?.receiptHash ?? GENESIS_HASH;

      const effectiveSelected =
        action === "REVOKED" || action === "REJECT_ALL" ? [] : selectedPurposes;

      const receipt = await createCryptographicReceipt({
        scenario: currentScenario,
        platform: config.platform,
        policyVersion: config.policyVersion,
        guardrails: config.guardrails,
        subjectId: subjectInput.trim() || currentScenario.sampleSubject.id,
        subjectType: currentScenario.sampleSubject.type,
        ipAddress: currentScenario.sampleSubject.ip,
        userAgent:
          config.platform === "zalo-mini-app"
            ? "Zalo iOS 24.11.01 · zmp-sdk/2.42.0"
            : currentScenario.sampleSubject.device,
        selectedPurposeIds: effectiveSelected,
        action,
        previousHash,
        isNew: true,
      });

      if (action === "REVOKED" || action === "REJECT_ALL") {
        setSelectedPurposes([]);
        setHasSubmittedConsent(false);
      } else {
        setHasSubmittedConsent(true);
      }

      setLastAction(action);
      setLatestMintedReceipt(receipt);
      setReceipts((prev) => [
        receipt,
        ...prev.map((r) => ({ ...r, isNew: false })),
      ]);

      if (action === "REVOKED") {
        const newTicket = createDsrTicketFromReceipt(receipt);
        setDsrTickets((prev) => [newTicket, ...prev]);
      }
    } finally {
      setIsMinting(false);
    }
  };

  const handlePortalRevoke = async (
    subjectId: string,
    referenceReceipt: ConsentReceipt
  ): Promise<{ receipt: ConsentReceipt; ticket: DsrTicket }> => {
    const previousHash = receipts[0]?.receiptHash ?? GENESIS_HASH;

    const receipt = await createCryptographicReceipt({
      scenario: getScenarioWithDelta(
        referenceReceipt.scenarioId,
        referenceReceipt.policyVersion.toLowerCase().includes("v2.5")
      ),
      platform: referenceReceipt.platform,
      policyVersion: referenceReceipt.policyVersion,
      guardrails: {
        blockDefaultOptIn: true,
        requireGranularPurposes: true,
        blockForeignTrackersPrior: true,
        smartQuarantineReplay: true,
        googleConsentModeV2: true,
      },
      subjectId,
      subjectType: referenceReceipt.subjectType,
      ipAddress: referenceReceipt.ipAddress,
      userAgent: "ConsentVault Self-Service Portal · End-User DSR",
      selectedPurposeIds: [],
      action: "REVOKED",
      previousHash,
      isNew: true,
    });

    const ticket = createDsrTicketFromReceipt(receipt);

    setReceipts((prev) => [
      receipt,
      ...prev.map((r) => ({ ...r, isNew: false })),
    ]);
    setDsrTickets((prev) => [ticket, ...prev]);

    return { receipt, ticket };
  };

  const handleTicketPropagated = (
    ticketId: string,
    payload: {
      propagatedAtIso: string;
      completionProofHash: string;
      results: Array<{
        id: string;
        status: "PROPAGATED";
        propagatedAtIso: string;
        webhookSignature: string;
      }>;
    }
  ) => {
    setDsrTickets((prev) =>
      prev.map((ticket) => {
        if (ticket.id !== ticketId) return ticket;
        const resultMap = new Map(payload.results.map((r) => [r.id, r]));
        return {
          ...ticket,
          status: "COMPLETED",
          completedAtIso: payload.propagatedAtIso,
          completionProofHash: payload.completionProofHash,
          targets: ticket.targets.map((target) => {
            const matched = resultMap.get(target.id);
            if (!matched) return target;
            return {
              ...target,
              status: "PROPAGATED",
              propagatedAtIso: matched.propagatedAtIso,
              webhookSignature: matched.webhookSignature,
            };
          }),
        };
      })
    );
  };

  const chainHeadHash = receipts[0]?.receiptHash ?? "đang khởi tạo...";
  const openDsrCount = dsrTickets.filter((t) => t.status === "OPEN").length;

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    sublabel: string;
    icon: typeof SlidersHorizontal;
    badge?: string;
    badgeTone?: "default" | "alert";
  }> = [
    {
      id: "studio",
      label: "Live Studio & SDK",
      sublabel: "Zalo Mini App & Web",
      icon: SlidersHorizontal,
    },
    {
      id: "scanner",
      label: "Kiểm Toán & DPIA",
      sublabel: "Scanner & Mẫu 09",
      icon: Radar,
    },
    {
      id: "lifecycle",
      label: "Phiên Bản & Phân Tích",
      sublabel: "Policy Diff, Sync & Analytics",
      icon: GitBranch,
      badge: deltaReleaseActive ? "v2.5" : "v2.4",
    },
    {
      id: "vault",
      label: "Sổ Cái Bằng Chứng",
      sublabel: "Audit Vault SHA-256",
      icon: Database,
      badge: String(receipts.length),
    },
    {
      id: "dsr",
      label: "Quyền Chủ Thể & SLA",
      sublabel: "Rút đồng ý · 48h",
      icon: Clock,
      badge: openDsrCount > 0 ? `${openDsrCount} mở` : String(dsrTickets.length),
      badgeTone: openDsrCount > 0 ? "alert" : "default",
    },
    {
      id: "pricing",
      label: "Bảng Giá & VietQR",
      sublabel: "MAU & B2B Webhook",
      icon: CreditCard,
      badge: activeSubscription ? activeSubscription.planName : undefined,
    },
  ];

  const headerCopy: Record<ActiveTab, { title: string; subtitle: string }> = {
    studio: {
      title: "Live Studio — Cấu hình SDK & Mô phỏng Đồng ý Tức thì",
      subtitle:
        "Tương tác trực tiếp với Zalo Mini App & Web Banner để quan sát chặn Pixel và sinh biên lai SHA-256 theo thời gian thực.",
    },
    scanner: {
      title: "Kiểm Toán Tuân Thủ NĐ 356 & Trình Khởi Tạo Hồ Sơ CTIA (Mẫu 09)",
      subtitle:
        "Quét trực tiếp website phát hiện Meta/TikTok Pixel, checkbox đánh dấu sẵn và tự động xuất Hồ sơ chuyển dữ liệu ra nước ngoài Mẫu 09.",
    },
    lifecycle: {
      title: "Quản Trị Phiên Bản Điều Khoản, Đồng Bộ Đa Kênh & Phân Tích Opt-in",
      subtitle:
        "So sánh Policy Diff (v2.4 → v2.5), kiểm thử Server-Side Guard (/api/consent/state) và đo lường tỷ lệ đồng ý không Dark Pattern.",
    },
    vault: {
      title: "Sổ Cái Bằng Chứng Thanh Tra (Cryptographic Audit Vault)",
      subtitle:
        "Tra cứu, kiểm chứng toàn vẹn chuỗi băm SHA-256, xuất CSV/JSON và cấp Biên bản đối chứng Cục A05 theo Điều 6 NĐ 356/2025/NĐ-CP.",
    },
    dsr: {
      title: "Quyền Chủ Thể Dữ Liệu (DSR) & Hàng Đợi Ngắt Kết Nối SLA 48 Giờ",
      subtitle:
        "Quản lý yêu cầu rút lại sự đồng ý trong hạn 02 ngày làm việc, phát Webhook ký số HMAC-SHA256 và mô phỏng Cổng Tự Tra Cứu End-User.",
    },
    pricing: {
      title: "Bảng Giá theo MAU & Thanh Toán VietQR B2B",
      subtitle:
        "Mô phỏng chi phí theo MAU thực tế, tạo mã VietQR NAPAS 247 và kích hoạt Production API Key tức thì.",
    },
  };

  const mainContent = activeTab === "studio" ? (
    <LiveStudio
      config={config}
      onConfigChange={handleConfigChange}
      onSwitchScenario={handleSwitchScenario}
      selectedPurposes={selectedPurposes}
      onTogglePurpose={handleTogglePurpose}
      subjectInput={subjectInput}
      onSubjectInputChange={setSubjectInput}
      hasSubmittedConsent={hasSubmittedConsent}
      lastAction={lastAction}
      latestReceipt={latestMintedReceipt}
      isMinting={isMinting}
      deltaReleaseActive={deltaReleaseActive}
      onSubmitConsent={handleSubmitConsent}
      onJumpToVault={() => setActiveTab("vault")}
      onJumpToLifecycle={() => setActiveTab("lifecycle")}
      onInspectReceipt={(r) => setInspectingReceipt(r)}
    />
  ) : activeTab === "scanner" ? (
    <ComplianceScanner
      config={config}
      onApplyStudioFix={handleApplyStudioFix}
    />
  ) : activeTab === "lifecycle" ? (
    <LifecycleAnalytics
      receipts={receipts}
      activeScenarioId={config.scenarioId}
      deltaReleaseActive={deltaReleaseActive}
      onActivateDeltaRelease={handleActivateDeltaRelease}
      onRevertDeltaRelease={handleRevertDeltaRelease}
      onInspectReceipt={(r) => setInspectingReceipt(r)}
    />
  ) : activeTab === "vault" ? (
    <AuditVault
      receipts={receipts}
      onOpenCertificate={(r) => setInspectingReceipt(r)}
    />
  ) : activeTab === "dsr" ? (
    <DsrSlaPortal
      tickets={dsrTickets}
      receipts={receipts}
      onTicketPropagated={handleTicketPropagated}
      onPortalRevoke={handlePortalRevoke}
      onOpenCertificate={(r) => setInspectingReceipt(r)}
    />
  ) : (
    <PricingVietQR
      activeSubscription={activeSubscription}
      onSubscriptionActivated={(sub) => setActiveSubscription(sub)}
    />
  );

  if (embedded) {
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#5B6B84]">
            <span className="inline-flex items-center gap-1.5 font-medium text-[#047857]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
              Chuỗi băm đang hoạt động
            </span>
            <span className="text-[#CBD5E1]">·</span>
            <span className="ds-num">{receipts.length} biên nhận</span>
            <span className="hidden font-mono text-[10px] text-[#94A3B8] sm:inline">
              HEAD {chainHeadHash.slice(0, 16)}…
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="hidden rounded-md border border-[#E3E9F2] bg-white px-2 py-1 text-[10.5px] font-medium text-[#475569] sm:inline">
              {activeSubscription ? `${activeSubscription.planName} Active` : "Sandbox v3"}
            </span>
            <button
              type="button"
              disabled={isResetting}
              onClick={handleResetDemoData}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E3E9F2] bg-white px-2.5 py-1 text-[10.5px] font-medium text-[#475569] transition-colors hover:border-[#CBD5E1] hover:text-[#0B1220] disabled:opacity-50"
            >
              <RotateCcw className="h-3 w-3" />
              {isResetting ? "Đang khôi phục…" : "Khôi phục dữ liệu mẫu"}
            </button>
            {receipts[0] ? (
              <button
                type="button"
                onClick={() => setInspectingReceipt(receipts[0])}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-1 text-[10.5px] font-semibold text-[#1D4ED8] transition-colors hover:bg-[#DBEAFE]"
              >
                <FileBadge2 className="h-3 w-3" />
                Biên bản A05 mới nhất
              </button>
            ) : null}
          </div>
        </div>

        {mainContent}

        <A05CertificateModal
          receipt={inspectingReceipt}
          onClose={() => setInspectingReceipt(null)}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col rounded-2xl border border-[#E3E9F2] bg-[#FAFAFA] overflow-hidden lg:flex-row">
      {/* Crisp Carbon / Obsidian Sidebar (#0A0A0B) */}
      <aside className="flex w-full shrink-0 flex-col justify-between border-b border-[#27272A] bg-[#0A0A0B] text-white lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:border-b-0 lg:border-r">
        <div>
          {/* Brand Header */}
          <div className="flex items-center justify-between border-b border-[#1F1F23] px-5 py-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#27272A] bg-white text-[#0A0A0B]">
                <Lock className="h-4 w-4 stroke-[2.25]" />
              </div>
              <div>
                <p className="text-sm font-bold tracking-tight text-white">
                  ConsentVault VN
                </p>
                <p className="font-mono text-[10px] text-[#A1A1AA]">
                  ĐIỀU 6 · NĐ 356/2025
                </p>
              </div>
            </div>
            <span className="rounded border border-[#10B981]/30 bg-[#10B981]/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#6EE7B7] lg:hidden">
              v3 LIVE
            </span>
          </div>

          {/* Primary Navigation */}
          <nav
            aria-label="Điều hướng chính"
            className="flex gap-1 overflow-x-auto p-3 lg:flex-col lg:space-y-1"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex shrink-0 items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                    active
                      ? "bg-[#18181B] text-white ring-1 ring-[#27272A]"
                      : "text-[#A1A1AA] hover:bg-[#141416] hover:text-white"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? "text-white" : "text-[#71717A]"
                      }`}
                    />
                    <div>
                      <p className="text-xs font-semibold leading-none">
                        {item.label}
                      </p>
                      <p className="mt-1 hidden text-[10px] text-[#71717A] lg:block">
                        {item.sublabel}
                      </p>
                    </div>
                  </div>
                  {item.badge ? (
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${
                        item.badgeTone === "alert"
                          ? "bg-[#F59E0B] text-[#0A0A0B]"
                          : active
                            ? "bg-[#10B981] text-[#0A0A0B]"
                            : "bg-[#27272A] text-[#E4E4E7]"
                      }`}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Ledger Telemetry Box (Desktop) */}
        <div className="hidden border-t border-[#1F1F23] p-4 lg:block">
          <div className="rounded-lg border border-[#27272A] bg-[#111113] p-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold text-[#6EE7B7]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                HASH CHAIN ACTIVE
              </span>
              <span className="font-mono text-[10px] text-[#71717A] tabular-nums">
                {receipts.length} logs
              </span>
            </div>
            <p className="mt-2 truncate font-mono text-[10px] text-[#A1A1AA]">
              HEAD: {chainHeadHash.slice(0, 20)}…
            </p>
            <div className="mt-2.5 flex items-center justify-between border-t border-[#27272A] pt-2 text-[10px]">
              <span className="text-[#71717A]">Workspace Plan</span>
              <span className="font-mono font-semibold text-white">
                {activeSubscription
                  ? `${activeSubscription.planName} Active`
                  : "Sandbox v3"}
              </span>
            </div>
            <button
              type="button"
              disabled={isResetting}
              onClick={handleResetDemoData}
              className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-md border border-[#27272A] bg-[#18181B] px-2.5 py-1.5 font-mono text-[10px] font-medium text-[#A1A1AA] transition-colors hover:border-[#3F3F46] hover:text-white disabled:opacity-50"
            >
              <RotateCcw className="h-3 w-3" />
              {isResetting ? "Đang khôi phục..." : "Khôi phục dữ liệu mẫu"}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Ultra-Light Workspace (#FAFAFA) */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Workspace Header */}
        <header className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E4E7] bg-white/95 px-5 py-3.5 backdrop-blur-xs">
          <div>
            <h1 className="text-base font-bold tracking-tight text-[#0A0A0B]">
              {headerCopy[activeTab].title}
            </h1>
            <p className="text-xs text-[#71717A]">
              {headerCopy[activeTab].subtitle}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-1.5 font-mono text-[11px] font-medium text-[#3F3F46] sm:inline-flex">
              <ShieldCheck className="h-3.5 w-3.5 text-[#10B981]" />
              Web Crypto + Node SHA-256
            </span>
            {receipts[0] ? (
              <button
                type="button"
                onClick={() => setInspectingReceipt(receipts[0])}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-3 py-1.5 text-xs font-semibold text-[#0A0A0B] transition-colors hover:bg-[#F4F4F5]"
              >
                <FileBadge2 className="h-3.5 w-3.5" />
                Xuất Biên bản A05 mới nhất
              </button>
            ) : null}
          </div>
        </header>

        {/* Main Content Container */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 p-5">
          {mainContent}
        </main>
      </div>

      {/* Global A05 Inspector Certificate Modal (<dialog>) */}
      <A05CertificateModal
        receipt={inspectingReceipt}
        onClose={() => setInspectingReceipt(null)}
      />
    </div>
  );
}
