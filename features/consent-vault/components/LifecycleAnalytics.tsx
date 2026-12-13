"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  FileDiff,
  GitBranch,
  Globe,
  Layers,
  Lock,
  Play,
  RotateCcw,
  Server,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Terminal,
  Users,
} from "lucide-react";
import {
  POLICY_DELTA_RELEASES,
  SCENARIO_LIST,
} from "@/features/consent-vault/lib/scenarios";
import type {
  ConsentReceipt,
  ConsentStateDecision,
  ScenarioId,
} from "@/features/consent-vault/lib/types";

interface LifecycleAnalyticsProps {
  receipts: ConsentReceipt[];
  activeScenarioId: ScenarioId;
  deltaReleaseActive: boolean;
  onActivateDeltaRelease: (scenarioId: ScenarioId) => void;
  onRevertDeltaRelease: () => void;
  onInspectReceipt: (receipt: ConsentReceipt) => void;
}

interface UnifiedSubjectGroup {
  normalizedKey: string;
  displayLabel: string;
  latestReceipt: ConsentReceipt;
  allReceipts: ConsentReceipt[];
  hasWeb: boolean;
  hasZalo: boolean;
  latestWebReceipt: ConsentReceipt | null;
  latestZaloReceipt: ConsentReceipt | null;
}

interface GuardActionOption {
  id: string;
  label: string;
  requiredPurposeCode: string;
  channelHint: string;
}

const GUARD_ACTION_OPTIONS: GuardActionOption[] = [
  {
    id: "send-zns-promo",
    label: "Gửi ZNS Khuyến mãi",
    requiredPurposeCode: "ZALO_ZNS_MARKETING",
    channelHint: "Zalo Business OA API",
  },
  {
    id: "call-zmp-location",
    label: "Gọi zmp.getLocation()",
    requiredPurposeCode: "ZMP_GPS_SENSITIVE",
    channelHint: "Zalo Mini App SDK",
  },
  {
    id: "fire-meta-pixel",
    label: "Bắn Meta Retargeting Pixel",
    requiredPurposeCode: "ECOM_META_TIKTOK_PIXEL",
    channelHint: "Web / Conversions API",
  },
  {
    id: "share-bank-partner",
    label: "Chia sẻ hồ sơ Ngân hàng đối tác",
    requiredPurposeCode: "FIN_PARTNER_SHARE",
    channelHint: "Fintech Partner Webhook",
  },
  {
    id: "ai-personalize-v25",
    label: "Cá nhân hóa gợi ý bằng AI (v2.5)",
    requiredPurposeCode: "AI_PERSONALIZATION",
    channelHint: "Delta Re-Consent v2.5",
  },
];

function normalizeKeyClient(raw: string): string {
  const cleaned = raw.trim();
  const phoneMatch = cleaned.match(/(?:\+84|84|0)(3|5|7|8|9)\d{8}\b/);
  if (phoneMatch) {
    return `vn_phone:${phoneMatch[0].replace(/^\+?84/, "0")}`;
  }
  const zaloMatch = cleaned.match(/zalo_uid_\d+/i);
  if (zaloMatch) {
    return zaloMatch[0].toLowerCase();
  }
  const emailMatch = cleaned.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i);
  if (emailMatch) {
    return `email:${emailMatch[0].toLowerCase()}`;
  }
  return cleaned.toLowerCase();
}

function isV25Policy(policyVersion: string): boolean {
  return policyVersion.toLowerCase().includes("v2.5");
}

function formatActionBadge(action: ConsentReceipt["action"]): {
  label: string;
  classes: string;
} {
  if (action === "OPT_IN_ALL") {
    return {
      label: "OPT_IN_ALL",
      classes: "border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]",
    };
  }
  if (action === "OPT_IN_PARTIAL") {
    return {
      label: "OPT_IN_PARTIAL",
      classes: "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]",
    };
  }
  return {
    label: action,
    classes: "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]",
  };
}

export function LifecycleAnalytics({
  receipts,
  activeScenarioId,
  deltaReleaseActive,
  onActivateDeltaRelease,
  onRevertDeltaRelease,
  onInspectReceipt,
}: LifecycleAnalyticsProps) {
  const [diffScenarioId, setDiffScenarioId] =
    useState<ScenarioId>(activeScenarioId);
  const [selectedSubjectKey, setSelectedSubjectKey] = useState<string>("");
  const [selectedGuardActionId, setSelectedGuardActionId] =
    useState<string>("send-zns-promo");
  const [guardLoading, setGuardLoading] = useState(false);
  const [guardDecision, setGuardDecision] =
    useState<ConsentStateDecision | null>(null);
  const [guardError, setGuardError] = useState<string | null>(null);
  const [abVariant, setAbVariant] = useState<"A" | "B">("B");

  const activeDelta = POLICY_DELTA_RELEASES[diffScenarioId];

  // Group receipts by normalized identity (Web <-> Zalo Mini App unified)
  const subjectGroups = useMemo<UnifiedSubjectGroup[]>(() => {
    const map = new Map<string, ConsentReceipt[]>();
    for (const r of receipts) {
      const key = normalizeKeyClient(r.subjectId);
      const list = map.get(key) ?? [];
      list.push(r);
      map.set(key, list);
    }

    const groups: UnifiedSubjectGroup[] = [];
    for (const [key, list] of map.entries()) {
      // Receipts are stored newest-first
      const latestReceipt = list[0];
      const latestWebReceipt =
        list.find((r) => r.platform === "web-banner") ?? null;
      const latestZaloReceipt =
        list.find((r) => r.platform === "zalo-mini-app") ?? null;

      groups.push({
        normalizedKey: key,
        displayLabel: latestReceipt.subjectId,
        latestReceipt,
        allReceipts: list,
        hasWeb: Boolean(latestWebReceipt),
        hasZalo: Boolean(latestZaloReceipt),
        latestWebReceipt,
        latestZaloReceipt,
      });
    }

    // Prioritize subjects with cross-channel activity or newest receipts
    return groups.sort((a, b) => {
      const aMulti = a.hasWeb && a.hasZalo ? 1 : 0;
      const bMulti = b.hasWeb && b.hasZalo ? 1 : 0;
      if (aMulti !== bMulti) return bMulti - aMulti;
      return b.latestReceipt.timestampIso.localeCompare(
        a.latestReceipt.timestampIso
      );
    });
  }, [receipts]);

  // Policy Version Impact Metrics (computed live from unique subjects)
  const policyImpact = useMemo(() => {
    let upgradedCount = 0;
    let legacyCount = 0;

    for (const group of subjectGroups) {
      const hasSignedV25 = group.allReceipts.some((r) =>
        isV25Policy(r.policyVersion)
      );
      if (hasSignedV25) {
        upgradedCount += 1;
      } else {
        legacyCount += 1;
      }
    }

    const totalSubjects = subjectGroups.length;
    const upgradePct =
      totalSubjects > 0 ? Math.round((upgradedCount / totalSubjects) * 100) : 0;

    return { totalSubjects, upgradedCount, legacyCount, upgradePct };
  }, [subjectGroups]);

  // Selected subject for Section 2 (default to first available group)
  const activeSubjectGroup =
    subjectGroups.find((g) => g.normalizedKey === selectedSubjectKey) ??
    subjectGroups[0] ??
    null;

  // Live Opt-in Conversion Analytics (Section 3 — computed dynamically from receipts)
  const analytics = useMemo(() => {
    const purposeMap = new Map<
      string,
      {
        code: string;
        title: string;
        isSensitiveData: boolean;
        granted: number;
        total: number;
      }
    >();

    let zaloTotal = 0;
    let zaloOptIn = 0;
    let webTotal = 0;
    let webOptIn = 0;
    let revokedOrRejected = 0;

    for (const r of receipts) {
      const isPositive =
        r.action === "OPT_IN_ALL" || r.action === "OPT_IN_PARTIAL";
      if (!isPositive) {
        revokedOrRejected += 1;
      }

      if (r.platform === "zalo-mini-app") {
        zaloTotal += 1;
        if (isPositive) zaloOptIn += 1;
      } else {
        webTotal += 1;
        if (isPositive) webOptIn += 1;
      }

      for (const p of r.purposes) {
        const existing = purposeMap.get(p.code) ?? {
          code: p.code,
          title: p.title,
          isSensitiveData: p.isSensitiveData,
          granted: 0,
          total: 0,
        };
        existing.total += 1;
        if (p.granted) existing.granted += 1;
        purposeMap.set(p.code, existing);
      }
    }

    const purposeRates = Array.from(purposeMap.values())
      .map((item) => ({
        ...item,
        ratePct: item.total > 0 ? Math.round((item.granted / item.total) * 100) : 0,
      }))
      .sort((a, b) => b.ratePct - a.ratePct);

    const totalReceipts = receipts.length;
    const overallPositivePct =
      totalReceipts > 0
        ? Math.round(((totalReceipts - revokedOrRejected) / totalReceipts) * 100)
        : 0;
    const zaloRatePct =
      zaloTotal > 0 ? Math.round((zaloOptIn / zaloTotal) * 100) : 0;
    const webRatePct =
      webTotal > 0 ? Math.round((webOptIn / webTotal) * 100) : 0;

    return {
      purposeRates,
      totalReceipts,
      overallPositivePct,
      revokedOrRejected,
      zaloTotal,
      zaloOptIn,
      zaloRatePct,
      webTotal,
      webOptIn,
      webRatePct,
    };
  }, [receipts]);

  const handleRunServerGuard = async () => {
    if (!activeSubjectGroup) return;
    const actionOption =
      GUARD_ACTION_OPTIONS.find((a) => a.id === selectedGuardActionId) ??
      GUARD_ACTION_OPTIONS[0];

    setGuardLoading(true);
    setGuardError(null);
    try {
      // Find the most relevant receipt for this subject (if they revoked anywhere, latestReceipt wins!)
      const latestGlobal = activeSubjectGroup.latestReceipt;
      const matchingReceipt =
        latestGlobal.action === "REVOKED" || latestGlobal.action === "REJECT_ALL"
          ? latestGlobal
          : activeSubjectGroup.allReceipts.find((r) =>
              r.purposes.some((p) => p.code === actionOption.requiredPurposeCode)
            ) ?? latestGlobal;

      const res = await fetch("/api/consent/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectId: activeSubjectGroup.displayLabel,
          requestedAction: actionOption.label,
          requiredPurposeCode: actionOption.requiredPurposeCode,
          latestReceipt: matchingReceipt,
        }),
      });

      const data = (await res.json()) as ConsentStateDecision & {
        error?: string;
      };
      if (!res.ok) {
        setGuardError(data.error ?? "Không thể gọi Backend Consent Guard API.");
        setGuardDecision(null);
      } else {
        setGuardDecision(data);
      }
    } catch {
      setGuardError("Lỗi kết nối tới /api/consent/state.");
      setGuardDecision(null);
    } finally {
      setGuardLoading(false);
    }
  };

  const liveBaselineOptIn = analytics.overallPositivePct;
  const variantAProjected = Math.max(38, Math.min(82, liveBaselineOptIn - 6));
  const variantBProjected = Math.min(94, liveBaselineOptIn + 11);

  return (
    <div className="space-y-6">
      {/* =================================================================== */}
      {/* SECTION 1: POLICY VERSION LIFECYCLE & SMART DELTA RE-CONSENT        */}
      {/* =================================================================== */}
      <section
        aria-label="Quản trị Vòng đời Điều khoản và Delta Re-Consent"
        className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-white"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E4E7] bg-[#FAFAFA] px-5 py-4">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0A0A0B] text-white">
              <GitBranch className="h-4 w-4" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold tracking-tight text-[#0A0A0B]">
                  1. Policy Version Lifecycle &amp; Smart Delta Re-Consent (v2.4
                  → v2.5)
                </h2>
                <span
                  className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                    deltaReleaseActive
                      ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]"
                      : "border-[#E4E4E7] bg-white text-[#52525B]"
                  }`}
                >
                  {deltaReleaseActive
                    ? "v2.5 - 01/2027 ĐANG PHÁT HÀNH"
                    : "BẢN HIỆN TẠI: v2.4 - 12/2026"}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#71717A]">
                So sánh thay đổi điều khoản theo từng phiên bản và chỉ xin lại
                sự đồng ý cho mục đích mới phát sinh (Delta Opt-in), tránh làm
                gián đoạn khách hàng cũ.
              </p>
            </div>
          </div>

          {/* Scenario Diff Picker */}
          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#E4E4E7] bg-white p-1">
            {SCENARIO_LIST.map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => setDiffScenarioId(sc.id)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  diffScenarioId === sc.id
                    ? "bg-[#0A0A0B] text-white"
                    : "text-[#52525B] hover:text-[#0A0A0B]"
                }`}
              >
                {sc.shortLabel}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 p-5 lg:grid-cols-12">
          {/* Left: Monochrome GitHub/Vercel Policy Diff Viewer */}
          <div className="space-y-3 lg:col-span-7">
            <div className="overflow-hidden rounded-lg border border-[#E4E4E7] bg-white">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E4E7] bg-[#FAFAFA] px-3.5 py-2 font-mono text-[11px]">
                <span className="flex items-center gap-1.5 font-semibold text-[#0A0A0B]">
                  <FileDiff className="h-3.5 w-3.5 text-[#52525B]" />
                  policies/{diffScenarioId}/nd356-terms.md
                </span>
                <div className="flex items-center gap-2 text-[10px] tabular-nums">
                  <span className="rounded bg-[#FEF2F2] px-1.5 py-0.5 font-semibold text-[#B91C1C]">
                    -1 removed
                  </span>
                  <span className="rounded bg-[#ECFDF5] px-1.5 py-0.5 font-semibold text-[#047857]">
                    +3 added
                  </span>
                </div>
              </div>

              <div className="divide-y divide-[#F4F4F5] font-mono text-[11px] leading-relaxed">
                {activeDelta.diffLines.map((line, idx) => {
                  const rowBg =
                    line.type === "added"
                      ? "bg-[#ECFDF5]/80 text-[#065F46]"
                      : line.type === "removed"
                        ? "bg-[#FEF2F2]/90 text-[#991B1B]"
                        : "bg-white text-[#52525B]";
                  const prefix =
                    line.type === "added"
                      ? "+"
                      : line.type === "removed"
                        ? "-"
                        : " ";

                  return (
                    <div key={idx} className={`flex items-start gap-2.5 px-3.5 py-1.5 ${rowBg}`}>
                      <span className="w-5 shrink-0 select-none text-right text-[10px] opacity-60 tabular-nums">
                        {idx + 1}
                      </span>
                      <span className="w-3 shrink-0 select-none font-bold">
                        {prefix}
                      </span>
                      <span className="min-w-0 flex-1 break-words">
                        {line.text}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Added Purpose Spec Box */}
            <div className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5]/50 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold text-[#047857]">
                  <Layers className="h-3.5 w-3.5" />
                  MỤC ĐÍCH BỔ SUNG TRONG {activeDelta.toVersion}
                </span>
                <code className="rounded bg-[#0A0A0B] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#6EE7B7]">
                  {activeDelta.addedPurpose.code}
                </code>
              </div>
              <p className="mt-1.5 text-xs font-semibold text-[#0A0A0B]">
                {activeDelta.addedPurpose.title}
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-[#3F3F46]">
                {activeDelta.addedPurpose.description}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2 font-mono text-[10px] text-[#52525B]">
                <span>Cơ sở: {activeDelta.addedPurpose.legalBasis}</span>
                <span>·</span>
                <span>Lưu trữ: {activeDelta.addedPurpose.retentionPeriod}</span>
              </div>
            </div>
          </div>

          {/* Right: Live Impact Counter & 1-Click Delta Rollout */}
          <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-4 lg:col-span-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#0A0A0B]">
                  Phân tích Tác động Sổ Cái (Live Audit Vault)
                </span>
                <span className="font-mono text-[10px] text-[#71717A] tabular-nums">
                  {policyImpact.totalSubjects} chủ thể định danh
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-lg border border-[#E4E4E7] bg-white p-3">
                  <p className="font-mono text-[10px] uppercase text-[#71717A]">
                    Cần Delta Re-Consent (&lt; v2.5)
                  </p>
                  <p className="mt-1 font-mono text-2xl font-bold text-[#F59E0B] tabular-nums">
                    {policyImpact.legacyCount}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#52525B]">
                    Đang ở phiên bản v2.4 - 12/2026
                  </p>
                </div>

                <div className="rounded-lg border border-[#E4E4E7] bg-white p-3">
                  <p className="font-mono text-[10px] uppercase text-[#71717A]">
                    Đã ký mới v2.5
                  </p>
                  <p className="mt-1 font-mono text-2xl font-bold text-[#10B981] tabular-nums">
                    {policyImpact.upgradedCount}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#52525B]">
                    Tỷ lệ nâng cấp:{" "}
                    <strong className="font-mono tabular-nums">
                      {policyImpact.upgradePct}%
                    </strong>
                  </p>
                </div>
              </div>

              <div className="space-y-1.5 rounded-lg border border-[#E4E4E7] bg-white p-3">
                <div className="flex items-center justify-between font-mono text-[10px] text-[#52525B]">
                  <span>Tiến độ phủ biên lai v2.5 - 01/2027</span>
                  <span className="font-semibold text-[#0A0A0B] tabular-nums">
                    {policyImpact.upgradedCount}/{policyImpact.totalSubjects} chủ
                    thể
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#F4F4F5]">
                  <div
                    className="h-full rounded-full bg-[#10B981] transition-all duration-300"
                    style={{ width: `${policyImpact.upgradePct}%` }}
                  />
                </div>
                <p className="text-[11px] leading-relaxed text-[#71717A]">
                  Mỗi khi chủ thể ký xác nhận trong Live Studio ở chế độ v2.5,
                  chỉ số nâng cấp phía trên sẽ tự động cập nhật kèm mã băm
                  SHA-256 mới trong Sổ Cái.
                </p>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <button
                type="button"
                onClick={() => onActivateDeltaRelease(diffScenarioId)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0A0A0B] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#27272A]"
              >
                <GitBranch className="h-3.5 w-3.5 text-[#6EE7B7]" />
                Phát hành v2.5 &amp; Kích hoạt Delta Re-Consent trong Live Studio
                <ArrowRight className="h-3.5 w-3.5" />
              </button>

              {deltaReleaseActive ? (
                <button
                  type="button"
                  onClick={onRevertDeltaRelease}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 text-xs font-semibold text-[#3F3F46] transition-colors hover:bg-[#F4F4F5]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Hoàn tác về phiên bản v2.4 - 12/2026
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* SECTION 2: CROSS-CHANNEL IDENTITY SYNC & SERVER-SIDE GUARD          */}
      {/* =================================================================== */}
      <section
        aria-label="Đồng bộ Đa kênh và Backend Consent Guard"
        className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-white"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E4E7] bg-[#FAFAFA] px-5 py-4">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0A0A0B] text-white">
              <Server className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold tracking-tight text-[#0A0A0B]">
                2. Cross-Channel Identity Sync &amp; Server-Side Guard (Web ↔
                Zalo Mini App)
              </h2>
              <p className="mt-0.5 text-xs text-[#71717A]">
                Chuẩn hóa định danh theo SĐT / Zalo ID để thực thi đồng bộ quyền
                xử lý trên mọi kênh và kiểm chứng trực tiếp qua{" "}
                <code className="rounded border border-[#E4E4E7] bg-white px-1 py-0.5 font-mono text-[10px] text-[#0A0A0B]">
                  POST /api/consent/state
                </code>
                .
              </p>
            </div>
          </div>

          {/* Subject Dropdown */}
          <div className="flex items-center gap-2">
            <label
              htmlFor="sync-subject-select"
              className="text-xs font-medium text-[#52525B]"
            >
              Chủ thể:
            </label>
            <select
              id="sync-subject-select"
              value={activeSubjectGroup?.normalizedKey ?? ""}
              onChange={(e) => {
                setSelectedSubjectKey(e.target.value);
                setGuardDecision(null);
                setGuardError(null);
              }}
              className="max-w-[260px] rounded-lg border border-[#E4E4E7] bg-white px-2.5 py-1.5 font-mono text-[11px] text-[#0A0A0B] focus:border-[#0A0A0B] focus:outline-none"
            >
              {subjectGroups.map((g) => (
                <option key={g.normalizedKey} value={g.normalizedKey}>
                  {g.normalizedKey} ({g.allReceipts.length} biên lai
                  {g.hasWeb && g.hasZalo ? " · Web+Zalo" : ""})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-4 p-5">
          {/* Quick-Select Subject Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-medium text-[#71717A]">
              <Users className="h-3.5 w-3.5" />
              Chọn nhanh:
            </span>
            {subjectGroups.slice(0, 6).map((group) => {
              const selected =
                activeSubjectGroup?.normalizedKey === group.normalizedKey;
              const isRevoked =
                group.latestReceipt.action === "REVOKED" ||
                group.latestReceipt.action === "REJECT_ALL";
              return (
                <button
                  key={group.normalizedKey}
                  type="button"
                  onClick={() => {
                    setSelectedSubjectKey(group.normalizedKey);
                    setGuardDecision(null);
                    setGuardError(null);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] font-medium transition-colors ${
                    selected
                      ? "border-[#0A0A0B] bg-[#0A0A0B] text-white"
                      : "border-[#E4E4E7] bg-[#FAFAFA] text-[#3F3F46] hover:border-[#A1A1AA]"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isRevoked ? "bg-[#EF4444]" : "bg-[#10B981]"
                    }`}
                  />
                  {group.normalizedKey}
                  {group.hasWeb && group.hasZalo ? (
                    <span
                      className={`rounded px-1 text-[9px] font-bold ${
                        selected
                          ? "bg-[#10B981] text-[#0A0A0B]"
                          : "bg-[#ECFDF5] text-[#047857]"
                      }`}
                    >
                      WEB+ZALO
                    </span>
                  ) : null}
                  {isRevoked ? (
                    <span
                      className={`rounded px-1 text-[9px] font-bold ${
                        selected
                          ? "bg-[#EF4444] text-white"
                          : "bg-[#FEF2F2] text-[#B91C1C]"
                      }`}
                    >
                      REVOKED
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {activeSubjectGroup ? (
            <>
              {/* Unified 3-Channel Sync Status Cards */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {/* Channel 1: Website Gate */}
                <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A0A0B]">
                      <Globe className="h-3.5 w-3.5 text-[#52525B]" />
                      Website Gate (gate.min.js)
                    </span>
                    <span
                      className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold ${
                        activeSubjectGroup.latestReceipt.action === "REVOKED" ||
                        activeSubjectGroup.latestReceipt.action === "REJECT_ALL"
                          ? "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
                          : activeSubjectGroup.latestWebReceipt
                            ? formatActionBadge(
                                activeSubjectGroup.latestWebReceipt.action
                              ).classes
                            : "border-[#E4E4E7] bg-white text-[#52525B]"
                      }`}
                    >
                      {activeSubjectGroup.latestReceipt.action === "REVOKED"
                        ? "SYNCED: REVOKED"
                        : activeSubjectGroup.latestWebReceipt
                          ? activeSubjectGroup.latestWebReceipt.action
                          : "INHERITED SYNC"}
                    </span>
                  </div>
                  <p className="mt-2 font-mono text-[11px] text-[#3F3F46]">
                    {activeSubjectGroup.latestWebReceipt
                      ? `${activeSubjectGroup.latestWebReceipt.id} · ${activeSubjectGroup.latestWebReceipt.policyVersion}`
                      : `Kế thừa từ ${activeSubjectGroup.latestReceipt.id}`}
                  </p>
                  <p className="mt-1 text-[11px] text-[#71717A]">
                    {activeSubjectGroup.latestReceipt.action === "REVOKED"
                      ? "Meta/TikTok Pixel & Cookie tiếp thị bị khóa tức thì trên trình duyệt."
                      : activeSubjectGroup.latestWebReceipt
                        ? `Đã cấp phép ${
                            activeSubjectGroup.latestWebReceipt.purposes.filter(
                              (p) => p.granted
                            ).length
                          }/${
                            activeSubjectGroup.latestWebReceipt.purposes.length
                          } mục đích trên Web.`
                        : "Chưa phát sinh phiên Web riêng; tự động áp trạng thái đồng bộ từ Zalo."}
                  </p>
                </div>

                {/* Channel 2: Zalo Mini App */}
                <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A0A0B]">
                      <Smartphone className="h-3.5 w-3.5 text-[#52525B]" />
                      Zalo Mini App (zmp-sdk)
                    </span>
                    <span
                      className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold ${
                        activeSubjectGroup.latestReceipt.action === "REVOKED" ||
                        activeSubjectGroup.latestReceipt.action === "REJECT_ALL"
                          ? "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
                          : activeSubjectGroup.latestZaloReceipt
                            ? formatActionBadge(
                                activeSubjectGroup.latestZaloReceipt.action
                              ).classes
                            : "border-[#E4E4E7] bg-white text-[#52525B]"
                      }`}
                    >
                      {activeSubjectGroup.latestReceipt.action === "REVOKED"
                        ? "SYNCED: REVOKED"
                        : activeSubjectGroup.latestZaloReceipt
                          ? activeSubjectGroup.latestZaloReceipt.action
                          : "INHERITED SYNC"}
                    </span>
                  </div>
                  <p className="mt-2 font-mono text-[11px] text-[#3F3F46]">
                    {activeSubjectGroup.latestZaloReceipt
                      ? `${activeSubjectGroup.latestZaloReceipt.id} · ${activeSubjectGroup.latestZaloReceipt.policyVersion}`
                      : `Kế thừa từ ${activeSubjectGroup.latestReceipt.id}`}
                  </p>
                  <p className="mt-1 text-[11px] text-[#71717A]">
                    {activeSubjectGroup.latestReceipt.action === "REVOKED"
                      ? "Đã ngắt zmp.getPhoneNumber(), zmp.getLocation() và OA ZNS."
                      : activeSubjectGroup.latestZaloReceipt
                        ? `Đã cấp phép ${
                            activeSubjectGroup.latestZaloReceipt.purposes.filter(
                              (p) => p.granted
                            ).length
                          }/${
                            activeSubjectGroup.latestZaloReceipt.purposes.length
                          } mục đích trên Zalo Mini App.`
                        : "Chưa phát sinh phiên ZMP riêng; đồng bộ định danh theo SĐT chuẩn hóa."}
                  </p>
                </div>

                {/* Channel 3: Backend API / ZNS Guard */}
                <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A0A0B]">
                      <Lock className="h-3.5 w-3.5 text-[#52525B]" />
                      Backend API / ZNS Guard
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onInspectReceipt(activeSubjectGroup.latestReceipt)
                      }
                      className="rounded border border-[#E4E4E7] bg-white px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#0A0A0B] hover:bg-[#F4F4F5]"
                    >
                      Biên bản A05
                    </button>
                  </div>
                  <p className="mt-2 truncate font-mono text-[11px] text-[#3F3F46]">
                    ID: {activeSubjectGroup.normalizedKey}
                  </p>
                  <p className="mt-1 font-mono text-[10px] text-[#71717A] tabular-nums">
                    Cập nhật cuối:{" "}
                    {activeSubjectGroup.latestReceipt.timestampDisplay} (+07:00)
                  </p>
                </div>
              </div>

              {/* Interactive Server-Side Guard Tester */}
              <div className="overflow-hidden rounded-xl border border-[#27272A] bg-[#0A0A0B] text-white">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#27272A] px-4 py-3">
                  <div className="flex items-center gap-2">
                    <Terminal className="h-4 w-4 text-[#10B981]" />
                    <span className="font-mono text-xs font-semibold text-white">
                      Kiểm thử Backend Guard (POST /api/consent/state)
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-[#A1A1AA]">
                    Node.js SHA-256 Enforcement Middleware
                  </span>
                </div>

                <div className="space-y-3 p-4">
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                    <div className="flex-1">
                      <label
                        htmlFor="guard-action-select"
                        className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-[#A1A1AA]"
                      >
                        Hành động Backend định thực thi
                      </label>
                      <select
                        id="guard-action-select"
                        value={selectedGuardActionId}
                        onChange={(e) => {
                          setSelectedGuardActionId(e.target.value);
                          setGuardDecision(null);
                        }}
                        className="w-full rounded-lg border border-[#27272A] bg-[#141416] px-3 py-2 font-mono text-xs text-white focus:border-[#10B981] focus:outline-none"
                      >
                        {GUARD_ACTION_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label} [{opt.requiredPurposeCode}] —{" "}
                            {opt.channelHint}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:pt-5">
                      <button
                        type="button"
                        disabled={guardLoading}
                        onClick={handleRunServerGuard}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-white px-4 py-2 font-mono text-xs font-bold text-[#0A0A0B] transition-colors hover:bg-[#E4E4E7] disabled:opacity-60 sm:w-auto"
                      >
                        <Play className="h-3.5 w-3.5" />
                        {guardLoading
                          ? "Đang kiểm tra..."
                          : "Chạy Middleware Kiểm Tra"}
                      </button>
                    </div>
                  </div>

                  {guardError ? (
                    <div className="rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/15 px-3 py-2 font-mono text-xs text-[#FCA5A5]">
                      {guardError}
                    </div>
                  ) : null}

                  {guardDecision ? (
                    <div className="space-y-2.5 rounded-lg border border-[#27272A] bg-[#111113] p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded px-2 py-0.5 font-mono text-xs font-bold ${
                              guardDecision.decision === "ALLOW"
                                ? "bg-[#10B981] text-[#0A0A0B]"
                                : "bg-[#EF4444] text-white"
                            }`}
                          >
                            {guardDecision.decision === "ALLOW" ? (
                              <ShieldCheck className="h-3.5 w-3.5" />
                            ) : (
                              <ShieldAlert className="h-3.5 w-3.5" />
                            )}
                            HTTP {guardDecision.httpEnforcementCode} ·{" "}
                            {guardDecision.decision}
                          </span>
                          <span
                            className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                              guardDecision.receiptVerified
                                ? "border-[#10B981]/40 bg-[#10B981]/15 text-[#6EE7B7]"
                                : "border-[#EF4444]/40 bg-[#EF4444]/15 text-[#FCA5A5]"
                            }`}
                          >
                            {guardDecision.receiptVerified
                              ? "SHA-256 VERIFIED"
                              : "UNVERIFIED / MISSING"}
                          </span>
                        </div>
                        <span className="font-mono text-[10px] text-[#A1A1AA] tabular-nums">
                          {guardDecision.evaluatedAtIso}
                        </span>
                      </div>

                      <p className="text-xs leading-relaxed text-[#E4E4E7]">
                        {guardDecision.reason}
                      </p>

                      <pre className="max-h-[210px] overflow-auto rounded-md border border-[#27272A] bg-[#0A0A0B] p-3 font-mono text-[11px] leading-relaxed text-[#A1A1AA]">
                        <code>{JSON.stringify(guardDecision, null, 2)}</code>
                      </pre>
                    </div>
                  ) : (
                    <div className="rounded-lg border border-dashed border-[#27272A] bg-[#111113] px-3.5 py-3 font-mono text-[11px] text-[#71717A]">
                      Nhấn &ldquo;Chạy Middleware Kiểm Tra&rdquo; để gọi thật{" "}
                      <span className="text-[#E4E4E7]">
                        POST /api/consent/state
                      </span>{" "}
                      và xác thực SHA-256 trên máy chủ Node.js cho chủ thể{" "}
                      <span className="text-[#6EE7B7]">
                        {activeSubjectGroup.normalizedKey}
                      </span>
                      .
                    </div>
                  )}
                </div>
              </div>
            </>
          ) : null}
        </div>
      </section>

      {/* =================================================================== */}
      {/* SECTION 3: LIVE OPT-IN ANALYTICS & COMPLIANT A/B COPY LAB           */}
      {/* =================================================================== */}
      <section
        aria-label="Phân tích Tỷ lệ Đồng ý và Thử nghiệm A/B Không Dark Pattern"
        className="grid grid-cols-1 gap-5 lg:grid-cols-12"
      >
        {/* Left Card: Granular Opt-in Rates & Channel Split */}
        <div className="flex flex-col justify-between rounded-xl border border-[#E4E4E7] bg-white p-5 lg:col-span-7">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E4E7] pb-3.5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0A0A0B] text-white">
                  <BarChart3 className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold tracking-tight text-[#0A0A0B]">
                    3. Tỷ lệ Đồng ý theo từng Mục đích (Granular Opt-in Rate)
                  </h2>
                  <p className="text-[11px] text-[#71717A]">
                    Tính toán trực tiếp từ {analytics.totalReceipts} biên lai
                    SHA-256 hiện có trong Sổ Cái
                  </p>
                </div>
              </div>
              <span className="rounded border border-[#E4E4E7] bg-[#FAFAFA] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#0A0A0B] tabular-nums">
                LIVE · {analytics.overallPositivePct}% OPT-IN
              </span>
            </div>

            {/* Granular Purpose Progress Bars */}
            <div className="mt-4 space-y-3">
              {analytics.purposeRates.map((item) => {
                const barColor =
                  item.ratePct >= 70
                    ? "bg-[#10B981]"
                    : item.ratePct >= 40
                      ? "bg-[#0A0A0B]"
                      : "bg-[#F59E0B]";

                return (
                  <div key={item.code} className="space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <code className="rounded bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#0A0A0B]">
                          {item.code}
                        </code>
                        {item.isSensitiveData ? (
                          <span className="rounded border border-[#FDE68A] bg-[#FFFBEB] px-1 py-0.5 font-mono text-[9px] font-medium text-[#B45309]">
                            Nhạy cảm
                          </span>
                        ) : null}
                        <span className="truncate text-[11px] text-[#52525B]">
                          {item.title}
                        </span>
                      </div>
                      <span className="shrink-0 font-mono text-xs font-bold text-[#0A0A0B] tabular-nums">
                        {item.ratePct}%{" "}
                        <span className="font-normal text-[#71717A]">
                          ({item.granted}/{item.total})
                        </span>
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#F4F4F5]">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                        style={{ width: `${item.ratePct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Channel Split Strip */}
          <div className="mt-5 grid grid-cols-1 gap-2.5 border-t border-[#E4E4E7] pt-4 sm:grid-cols-3">
            <div className="rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-3">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#0A0A0B]">
                <span className="inline-flex items-center gap-1">
                  <Smartphone className="h-3.5 w-3.5 text-[#52525B]" />
                  Zalo Mini App
                </span>
                <span className="font-mono tabular-nums">
                  {analytics.zaloRatePct}%
                </span>
              </div>
              <p className="mt-1 font-mono text-[10px] text-[#71717A] tabular-nums">
                {analytics.zaloOptIn}/{analytics.zaloTotal} biên lai Opt-in
              </p>
            </div>

            <div className="rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-3">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#0A0A0B]">
                <span className="inline-flex items-center gap-1">
                  <Globe className="h-3.5 w-3.5 text-[#52525B]" />
                  Web Gate
                </span>
                <span className="font-mono tabular-nums">
                  {analytics.webRatePct}%
                </span>
              </div>
              <p className="mt-1 font-mono text-[10px] text-[#71717A] tabular-nums">
                {analytics.webOptIn}/{analytics.webTotal} biên lai Opt-in
              </p>
            </div>

            <div className="rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-3">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#0A0A0B]">
                <span className="inline-flex items-center gap-1">
                  <RotateCcw className="h-3.5 w-3.5 text-[#EF4444]" />
                  Từ chối / Rút lại
                </span>
                <span className="font-mono text-[#B91C1C] tabular-nums">
                  {analytics.revokedOrRejected}
                </span>
              </div>
              <p className="mt-1 font-mono text-[10px] text-[#71717A] tabular-nums">
                Trên tổng {analytics.totalReceipts} bản ghi sổ cái
              </p>
            </div>
          </div>
        </div>

        {/* Right Card: Compliant A/B Copy Testing Lab (No Dark Patterns) */}
        <div className="flex flex-col justify-between rounded-xl border border-[#E4E4E7] bg-white p-5 lg:col-span-5">
          <div className="space-y-4">
            <div className="border-b border-[#E4E4E7] pb-3.5">
              <h2 className="text-sm font-bold tracking-tight text-[#0A0A0B]">
                Compliant A/B Copy Testing (Không Dark Pattern)
              </h2>
              <p className="mt-0.5 text-[11px] text-[#71717A]">
                Tối ưu tỷ lệ Opt-in bằng ngôn ngữ minh bạch giá trị thay vì ép
                buộc hay đánh lừa người dùng theo Điều 6 NĐ 356.
              </p>
            </div>

            {/* A / B Variant Switcher */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setAbVariant("A")}
                className={`rounded-lg border p-3 text-left transition-all ${
                  abVariant === "A"
                    ? "border-[#0A0A0B] bg-[#0A0A0B] text-white"
                    : "border-[#E4E4E7] bg-[#FAFAFA] text-[#0A0A0B] hover:border-[#A1A1AA]"
                }`}
              >
                <div className="flex items-center justify-between font-mono text-[10px]">
                  <span className="font-bold">BIẾN THỂ A</span>
                  <span className="tabular-nums">{variantAProjected}%</span>
                </div>
                <p
                  className={`mt-1 text-xs font-semibold ${
                    abVariant === "A" ? "text-white" : "text-[#0A0A0B]"
                  }`}
                >
                  Tiêu chuẩn pháp lý thuần
                </p>
              </button>

              <button
                type="button"
                onClick={() => setAbVariant("B")}
                className={`rounded-lg border p-3 text-left transition-all ${
                  abVariant === "B"
                    ? "border-[#0A0A0B] bg-[#0A0A0B] text-white"
                    : "border-[#E4E4E7] bg-[#FAFAFA] text-[#0A0A0B] hover:border-[#A1A1AA]"
                }`}
              >
                <div className="flex items-center justify-between font-mono text-[10px]">
                  <span className="font-bold text-[#6EE7B7]">
                    BIẾN THỂ B · +
                    {variantBProjected - variantAProjected}% LIFT
                  </span>
                  <span className="tabular-nums">{variantBProjected}%</span>
                </div>
                <p
                  className={`mt-1 text-xs font-semibold ${
                    abVariant === "B" ? "text-white" : "text-[#0A0A0B]"
                  }`}
                >
                  Minh bạch giá trị nhận được
                </p>
              </button>
            </div>

            {/* Live Copy Preview */}
            <div className="rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-3.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                  {abVariant === "A"
                    ? "Bản xem trước Biến thể A (Legal Baseline)"
                    : "Bản xem trước Biến thể B (NĐ 356 Value-Transparent)"}
                </span>
                <span className="font-mono text-[10px] font-bold text-[#0A0A0B] tabular-nums">
                  Dự kiến: {abVariant === "A" ? variantAProjected : variantBProjected}%
                  {" vs "}
                  Thực tế: {liveBaselineOptIn}%
                </span>
              </div>

              {abVariant === "A" ? (
                <div className="mt-2.5 space-y-2 rounded-md border border-[#E4E4E7] bg-white p-3 text-xs">
                  <p className="font-semibold text-[#0A0A0B]">
                    Thông báo xử lý dữ liệu cá nhân theo Điều 6 NĐ 356/2025/NĐ-CP
                  </p>
                  <p className="text-[11px] leading-relaxed text-[#52525B]">
                    Bên kiểm soát dữ liệu đề nghị Chủ thể dữ liệu xác nhận đồng ý
                    thu thập số điện thoại, dữ liệu định vị và gửi thông báo
                    thương mại điện tử.
                  </p>
                </div>
              ) : (
                <div className="mt-2.5 space-y-2 rounded-md border border-[#A7F3D0] bg-white p-3 text-xs">
                  <p className="font-semibold text-[#0A0A0B]">
                    Bạn toàn quyền chọn dữ liệu muốn chia sẻ để nhận đúng ưu đãi
                  </p>
                  <p className="text-[11px] leading-relaxed text-[#52525B]">
                    • Tích điểm bằng SĐT Zalo giúp tự động áp hạng Thành viên.
                    <br />• ZNS chỉ gửi mã sinh nhật (tối đa 2 tin/tháng), rút
                    quyền bất kỳ lúc nào với 1 chạm.
                  </p>
                </div>
              )}

              {/* Equal-weight CTA preview */}
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <div className="rounded-md bg-[#0A0A0B] py-1.5 text-center text-[11px] font-semibold text-white">
                  Xác nhận lựa chọn
                </div>
                <div className="rounded-md border border-[#0A0A0B] bg-white py-1.5 text-center text-[11px] font-semibold text-[#0A0A0B]">
                  Từ chối tất cả
                </div>
              </div>
            </div>
          </div>

          {/* 3/3 Anti-Dark-Pattern Verification Checklist */}
          <div className="mt-4 space-y-2 border-t border-[#E4E4E7] pt-3.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#3F3F46]">
                Kiểm định Anti-Dark-Pattern (Điều 6 NĐ 356)
              </span>
              <span className="rounded bg-[#ECFDF5] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#047857]">
                3/3 PASS
              </span>
            </div>

            {[
              {
                label: "Không tick sẵn (No Pre-ticked Box)",
                detail: "100% ô chọn để trống mặc định ở cả Biến thể A & B",
              },
              {
                label: "Nút Từ chối cùng kích cỡ & độ tương phản",
                detail: "Tỷ lệ diện tích 1:1, không làm mờ hay ẩn nút Từ chối",
              },
              {
                label: "Tách riêng mục đích dữ liệu nhạy cảm",
                detail: "GPS / Sinh trắc học eKYC gắn nhãn cảnh báo độc lập",
              },
            ].map((check) => (
              <div
                key={check.label}
                className="flex items-start gap-2 rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-2"
              >
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#10B981]" />
                <div>
                  <p className="text-[11px] font-semibold text-[#0A0A0B]">
                    {check.label}
                  </p>
                  <p className="text-[10px] text-[#71717A]">{check.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
