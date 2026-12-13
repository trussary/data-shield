"use client";

import React, { useMemo, useState } from "react";
import { Check, Copy, Download, ImageDown, Mail, MessageSquare, ShieldAlert, UserCheck } from "lucide-react";
import type { ProspectBranding, ScanReport } from "@/features/webscan/types/scanner";
import { buildOutreachMessages, renderExecutiveAuditReportHtml } from "@/features/webscan/lib/report-exporter";
import { downloadAuditCardPng } from "@/features/webscan/lib/card-png-exporter";
import { formatDateTimeVi, formatVnd, formatVndRange } from "@/features/webscan/lib/formatters";
import { Badge } from "@/features/webscan/components/ui/Badge";
import { Button } from "@/features/webscan/components/ui/Button";

interface SalesPitchTabProps {
  report: ScanReport;
  prospect: ProspectBranding;
  onOpenPitchModal: () => void;
}

export function SalesPitchTab({
  report,
  prospect,
  onOpenPitchModal,
}: SalesPitchTabProps) {
  const [channel, setChannel] = useState<"zalo" | "email">("zalo");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const outreach = useMemo(
    () => buildOutreachMessages(report, prospect),
    [report, prospect]
  );

  const companyDisplay = prospect.companyName.trim() || report.domain;
  const ceoDisplay = prospect.ceoName.trim()
    ? `${prospect.ceoTitle || "Anh/Chị"} ${prospect.ceoName.trim()}`
    : "Ban Giám Đốc / CEO";

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setCopiedId(null);
    }
  };

  const handleDownloadSummaryCard = () => {
    const html = renderExecutiveAuditReportHtml(report, prospect);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit-card-${report.domain}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
      {/* Left: Crisp Read-only Shareable Audit Summary Card */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-obsidian">
              Thẻ Tóm Tắt Rủi Ro Gửi CEO (Read-Only)
            </h2>
            <p className="text-xs text-obsidian-muted">
              Chụp màn hình gửi Zalo hoặc xuất file HTML đính kèm Email.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" onClick={onOpenPitchModal}>
              <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Sửa tên CEO / Công ty
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleDownloadSummaryCard}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Tải thẻ HTML
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => downloadAuditCardPng(report, prospect)}
            >
              <ImageDown className="h-3.5 w-3.5" aria-hidden="true" />
              Tải ảnh .PNG
            </Button>
          </div>
        </div>

        {/* Visual Card Ready to Screenshot */}
        <div className="overflow-hidden rounded-xl border border-obsidian/15 bg-surface shadow-sm">
          {/* Card Header Strip */}
          <div className="bg-obsidian px-5 py-4 text-white">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-white/75">
                WEBSCAN 330 · AUDIT SUMMARY CARD
              </span>
              <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-[10px] text-white/90">
                {formatDateTimeVi(report.scannedAtIso)}
              </span>
            </div>
            <div className="mt-2.5 flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <div className="text-base font-bold tracking-tight">{companyDisplay}</div>
                <div className="mt-0.5 text-xs text-white/75">
                  Kính gửi: <strong className="text-white">{ceoDisplay}</strong> ·{" "}
                  <span className="font-mono">{report.domain}</span>
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] uppercase tracking-wider text-white/65">
                  Điểm tuân thủ
                </div>
                <div className="font-mono text-2xl font-bold leading-none text-white tabular-nums">
                  {report.score}
                  <span className="text-xs font-normal text-white/65">/100</span>
                </div>
              </div>
            </div>
          </div>

          {/* Exposure Highlight */}
          <div className="grid grid-cols-2 divide-x divide-hairline border-b border-hairline bg-canvas">
            <div className="px-5 py-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-obsidian-subtle">
                Khung Rủi Ro Phạt (NĐ 330/2026)
              </div>
              <div className="mt-1 font-mono text-sm font-bold text-crimson tabular-nums">
                {formatVndRange(report.fineMinVnd, report.fineMaxVnd)}
              </div>
            </div>
            <div className="px-5 py-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-obsidian-subtle">
                Vi phạm &amp; Tracker Xuyên Biên Giới
              </div>
              <div className="mt-1 font-mono text-sm font-bold text-obsidian tabular-nums">
                {report.violations.length} lỗi · {report.trackers.length} luồng nước ngoài
              </div>
            </div>
          </div>

          {/* Top 3 Findings */}
          <div className="divide-y divide-hairline px-5 py-2">
            {report.violations.slice(0, 3).map((v, idx) => (
              <div key={v.id} className="flex items-start justify-between gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <ShieldAlert
                      className={`h-3.5 w-3.5 shrink-0 ${
                        v.severity === "critical" ? "text-crimson" : "text-amber"
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate text-xs font-semibold text-obsidian">
                      #{idx + 1}. {v.title}
                    </span>
                  </div>
                  <div className="mt-1 pl-5 font-mono text-[11px] text-obsidian-muted">
                    {v.legalClause} · {v.penaltyClause}
                  </div>
                </div>
                <span className="shrink-0 font-mono text-[11px] font-semibold text-crimson tabular-nums">
                  {formatVnd(v.fineMinVnd)}–{formatVnd(v.fineMaxVnd)}
                </span>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between border-t border-hairline bg-canvas px-5 py-2.5 text-[11px] text-obsidian-subtle">
            <span>Khung chiếu: Luật 91/2025/QH15 · NĐ 356/2025 · NĐ 330/2026</span>
            <Badge variant="neutral">Read-Only</Badge>
          </div>
        </div>
      </div>

      {/* Right: Polite 4-line Zalo / Email Outreach Generator */}
      <div className="flex flex-col rounded-lg border border-hairline bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
          <div>
            <h2 className="text-sm font-semibold text-obsidian">
              Tin nhắn Tiếp cận CEO (4 dòng)
            </h2>
            <p className="mt-0.5 text-xs text-obsidian-muted">
              Lịch sự, đúng số liệu tên miền, không giật gân.
            </p>
          </div>
          <div className="flex rounded-md border border-hairline bg-canvas p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setChannel("zalo")}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-medium ${
                channel === "zalo"
                  ? "bg-obsidian text-white"
                  : "text-obsidian-muted hover:text-obsidian"
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              Zalo
            </button>
            <button
              type="button"
              onClick={() => setChannel("email")}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-medium ${
                channel === "email"
                  ? "bg-obsidian text-white"
                  : "text-obsidian-muted hover:text-obsidian"
              }`}
            >
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              Email
            </button>
          </div>
        </div>

        {channel === "zalo" ? (
          <div className="mt-4 flex flex-1 flex-col justify-between gap-4">
            <div className="rounded-lg border border-hairline bg-canvas p-4 text-xs leading-relaxed text-obsidian whitespace-pre-line">
              {outreach.zaloMessage}
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-obsidian-subtle">
                Tự động điền tên CEO, số lỗi &amp; mức phạt
              </span>
              <Button
                variant="primary"
                size="sm"
                onClick={() => handleCopy(outreach.zaloMessage, "zalo")}
              >
                {copiedId === "zalo" ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald" aria-hidden="true" />
                    Đã sao chép Zalo
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Sao chép tin Zalo
                  </>
                )}
              </Button>
            </div>
          </div>
        ) : (
          <div className="mt-4 flex flex-1 flex-col justify-between gap-3">
            <div className="space-y-2.5">
              <div className="rounded-md border border-hairline bg-canvas px-3 py-2 text-xs">
                <span className="font-semibold text-obsidian-subtle">Tiêu đề: </span>
                <span className="font-medium text-obsidian">{outreach.emailSubject}</span>
              </div>
              <div className="rounded-lg border border-hairline bg-canvas p-4 text-xs leading-relaxed text-obsidian whitespace-pre-line">
                {outreach.emailBody}
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleCopy(outreach.emailSubject, "subject")}
              >
                {copiedId === "subject" ? "Đã chép tiêu đề" : "Chép tiêu đề"}
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() =>
                  handleCopy(`${outreach.emailSubject}\n\n${outreach.emailBody}`, "email")
                }
              >
                {copiedId === "email" ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald" aria-hidden="true" />
                    Đã chép Email
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Sao chép toàn bộ Email
                  </>
                )}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
