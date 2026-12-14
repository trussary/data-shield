"use client";

import React, { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ModuleWorkspaceShell } from "@/components/modules/ModuleWorkspaceShell";
import { WebScanWorkspace } from "@/features/webscan/components/WebScanWorkspace";
import { getPresetReport } from "@/features/webscan/lib/pdpd-rules-2026";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Globe2,
  Loader2,
  MonitorCheck,
  Radar,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

interface WebScanMatch {
  vendorId: string;
  shortName: string;
  name: string;
  countryCode: string;
  isCrossBorder: boolean;
  evidence: string[];
}

interface WebScanFinding {
  id: string;
  severity: "critical" | "high" | "medium";
  title: string;
  legalRef: string;
  detail: string;
  fineRange: string;
}

interface WebScanResult {
  scannedUrl: string;
  status: number;
  score: number;
  responseTimeMs: number;
  telemetry: {
    httpsEnforced: boolean;
    hstsPresent: boolean;
    cspPresent: boolean;
    privacyLinkFound: boolean;
    cookieBannerDetected: boolean;
    preTickedCount: number;
    crossBorderCount: number;
  };
  findings: WebScanFinding[];
  matches: WebScanMatch[];
}

interface WebScanModuleProps {
  existingVendorIds: string[];
  onSyncVendorsToDpia: (vendorIds: string[], scannedDomain: string) => void;
  onJumpToModule: (mod: "dpia" | "consent") => void;
  statusBadges?: React.ReactNode;
}

const DEMO_SCAN_RESULT: WebScanResult = {
  scannedUrl: "https://shopdemo-vn.example.com",
  status: 200,
  score: 44,
  responseTimeMs: 382,
  telemetry: {
    httpsEnforced: true,
    hstsPresent: false,
    cspPresent: false,
    privacyLinkFound: false,
    cookieBannerDetected: false,
    preTickedCount: 2,
    crossBorderCount: 4,
  },
  findings: [
    {
      id: "demo-tia",
      severity: "critical",
      title: "Phát hiện 4 dịch vụ chuyển dữ liệu xuyên biên giới (Cần TIA)",
      legalRef: "Điều 25 Luật 91/2025 & NĐ 330/2026",
      detail:
        "Website truyền dữ liệu hành vi & đơn hàng sang Meta Ads, GA4, TikTok và Cloudflare (Hoa Kỳ/Singapore) — bắt buộc lập Hồ sơ TIA trong 60 ngày.",
      fineRange: "Tới 5% doanh thu",
    },
    {
      id: "demo-cookie",
      severity: "high",
      title: "Pixel quảng cáo chạy trước khi người dùng đồng ý (Thiếu Cookie Opt-in)",
      legalRef: "Điều 9 Luật 91/2025/QH15",
      detail: "Meta Pixel và TikTok Pixel kích hoạt ngay khi tải trang mà không có banner Opt-in.",
      fineRange: "80 – 150 triệu đ",
    },
    {
      id: "demo-preticked",
      severity: "high",
      title: "Phát hiện 2 ô checkbox mặc định tích sẵn (checked)",
      legalRef: "Điều 9 Luật 91/2025/QH15",
      detail: "Tích sẵn ô đồng ý nhận tin quảng cáo không được coi là đồng ý hợp lệ.",
      fineRange: "50 – 100 triệu đ",
    },
    {
      id: "demo-privacy",
      severity: "high",
      title: "Thiếu đường dẫn Chính sách Bảo vệ Dữ liệu Cá nhân",
      legalRef: "Điều 9 Luật 91/2025/QH15",
      detail: "Cần công khai Chính sách Bảo mật và đầu mối DPO ngay tại chân trang.",
      fineRange: "40 – 80 triệu đ",
    },
  ],
  matches: [
    {
      vendorId: "meta-pixel",
      shortName: "Meta Ads",
      name: "Meta Pixel / Ads (CAPI)",
      countryCode: "US",
      isCrossBorder: true,
      evidence: ["Script/Domain nhúng trong HTML"],
    },
    {
      vendorId: "ga4",
      shortName: "GA4",
      name: "Google Analytics 4",
      countryCode: "US",
      isCrossBorder: true,
      evidence: ["Script/Domain nhúng trong HTML"],
    },
    {
      vendorId: "tiktok-shop",
      shortName: "TikTok",
      name: "TikTok Shop / Pixel",
      countryCode: "SG",
      isCrossBorder: true,
      evidence: ["Script/Domain nhúng trong HTML"],
    },
    {
      vendorId: "cloudflare",
      shortName: "Cloudflare",
      name: "Cloudflare CDN & WAF",
      countryCode: "US",
      isCrossBorder: true,
      evidence: ["HTTP Header: cf-ray"],
    },
    {
      vendorId: "zalo-zns",
      shortName: "Zalo ZNS",
      name: "Zalo OA / ZNS Cloud",
      countryCode: "VN",
      isCrossBorder: false,
      evidence: ["Script/Domain nhúng trong HTML"],
    },
  ],
};

export function WebScanModule({
  existingVendorIds,
  onSyncVendorsToDpia,
  onJumpToModule,
  statusBadges,
}: WebScanModuleProps) {
  const [urlInput, setUrlInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<WebScanResult>(DEMO_SCAN_RESULT);
  const [tab, setTab] = useState<"overview" | "workspace">("overview");
  const initialWebScanReport = useMemo(() => getPresetReport("ecommerce"), []);

  const handleRunScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/scan-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: urlInput.trim() }),
      });
      const data = (await res.json()) as WebScanResult & { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error || "Không thể quét URL này.");
      } else {
        setResult(data);
      }
    } catch {
      setErrorMsg("Lỗi kết nối máy chủ quét.");
    } finally {
      setLoading(false);
    }
  };

  const parsedHost = (() => {
    try {
      return new URL(result.scannedUrl).hostname;
    } catch {
      return result.scannedUrl;
    }
  })();

  const newVendorCount = result.matches.filter(
    (m) => !existingVendorIds.includes(m.vendorId)
  ).length;

  const criticalCount = result.findings.filter((f) => f.severity === "critical").length;
  const scoreTone = result.score >= 80 ? "emerald" : result.score >= 55 ? "amber" : "crimson";

  return (
    <ModuleWorkspaceShell
      moduleId="webscan"
      statusBadges={statusBadges}
      tabAriaLabel="Các màn hình quét website"
      tabs={[
        { id: "overview", label: "Tổng quan" },
        { id: "workspace", label: "Rà soát website đầy đủ" },
      ]}
      activeTab={tab}
      onTabChange={setTab}
      metrics={
        tab === "overview"
          ? [
              {
                label: "Điểm tuân thủ",
                value: `${result.score}/100`,
                meta: parsedHost,
                alert: result.score < 55,
                ok: result.score >= 80,
              },
              {
                label: "Dịch vụ phát hiện",
                value: `${result.matches.length}`,
                meta: `${result.telemetry.crossBorderCount} cần TIA`,
                alert: result.telemetry.crossBorderCount > 0,
              },
              {
                label: "Vi phạm nghiêm trọng",
                value: `${criticalCount}`,
                meta: `${result.findings.length} phát hiện tổng cộng`,
                alert: criticalCount > 0,
                ok: criticalCount === 0,
              },
              {
                label: "Dịch vụ mới",
                value: `${newVendorCount}`,
                meta: "Chưa có trong hồ sơ",
                alert: newVendorCount > 0,
                ok: newVendorCount === 0,
              },
            ]
          : undefined
      }
    >
      {tab === "workspace" ? (
        <WebScanWorkspace initialReport={initialWebScanReport} embedded />
      ) : (
      <>

      {/* ------------------------------------------------------------------ */}
      {/* Scanner                                                            */}
      {/* ------------------------------------------------------------------ */}
      <section className="ds-panel p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="ds-eyebrow">Quét website công khai</div>
            <h2 className="ds-section-title mt-0.5">Kiểm tra dấu vết dữ liệu trên trang</h2>
            <p className="mt-0.5 max-w-[80ch] text-[11.5px] leading-relaxed text-[#5B6B84]">
              Phát hiện tracker xuyên biên giới, thiếu Cookie Opt-in, checkbox tích sẵn và đồng bộ
              thẳng vào hồ sơ DPIA.
            </p>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setResult(DEMO_SCAN_RESULT);
              setErrorMsg(null);
            }}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Báo cáo mẫu TMĐT
          </Button>
        </div>

        <form onSubmit={handleRunScan} className="mt-3 flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Globe2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              aria-label="Website cần quét"
              placeholder="Nhập website cần kiểm tra (VD: https://datashield-vn.vercel.app)"
              className="w-full rounded-[10px] border border-[#D8E0EA] bg-white py-2 pl-9 pr-3 text-[12.5px] text-[#0B1220] outline-none transition-colors focus:border-[#2563EB]"
            />
          </div>
          <Button type="submit" variant="primary" size="md" disabled={loading || !urlInput.trim()}>
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Đang quét…
              </>
            ) : (
              <>
                <Radar className="h-4 w-4" />
                Quét tuân thủ
              </>
            )}
          </Button>
        </form>

        {errorMsg && (
          <div className="mt-3 flex items-start gap-2 rounded-[10px] border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-[11.5px] text-[#9F1239]">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E11D48]" />
            <span>{errorMsg}</span>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-12">
        {/* ---------------------------------------------------------------- */}
        {/* Telemetry + stack                                                */}
        {/* ---------------------------------------------------------------- */}
        <div className="space-y-4 xl:col-span-5">
          <section className="ds-panel p-4 sm:p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="ds-eyebrow">Kết quả quét</div>
                <h3 className="ds-section-title mt-0.5 truncate">{parsedHost}</h3>
                <p className="mt-0.5 ds-num text-[10.5px] text-[#94A3B8]">
                  HTTP {result.status} · {result.responseTimeMs} ms
                </p>
              </div>
              <Badge tone={scoreTone} className="tabular-nums">
                {result.score}/100
              </Badge>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              {[
                { label: "HTTPS bắt buộc", ok: result.telemetry.httpsEnforced },
                { label: "Link Chính sách", ok: result.telemetry.privacyLinkFound },
                { label: "Cookie Opt-in", ok: result.telemetry.cookieBannerDetected },
                { label: "Không tích sẵn", ok: result.telemetry.preTickedCount === 0 },
              ].map((chk) => (
                <div
                  key={chk.label}
                  className={`flex items-center gap-1.5 rounded-[10px] border px-2.5 py-2 ${
                    chk.ok
                      ? "border-[#D1FAE5] bg-[#F0FDF7]/70 text-[#065F46]"
                      : "border-[#FECDD3] bg-[#FFF7F8] text-[#9F1239]"
                  }`}
                >
                  {chk.ok ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#059669]" />
                  ) : (
                    <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-[#E11D48]" />
                  )}
                  <span className="truncate text-[11px] font-medium">{chk.label}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="ds-panel p-4 sm:p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="ds-eyebrow">Tech stack trên trang</div>
                <h3 className="ds-section-title mt-0.5">
                  Dịch vụ phát hiện ({result.matches.length})
                </h3>
              </div>
              <Badge tone="steel">{result.telemetry.crossBorderCount} TIA</Badge>
            </div>

            {result.matches.length === 0 ? (
              <p className="mt-3 rounded-[10px] border border-dashed border-[#D8E0EA] bg-[#F8FAFC] px-3 py-4 text-center text-[11.5px] text-[#5B6B84]">
                Không phát hiện script theo dõi bên thứ ba công khai trên trang này.
              </p>
            ) : (
              <div className="ds-scroll mt-3 max-h-[340px] space-y-1.5 overflow-y-auto pr-0.5">
                {result.matches.map((m) => (
                  <div
                    key={m.vendorId}
                    className="flex items-center justify-between gap-2 rounded-[10px] border border-[#EEF2F7] bg-[#F8FAFC] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-[11.5px] font-semibold text-[#0B1220]">
                        {m.name}
                      </div>
                      <div className="truncate text-[10.5px] text-[#5B6B84]">
                        {m.evidence.join(" · ")}
                      </div>
                    </div>
                    <Badge tone={m.isCrossBorder ? "steel" : "emerald"} className="shrink-0">
                      {m.isCrossBorder ? `${m.countryCode} · TIA` : "VN"}
                    </Badge>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-3 border-t border-[#F1F5F9] pt-3">
              <Button
                variant="primary"
                size="sm"
                className="w-full"
                disabled={result.matches.length === 0}
                onClick={() =>
                  onSyncVendorsToDpia(
                    result.matches.map((m) => m.vendorId),
                    parsedHost
                  )
                }
              >
                Đồng bộ {result.matches.length} dịch vụ sang DPIA
                {newVendorCount > 0 ? ` (+${newVendorCount} mới)` : ""}
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </section>
        </div>

        {/* ---------------------------------------------------------------- */}
        {/* Findings                                                         */}
        {/* ---------------------------------------------------------------- */}
        <section className="ds-panel p-4 sm:p-5 xl:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#F1F5F9] pb-3">
            <div>
              <div className="ds-eyebrow">Lỗ hổng & chế tài</div>
              <h3 className="ds-section-title mt-0.5">
                Vi phạm cần khắc phục ({result.findings.length})
              </h3>
              <p className="mt-0.5 text-[11.5px] text-[#5B6B84]">
                Ước tính theo NĐ 330/2026 — sửa trực tiếp trong DPIA và Sổ cái đồng ý.
              </p>
            </div>
            <Badge tone={result.findings.length > 0 ? "crimson" : "emerald"} dot>
              {result.findings.length > 0 ? `${criticalCount} nghiêm trọng` : "Không có lỗi"}
            </Badge>
          </div>

          {result.findings.length === 0 ? (
            <div className="mt-3 flex items-center gap-2 rounded-[10px] border border-[#D1FAE5] bg-[#F0FDF7] px-3 py-2.5 text-[11.5px] font-medium text-[#065F46]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#059669]" />
              <span>Không phát hiện lỗ hổng công khai nghiêm trọng trên trang đã quét.</span>
            </div>
          ) : (
            <div className="mt-3 space-y-2.5">
              {result.findings.map((f) => (
                <article
                  key={f.id}
                  className={`rounded-xl border p-3.5 ${
                    f.severity === "critical"
                      ? "border-[#FECDD3] bg-[#FFF7F8]"
                      : f.severity === "high"
                      ? "border-[#FDE68A] bg-[#FFFDF5]"
                      : "border-[#BFDBFE] bg-[#F8FBFF]"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div
                      className={`flex items-start gap-1.5 text-[12px] font-semibold ${
                        f.severity === "critical"
                          ? "text-[#9F1239]"
                          : f.severity === "high"
                          ? "text-[#92400E]"
                          : "text-[#1E3A8A]"
                      }`}
                    >
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{f.title}</span>
                    </div>
                    <span className="ds-num shrink-0 rounded-full border border-black/5 bg-white px-2 py-0.5 text-[10px] font-bold text-[#BE123C]">
                      {f.fineRange}
                    </span>
                  </div>

                  <p className="mt-1 text-[11.5px] leading-relaxed text-[#334155]">{f.detail}</p>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10px] font-medium text-[#94A3B8]">{f.legalRef}</span>
                    {f.id.includes("cookie") || f.id.includes("preticked") ? (
                      <Button size="sm" variant="outline" onClick={() => onJumpToModule("consent")}>
                        Khắc phục bằng Sổ cái đồng ý
                        <ArrowRight className="h-3 w-3" />
                      </Button>
                    ) : (
                      <Button size="sm" variant="outline" onClick={() => onJumpToModule("dpia")}>
                        Xử lý trong Hồ sơ DPIA
                        <ArrowRight className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Footnote                                                           */}
      {/* ------------------------------------------------------------------ */}
      <div className="flex items-start gap-1.5 px-1 text-[10.5px] leading-relaxed text-[#94A3B8]">
        <MonitorCheck className="h-3.5 w-3.5 shrink-0 text-[#CBD5E1]" />
        <span>
          Kết quả quét chỉ dựa trên HTML/header công khai của trang, không xâm nhập hệ thống nội bộ
          và không lưu bản sao nội dung website.
        </span>
      </div>
      </>
      )}
    </ModuleWorkspaceShell>
  );
}
