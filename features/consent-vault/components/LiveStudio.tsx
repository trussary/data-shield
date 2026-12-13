"use client";

import { useState, type CSSProperties } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Ban,
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  FileCheck2,
  GitBranch,
  Globe,
  Lock,
  Play,
  Radio,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Terminal,
  Trash2,
  Unlock,
  UserCheck,
  Wifi,
  Zap,
} from "lucide-react";
import {
  POLICY_DELTA_RELEASES,
  SCENARIO_EVENT_TRIGGERS,
  SCENARIO_LIST,
  generateSdkSnippet,
  getScenarioWithDelta,
} from "@/features/consent-vault/lib/scenarios";
import type {
  ConsentAction,
  ConsentReceipt,
  ProductScenario,
  QuarantinedEvent,
  ScenarioId,
  StudioConfig,
} from "@/features/consent-vault/lib/types";

interface LiveStudioProps {
  config: StudioConfig;
  onConfigChange: (next: StudioConfig) => void;
  onSwitchScenario: (scenarioId: ScenarioId) => void;
  selectedPurposes: string[];
  onTogglePurpose: (purposeId: string) => void;
  subjectInput: string;
  onSubjectInputChange: (val: string) => void;
  hasSubmittedConsent: boolean;
  lastAction: ConsentAction | null;
  latestReceipt: ConsentReceipt | null;
  isMinting: boolean;
  deltaReleaseActive: boolean;
  onSubmitConsent: (action: ConsentAction) => Promise<void>;
  onJumpToVault: () => void;
  onJumpToLifecycle: () => void;
  onInspectReceipt: (receipt: ConsentReceipt) => void;
}

const ACCENT_PRESETS = [
  { label: "Obsidian", hex: "#0A0A0B" },
  { label: "Zalo Blue", hex: "#0068FF" },
  { label: "Emerald", hex: "#059669" },
  { label: "Slate", hex: "#334155" },
  { label: "Crimson", hex: "#DC2626" },
  { label: "Amber", hex: "#D97706" },
];

function formatClockMs(date: Date): string {
  const vnOffsetMs = 7 * 60 * 60 * 1000;
  const vn = new Date(date.getTime() + vnOffsetMs);
  const hh = String(vn.getUTCHours()).padStart(2, "0");
  const mm = String(vn.getUTCMinutes()).padStart(2, "0");
  const ss = String(vn.getUTCSeconds()).padStart(2, "0");
  const ms = String(vn.getUTCMilliseconds()).padStart(3, "0");
  return `${hh}:${mm}:${ss}.${ms}`;
}

export function LiveStudio({
  config,
  onConfigChange,
  onSwitchScenario,
  selectedPurposes,
  onTogglePurpose,
  subjectInput,
  onSubjectInputChange,
  hasSubmittedConsent,
  lastAction,
  latestReceipt,
  isMinting,
  deltaReleaseActive,
  onSubmitConsent,
  onJumpToVault,
  onJumpToLifecycle,
  onInspectReceipt,
}: LiveStudioProps) {
  const [codeTab, setCodeTab] = useState<"web-script" | "zalo-sdk" | "verify-api">(
    config.platform === "zalo-mini-app" ? "zalo-sdk" : "web-script"
  );
  const [copiedCode, setCopiedCode] = useState(false);
  const [policyExpanded, setPolicyExpanded] = useState(false);
  const [quarantineBuffer, setQuarantineBuffer] = useState<QuarantinedEvent[]>([]);

  const scenario: ProductScenario = getScenarioWithDelta(
    config.scenarioId,
    deltaReleaseActive
  );
  const deltaRelease = POLICY_DELTA_RELEASES[config.scenarioId];
  const eventTriggers = SCENARIO_EVENT_TRIGGERS[config.scenarioId];

  const isCompliantConfig =
    config.guardrails.blockDefaultOptIn &&
    config.guardrails.requireGranularPurposes &&
    config.guardrails.blockForeignTrackersPrior;

  // Evaluate live script/tracker gate status
  const evaluatedScripts = scenario.scripts.map((script) => {
    const isPurposeSelected = selectedPurposes.includes(script.requiredPurposeId);
    const isAllowed =
      lastAction === "REVOKED" || lastAction === "REJECT_ALL"
        ? false
        : !config.guardrails.blockForeignTrackersPrior
          ? true
          : hasSubmittedConsent && isPurposeSelected;

    return {
      ...script,
      status: isAllowed ? ("ALLOWED" as const) : ("BLOCKED" as const),
      pendingGrant:
        !hasSubmittedConsent &&
        config.guardrails.blockForeignTrackersPrior &&
        isPurposeSelected,
    };
  });

  const allowedCount = evaluatedScripts.filter(
    (s) => s.status === "ALLOWED"
  ).length;
  const blockedCount = evaluatedScripts.length - allowedCount;

  // Google Consent Mode v2 live signal state
  const effectiveGrantedIds =
    lastAction === "REVOKED" || lastAction === "REJECT_ALL"
      ? []
      : !config.guardrails.blockForeignTrackersPrior
        ? scenario.purposes.map((p) => p.id)
        : hasSubmittedConsent
          ? selectedPurposes
          : [];

  const gcmSignals: Array<{
    key: "ad_storage" | "analytics_storage" | "ad_user_data" | "ad_personalization";
    state: "granted" | "denied";
  }> = [
    {
      key: "ad_storage",
      state: effectiveGrantedIds.some((id) =>
        [
          "zns_promo",
          "ecom_social_pixel",
          "partner_sharing",
          "ai_personalization",
        ].includes(id)
      )
        ? "granted"
        : "denied",
    },
    {
      key: "analytics_storage",
      state: effectiveGrantedIds.some((id) =>
        [
          "zalo_phone_loyalty",
          "ecom_shipping_cookie",
          "ekyc_cccd",
          "ai_credit_scoring",
        ].includes(id)
      )
        ? "granted"
        : "denied",
    },
    {
      key: "ad_user_data",
      state: effectiveGrantedIds.some((id) =>
        ["zns_promo", "ecom_remarketing", "partner_sharing"].includes(id)
      )
        ? "granted"
        : "denied",
    },
    {
      key: "ad_personalization",
      state: effectiveGrantedIds.some((id) =>
        [
          "zmp_gps_location",
          "ecom_social_pixel",
          "ai_credit_scoring",
          "ai_personalization",
        ].includes(id)
      )
        ? "granted"
        : "denied",
    },
  ];

  const quarantinedCount = quarantineBuffer.filter(
    (e) => e.status === "QUARANTINED"
  ).length;
  const replayedCount = quarantineBuffer.filter(
    (e) => e.status === "REPLAYED"
  ).length;
  const purgedCount = quarantineBuffer.filter(
    (e) => e.status === "PURGED"
  ).length;

  const snippet = generateSdkSnippet(config, scenario, codeTab);

  const handleCopySnippet = async () => {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Clipboard fallback ignored silently
    }
  };

  const handleFireSimulatedEvent = (triggerId: string) => {
    const trigger = eventTriggers.find((t) => t.id === triggerId);
    if (!trigger) return;

    const targetScript =
      evaluatedScripts.find((s) => s.id === trigger.targetScriptId) ??
      evaluatedScripts[0];
    if (!targetScript) return;

    const isAllowed = targetScript.status === "ALLOWED";
    const capturedAt = formatClockMs(new Date());
    const id = `ev_${Date.now().toString(36)}_${Math.floor(Math.random() * 999)}`;

    let nextEvent: QuarantinedEvent;
    if (isAllowed) {
      nextEvent = {
        id,
        eventName: trigger.eventName,
        targetScriptId: targetScript.id,
        targetScriptName: targetScript.name,
        requiredPurposeId: targetScript.requiredPurposeId,
        payloadPreview: trigger.payloadPreview,
        capturedAt,
        status: "SENT_DIRECT",
        bytesSent: new TextEncoder().encode(trigger.payloadPreview).length + 286,
        latencyMs: 11 + Math.floor(Math.random() * 9),
      };
    } else if (config.guardrails.smartQuarantineReplay) {
      nextEvent = {
        id,
        eventName: trigger.eventName,
        targetScriptId: targetScript.id,
        targetScriptName: targetScript.name,
        requiredPurposeId: targetScript.requiredPurposeId,
        payloadPreview: trigger.payloadPreview,
        capturedAt,
        status: "QUARANTINED",
        bytesSent: 0,
      };
    } else {
      nextEvent = {
        id,
        eventName: trigger.eventName,
        targetScriptId: targetScript.id,
        targetScriptName: targetScript.name,
        requiredPurposeId: targetScript.requiredPurposeId,
        payloadPreview: trigger.payloadPreview,
        capturedAt,
        status: "PURGED",
        bytesSent: 0,
        droppedDirect: true,
      };
    }

    setQuarantineBuffer((prev) => [nextEvent, ...prev].slice(0, 14));
  };

  const settleQuarantineBuffer = (
    action: ConsentAction,
    grantedPurposeIds: string[]
  ) => {
    setQuarantineBuffer((prev) =>
      prev.map((event, idx) => {
        if (event.status !== "QUARANTINED") return event;
        if (
          action === "REJECT_ALL" ||
          action === "REVOKED" ||
          !grantedPurposeIds.includes(event.requiredPurposeId)
        ) {
          return {
            ...event,
            status: "PURGED",
            bytesSent: 0,
            droppedDirect: false,
          };
        }
        return {
          ...event,
          status: "REPLAYED",
          bytesSent: new TextEncoder().encode(event.payloadPreview).length + 294,
          latencyMs: 10 + ((idx * 3) % 9),
        };
      })
    );
  };

  const handleConfirmClick = async () => {
    const action: ConsentAction =
      selectedPurposes.length === 0
        ? "REJECT_ALL"
        : selectedPurposes.length === scenario.purposes.length
          ? "OPT_IN_ALL"
          : "OPT_IN_PARTIAL";

    const grantedIds = action === "REJECT_ALL" ? [] : [...selectedPurposes];
    await onSubmitConsent(action);
    settleQuarantineBuffer(action, grantedIds);
  };

  const handleRejectAllClick = async () => {
    await onSubmitConsent("REJECT_ALL");
    settleQuarantineBuffer("REJECT_ALL", []);
  };

  const handleRevokeClick = async () => {
    await onSubmitConsent("REVOKED");
    settleQuarantineBuffer("REVOKED", []);
  };

  const handlePlatformSwitch = (platform: "zalo-mini-app" | "web-banner") => {
    onConfigChange({ ...config, platform });
    setCodeTab(platform === "zalo-mini-app" ? "zalo-sdk" : "web-script");
  };

  const renderConsentControls = (compact = false) => (
    <div className={compact ? "space-y-2.5" : "space-y-3"}>
      {deltaReleaseActive ? (
        <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-[11px] text-[#92400E]">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold tracking-wide text-[#B45309]">
              <GitBranch className="h-3 w-3" />
              DELTA RE-CONSENT · {deltaRelease.fromVersion} → {deltaRelease.toVersion}
            </span>
            <button
              type="button"
              onClick={onJumpToLifecycle}
              className="font-mono text-[10px] font-semibold underline decoration-[#B45309]/50 underline-offset-2 hover:text-[#0A0A0B]"
            >
              Xem Policy Diff
            </button>
          </div>
          <p className="mt-1 leading-relaxed">
            Phiên bản <strong>v2.5</strong> bổ sung 01 mục đích mới (
            <code className="rounded bg-white/80 px-1 font-mono text-[10px] font-semibold text-[#0A0A0B]">
              {deltaRelease.addedPurpose.code}
            </code>
            ). Các mục đích đã đồng ý ở v2.4 được giữ nguyên trạng thái đối chứng.
          </p>
        </div>
      ) : null}

      {!config.guardrails.requireGranularPurposes ? (
        <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
            <div className="text-xs leading-relaxed text-[#991B1B]">
              <span className="font-semibold">
                Cảnh báo vi phạm Điều 6 NĐ 356:
              </span>{" "}
              Đang gộp toàn bộ {scenario.purposes.length} mục đích vào 1 ô duy
              nhất. Cơ quan thanh tra A05 coi sự đồng ý gộp chung là{" "}
              <strong>vô hiệu</strong>. Hãy bật lại{" "}
              <em>&ldquo;Tách riêng từng mục đích&rdquo;</em>.
            </div>
          </div>
          <label className="mt-2.5 flex min-h-[44px] cursor-pointer items-start gap-2.5 rounded-md border border-[#FECACA] bg-white px-3 py-2">
            <input
              type="checkbox"
              className="cv-checkbox mt-0.5"
              style={
                { "--checkbox-accent": config.accentColor } as CSSProperties
              }
              checked={selectedPurposes.length === scenario.purposes.length}
              onChange={() => {
                if (selectedPurposes.length === scenario.purposes.length) {
                  scenario.purposes.forEach((p) => {
                    if (selectedPurposes.includes(p.id)) onTogglePurpose(p.id);
                  });
                } else {
                  scenario.purposes.forEach((p) => {
                    if (!selectedPurposes.includes(p.id)) onTogglePurpose(p.id);
                  });
                }
              }}
            />
            <span className="text-xs font-medium text-[#0A0A0B]">
              Tôi đồng ý toàn bộ các mục đích xử lý dữ liệu và chia sẻ đối tác
              (Gộp chung — Không khuyến nghị)
            </span>
          </label>
        </div>
      ) : (
        scenario.purposes.map((purpose) => {
          const checked = selectedPurposes.includes(purpose.id);
          const isNewInDelta =
            deltaReleaseActive && purpose.id === deltaRelease.addedPurpose.id;
          const isLegacyV24 = deltaReleaseActive && !isNewInDelta;

          return (
            <label
              key={purpose.id}
              className={`group flex min-h-[44px] cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
                checked
                  ? "border-[#0A0A0B] bg-[#FAFAFA]"
                  : isNewInDelta
                    ? "border-[#10B981] bg-[#ECFDF5]/40 hover:border-[#059669]"
                    : "border-[#E4E4E7] bg-white hover:border-[#A1A1AA]"
              }`}
            >
              <input
                type="checkbox"
                className="cv-checkbox mt-0.5"
                style={
                  { "--checkbox-accent": config.accentColor } as CSSProperties
                }
                checked={checked}
                onChange={() => onTogglePurpose(purpose.id)}
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-semibold leading-snug text-[#0A0A0B]">
                    {purpose.title}
                  </span>
                  {isNewInDelta ? (
                    <span className="inline-flex items-center rounded bg-[#0A0A0B] px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wide text-[#6EE7B7]">
                      NEW IN v2.5
                    </span>
                  ) : null}
                  {isLegacyV24 ? (
                    <span className="inline-flex items-center rounded border border-[#E4E4E7] bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-[9px] font-medium text-[#52525B]">
                      Đã đồng ý ở v2.4
                    </span>
                  ) : null}
                  {purpose.isSensitiveData ? (
                    <span className="inline-flex items-center rounded border border-[#FDE68A] bg-[#FFFBEB] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#B45309]">
                      Dữ liệu nhạy cảm
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-[#52525B]">
                  {purpose.description}
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <span className="rounded bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-[10px] text-[#52525B]">
                    {purpose.code}
                  </span>
                  <span className="text-[10px] text-[#71717A]">
                    Lưu trữ: {purpose.retentionPeriod}
                  </span>
                </div>
              </div>
            </label>
          );
        })
      )}

      {/* Expandable Verbatim Policy Version Box */}
      <div className="rounded-lg border border-[#E4E4E7] bg-[#FAFAFA]">
        <button
          type="button"
          onClick={() => setPolicyExpanded((v) => !v)}
          className="flex w-full items-center justify-between px-3 py-2 text-left text-[11px] font-medium text-[#3F3F46] hover:text-[#0A0A0B]"
        >
          <span className="flex items-center gap-1.5">
            <FileCheck2 className="h-3.5 w-3.5 text-[#52525B]" />
            Nguyên văn Điều khoản phiên bản{" "}
            <code className="rounded border border-[#E4E4E7] bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#0A0A0B]">
              {config.policyVersion}
            </code>
          </span>
          {policyExpanded ? (
            <ChevronUp className="h-3.5 w-3.5 text-[#71717A]" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 text-[#71717A]" />
          )}
        </button>
        {policyExpanded ? (
          <div className="border-t border-[#E4E4E7] bg-white px-3 py-2.5 text-[11px] leading-relaxed whitespace-pre-line text-[#52525B]">
            <p className="mb-1.5 font-semibold text-[#0A0A0B]">
              {scenario.policyTitle}
            </p>
            {scenario.policyVerbatim}
          </div>
        ) : null}
      </div>

      {/* Equal-Weight Anti-Dark-Pattern Action Buttons */}
      <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
        <button
          type="button"
          disabled={isMinting}
          onClick={handleConfirmClick}
          style={{ backgroundColor: config.accentColor }}
          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3.5 py-2.5 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0B]"
        >
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
          {isMinting
            ? "Đang băm SHA-256..."
            : selectedPurposes.length === 0
              ? "Xác nhận Đồng ý (0/" + scenario.purposes.length + ")"
              : `Xác nhận Đồng ý (${selectedPurposes.length}/${scenario.purposes.length})`}
        </button>

        <button
          type="button"
          disabled={isMinting}
          onClick={handleRejectAllClick}
          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-[#0A0A0B] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#0A0A0B] transition-colors hover:bg-[#F4F4F5] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0B]"
        >
          <Ban className="h-3.5 w-3.5 shrink-0" />
          Từ chối tất cả
        </button>
      </div>

      <button
        type="button"
        disabled={isMinting}
        onClick={handleRevokeClick}
        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-semibold text-[#B91C1C] transition-colors hover:bg-[#FEE2E2] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EF4444]"
      >
        <RotateCcw className="h-3.5 w-3.5" />
        Rút lại sự đồng ý (Phát hành DSR SLA 48h &amp; Purge RAM Buffer)
      </button>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* 1-Click Scenario Switcher */}
      <section aria-label="Chọn kịch bản mẫu" className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-[#0A0A0B]">
              1. Chọn Kịch bản Triển khai Thực tế (1-Click Switch)
            </h2>
            <p className="text-xs text-[#71717A]">
              Chuyển đổi tức thì giữa Zalo Mini App và Website để kiểm thử Airgap
              Quarantine, Google Consent Mode v2 &amp; sinh biên lai SHA-256.
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] font-medium ${
              isCompliantConfig
                ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]"
                : "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
            }`}
          >
            {isCompliantConfig ? (
              <ShieldCheck className="h-3.5 w-3.5" />
            ) : (
              <ShieldAlert className="h-3.5 w-3.5" />
            )}
            {isCompliantConfig
              ? "NĐ 356/2025: TUÂN THỦ 100%"
              : "CẢNH BÁO: CẤU HÌNH RỦI RO PHÁP LÝ"}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {SCENARIO_LIST.map((item) => {
            const active = item.id === config.scenarioId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSwitchScenario(item.id);
                  setQuarantineBuffer([]);
                  setCodeTab(
                    item.defaultPlatform === "zalo-mini-app"
                      ? "zalo-sdk"
                      : "web-script"
                  );
                }}
                className={`group flex flex-col items-start rounded-xl border p-3.5 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0B] ${
                  active
                    ? "border-[#0A0A0B] bg-white shadow-[0_1px_2px_rgba(10,10,11,0.06)] ring-1 ring-[#0A0A0B]"
                    : "border-[#E4E4E7] bg-white hover:border-[#A1A1AA]"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                      active
                        ? "bg-[#0A0A0B] text-white"
                        : "bg-[#F4F4F5] text-[#52525B]"
                    }`}
                  >
                    {item.defaultPlatform === "zalo-mini-app" ? (
                      <Smartphone className="h-3 w-3" />
                    ) : (
                      <Globe className="h-3 w-3" />
                    )}
                    {item.badge}
                  </span>
                  {active ? (
                    <span className="h-2 w-2 rounded-full bg-[#10B981]" />
                  ) : null}
                </div>
                <p className="mt-2 text-[13px] font-semibold text-[#0A0A0B]">
                  {item.name}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-[#71717A]">
                  {item.subtitle}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Split-Screen Live Studio */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* LEFT PANE: Configurator & SDK */}
        <section
          aria-label="Cấu hình SDK và Quy tắc NĐ 356"
          className="flex flex-col gap-4 xl:col-span-5"
        >
          <div className="space-y-4 rounded-xl border border-[#E4E4E7] bg-white p-4">
            <div className="flex items-center justify-between border-b border-[#E4E4E7] pb-3">
              <div>
                <h3 className="text-sm font-semibold text-[#0A0A0B]">
                  Cấu hình SDK &amp; Rào chắn Điều 6
                </h3>
                <p className="text-[11px] text-[#71717A]">
                  Mọi thay đổi cập nhật trực tiếp sang Simulator và mã nhúng SDK
                </p>
              </div>
              <span className="rounded border border-[#E4E4E7] bg-[#FAFAFA] px-2 py-0.5 font-mono text-[10px] font-medium text-[#52525B]">
                LIVE SYNC
              </span>
            </div>

            {/* Platform Switcher */}
            <div>
              <span className="mb-1.5 block text-xs font-medium text-[#3F3F46]">
                Nền tảng hiển thị Widget
              </span>
              <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-1">
                <button
                  type="button"
                  onClick={() => handlePlatformSwitch("zalo-mini-app")}
                  className={`flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
                    config.platform === "zalo-mini-app"
                      ? "bg-[#0A0A0B] text-white"
                      : "text-[#52525B] hover:text-[#0A0A0B]"
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  Zalo Mini App
                </button>
                <button
                  type="button"
                  onClick={() => handlePlatformSwitch("web-banner")}
                  className={`flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
                    config.platform === "web-banner"
                      ? "bg-[#0A0A0B] text-white"
                      : "text-[#52525B] hover:text-[#0A0A0B]"
                  }`}
                >
                  <Globe className="h-3.5 w-3.5" />
                  Web Banner / Form
                </button>
              </div>
            </div>

            {/* Strict NĐ 356 Guardrails + v3 Airgap / GCM v2 */}
            <div className="space-y-2.5">
              <span className="block text-xs font-medium text-[#3F3F46]">
                Rào chắn tuân thủ Điều 6 NĐ 356/2025/NĐ-CP &amp; Runtime Engine
              </span>

              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#0A0A0B]">
                    Chặn sẵn Default Opt-in (Cấm tick sẵn)
                  </p>
                  <p className="text-[11px] text-[#71717A]">
                    Mọi ô chọn đều bỏ trống mặc định; im lặng không phải đồng ý.
                  </p>
                </div>
                <input
                  type="checkbox"
                  role="switch"
                  className="cv-switch"
                  checked={config.guardrails.blockDefaultOptIn}
                  onChange={(e) =>
                    onConfigChange({
                      ...config,
                      guardrails: {
                        ...config.guardrails,
                        blockDefaultOptIn: e.target.checked,
                      },
                    })
                  }
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#0A0A0B]">
                    Tách riêng từng mục đích (Granular)
                  </p>
                  <p className="text-[11px] text-[#71717A]">
                    Tách độc lập mục đích cốt lõi, ZNS/Ads và Dữ liệu nhạy cảm.
                  </p>
                </div>
                <input
                  type="checkbox"
                  role="switch"
                  className="cv-switch"
                  checked={config.guardrails.requireGranularPurposes}
                  onChange={(e) =>
                    onConfigChange({
                      ...config,
                      guardrails: {
                        ...config.guardrails,
                        requireGranularPurposes: e.target.checked,
                      },
                    })
                  }
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#0A0A0B]">
                    Khóa Pixel / SDK nước ngoài trước khi đồng ý
                  </p>
                  <p className="text-[11px] text-[#71717A]">
                    Chặn Meta/TikTok Pixel &amp; zmp.getLocation() ở tầng runtime.
                  </p>
                </div>
                <input
                  type="checkbox"
                  role="switch"
                  className="cv-switch"
                  checked={config.guardrails.blockForeignTrackersPrior}
                  onChange={(e) =>
                    onConfigChange({
                      ...config,
                      guardrails: {
                        ...config.guardrails,
                        blockForeignTrackersPrior: e.target.checked,
                      },
                    })
                  }
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs font-semibold text-[#0A0A0B]">
                      Smart Quarantine &amp; Replay (airgap mode)
                    </p>
                    <span className="rounded bg-[#0A0A0B] px-1 py-0.5 font-mono text-[9px] font-semibold text-[#6EE7B7]">
                      v3
                    </span>
                  </div>
                  <p className="text-[11px] text-[#71717A]">
                    Tạm giữ sự kiện trong RAM khi chưa đồng ý; tự động bắn lại
                    khi Opt-in để không mất dữ liệu chuyển đổi.
                  </p>
                </div>
                <input
                  type="checkbox"
                  role="switch"
                  className="cv-switch"
                  checked={config.guardrails.smartQuarantineReplay}
                  onChange={(e) =>
                    onConfigChange({
                      ...config,
                      guardrails: {
                        ...config.guardrails,
                        smartQuarantineReplay: e.target.checked,
                      },
                    })
                  }
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs font-semibold text-[#0A0A0B]">
                      Google Consent Mode v2 (default: denied)
                    </p>
                    <span className="rounded bg-[#0A0A0B] px-1 py-0.5 font-mono text-[9px] font-semibold text-[#6EE7B7]">
                      v3
                    </span>
                  </div>
                  <p className="text-[11px] text-[#71717A]">
                    Khởi tạo tín hiệu <code className="font-mono">ad_storage</code>{" "}
                    / <code className="font-mono">analytics_storage</code> ở trạng
                    thái <code className="font-mono">denied</code> cho tới khi chủ
                    thể chọn.
                  </p>
                </div>
                <input
                  type="checkbox"
                  role="switch"
                  className="cv-switch"
                  checked={config.guardrails.googleConsentModeV2}
                  onChange={(e) =>
                    onConfigChange({
                      ...config,
                      guardrails: {
                        ...config.guardrails,
                        googleConsentModeV2: e.target.checked,
                      },
                    })
                  }
                />
              </label>
            </div>

            {/* Brand Accent & Policy Version */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="policy-version-input"
                  className="mb-1 block text-xs font-medium text-[#3F3F46]"
                >
                  Phiên bản Điều khoản (Snapshot)
                </label>
                <input
                  id="policy-version-input"
                  type="text"
                  value={config.policyVersion}
                  onChange={(e) =>
                    onConfigChange({ ...config, policyVersion: e.target.value })
                  }
                  className="w-full rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 font-mono text-xs text-[#0A0A0B] focus:border-[#0A0A0B] focus:outline-none"
                />
              </div>

              <div>
                <span className="mb-1 block text-xs font-medium text-[#3F3F46]">
                  Màu nhấn thương hiệu
                </span>
                <div className="flex items-center gap-1.5 pt-1">
                  {ACCENT_PRESETS.map((preset) => (
                    <button
                      key={preset.hex}
                      type="button"
                      title={preset.label}
                      aria-label={`Chọn màu ${preset.label}`}
                      onClick={() =>
                        onConfigChange({ ...config, accentColor: preset.hex })
                      }
                      style={{ backgroundColor: preset.hex }}
                      className={`h-6 w-6 rounded-md border transition-transform ${
                        config.accentColor.toLowerCase() ===
                        preset.hex.toLowerCase()
                          ? "scale-110 border-[#0A0A0B] ring-2 ring-[#0A0A0B] ring-offset-1"
                          : "border-black/15 hover:scale-105"
                      }`}
                    />
                  ))}
                  <input
                    type="text"
                    aria-label="Mã màu hex tùy chỉnh"
                    value={config.accentColor}
                    onChange={(e) =>
                      onConfigChange({ ...config, accentColor: e.target.value })
                    }
                    className="ml-1 w-[74px] rounded-md border border-[#E4E4E7] px-2 py-1 font-mono text-[11px] uppercase text-[#0A0A0B]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Copy-Ready SDK Snippet */}
          <div className="overflow-hidden rounded-xl border border-[#27272A] bg-[#0A0A0B] text-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#27272A] px-3.5 py-2.5">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setCodeTab("zalo-sdk")}
                  className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${
                    codeTab === "zalo-sdk"
                      ? "bg-white text-[#0A0A0B]"
                      : "text-[#A1A1AA] hover:text-white"
                  }`}
                >
                  &lt;ZaloConsentSheet /&gt;
                </button>
                <button
                  type="button"
                  onClick={() => setCodeTab("web-script")}
                  className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${
                    codeTab === "web-script"
                      ? "bg-white text-[#0A0A0B]"
                      : "text-[#A1A1AA] hover:text-white"
                  }`}
                >
                  1-Line &lt;script&gt;
                </button>
                <button
                  type="button"
                  onClick={() => setCodeTab("verify-api")}
                  className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${
                    codeTab === "verify-api"
                      ? "bg-white text-[#0A0A0B]"
                      : "text-[#A1A1AA] hover:text-white"
                  }`}
                >
                  Server Guard API
                </button>
              </div>
              <button
                type="button"
                onClick={handleCopySnippet}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#27272A] bg-[#18181B] px-2.5 py-1 text-[11px] font-medium text-[#E4E4E7] transition-colors hover:bg-[#27272A]"
              >
                {copiedCode ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#10B981]" />
                    Đã chép
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Sao chép SDK
                  </>
                )}
              </button>
            </div>
            <pre className="max-h-[260px] overflow-auto p-4 font-mono text-[11px] leading-relaxed text-[#E4E4E7]">
              <code>{snippet}</code>
            </pre>
            <div className="flex items-center justify-between border-t border-[#27272A] bg-[#111113] px-3.5 py-2 font-mono text-[10px] text-[#A1A1AA]">
              <span className="flex items-center gap-1.5">
                <Code2 className="h-3 w-3 text-[#10B981]" />
                Zero-dependency · &lt;4.8 KB gzipped (Airgap + GCM v2)
              </span>
              <span>SHA-256 Web Crypto + Node Guard</span>
            </div>
          </div>
        </section>

        {/* RIGHT PANE: Live Interactive Sandbox */}
        <section
          aria-label="Trình mô phỏng tương tác trực tiếp"
          className="flex flex-col gap-4 xl:col-span-7"
        >
          <div className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-white">
            {/* Sandbox Header + Editable Test Subject Identity */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E4E7] bg-[#FAFAFA] px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#10B981] opacity-75" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#10B981]" />
                </span>
                <span className="text-xs font-semibold text-[#0A0A0B]">
                  Live Interactive Sandbox
                </span>
                <span className="rounded border border-[#E4E4E7] bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#52525B]">
                  {config.platform === "zalo-mini-app"
                    ? "ZMP Viewport 390px"
                    : "Desktop Web Checkout"}
                </span>
                {deltaReleaseActive ? (
                  <span className="rounded bg-[#0A0A0B] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#6EE7B7]">
                    v2.5 DELTA
                  </span>
                ) : null}
              </div>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="sandbox-subject-input"
                  className="flex items-center gap-1 text-[11px] font-medium text-[#52525B]"
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  Chủ thể test:
                </label>
                <input
                  id="sandbox-subject-input"
                  type="text"
                  value={subjectInput}
                  onChange={(e) => onSubjectInputChange(e.target.value)}
                  placeholder="Nhập SĐT / Zalo ID / Email của bạn..."
                  className="w-56 rounded-md border border-[#E4E4E7] bg-white px-2.5 py-1 font-mono text-[11px] text-[#0A0A0B] focus:border-[#0A0A0B] focus:outline-none sm:w-64"
                />
              </div>
            </div>

            {/* Sandbox Preview Surface */}
            <div className="bg-[#F4F4F5] p-4 sm:p-5">
              {!config.guardrails.blockDefaultOptIn ? (
                <div className="mb-3 flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
                  <span>
                    <strong>Cảnh báo mô phỏng vi phạm:</strong> Bạn vừa tắt{" "}
                    <em>&ldquo;Chặn sẵn Default Opt-in&rdquo;</em>. Theo{" "}
                    <strong>Điều 6 NĐ 356/2025/NĐ-CP</strong>, việc đánh dấu sẵn
                    ô đồng ý không được công nhận là sự đồng ý hợp pháp.
                  </span>
                </div>
              ) : null}

              {config.platform === "zalo-mini-app" ? (
                /* AUTHENTIC ZALO MINI APP MOBILE SIMULATOR */
                <div className="mx-auto max-w-[420px] overflow-hidden rounded-[28px] border-[6px] border-[#0A0A0B] bg-[#F4F5F7] shadow-lg">
                  {/* iOS / Zalo Status Bar */}
                  <div className="flex items-center justify-between bg-[#0A0A0B] px-5 py-2 text-[11px] font-semibold text-white tabular-nums">
                    <span>09:41</span>
                    <div className="flex items-center gap-1.5">
                      <Wifi className="h-3 w-3" />
                      <span className="font-mono text-[10px]">5G</span>
                      <span className="rounded-sm border border-white/60 px-1 text-[9px]">
                        100%
                      </span>
                    </div>
                  </div>

                  {/* Zalo Mini App Top Header with Native Capsule Pill */}
                  <div className="flex items-center justify-between border-b border-[#E4E4E7] bg-white px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#0A0A0B]">
                        {scenario.merchantName}
                      </p>
                      <p className="font-mono text-[10px] text-[#71717A]">
                        Zalo Mini App · ID {scenario.zaloAppId.slice(0, 9)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 rounded-full border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-1 text-[10px] font-bold text-[#0A0A0B]">
                      <span>•••</span>
                      <span className="h-3 w-[1px] bg-[#D4D4D8]" />
                      <span>⊙</span>
                    </div>
                  </div>

                  {/* Dimmed Mini App Background Context */}
                  <div className="bg-[#E4E4E7]/70 px-3.5 py-2.5">
                    <div className="flex items-center justify-between rounded-lg bg-white/80 px-3 py-2 text-[11px] text-[#52525B]">
                      <span className="font-medium text-[#0A0A0B]">
                        Đặt món &amp; Tích điểm thành viên
                      </span>
                      <span className="font-mono text-[10px] text-[#71717A]">
                        zmp-sdk v2.42
                      </span>
                    </div>
                  </div>

                  {/* ZaloConsentSheet Bottom Sheet */}
                  <div className="rounded-t-2xl border-t border-[#E4E4E7] bg-white p-4 shadow-[0_-8px_24px_rgba(0,0,0,0.06)]">
                    <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#D4D4D8]" />
                    <div className="mb-3 flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                          Quyền riêng tư · Điều 6 NĐ 356/2025/NĐ-CP
                        </p>
                        <h4 className="mt-0.5 text-sm font-bold text-[#0A0A0B]">
                          Chọn mục đích bạn cho phép xử lý
                        </h4>
                      </div>
                      <span className="shrink-0 rounded border border-[#E4E4E7] bg-[#FAFAFA] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#0A0A0B]">
                        {config.policyVersion}
                      </span>
                    </div>

                    {renderConsentControls(true)}
                  </div>
                </div>
              ) : (
                /* AUTHENTIC WEB BANNER / CHECKOUT FORM SIMULATOR */
                <div className="overflow-hidden rounded-xl border border-[#D4D4D8] bg-white shadow-sm">
                  {/* Browser Chrome */}
                  <div className="flex items-center gap-2 border-b border-[#E4E4E7] bg-[#FAFAFA] px-3.5 py-2">
                    <div className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#D4D4D8]" />
                      <span className="h-2.5 w-2.5 rounded-full bg-[#D4D4D8]" />
                      <span className="h-2.5 w-2.5 rounded-full bg-[#D4D4D8]" />
                    </div>
                    <div className="ml-2 flex flex-1 items-center gap-1.5 rounded-md border border-[#E4E4E7] bg-white px-2.5 py-1 font-mono text-[11px] text-[#52525B]">
                      <Lock className="h-3 w-3 text-[#10B981]" />
                      https://{scenario.merchantDomain}
                    </div>
                  </div>

                  {/* Web Modal / Checkout Consent Surface */}
                  <div className="p-5">
                    <div className="mb-4 flex flex-wrap items-start justify-between gap-2 border-b border-[#E4E4E7] pb-3">
                      <div>
                        <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                          {scenario.merchantName} · CONSENTVAULT GATE
                        </p>
                        <h4 className="mt-0.5 text-base font-bold text-[#0A0A0B]">
                          {scenario.policyTitle}
                        </h4>
                        <p className="mt-0.5 text-xs text-[#71717A]">
                          Vui lòng tự đánh dấu từng mục đích bạn đồng ý. Tất cả
                          script theo dõi đang bị chặn cho tới khi bạn xác nhận.
                        </p>
                      </div>
                      <span className="rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2 py-1 font-mono text-[11px] font-semibold text-[#0A0A0B]">
                        {config.policyVersion}
                      </span>
                    </div>

                    {renderConsentControls(false)}
                  </div>
                </div>
              )}
            </div>

            {/* LIVE NETWORK, GCM v2 & AIRGAP QUARANTINE INTERCEPTOR */}
            <div className="space-y-4 border-t border-[#E4E4E7] bg-[#0A0A0B] p-4 text-white">
              {/* Top Bar: Script Gate Counters */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Terminal className="h-4 w-4 text-[#A1A1AA]" />
                  <h4 className="font-mono text-xs font-semibold text-white">
                    Runtime Network &amp; SDK Interceptor
                  </h4>
                </div>
                <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums">
                  <span className="inline-flex items-center gap-1 rounded bg-[#EF4444]/15 px-2 py-0.5 text-[#FCA5A5]">
                    <Lock className="h-3 w-3" />
                    {blockedCount} BLOCKED
                  </span>
                  <span className="inline-flex items-center gap-1 rounded bg-[#10B981]/15 px-2 py-0.5 text-[#6EE7B7]">
                    <Unlock className="h-3 w-3" />
                    {allowedCount} ALLOWED
                  </span>
                </div>
              </div>

              {/* Google Consent Mode v2 Live Signal Strip */}
              <div className="rounded-lg border border-[#27272A] bg-[#111113] p-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#E4E4E7]">
                    <Activity className="h-3 w-3 text-[#10B981]" />
                    Google Consent Mode v2 · gtag(&apos;consent&apos;,{" "}
                    {hasSubmittedConsent ? "'update'" : "'default'"})
                  </span>
                  {config.guardrails.googleConsentModeV2 ? (
                    <span className="rounded border border-[#10B981]/30 bg-[#10B981]/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#6EE7B7]">
                      GCM v2 ACTIVE
                    </span>
                  ) : (
                    <span className="rounded border border-[#F59E0B]/40 bg-[#F59E0B]/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#FCD34D]">
                      GCM v2 DISABLED
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {gcmSignals.map((sig) => {
                    const isGranted =
                      config.guardrails.googleConsentModeV2 &&
                      sig.state === "granted";
                    return (
                      <div
                        key={sig.key}
                        className={`flex flex-col justify-between rounded-md border px-2.5 py-1.5 font-mono transition-colors ${
                          !config.guardrails.googleConsentModeV2
                            ? "border-[#27272A] bg-[#18181B] opacity-55"
                            : isGranted
                              ? "border-[#10B981]/40 bg-[#10B981]/10"
                              : "border-[#EF4444]/35 bg-[#EF4444]/10"
                        }`}
                      >
                        <span className="truncate text-[10px] text-[#A1A1AA]">
                          {sig.key}
                        </span>
                        <span
                          className={`mt-0.5 text-[11px] font-bold ${
                            !config.guardrails.googleConsentModeV2
                              ? "text-[#71717A]"
                              : isGranted
                                ? "text-[#6EE7B7]"
                                : "text-[#FCA5A5]"
                          }`}
                        >
                          {config.guardrails.googleConsentModeV2
                            ? sig.state
                            : "unmanaged"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Tracked Scripts Gate Status Grid */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {evaluatedScripts.map((script) => {
                  const isAllowed = script.status === "ALLOWED";
                  return (
                    <div
                      key={script.id}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 transition-colors ${
                        isAllowed
                          ? "border-[#10B981]/40 bg-[#10B981]/10"
                          : "border-[#27272A] bg-[#141416]"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`h-2 w-2 shrink-0 rounded-full ${
                              isAllowed ? "bg-[#10B981]" : "bg-[#EF4444]"
                            }`}
                          />
                          <p className="truncate font-mono text-[11px] font-semibold text-white">
                            {script.name}
                          </p>
                        </div>
                        <p className="mt-0.5 truncate font-mono text-[10px] text-[#A1A1AA]">
                          {script.endpoint}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wide ${
                          isAllowed
                            ? "bg-[#10B981] text-[#0A0A0B]"
                            : script.pendingGrant
                              ? "border border-[#F59E0B]/40 bg-[#F59E0B]/20 text-[#FCD34D]"
                              : "border border-[#EF4444]/40 bg-[#EF4444]/20 text-[#FCA5A5]"
                        }`}
                      >
                        {isAllowed
                          ? "ALLOWED"
                          : script.pendingGrant
                            ? "QUEUED"
                            : "BLOCKED"}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Smart Quarantine & Replay Event Simulator (Transcend airgap.js inspired) */}
              <div className="rounded-lg border border-[#27272A] bg-[#111113] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Zap className="h-3.5 w-3.5 text-[#F59E0B]" />
                    <span className="font-mono text-[11px] font-semibold text-white">
                      Smart Quarantine &amp; Replay Simulator (airgap mode)
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] tabular-nums">
                    <span className="rounded bg-[#F59E0B]/15 px-1.5 py-0.5 text-[#FCD34D]">
                      {quarantinedCount} RAM
                    </span>
                    <span className="rounded bg-[#10B981]/15 px-1.5 py-0.5 text-[#6EE7B7]">
                      {replayedCount} REPLAYED
                    </span>
                    <span className="rounded bg-[#EF4444]/15 px-1.5 py-0.5 text-[#FCA5A5]">
                      {purgedCount} PURGED
                    </span>
                    {quarantineBuffer.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => setQuarantineBuffer([])}
                        className="inline-flex items-center gap-1 rounded border border-[#27272A] bg-[#18181B] px-2 py-0.5 text-[10px] text-[#A1A1AA] hover:border-[#3F3F46] hover:text-white"
                      >
                        <Trash2 className="h-2.5 w-2.5" />
                        Xóa log
                      </button>
                    ) : null}
                  </div>
                </div>

                <p className="mt-1 text-[11px] text-[#A1A1AA]">
                  Bấm kích hoạt sự kiện trước khi đồng ý để kiểm chứng cơ chế tạm
                  giữ 0B trong RAM, sau đó bấm{" "}
                  <strong className="text-white">Xác nhận Đồng ý</strong> (Replay)
                  hoặc <strong className="text-white">Từ chối tất cả</strong>{" "}
                  (Purge).
                </p>

                {/* Quick Event Trigger Buttons */}
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {eventTriggers.map((trigger) => (
                    <button
                      key={trigger.id}
                      type="button"
                      onClick={() => handleFireSimulatedEvent(trigger.id)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#27272A] bg-[#18181B] px-2.5 py-1.5 font-mono text-[10px] font-medium text-[#E4E4E7] transition-colors hover:border-[#52525B] hover:bg-[#27272A] hover:text-white"
                    >
                      <Play className="h-2.5 w-2.5 text-[#10B981]" />
                      {trigger.label}
                    </button>
                  ))}
                </div>

                {/* Live Quarantine Buffer Stream */}
                <div className="mt-3 space-y-1.5">
                  {quarantineBuffer.length === 0 ? (
                    <div className="rounded-md border border-dashed border-[#27272A] bg-[#0A0A0B] px-3 py-2.5 font-mono text-[10px] text-[#71717A]">
                      [airgap-buffer] Sẵn sàng — Chưa có sự kiện nào được bắn.
                      Hãy nhấn các nút sự kiện phía trên trước khi tick đồng ý.
                    </div>
                  ) : (
                    quarantineBuffer.map((ev) => {
                      const badgeClasses =
                        ev.status === "QUARANTINED"
                          ? "border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#FCD34D]"
                          : ev.status === "REPLAYED" ||
                              ev.status === "SENT_DIRECT"
                            ? "border-[#10B981]/40 bg-[#10B981]/15 text-[#6EE7B7]"
                            : "border-[#EF4444]/40 bg-[#EF4444]/15 text-[#FCA5A5]";

                      const badgeText =
                        ev.status === "QUARANTINED"
                          ? "QUARANTINED (0B SENT · RAM)"
                          : ev.status === "REPLAYED"
                            ? `REPLAYED (200 OK · +${ev.latencyMs ?? 12}ms)`
                            : ev.status === "SENT_DIRECT"
                              ? `SENT DIRECT (200 OK · ${ev.bytesSent}B)`
                              : ev.droppedDirect
                                ? "DROPPED (0B SENT)"
                                : "PURGED (0B SENT)";

                      return (
                        <div
                          key={ev.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#27272A] bg-[#0A0A0B] px-2.5 py-2 font-mono text-[10px]"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[#71717A] tabular-nums">
                                {ev.capturedAt}
                              </span>
                              <span className="font-semibold text-white">
                                {ev.eventName}
                              </span>
                              <span className="text-[#71717A]">→</span>
                              <span className="truncate text-[#A1A1AA]">
                                {ev.targetScriptName}
                              </span>
                            </div>
                            <p className="mt-0.5 truncate text-[10px] text-[#71717A]">
                              {ev.payloadPreview}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-bold tracking-wide tabular-nums ${badgeClasses}`}
                          >
                            {badgeText}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* LIVE CRYPTOGRAPHIC RECEIPT NOTIFICATION BAR */}
          {latestReceipt ? (
            <div className="animate-receipt-flash rounded-xl border border-[#10B981]/50 bg-white p-4 shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#047857]">
                      <Radio className="h-3 w-3" />
                      SHA-256 RECEIPT MINTED LIVE
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#0A0A0B] tabular-nums">
                      {latestReceipt.id}
                    </span>
                    <span className="rounded border border-[#E4E4E7] bg-[#FAFAFA] px-1.5 py-0.5 font-mono text-[10px] text-[#3F3F46]">
                      {latestReceipt.policyVersion}
                    </span>
                    <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
                      {latestReceipt.timestampDisplay} (+07:00)
                    </span>
                  </div>
                  <p className="mt-1.5 break-all font-mono text-[11px] text-[#3F3F46]">
                    <span className="text-[#71717A]">sha256:</span>{" "}
                    {latestReceipt.receiptHash}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onInspectReceipt(latestReceipt)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E4E4E7] bg-white px-3 py-1.5 text-xs font-semibold text-[#0A0A0B] hover:bg-[#F4F4F5]"
                  >
                    Biên bản A05
                  </button>
                  <button
                    type="button"
                    onClick={onJumpToVault}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#0A0A0B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#27272A]"
                  >
                    Mở Sổ Cái
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
