"use client";

import React from "react";
import {
  CheckCircle2,
  XCircle,
  FileSearch,
  ShieldCheck,
  Lock,
  Layers,
  ExternalLink,
} from "lucide-react";
import type {
  PolicyAuditResult,
  ScannedPageSummary,
  ScannedPageType,
  SecurityHeadersSummary,
} from "@/features/webscan/types/scanner";
import { Badge } from "@/features/webscan/components/ui/Badge";

interface PolicyAuditCardProps {
  policyAudit?: PolicyAuditResult;
  securityHeaders?: SecurityHeadersSummary;
  piiInputCount?: number;
  formCount: number;
  httpsEnforced: boolean;
  scannedPages?: ScannedPageSummary[];
  deepScanEnabled?: boolean;
}

const PAGE_TYPE_VARIANT: Record<
  ScannedPageType,
  "neutral" | "amber" | "emerald" | "crimson"
> = {
  "Trang chủ": "neutral",
  "Thanh toán": "amber",
  "Đăng ký": "amber",
  "Đặt lịch": "amber",
  "Liên hệ": "neutral",
  "Chính sách": "emerald",
};

const DEFAULT_CHECKPOINTS = [
  { id: "data-classification", label: "Phân loại DLCN cơ bản & nhạy cảm", passed: false },
  { id: "purpose-separation", label: "Mục đích xử lý cụ thể & tách bạch", passed: false },
  { id: "retention-period", label: "Thời hạn lưu trữ & tiêu hủy dữ liệu", passed: false },
  { id: "cross-border", label: "Khai báo chuyển dữ liệu ra nước ngoài / bên thứ ba", passed: false },
  { id: "dpo-contact", label: "Đầu mối bảo vệ DLCN (DPO) / Email liên hệ", passed: false },
  { id: "withdrawal-48h", label: "Cơ chế rút đồng ý & xóa dữ liệu (48h/72h)", passed: false },
];

export function PolicyAuditCard({
  policyAudit,
  securityHeaders,
  piiInputCount = 0,
  formCount,
  httpsEnforced,
  scannedPages,
  deepScanEnabled,
}: PolicyAuditCardProps) {
  const checkpoints =
    policyAudit && policyAudit.checkpoints.length > 0
      ? policyAudit.checkpoints
      : DEFAULT_CHECKPOINTS;
  const passedCount = checkpoints.filter((c) => c.passed).length;
  const auditScore = policyAudit?.score ?? 0;

  const headers = securityHeaders ?? {
    hsts: false,
    csp: false,
    xFrameOptions: false,
    referrerPolicy: false,
    secureCookies: false,
  };

  const headerRows = [
    {
      key: "hsts",
      label: "Strict-Transport-Security (HSTS)",
      desc: "Ép buộc kết nối mã hóa HTTPS",
      ok: headers.hsts,
    },
    {
      key: "csp",
      label: "Content-Security-Policy (CSP)",
      desc: "Kiểm soát script bên thứ ba / XSS",
      ok: headers.csp,
    },
    {
      key: "xfo",
      label: "X-Frame-Options",
      desc: "Chống nhúng iframe giả mạo (Clickjacking)",
      ok: headers.xFrameOptions,
    },
    {
      key: "ref",
      label: "Referrer-Policy",
      desc: "Hạn chế rò rỉ tham số URL chứa PII",
      ok: headers.referrerPolicy,
    },
    {
      key: "cookie",
      label: "Secure & SameSite Cookies",
      desc: "Bảo vệ cookie định danh phiên",
      ok: headers.secureCookies,
    },
  ];

  const headerPassedCount = headerRows.filter((h) => h.ok).length;
  const hasScannedPages = Boolean(scannedPages && scannedPages.length > 0);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
      {/* Left: 2nd-hop Privacy Policy Audit (6 ND 356 Checkpoints) */}
      <div className="flex flex-col rounded-lg border border-hairline bg-surface p-4">
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-hairline pb-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <FileSearch className="h-4 w-4 shrink-0 text-obsidian" aria-hidden="true" />
              <h2 className="text-xs font-semibold uppercase tracking-wider text-obsidian">
                Kiểm toán trang Chính sách BVDLCN (6 tiêu chí NĐ 356)
              </h2>
            </div>
            <p className="mt-1 truncate font-mono text-[11px] text-obsidian-muted">
              {policyAudit?.checkedUrl ? (
                <>
                  URL:{" "}
                  <a
                    href={policyAudit.checkedUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline decoration-hairline underline-offset-2 hover:text-obsidian"
                  >
                    {policyAudit.checkedUrl}
                  </a>
                </>
              ) : (
                "Chưa phát hiện liên kết trang Chính sách bảo mật công khai"
              )}
            </p>
          </div>

          <Badge
            variant={
              !policyAudit?.reachable
                ? "crimson"
                : auditScore >= 80
                ? "emerald"
                : auditScore >= 50
                ? "amber"
                : "crimson"
            }
            className="font-mono tabular-nums"
          >
            {policyAudit?.reachable
              ? `${passedCount}/6 đạt · ${auditScore}đ`
              : "Chưa quét được"}
          </Badge>
        </div>

        <ul className="mt-3 space-y-2 text-xs">
          {checkpoints.map((cp) => (
            <li
              key={cp.id}
              className="flex items-center justify-between gap-2 rounded-md border border-hairline bg-canvas/70 px-3 py-2"
            >
              <div className="flex items-center gap-2 min-w-0">
                {cp.passed ? (
                  <CheckCircle2
                    className="h-3.5 w-3.5 shrink-0 text-emerald"
                    aria-hidden="true"
                  />
                ) : (
                  <XCircle
                    className="h-3.5 w-3.5 shrink-0 text-crimson"
                    aria-hidden="true"
                  />
                )}
                <span
                  className={`truncate ${
                    cp.passed ? "font-medium text-obsidian" : "text-obsidian-muted"
                  }`}
                >
                  {cp.label}
                </span>
              </div>
              <span
                className={`shrink-0 font-mono text-[10px] font-semibold uppercase ${
                  cp.passed ? "text-emerald" : "text-crimson"
                }`}
              >
                {cp.passed ? "Đạt" : "Thiếu"}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {/* Right: Security Headers & PII Form Telemetry (Dieu 26 Luat 91/2025) */}
      <div className="flex flex-col rounded-lg border border-hairline bg-surface p-4">
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-hairline pb-3">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 text-obsidian" aria-hidden="true" />
              <h2 className="text-xs font-semibold uppercase tracking-wider text-obsidian">
                Header Bảo mật &amp; Biểu mẫu (Điều 26 Luật 91/2025)
              </h2>
            </div>
            <p className="mt-1 text-[11px] text-obsidian-muted">
              Đánh giá biện pháp bảo vệ đường truyền &amp; mật độ trường thu thập PII.
            </p>
          </div>
          <Badge
            variant={
              headerPassedCount >= 4
                ? "emerald"
                : headerPassedCount >= 2
                ? "amber"
                : "crimson"
            }
            className="font-mono tabular-nums"
          >
            {headerPassedCount}/5 Header đạt
          </Badge>
        </div>

        <ul className="mt-3 space-y-2 text-xs">
          {headerRows.map((item) => (
            <li
              key={item.key}
              className="flex items-center justify-between gap-2 rounded-md border border-hairline bg-canvas/70 px-3 py-2"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  {item.ok ? (
                    <CheckCircle2
                      className="h-3.5 w-3.5 shrink-0 text-emerald"
                      aria-hidden="true"
                    />
                  ) : (
                    <XCircle
                      className="h-3.5 w-3.5 shrink-0 text-crimson"
                      aria-hidden="true"
                    />
                  )}
                  <span className="truncate font-mono text-[11px] font-semibold text-obsidian">
                    {item.label}
                  </span>
                </div>
              </div>
              <span
                className={`shrink-0 font-mono text-[10px] font-semibold uppercase ${
                  item.ok ? "text-emerald" : "text-crimson"
                }`}
              >
                {item.ok ? "BẬT" : "THIẾU"}
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-3 grid grid-cols-3 gap-2 border-t border-hairline pt-3">
          <div className="rounded-md border border-hairline bg-canvas px-2.5 py-2">
            <div className="text-[10px] uppercase tracking-wider text-obsidian-subtle">
              Giao thức
            </div>
            <div
              className={`mt-0.5 flex items-center gap-1 font-mono text-xs font-bold ${
                httpsEnforced ? "text-emerald" : "text-crimson"
              }`}
            >
              <Lock className="h-3 w-3" aria-hidden="true" />
              {httpsEnforced ? "HTTPS" : "HTTP"}
            </div>
          </div>
          <div className="rounded-md border border-hairline bg-canvas px-2.5 py-2">
            <div className="text-[10px] uppercase tracking-wider text-obsidian-subtle">
              Số Biểu mẫu
            </div>
            <div className="mt-0.5 font-mono text-xs font-bold text-obsidian tabular-nums">
              {formCount} form
            </div>
          </div>
          <div className="rounded-md border border-hairline bg-canvas px-2.5 py-2">
            <div className="text-[10px] uppercase tracking-wider text-obsidian-subtle">
              Trường PII
            </div>
            <div
              className={`mt-0.5 font-mono text-xs font-bold tabular-nums ${
                piiInputCount > 0 ? "text-amber" : "text-obsidian"
              }`}
            >
              {piiInputCount} input
            </div>
          </div>
        </div>
      </div>
      </div>

      {hasScannedPages && scannedPages ? (
        <div className="rounded-lg border border-hairline bg-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 shrink-0 text-obsidian" aria-hidden="true" />
              <h2 className="text-xs font-semibold uppercase tracking-wider text-obsidian">
                Phạm vi Quét Đa Trang ({scannedPages.length} trang)
              </h2>
            </div>
            <div className="flex items-center gap-2 text-[11px]">
              <Badge variant={deepScanEnabled !== false ? "emerald" : "neutral"}>
                {deepScanEnabled !== false ? "Deep Scan Bật" : "Chỉ Trang chủ"}
              </Badge>
              <span className="font-mono text-obsidian-subtle tabular-nums">
                Tổng {scannedPages.reduce((acc, p) => acc + p.preTickedCount, 0)} pre-ticked ·{" "}
                {scannedPages.reduce((acc, p) => acc + p.piiInputCount, 0)} PII input
              </span>
            </div>
          </div>

          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-hairline text-[10px] font-semibold uppercase tracking-wider text-obsidian-subtle">
                  <th className="pb-2 pr-3">Phân loại</th>
                  <th className="pb-2 pr-3">Đường dẫn (Path)</th>
                  <th className="pb-2 pr-3 text-right">HTTP</th>
                  <th className="pb-2 pr-3 text-right">Form / PII</th>
                  <th className="pb-2 pr-3 text-right">Pre-ticked</th>
                  <th className="pb-2 pr-3 text-right">Tracker</th>
                  <th className="pb-2 text-right">Dấu hiệu lỗi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {scannedPages.map((pg) => {
                  const statusOk = pg.status !== null && pg.status >= 200 && pg.status < 400;
                  return (
                    <tr key={`${pg.pageType}-${pg.path}`} className="hover:bg-canvas/60">
                      <td className="py-2 pr-3">
                        <Badge variant={PAGE_TYPE_VARIANT[pg.pageType]}>
                          {pg.pageType}
                        </Badge>
                      </td>
                      <td className="py-2 pr-3 font-mono text-[11px] text-obsidian">
                        <a
                          href={pg.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex max-w-[260px] items-center gap-1 truncate hover:underline"
                          title={pg.url}
                        >
                          <span className="truncate">{pg.path}</span>
                          <ExternalLink className="h-3 w-3 shrink-0 text-obsidian-subtle" aria-hidden="true" />
                        </a>
                      </td>
                      <td className="py-2 pr-3 text-right font-mono text-[11px] tabular-nums">
                        {pg.status !== null ? (
                          <span className={statusOk ? "font-semibold text-emerald" : "font-semibold text-amber"}>
                            {pg.status}
                          </span>
                        ) : (
                          <span className="text-obsidian-subtle">Timeout</span>
                        )}
                      </td>
                      <td className="py-2 pr-3 text-right font-mono text-[11px] text-obsidian tabular-nums">
                        {pg.formCount} /{" "}
                        <span className={pg.piiInputCount > 0 ? "font-semibold text-amber" : "text-obsidian-muted"}>
                          {pg.piiInputCount}
                        </span>
                      </td>
                      <td className="py-2 pr-3 text-right font-mono text-[11px] tabular-nums">
                        {pg.preTickedCount > 0 ? (
                          <span className="inline-flex items-center rounded bg-crimson-soft px-1.5 py-0.5 font-bold text-crimson">
                            {pg.preTickedCount} ô
                          </span>
                        ) : (
                          <span className="text-obsidian-subtle">0</span>
                        )}
                      </td>
                      <td className="py-2 pr-3 text-right font-mono text-[11px] text-obsidian tabular-nums">
                        {pg.trackersFound}
                      </td>
                      <td className="py-2 text-right font-mono text-[11px] tabular-nums">
                        <span
                          className={
                            pg.issuesCount >= 2
                              ? "font-bold text-crimson"
                              : pg.issuesCount === 1
                              ? "font-semibold text-amber"
                              : "font-semibold text-emerald"
                          }
                        >
                          {pg.issuesCount}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}
