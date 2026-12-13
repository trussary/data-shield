"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Check,
  Clock,
  Code2,
  Cookie,
  Copy,
  Download,
  FileSpreadsheet,
  Layers,
  Lock,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  UserX,
} from "lucide-react";
import type {
  PaywallPlanId,
  PolicyConfig,
  ScanReport,
} from "@/features/webscan/types/scanner";
import {
  DSAR_REQUEST_TYPES,
  createSandboxConsentLogEntry,
  exportConsentLogToCsv,
  generateCookieConsentSnippet,
  generateDsarPortalHtml,
  type ConsentLogEntry,
  type CookieBannerConfig,
  type DsarPortalConfig,
} from "@/features/webscan/lib/fixkit-generator";
import {
  VN_PLATFORM_LIST,
  getPlatformPlaybook,
  type VnPlatformId,
} from "@/features/webscan/lib/platform-guides";
import { Button } from "@/features/webscan/components/ui/Button";
import { Badge } from "@/features/webscan/components/ui/Badge";
import { VietQrCard } from "@/features/webscan/components/ui/VietQrCard";

interface FixKitTabProps {
  report: ScanReport;
  policyConfig: PolicyConfig;
  isPaywallLocked: boolean;
  selectedPlan: PaywallPlanId;
  onSelectPlan: (plan: PaywallPlanId) => void;
  onUnlocked: (txId: string) => void;
}

function buildInitialCookieConfig(
  report: ScanReport,
  policyConfig: PolicyConfig
): CookieBannerConfig {
  const trackers =
    report.trackers.length > 0
      ? report.trackers.map((t) => ({
          id: t.id,
          vendor: t.vendor,
          category: t.category,
          enabled: true,
        }))
      : [
          {
            id: "default-ga4",
            vendor: "Google Tag / GA4",
            category: "Phân tích",
            enabled: true,
          },
          {
            id: "default-meta",
            vendor: "Meta Pixel",
            category: "Quảng cáo",
            enabled: true,
          },
        ];

  return {
    domain: report.domain,
    companyName: policyConfig.companyName || report.domain,
    policyUrl: "/bao-ve-du-lieu-ca-nhan",
    position: "bottom-bar",
    theme: "obsidian",
    enableGcmV2: true,
    enableAutoBlock: true,
    trackers,
  };
}

function buildInitialDsarConfig(
  report: ScanReport,
  policyConfig: PolicyConfig
): DsarPortalConfig {
  return {
    domain: report.domain,
    companyName: policyConfig.companyName || report.domain,
    dpoEmail: policyConfig.dpoEmail || `dpo@${report.domain}`,
    dpoPhone: policyConfig.dpoPhone || "1900 633 330",
    slaHours: 48,
    webhookUrl: "",
  };
}

const THEME_BUTTON_CLASS: Record<CookieBannerConfig["theme"], string> = {
  obsidian: "bg-obsidian text-white border-obsidian",
  emerald: "bg-emerald text-white border-emerald",
  slate: "bg-[#334155] text-white border-[#334155]",
};

export function FixKitTab({
  report,
  policyConfig,
  isPaywallLocked,
  selectedPlan,
  onSelectPlan,
  onUnlocked,
}: FixKitTabProps) {
  const [subTab, setSubTab] = useState<"cookie" | "dsar" | "cms">("cookie");
  const [selectedPlatform, setSelectedPlatform] =
    useState<VnPlatformId>("wordpress");
  const [cookieConfig, setCookieConfig] = useState<CookieBannerConfig>(() =>
    buildInitialCookieConfig(report, policyConfig)
  );
  const [dsarConfig, setDsarConfig] = useState<DsarPortalConfig>(() =>
    buildInitialDsarConfig(report, policyConfig)
  );

  // Sync configs whenever a new domain/scan report is loaded
  useEffect(() => {
    setCookieConfig(buildInitialCookieConfig(report, policyConfig));
    setDsarConfig(buildInitialDsarConfig(report, policyConfig));
    setConsentLogEntries([]);
  }, [report.id, report.domain, report.trackers, policyConfig.companyName, policyConfig.dpoEmail, policyConfig.dpoPhone]);

  // Sandbox interactive state for Module 1
  const [sandboxState, setSandboxState] = useState<{
    decided: boolean;
    analytics: boolean;
    marketing: boolean;
    timestamp: string | null;
    consentId: string | null;
    proofHash: string | null;
    showCustomize: boolean;
  }>({
    decided: false,
    analytics: false,
    marketing: false,
    timestamp: null,
    consentId: null,
    proofHash: null,
    showCustomize: false,
  });

  // Live Consent Log entries (hydration-safe, appended on interactive sandbox clicks)
  const [consentLogEntries, setConsentLogEntries] = useState<ConsentLogEntry[]>(
    []
  );

  // Sandbox interactive preview receipt for Module 2
  const [previewRequestType, setPreviewRequestType] = useState<string>(
    DSAR_REQUEST_TYPES[0].label
  );
  const [previewReceipt, setPreviewReceipt] = useState<string | null>(null);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const cookieSnippet = useMemo(
    () => generateCookieConsentSnippet(cookieConfig),
    [cookieConfig]
  );

  const dsarHtml = useMemo(
    () => generateDsarPortalHtml(dsarConfig),
    [dsarConfig]
  );

  const platformPlaybook = useMemo(
    () =>
      getPlatformPlaybook(selectedPlatform, {
        domain: cookieConfig.domain || report.domain,
        companyName: cookieConfig.companyName || policyConfig.companyName,
        dpoEmail: dsarConfig.dpoEmail || policyConfig.dpoEmail,
        trackers: report.trackers,
        cookieSnippet,
      }),
    [
      selectedPlatform,
      cookieConfig.domain,
      cookieConfig.companyName,
      report.domain,
      report.trackers,
      policyConfig.companyName,
      policyConfig.dpoEmail,
      dsarConfig.dpoEmail,
      cookieSnippet,
    ]
  );

  const liveConsentLog = useMemo(() => {
    const active = cookieConfig.trackers.filter((t) => t.enabled);
    return {
      storageKey: "ws330_consent_v1",
      consentId: sandboxState.consentId ?? "(Chờ người dùng xác nhận)",
      version: "ND356-2026.1",
      domain: cookieConfig.domain,
      timestamp: sandboxState.timestamp ?? "(Chưa xác nhận — Mặc định chặn)",
      proofHash: sandboxState.proofHash ?? "—",
      necessary: true,
      analytics: sandboxState.analytics,
      marketing: sandboxState.marketing,
      autoBlockGate: cookieConfig.enableAutoBlock ? "ACTIVE" : "DISABLED",
      gcmV2: cookieConfig.enableGcmV2
        ? {
            ad_storage: sandboxState.marketing ? "granted" : "denied",
            analytics_storage: sandboxState.analytics ? "granted" : "denied",
          }
        : "disabled",
      trackers: active.map((t) => {
        const isAds = /quảng cáo/i.test(t.category);
        const granted = isAds
          ? sandboxState.marketing
          : sandboxState.analytics;
        return {
          vendor: t.vendor,
          status: granted ? "GRANTED" : "BLOCKED",
        };
      }),
    };
  }, [cookieConfig, sandboxState]);

  const recordSandboxDecision = (
    action: ConsentLogEntry["action"],
    analytics: boolean,
    marketing: boolean
  ) => {
    const entry = createSandboxConsentLogEntry({
      domain: cookieConfig.domain || report.domain,
      action,
      analytics,
      marketing,
      sequence: consentLogEntries.length + 1,
    });
    setSandboxState({
      decided: true,
      analytics,
      marketing,
      timestamp: entry.timestampUtc,
      consentId: entry.consentId,
      proofHash: entry.proofHash,
      showCustomize: false,
    });
    setConsentLogEntries((prev) => [entry, ...prev].slice(0, 50));
  };

  const handleDownloadConsentCsv = () => {
    if (consentLogEntries.length === 0) return;
    const csv = exportConsentLogToCsv(consentLogEntries);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `webscan330-consent-log-${cookieConfig.domain || "website"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopy = async (content: string, key: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setCopiedKey(null);
    }
  };

  const handleDownloadFile = (content: string, filename: string) => {
    const blob = new Blob([content], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleTrackerItem = (id: string) => {
    setCookieConfig((prev) => ({
      ...prev,
      trackers: prev.trackers.map((t) =>
        t.id === id ? { ...t, enabled: !t.enabled } : t
      ),
    }));
  };

  const triggerPreviewDsarSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
    setPreviewReceipt(`DSAR-${y}${m}${d}-${rand}`);
  };

  return (
    <div className="space-y-4">
      {/* Sub-tab Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-hairline bg-surface px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-obsidian">
            Bộ Vá Lỗi Nhanh — Nhúng Trực Tiếp Lên Website Trong 5 Phút
          </h2>
          <p className="text-xs text-obsidian-muted">
            Sinh mã nguồn thực tế chuẩn Luật 91/2025 &amp; NĐ 356/2025 cho{" "}
            <span className="font-mono font-medium text-obsidian">
              {report.domain}
            </span>
            .
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Phân hệ Bộ Vá Lỗi Nhanh"
          className="flex flex-wrap items-center gap-1 rounded-md border border-hairline bg-canvas p-0.5 text-xs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "cookie"}
            onClick={() => setSubTab("cookie")}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-medium transition-colors ${
              subTab === "cookie"
                ? "bg-obsidian text-white"
                : "text-obsidian-muted hover:text-obsidian"
            }`}
          >
            <Cookie className="h-3.5 w-3.5" aria-hidden="true" />
            Cookie Consent &amp; Auto-Block
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "dsar"}
            onClick={() => setSubTab("dsar")}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-medium transition-colors ${
              subTab === "dsar"
                ? "bg-obsidian text-white"
                : "text-obsidian-muted hover:text-obsidian"
            }`}
          >
            <UserX className="h-3.5 w-3.5" aria-hidden="true" />
            Cổng DSAR 48h
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "cms"}
            onClick={() => setSubTab("cms")}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-medium transition-colors ${
              subTab === "cms"
                ? "bg-obsidian text-white"
                : "text-obsidian-muted hover:text-obsidian"
            }`}
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            Cài đặt 5 phút (VN CMS)
          </button>
        </div>
      </div>

      {/* MODULE 1: COOKIE CONSENT BANNER & SCRIPT GATE */}
      {subTab === "cookie" ? (
        <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
          {/* Left: Configurator */}
          <div className="space-y-4 rounded-lg border border-hairline bg-surface p-5">
            <div className="flex items-center justify-between border-b border-hairline pb-3">
              <div className="flex items-center gap-2">
                <SlidersHorizontal
                  className="h-4 w-4 text-obsidian"
                  aria-hidden="true"
                />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-obsidian">
                  Cấu hình Cookie Gate
                </h3>
              </div>
              <Badge variant="neutral">GCM v2</Badge>
            </div>

            <div className="space-y-3">
              <div>
                <label
                  htmlFor="fk-company"
                  className="block text-xs font-medium text-obsidian"
                >
                  Tên Doanh nghiệp hiển thị
                </label>
                <input
                  id="fk-company"
                  type="text"
                  value={cookieConfig.companyName}
                  onChange={(e) =>
                    setCookieConfig({
                      ...cookieConfig,
                      companyName: e.target.value,
                    })
                  }
                  className="mt-1 w-full rounded-md border border-hairline bg-canvas px-3 py-2 text-xs text-obsidian focus:border-obsidian focus:bg-surface focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="fk-domain"
                    className="block text-xs font-medium text-obsidian"
                  >
                    Tên miền
                  </label>
                  <input
                    id="fk-domain"
                    type="text"
                    value={cookieConfig.domain}
                    onChange={(e) =>
                      setCookieConfig({
                        ...cookieConfig,
                        domain: e.target.value,
                      })
                    }
                    className="mt-1 w-full rounded-md border border-hairline bg-canvas px-3 py-2 font-mono text-xs text-obsidian focus:border-obsidian focus:bg-surface focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="fk-policy-url"
                    className="block text-xs font-medium text-obsidian"
                  >
                    Đường dẫn Chính sách
                  </label>
                  <input
                    id="fk-policy-url"
                    type="text"
                    value={cookieConfig.policyUrl}
                    onChange={(e) =>
                      setCookieConfig({
                        ...cookieConfig,
                        policyUrl: e.target.value,
                      })
                    }
                    className="mt-1 w-full rounded-md border border-hairline bg-canvas px-3 py-2 font-mono text-xs text-obsidian focus:border-obsidian focus:bg-surface focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="fk-position"
                    className="block text-xs font-medium text-obsidian"
                  >
                    Vị trí Banner
                  </label>
                  <select
                    id="fk-position"
                    value={cookieConfig.position}
                    onChange={(e) =>
                      setCookieConfig({
                        ...cookieConfig,
                        position: e.target
                          .value as CookieBannerConfig["position"],
                      })
                    }
                    className="mt-1 w-full rounded-md border border-hairline bg-canvas px-2.5 py-2 text-xs text-obsidian focus:border-obsidian focus:bg-surface focus:outline-none"
                  >
                    <option value="bottom-bar">Thanh dưới toàn trang</option>
                    <option value="bottom-right">Thẻ góc phải dưới</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="fk-theme"
                    className="block text-xs font-medium text-obsidian"
                  >
                    Tông màu nút chính
                  </label>
                  <select
                    id="fk-theme"
                    value={cookieConfig.theme}
                    onChange={(e) =>
                      setCookieConfig({
                        ...cookieConfig,
                        theme: e.target.value as CookieBannerConfig["theme"],
                      })
                    }
                    className="mt-1 w-full rounded-md border border-hairline bg-canvas px-2.5 py-2 text-xs text-obsidian focus:border-obsidian focus:bg-surface focus:outline-none"
                  >
                    <option value="obsidian">Obsidian (#121316)</option>
                    <option value="emerald">Emerald (#059669)</option>
                    <option value="slate">Slate (#334155)</option>
                  </select>
                </div>
              </div>

              <label className="flex cursor-pointer items-start gap-2 rounded-md border border-hairline bg-canvas p-2.5 text-xs">
                <input
                  type="checkbox"
                  checked={cookieConfig.enableGcmV2}
                  onChange={(e) =>
                    setCookieConfig({
                      ...cookieConfig,
                      enableGcmV2: e.target.checked,
                    })
                  }
                  className="mt-0.5 accent-obsidian"
                />
                <span>
                  <strong className="text-obsidian">
                    Google Consent Mode v2 (Default Denied)
                  </strong>
                  <span className="mt-0.5 block text-[11px] text-obsidian-muted">
                    Tự động đặt ad_storage &amp; analytics_storage = denied cho
                    tới khi người dùng đồng ý.
                  </span>
                </span>
              </label>

              <label className="flex cursor-pointer items-start gap-2 rounded-md border border-hairline bg-canvas p-2.5 text-xs">
                <input
                  type="checkbox"
                  checked={cookieConfig.enableAutoBlock}
                  onChange={(e) =>
                    setCookieConfig({
                      ...cookieConfig,
                      enableAutoBlock: e.target.checked,
                    })
                  }
                  className="mt-0.5 accent-obsidian"
                />
                <span>
                  <strong className="text-obsidian">
                    Auto-Blocking Script Gate (Chặn tracker chưa opt-in)
                  </strong>
                  <span className="mt-0.5 block text-[11px] text-obsidian-muted">
                    Kích hoạt MutationObserver tự chặn Meta/TikTok/Hotjar/Clarity
                    &amp; tự chạy lại script chờ ngay khi khách đồng ý.
                  </span>
                </span>
              </label>

              <div className="rounded-md border border-hairline bg-canvas px-2.5 py-2 text-[11px] text-obsidian-muted">
                <div className="font-semibold text-obsidian">
                  Gắn thẻ cho script nhúng cứng (Dev):
                </div>
                <code className="mt-1 block overflow-x-auto whitespace-nowrap font-mono text-[10px] text-obsidian">
                  &lt;script type=&quot;text/plain&quot; data-ws-category=&quot;marketing&quot; src=&quot;...&quot;&gt;&lt;/script&gt;
                </code>
              </div>

              <fieldset className="space-y-1.5 border-t border-hairline pt-3">
                <legend className="text-xs font-semibold text-obsidian">
                  Tracker phát hiện được kiểm soát (
                  {cookieConfig.trackers.filter((t) => t.enabled).length})
                </legend>
                {cookieConfig.trackers.map((tr) => (
                  <label
                    key={tr.id}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded border border-hairline bg-canvas/70 px-2.5 py-1.5 text-xs"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={tr.enabled}
                        onChange={() => toggleTrackerItem(tr.id)}
                        className="accent-obsidian"
                      />
                      <span className="truncate font-medium text-obsidian">
                        {tr.vendor}
                      </span>
                    </span>
                    <span className="shrink-0 font-mono text-[10px] text-obsidian-subtle">
                      {tr.category}
                    </span>
                  </label>
                ))}
              </fieldset>
            </div>
          </div>

          {/* Right: Live Interactive Sandbox + Generated Script */}
          <div className="space-y-4">
            {/* Live Interactive Sandbox */}
            <div className="rounded-lg border border-hairline bg-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
                <div>
                  <h3 className="text-sm font-semibold text-obsidian">
                    Sandbox Tương tác Trực tiếp (Thử bấm nút trên Banner)
                  </h3>
                  <p className="text-xs text-obsidian-muted">
                    Kiểm chứng cơ chế chặn Script trước opt-in và nhật ký
                    Consent Log ghi theo thời gian thực.
                  </p>
                </div>
                <Badge
                  variant={
                    !sandboxState.decided
                      ? "amber"
                      : sandboxState.analytics || sandboxState.marketing
                      ? "emerald"
                      : "neutral"
                  }
                >
                  {!sandboxState.decided
                    ? "Chưa opt-in · Đang chặn mặc định"
                    : sandboxState.analytics && sandboxState.marketing
                    ? "Đã đồng ý tất cả"
                    : !sandboxState.analytics && !sandboxState.marketing
                    ? "Chỉ giữ Cookie thiết yếu"
                    : "Đã tùy chỉnh chọn lọc"}
                </Badge>
              </div>

              {/* Simulated Browser Viewport */}
              <div className="mt-3 rounded-lg border border-hairline bg-canvas p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="font-mono text-obsidian-muted">
                    https://{cookieConfig.domain}
                  </span>
                  <span className="text-obsidian-subtle">
                    Trạng thái Script Gate theo thời gian thực:
                  </span>
                </div>

                {/* Live Tracker Gate Status Pills */}
                <div className="mb-4 flex flex-wrap gap-2">
                  {cookieConfig.trackers
                    .filter((t) => t.enabled)
                    .map((tr) => {
                      const isAds = /quảng cáo/i.test(tr.category);
                      const active = isAds
                        ? sandboxState.marketing
                        : sandboxState.analytics;
                      return (
                        <div
                          key={tr.id}
                          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs ${
                            active
                              ? "border-emerald/30 bg-emerald-soft text-obsidian"
                              : "border-crimson/25 bg-crimson-soft text-obsidian"
                          }`}
                        >
                          <span className="font-medium">{tr.vendor}</span>
                          <span
                            className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                              active
                                ? "bg-emerald text-white"
                                : "bg-crimson text-white"
                            }`}
                          >
                            {active ? "ĐÃ KÍCH HOẠT" : "BỊ CHẶN"}
                          </span>
                        </div>
                      );
                    })}
                </div>

                {/* Visual Cookie Banner Preview */}
                <div
                  className={`rounded-lg border border-obsidian/20 bg-surface p-4 shadow-sm ${
                    cookieConfig.position === "bottom-right"
                      ? "ml-auto max-w-md"
                      : "w-full"
                  }`}
                >
                  <div className="text-xs font-bold text-obsidian">
                    Quản lý Cookie &amp; Dữ liệu Cá nhân —{" "}
                    {cookieConfig.companyName}
                  </div>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-obsidian-muted">
                    Theo Luật 91/2025/QH15 &amp; NĐ 356/2025, các kịch bản phân
                    tích và quảng cáo chỉ được kích hoạt khi bạn chủ động đồng
                    ý.{" "}
                    <span className="font-semibold text-obsidian underline">
                      Xem Thông báo BVDLCN
                    </span>
                  </p>

                  {sandboxState.showCustomize ? (
                    <div className="mt-3 space-y-1.5 rounded-md border border-hairline bg-canvas p-3 text-xs">
                      <label className="flex items-center gap-2 text-obsidian-muted">
                        <input type="checkbox" checked disabled />
                        <span>
                          <strong className="text-obsidian">
                            Cookie thiết yếu
                          </strong>{" "}
                          (Luôn bật)
                        </span>
                      </label>
                      <label className="flex cursor-pointer items-center gap-2 text-obsidian">
                        <input
                          type="checkbox"
                          checked={sandboxState.analytics}
                          onChange={(e) =>
                            setSandboxState((prev) => ({
                              ...prev,
                              analytics: e.target.checked,
                            }))
                          }
                          className="accent-obsidian"
                        />
                        <span>
                          <strong>Phân tích &amp; Đo lường</strong> (GA4,
                          Hotjar, Clarity...)
                        </span>
                      </label>
                      <label className="flex cursor-pointer items-center gap-2 text-obsidian">
                        <input
                          type="checkbox"
                          checked={sandboxState.marketing}
                          onChange={(e) =>
                            setSandboxState((prev) => ({
                              ...prev,
                              marketing: e.target.checked,
                            }))
                          }
                          className="accent-obsidian"
                        />
                        <span>
                          <strong>Quảng cáo &amp; Tiếp thị lại</strong> (Meta
                          Pixel, TikTok, Google Ads...)
                        </span>
                      </label>
                    </div>
                  ) : null}

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        recordSandboxDecision("Chỉ giữ thiết yếu", false, false)
                      }
                      className="rounded-md border border-hairline bg-surface px-3 py-1.5 text-xs font-semibold text-obsidian hover:bg-canvas"
                    >
                      Chỉ giữ thiết yếu
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSandboxState((prev) => ({
                          ...prev,
                          showCustomize: !prev.showCustomize,
                        }))
                      }
                      className="rounded-md border border-hairline bg-surface px-3 py-1.5 text-xs font-semibold text-obsidian hover:bg-canvas"
                    >
                      Tùy chỉnh
                    </button>
                    {sandboxState.showCustomize ? (
                      <button
                        type="button"
                        onClick={() =>
                          recordSandboxDecision(
                            "Lưu tùy chọn",
                            sandboxState.analytics,
                            sandboxState.marketing
                          )
                        }
                        className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${THEME_BUTTON_CLASS[cookieConfig.theme]}`}
                      >
                        Lưu tùy chọn
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() =>
                        recordSandboxDecision("Đồng ý tất cả", true, true)
                      }
                      className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${THEME_BUTTON_CLASS[cookieConfig.theme]}`}
                    >
                      Đồng ý tất cả
                    </button>
                  </div>
                </div>

                {/* Live Consent Log JSON */}
                <div className="mt-3 overflow-hidden rounded-md border border-hairline bg-[#16181D] text-[#E6E8EC]">
                  <div className="flex items-center justify-between border-b border-white/10 px-3 py-1.5 text-[11px]">
                    <span className="font-mono text-white/75">
                      Live Consent Log · localStorage[&quot;ws330_consent_v1&quot;]
                    </span>
                    <span className="font-mono text-[10px] text-emerald">
                      window.WebScanConsent.getLog()
                    </span>
                  </div>
                  <pre className="max-h-40 overflow-auto p-3 font-mono text-[11px] leading-relaxed">
                    <code>{JSON.stringify(liveConsentLog, null, 2)}</code>
                  </pre>
                </div>
              </div>
            </div>

            {/* Live Consent Log Inspector & CSV Export (Chuẩn thanh tra Cục A05) */}
            <div className="rounded-lg border border-hairline bg-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <FileSpreadsheet
                      className="h-4 w-4 text-obsidian"
                      aria-hidden="true"
                    />
                    <h3 className="text-sm font-semibold text-obsidian">
                      Nhật ký Bằng chứng Đồng ý (Consent Log — Mẫu thanh tra A05)
                    </h3>
                    <Badge variant="neutral" className="font-mono tabular-nums">
                      {consentLogEntries.length} bản ghi
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-obsidian-muted">
                    Mỗi lần bấm nút trên Banner thử nghiệm ở trên sẽ sinh bản ghi
                    định danh &amp; mã băm bằng chứng chuẩn xuất trình Cục A05.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={consentLogEntries.length === 0}
                    onClick={() => setConsentLogEntries([])}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Xóa log thử
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={isPaywallLocked || consentLogEntries.length === 0}
                    onClick={handleDownloadConsentCsv}
                    title={
                      isPaywallLocked
                        ? "Mở khóa để xuất Nhật ký Bằng chứng (.CSV)"
                        : "Tải tệp CSV chuẩn Excel tiếng Việt (UTF-8 BOM)"
                    }
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Tải Nhật ký .CSV
                  </Button>
                </div>
              </div>

              {consentLogEntries.length === 0 ? (
                <div className="mt-3 rounded-md border border-dashed border-hairline bg-canvas/70 px-4 py-4 text-center text-xs text-obsidian-muted">
                  Bấm{" "}
                  <strong className="text-obsidian">Chỉ giữ thiết yếu</strong>,{" "}
                  <strong className="text-obsidian">Lưu tùy chọn</strong> hoặc{" "}
                  <strong className="text-obsidian">Đồng ý tất cả</strong> trong
                  Sandbox ở trên để sinh bản ghi Consent Log thực tế.
                </div>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[660px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-hairline text-[10px] font-semibold uppercase tracking-wider text-obsidian-subtle">
                        <th className="pb-2 pr-3">Consent ID</th>
                        <th className="pb-2 pr-3">Thời gian (UTC)</th>
                        <th className="pb-2 pr-3">Hành động</th>
                        <th className="pb-2 pr-3 text-center">Phân tích</th>
                        <th className="pb-2 pr-3 text-center">Quảng cáo</th>
                        <th className="pb-2 text-right">Mã băm Bằng chứng</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-hairline">
                      {consentLogEntries.map((entry) => (
                        <tr
                          key={`${entry.consentId}-${entry.timestampUtc}`}
                          className="hover:bg-canvas/60"
                        >
                          <td className="py-2 pr-3 font-mono text-[11px] font-semibold text-obsidian tabular-nums">
                            {entry.consentId}
                          </td>
                          <td className="py-2 pr-3 font-mono text-[11px] text-obsidian-muted tabular-nums">
                            {entry.timestampUtc.replace("T", " ").slice(0, 19)}Z
                          </td>
                          <td className="py-2 pr-3 font-medium text-obsidian">
                            {entry.action}
                          </td>
                          <td className="py-2 pr-3 text-center">
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                                entry.analytics
                                  ? "bg-emerald-soft text-emerald"
                                  : "bg-canvas text-obsidian-subtle"
                              }`}
                            >
                              {entry.analytics ? "ĐỒNG Ý" : "CHẶN"}
                            </span>
                          </td>
                          <td className="py-2 pr-3 text-center">
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                                entry.marketing
                                  ? "bg-emerald-soft text-emerald"
                                  : "bg-canvas text-obsidian-subtle"
                              }`}
                            >
                              {entry.marketing ? "ĐỒNG Ý" : "CHẶN"}
                            </span>
                          </td>
                          <td className="py-2 text-right font-mono text-[11px] text-obsidian-muted tabular-nums">
                            {entry.proofHash}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Generated Embed Script Box */}
            <div className="rounded-lg border border-hairline bg-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
                <div className="flex items-center gap-2">
                  <Code2
                    className="h-4 w-4 text-obsidian"
                    aria-hidden="true"
                  />
                  <h3 className="text-sm font-semibold text-obsidian">
                    Mã nhúng &lt;script&gt; đặt trước &lt;/head&gt;
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={isPaywallLocked}
                    onClick={() => handleCopy(cookieSnippet, "cookie-code")}
                  >
                    {copiedKey === "cookie-code" ? (
                      <>
                        <Check
                          className="h-3.5 w-3.5 text-emerald"
                          aria-hidden="true"
                        />
                        Đã chép Script
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Chép mã nhúng
                      </>
                    )}
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={isPaywallLocked}
                    onClick={() =>
                      handleDownloadFile(
                        cookieSnippet,
                        `webscan330-cookie-banner-${cookieConfig.domain || "website"}.html`
                      )
                    }
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Tải .HTML
                  </Button>
                </div>
              </div>

              <div className="relative overflow-hidden rounded-md border border-hairline bg-[#16181D] text-[#E6E8EC]">
                <pre
                  className={`max-h-64 overflow-auto p-3.5 font-mono text-[11px] leading-relaxed ${
                    isPaywallLocked ? "select-none blur-[4px] opacity-50" : ""
                  }`}
                >
                  <code>{cookieSnippet}</code>
                </pre>
              </div>

              {isPaywallLocked ? (
                <div className="mt-4 rounded-lg border border-obsidian/20 bg-canvas p-4">
                  <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-obsidian">
                    <Lock className="h-4 w-4" aria-hidden="true" />
                    Mở khóa để sao chép &amp; tải toàn bộ mã Cookie Consent Gate
                    (GCM v2)
                  </div>
                  <VietQrCard
                    domain={report.domain}
                    selectedPlan={selectedPlan}
                    onSelectPlan={onSelectPlan}
                    onUnlocked={onUnlocked}
                    compact
                  />
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : subTab === "dsar" ? (
        /* MODULE 2: DSAR 48H PORTAL BUILDER */
        <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
          {/* Left: DSAR Configurator */}
          <div className="space-y-4 rounded-lg border border-hairline bg-surface p-5">
            <div className="flex items-center justify-between border-b border-hairline pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck
                  className="h-4 w-4 text-obsidian"
                  aria-hidden="true"
                />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-obsidian">
                  Cấu hình Cổng DSAR 48h
                </h3>
              </div>
              <Badge variant="neutral">Điều 12 NĐ 356</Badge>
            </div>

            <div className="space-y-3">
              <div>
                <label
                  htmlFor="dsar-company"
                  className="block text-xs font-medium text-obsidian"
                >
                  Tên Doanh nghiệp chủ quản
                </label>
                <input
                  id="dsar-company"
                  type="text"
                  value={dsarConfig.companyName}
                  onChange={(e) =>
                    setDsarConfig({
                      ...dsarConfig,
                      companyName: e.target.value,
                    })
                  }
                  className="mt-1 w-full rounded-md border border-hairline bg-canvas px-3 py-2 text-xs text-obsidian focus:border-obsidian focus:bg-surface focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="dsar-domain"
                    className="block text-xs font-medium text-obsidian"
                  >
                    Tên miền
                  </label>
                  <input
                    id="dsar-domain"
                    type="text"
                    value={dsarConfig.domain}
                    onChange={(e) =>
                      setDsarConfig({ ...dsarConfig, domain: e.target.value })
                    }
                    className="mt-1 w-full rounded-md border border-hairline bg-canvas px-3 py-2 font-mono text-xs text-obsidian focus:border-obsidian focus:bg-surface focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="dsar-sla"
                    className="block text-xs font-medium text-obsidian"
                  >
                    Cam kết thời hạn (SLA)
                  </label>
                  <select
                    id="dsar-sla"
                    value={dsarConfig.slaHours}
                    onChange={(e) =>
                      setDsarConfig({
                        ...dsarConfig,
                        slaHours: Number(e.target.value) as 48 | 72,
                      })
                    }
                    className="mt-1 w-full rounded-md border border-hairline bg-canvas px-2.5 py-2 text-xs text-obsidian focus:border-obsidian focus:bg-surface focus:outline-none"
                  >
                    <option value={48}>48 giờ (Khuyến nghị NĐ 356)</option>
                    <option value={72}>72 giờ (Tối đa luật định)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="dsar-email"
                    className="block text-xs font-medium text-obsidian"
                  >
                    Email DPO tiếp nhận
                  </label>
                  <input
                    id="dsar-email"
                    type="email"
                    value={dsarConfig.dpoEmail}
                    onChange={(e) =>
                      setDsarConfig({ ...dsarConfig, dpoEmail: e.target.value })
                    }
                    className="mt-1 w-full rounded-md border border-hairline bg-canvas px-3 py-2 font-mono text-xs text-obsidian focus:border-obsidian focus:bg-surface focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="dsar-phone"
                    className="block text-xs font-medium text-obsidian"
                  >
                    Hotline hỗ trợ
                  </label>
                  <input
                    id="dsar-phone"
                    type="text"
                    value={dsarConfig.dpoPhone}
                    onChange={(e) =>
                      setDsarConfig({ ...dsarConfig, dpoPhone: e.target.value })
                    }
                    className="mt-1 w-full rounded-md border border-hairline bg-canvas px-3 py-2 font-mono text-xs text-obsidian focus:border-obsidian focus:bg-surface focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="dsar-webhook"
                  className="block text-xs font-medium text-obsidian"
                >
                  Webhook nhận JSON (Tùy chọn — bỏ trống sẽ gửi qua mailto:)
                </label>
                <input
                  id="dsar-webhook"
                  type="url"
                  value={dsarConfig.webhookUrl}
                  onChange={(e) =>
                    setDsarConfig({
                      ...dsarConfig,
                      webhookUrl: e.target.value,
                    })
                  }
                  placeholder="https://api.domain.vn/webhooks/dsar"
                  className="mt-1 w-full rounded-md border border-hairline bg-canvas px-3 py-2 font-mono text-xs text-obsidian placeholder:text-obsidian-subtle focus:border-obsidian focus:bg-surface focus:outline-none"
                />
              </div>

              <div className="rounded-md border border-hairline bg-canvas p-3 text-[11px] leading-relaxed text-obsidian-muted">
                Triển khai tệp tải về tại đường dẫn{" "}
                <strong className="font-mono text-obsidian">
                  /yeu-cau-du-lieu-ca-nhan
                </strong>{" "}
                và gắn link tại Footer để xử lý dứt điểm lỗi{" "}
                <span className="font-mono text-obsidian">PDPD-07</span>.
              </div>
            </div>
          </div>

          {/* Right: Live Visual DSAR Form Preview & Export */}
          <div className="flex flex-col rounded-lg border border-hairline bg-surface">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline px-5 py-3.5">
              <div>
                <h3 className="text-sm font-semibold text-obsidian">
                  Xem trước Cổng DSAR (/yeu-cau-du-lieu-ca-nhan)
                </h3>
                <p className="text-xs text-obsidian-muted">
                  Tự sinh mã biên nhận DSAR-YYYYMMDD-XXXX và chuyển tiếp tới
                  DPO.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={isPaywallLocked}
                  onClick={() => handleCopy(dsarHtml, "dsar-html")}
                >
                  {copiedKey === "dsar-html" ? (
                    <>
                      <Check
                        className="h-3.5 w-3.5 text-emerald"
                        aria-hidden="true"
                      />
                      Đã chép HTML
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copy HTML
                    </>
                  )}
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={isPaywallLocked}
                  onClick={() =>
                    handleDownloadFile(dsarHtml, "yeu-cau-du-lieu-ca-nhan.html")
                  }
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Tải yeu-cau-du-lieu-ca-nhan.html
                </Button>
              </div>
            </div>

            <div className="p-5">
              <div className="overflow-hidden rounded-lg border border-hairline bg-canvas">
                <div className="bg-obsidian px-5 py-4 text-white">
                  <span className="inline-block rounded-full bg-white/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold">
                    CỔNG DSAR · CAM KẾT {dsarConfig.slaHours} GIỜ · NĐ 356/2025
                  </span>
                  <div className="mt-1.5 text-sm font-bold">
                    Yêu cầu Thực hiện Quyền Dữ liệu Cá nhân
                  </div>
                  <div className="text-xs text-white/75">
                    {dsarConfig.companyName} ({dsarConfig.domain}) · DPO:{" "}
                    <span className="font-mono">{dsarConfig.dpoEmail}</span>
                  </div>
                </div>

                <form
                  onSubmit={triggerPreviewDsarSubmit}
                  className="space-y-3 bg-surface p-5 text-xs"
                >
                  {previewReceipt ? (
                    <div className="rounded-md border border-emerald/35 bg-emerald-soft p-3 text-xs">
                      <div className="font-semibold text-emerald">
                        Biên nhận mô phỏng thành công · Mã:{" "}
                        <span className="font-mono text-obsidian">
                          {previewReceipt}
                        </span>
                      </div>
                      <p className="mt-0.5 text-obsidian-muted">
                        Yêu cầu &ldquo;{previewRequestType}&rdquo; đã được định
                        tuyến tới{" "}
                        <span className="font-mono text-obsidian">
                          {dsarConfig.webhookUrl || dsarConfig.dpoEmail}
                        </span>{" "}
                        (SLA {dsarConfig.slaHours}h).
                      </p>
                    </div>
                  ) : null}

                  <div className="space-y-1.5">
                    <div className="font-semibold text-obsidian">
                      Loại yêu cầu theo Luật 91/2025/QH15:
                    </div>
                    {DSAR_REQUEST_TYPES.map((item) => (
                      <label
                        key={item.id}
                        className="flex cursor-pointer items-center justify-between gap-2 rounded-md border border-hairline bg-canvas px-3 py-2 hover:border-obsidian/40"
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="preview_dsar_type"
                            checked={previewRequestType === item.label}
                            onChange={() => setPreviewRequestType(item.label)}
                            className="accent-obsidian"
                          />
                          <span className="font-medium text-obsidian">
                            {item.label}
                          </span>
                        </span>
                        <span className="shrink-0 font-mono text-[10px] text-obsidian-subtle">
                          {item.legalRef}
                        </span>
                      </label>
                    ))}
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <input
                      type="text"
                      placeholder="Họ và tên Chủ thể dữ liệu"
                      className="rounded-md border border-hairline bg-canvas px-3 py-2 text-xs text-obsidian"
                    />
                    <input
                      type="email"
                      placeholder="Email / SĐT đã đăng ký"
                      className="rounded-md border border-hairline bg-canvas px-3 py-2 text-xs text-obsidian"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] text-obsidian-subtle">
                      Thử bấm gửi để xem mã biên nhận DSAR tự động
                    </span>
                    <Button type="submit" variant="primary" size="sm">
                      Thử gửi yêu cầu ({dsarConfig.slaHours}h)
                    </Button>
                  </div>
                </form>
              </div>

              {isPaywallLocked ? (
                <div className="mt-4 rounded-lg border border-obsidian/20 bg-canvas p-4">
                  <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-obsidian">
                    <Lock className="h-4 w-4" aria-hidden="true" />
                    Mở khóa để sao chép &amp; tải trang Cổng DSAR 48h hoàn chỉnh
                  </div>
                  <VietQrCard
                    domain={report.domain}
                    selectedPlan={selectedPlan}
                    onSelectPlan={onSelectPlan}
                    onUnlocked={onUnlocked}
                    compact
                  />
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : (
        /* MODULE 3: 1-CLICK DEPLOYMENT PLAYBOOKS CHO NỀN TẢNG VN CMS & TAG MANAGER */
        <div className="space-y-4">
          {/* 6 Platform Selector Pills */}
          <div className="rounded-lg border border-hairline bg-surface p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-obsidian">
                  Chọn Nền tảng Website Việt Nam / Tag Manager
                </h3>
                <p className="mt-0.5 text-xs text-obsidian-muted">
                  Tự động tùy biến mã nguồn &amp; hướng dẫn theo tên miền{" "}
                  <span className="font-mono font-medium text-obsidian">
                    {cookieConfig.domain || report.domain}
                  </span>{" "}
                  và {report.trackers.length} tracker đã phát hiện.
                </p>
              </div>
              <Badge variant="emerald">Chuẩn NĐ 356 · Cài trong 5 phút</Badge>
            </div>

            <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {VN_PLATFORM_LIST.map((plat) => {
                const active = selectedPlatform === plat.id;
                return (
                  <button
                    key={plat.id}
                    type="button"
                    onClick={() => setSelectedPlatform(plat.id)}
                    className={`flex flex-col items-start justify-between rounded-md border px-3 py-2 text-left transition-colors ${
                      active
                        ? "border-obsidian bg-obsidian text-white"
                        : "border-hairline bg-canvas text-obsidian hover:border-obsidian/40"
                    }`}
                  >
                    <span className="text-xs font-semibold leading-tight">
                      {plat.label}
                    </span>
                    <span
                      className={`mt-1 font-mono text-[10px] ${
                        active ? "text-white/75" : "text-obsidian-subtle"
                      }`}
                    >
                      {plat.shortBadge}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Platform Playbook: Checklist + Dynamic Snippets */}
          <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
            {/* Left: Step-by-Step Checklist */}
            <div className="space-y-4 rounded-lg border border-hairline bg-surface p-5">
              <div className="border-b border-hairline pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-obsidian">
                    {platformPlaybook.name}
                  </h3>
                  <Badge
                    variant={
                      platformPlaybook.difficulty === "Không cần Dev"
                        ? "emerald"
                        : platformPlaybook.difficulty === "Cơ bản"
                        ? "amber"
                        : "neutral"
                    }
                  >
                    {platformPlaybook.difficulty}
                  </Badge>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-obsidian-muted">
                  {platformPlaybook.tagline}
                </p>
                <div className="mt-2 inline-flex items-center gap-1.5 rounded bg-canvas px-2 py-1 font-mono text-[11px] text-obsidian-muted tabular-nums">
                  <Clock className="h-3 w-3 text-obsidian" aria-hidden="true" />
                  Thời gian triển khai ước tính: ~{platformPlaybook.estimatedMinutes} phút
                </div>
              </div>

              <ol className="space-y-3">
                {platformPlaybook.steps.map((step, idx) => (
                  <li
                    key={step.title}
                    className="flex items-start gap-2.5 rounded-md border border-hairline bg-canvas/70 p-3"
                  >
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-obsidian font-mono text-[10px] font-bold text-white tabular-nums">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-obsidian">
                        {step.title}
                      </div>
                      <p className="mt-0.5 text-[11.5px] leading-relaxed text-obsidian-muted">
                        {step.detail}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            {/* Right: Dynamically Generated Snippets with 1-Click Copy */}
            <div className="space-y-4">
              {platformPlaybook.snippets.map((snippet) => {
                const copyId = `cms-${platformPlaybook.id}-${snippet.id}`;
                return (
                  <div
                    key={snippet.id}
                    className="rounded-lg border border-hairline bg-surface p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2 pb-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Code2
                            className="h-4 w-4 shrink-0 text-obsidian"
                            aria-hidden="true"
                          />
                          <h4 className="text-sm font-semibold text-obsidian">
                            {snippet.title}
                          </h4>
                          <span className="rounded border border-hairline bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-obsidian-muted">
                            {snippet.filename}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-obsidian-muted">
                          {snippet.description}
                        </p>
                      </div>

                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={isPaywallLocked}
                        onClick={() => handleCopy(snippet.code, copyId)}
                        title={
                          isPaywallLocked
                            ? "Mở khóa để sao chép đoạn mã triển khai"
                            : "Sao chép toàn bộ đoạn mã"
                        }
                      >
                        {copiedKey === copyId ? (
                          <>
                            <Check
                              className="h-3.5 w-3.5 text-emerald"
                              aria-hidden="true"
                            />
                            Đã chép mã
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            Chép mã
                          </>
                        )}
                      </Button>
                    </div>

                    <div className="relative overflow-hidden rounded-md border border-hairline bg-[#16181D] text-[#E6E8EC]">
                      <pre
                        className={`max-h-72 overflow-auto p-3.5 font-mono text-[11px] leading-relaxed ${
                          isPaywallLocked
                            ? "select-none blur-[4px] opacity-50"
                            : ""
                        }`}
                      >
                        <code>{snippet.code}</code>
                      </pre>
                    </div>
                  </div>
                );
              })}

              {isPaywallLocked ? (
                <div className="rounded-lg border border-obsidian/20 bg-surface p-5">
                  <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-obsidian">
                    <Lock className="h-4 w-4" aria-hidden="true" />
                    Mở khóa để sao chép trọn bộ Playbook triển khai{" "}
                    {platformPlaybook.name}
                  </div>
                  <VietQrCard
                    domain={report.domain}
                    selectedPlan={selectedPlan}
                    onSelectPlan={onSelectPlan}
                    onUnlocked={onUnlocked}
                    compact
                  />
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
