"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  CalendarClock,
  CheckCircle2,
  Download,
  FileCheck2,
  Lock,
  Printer,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import type {
  PaywallPlanId,
  PolicyConfig,
  ProspectBranding,
  ScanReport,
} from "@/features/webscan/types/scanner";
import { renderExecutiveAuditReportHtml } from "@/features/webscan/lib/report-exporter";
import {
  buildDpiaTiaDocument,
  computeA05Deadline,
  DEFAULT_SECURITY_MEASURES,
  generateDpiaTiaDocx,
  renderDpiaTiaHtml,
  type DpiaConfig,
} from "@/features/webscan/lib/dpia-generator";
import { formatDateTimeVi, formatVndRange } from "@/features/webscan/lib/formatters";
import { Button } from "@/features/webscan/components/ui/Button";
import { Badge } from "@/features/webscan/components/ui/Badge";
import { VietQrCard } from "@/features/webscan/components/ui/VietQrCard";

interface ReportAndDpiaTabProps {
  report: ScanReport;
  prospect: ProspectBranding;
  policyConfig: PolicyConfig;
  isPaywallLocked: boolean;
  unlockedTxId: string | null;
  selectedPlan: PaywallPlanId;
  onSelectPlan: (plan: PaywallPlanId) => void;
  onUnlocked: (txId: string) => void;
  onOpenPitchModal: () => void;
}

export function ReportAndDpiaTab({
  report,
  prospect,
  policyConfig,
  isPaywallLocked,
  unlockedTxId,
  selectedPlan,
  onSelectPlan,
  onUnlocked,
  onOpenPitchModal,
}: ReportAndDpiaTabProps) {
  const companyName = prospect.companyName.trim() || report.domain;
  const ceoName = prospect.ceoName.trim()
    ? `${prospect.ceoTitle || "Ông/Bà"} ${prospect.ceoName.trim()}`
    : "Ban Giám Đốc & Pháp chế";

  const initialIsoDate = report.scannedAtIso.slice(0, 10) || "2026-01-15";

  const [dpiaConfig, setDpiaConfig] = useState<DpiaConfig>({
    processingStartDate: initialIsoDate,
    userScale: "10.000 – 50.000 chủ thể dữ liệu / năm",
    legalRepresentative: prospect.ceoName.trim() || "Giám đốc / Người đại diện pháp luật",
    dpoName: "Bộ phận Pháp chế & BVDLCN (DPO)",
    securityMeasures: DEFAULT_SECURITY_MEASURES,
    hasCrossBorder: report.trackers.some((t) => t.requiresTia),
  });

  useEffect(() => {
    setDpiaConfig((prev) => ({
      ...prev,
      legalRepresentative:
        prospect.ceoName.trim() || prev.legalRepresentative,
      hasCrossBorder: report.trackers.some((t) => t.requiresTia),
    }));
  }, [report.id, report.trackers, prospect.ceoName]);

  const deadlineInfo = useMemo(
    () => computeA05Deadline(dpiaConfig.processingStartDate),
    [dpiaConfig.processingStartDate]
  );

  const dpiaDoc = useMemo(
    () => buildDpiaTiaDocument(report, policyConfig, dpiaConfig),
    [report, policyConfig, dpiaConfig]
  );

  const handleDownloadReportHtml = () => {
    const html = renderExecutiveAuditReportHtml(report, prospect);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bao-cao-tuan-thu-nd330-${report.domain}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintPdf = () => {
    const html = renderExecutiveAuditReportHtml(report, prospect);
    const win = window.open("", "_blank", "noopener,noreferrer");
    if (!win) return;
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 300);
  };

  const handleDownloadDpiaDocx = () => {
    const bytes = generateDpiaTiaDocx(report, policyConfig, dpiaConfig);
    const blob = new Blob([bytes.buffer as ArrayBuffer], {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ho-so-dpia-tia-a05-${report.domain}.docx`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadDpiaHtml = () => {
    const html = renderDpiaTiaHtml(report, policyConfig, dpiaConfig);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ho-so-dpia-tia-a05-${report.domain}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Executive Audit Report Export Bar */}
      <div className="rounded-lg border border-hairline bg-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Badge variant={prospect.active ? "emerald" : "neutral"}>
                {prospect.active
                  ? "Đã cá nhân hóa Tên Khách"
                  : "Báo cáo Tiêu chuẩn"}
              </Badge>
              <span className="font-mono text-[11px] text-obsidian-subtle">
                {formatDateTimeVi(report.scannedAtIso)}
              </span>
            </div>
            <h2 className="mt-1.5 text-base font-semibold text-obsidian">
              Báo cáo Kiểm toán Executive PDF / HTML — {companyName}
            </h2>
            <p className="mt-0.5 text-xs text-obsidian-muted">
              Kính gửi: <strong className="text-obsidian">{ceoName}</strong> ·
              Tên miền: <span className="font-mono">{report.domain}</span> ·
              Khung rủi ro:{" "}
              <span className="font-mono font-semibold text-crimson tabular-nums">
                {formatVndRange(report.fineMinVnd, report.fineMaxVnd)}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" onClick={onOpenPitchModal}>
              <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Gắn tên Công ty &amp; CEO
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleDownloadReportHtml}
              disabled={isPaywallLocked}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Tải Báo cáo .HTML
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handlePrintPdf}
              disabled={isPaywallLocked}
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              In / Lưu PDF
            </Button>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-md border border-hairline bg-canvas p-3">
            <div className="text-[11px] text-obsidian-subtle">
              Nội dung bao gồm
            </div>
            <div className="mt-1 text-xs font-semibold text-obsidian">
              Bản đồ Tracker Xuyên Biên Giới &amp; Điểm tuân thủ
            </div>
          </div>
          <div className="rounded-md border border-hairline bg-canvas p-3">
            <div className="text-[11px] text-obsidian-subtle">
              Phụ lục kỹ thuật
            </div>
            <div className="mt-1 text-xs font-semibold text-obsidian">
              {report.violations.length} Bằng chứng DOM/Network &amp; Patch Code
            </div>
          </div>
          <div className="rounded-md border border-hairline bg-canvas p-3">
            <div className="text-[11px] text-obsidian-subtle">
              Đối chiếu pháp lý
            </div>
            <div className="mt-1 font-mono text-xs font-semibold text-obsidian">
              Luật 91/2025 · NĐ 356 · NĐ 330
            </div>
          </div>
        </div>
      </div>

      {/* Dedicated DPIA & TIA A05 Dossier Builder Card */}
      <div className="rounded-lg border border-hairline bg-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <FileCheck2
                className="h-4 w-4 text-obsidian"
                aria-hidden="true"
              />
              <h2 className="text-base font-semibold text-obsidian">
                Hồ sơ Đánh giá Tác động (DPIA &amp; TIA — Nộp Cục A05 trong 60 ngày)
              </h2>
              <Badge
                variant={
                  deadlineInfo.status === "overdue"
                    ? "crimson"
                    : deadlineInfo.status === "urgent"
                    ? "amber"
                    : "emerald"
                }
                className="font-mono tabular-nums"
              >
                <CalendarClock className="h-3 w-3" aria-hidden="true" />
                {deadlineInfo.daysRemaining >= 0
                  ? `Hạn nộp ${deadlineInfo.deadlineDate} (Còn ${deadlineInfo.daysRemaining} ngày)`
                  : `Quá hạn ${Math.abs(deadlineInfo.daysRemaining)} ngày (${deadlineInfo.deadlineDate})`}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-obsidian-muted">
              Tự động tổng hợp 6 phần chuẩn Luật 91/2025 &amp; NĐ 356/2025 kèm
              bảng đánh giá TIA cho {report.trackers.length} tracker và ma trận
              rủi ro {report.violations.length} lỗi phát hiện.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleDownloadDpiaHtml}
              disabled={isPaywallLocked}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Tải .HTML
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleDownloadDpiaDocx}
              disabled={isPaywallLocked}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Tải Hồ sơ DPIA/TIA .DOCX
            </Button>
          </div>
        </div>

        {/* Compact DPIA/TIA Inputs */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="dpia-start-date"
              className="block text-[11px] font-semibold text-obsidian"
            >
              Ngày bắt đầu xử lý dữ liệu
            </label>
            <input
              id="dpia-start-date"
              type="date"
              value={dpiaConfig.processingStartDate}
              onChange={(e) =>
                setDpiaConfig({
                  ...dpiaConfig,
                  processingStartDate: e.target.value,
                })
              }
              className="mt-1 w-full rounded-md border border-hairline bg-canvas px-2.5 py-1.5 font-mono text-xs text-obsidian focus:border-obsidian focus:bg-surface focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="dpia-scale"
              className="block text-[11px] font-semibold text-obsidian"
            >
              Quy mô chủ thể dữ liệu
            </label>
            <select
              id="dpia-scale"
              value={dpiaConfig.userScale}
              onChange={(e) =>
                setDpiaConfig({ ...dpiaConfig, userScale: e.target.value })
              }
              className="mt-1 w-full rounded-md border border-hairline bg-canvas px-2.5 py-1.5 text-xs text-obsidian focus:border-obsidian focus:bg-surface focus:outline-none"
            >
              <option value="Dưới 10.000 chủ thể dữ liệu / năm">
                Dưới 10.000 người dùng / năm
              </option>
              <option value="10.000 – 50.000 chủ thể dữ liệu / năm">
                10.000 – 50.000 người dùng / năm
              </option>
              <option value="50.000 – 200.000 chủ thể dữ liệu / năm">
                50.000 – 200.000 người dùng / năm
              </option>
              <option value="Trên 200.000 chủ thể dữ liệu / năm">
                Trên 200.000 người dùng / năm
              </option>
            </select>
          </div>

          <div>
            <label
              htmlFor="dpia-rep"
              className="block text-[11px] font-semibold text-obsidian"
            >
              Đại diện theo pháp luật
            </label>
            <input
              id="dpia-rep"
              type="text"
              value={dpiaConfig.legalRepresentative}
              onChange={(e) =>
                setDpiaConfig({
                  ...dpiaConfig,
                  legalRepresentative: e.target.value,
                })
              }
              className="mt-1 w-full rounded-md border border-hairline bg-canvas px-2.5 py-1.5 text-xs text-obsidian focus:border-obsidian focus:bg-surface focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="dpia-dpo"
              className="block text-[11px] font-semibold text-obsidian"
            >
              Nhân sự / Bộ phận DPO
            </label>
            <input
              id="dpia-dpo"
              type="text"
              value={dpiaConfig.dpoName}
              onChange={(e) =>
                setDpiaConfig({ ...dpiaConfig, dpoName: e.target.value })
              }
              className="mt-1 w-full rounded-md border border-hairline bg-canvas px-2.5 py-1.5 text-xs text-obsidian focus:border-obsidian focus:bg-surface focus:outline-none"
            />
          </div>
        </div>

        {/* Scrollable Structured Preview of all 6 A05 Sections */}
        <div className="mt-4 max-h-96 overflow-y-auto rounded-lg border border-hairline bg-canvas p-4">
          <div className="border-b border-hairline pb-3">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-obsidian-subtle">
              Bản xem trước Hồ sơ DPIA &amp; TIA (6 Phần chuẩn Cục A05)
            </div>
            <div className="mt-1 text-sm font-bold text-obsidian">
              {dpiaDoc.title}
            </div>
            <div className="mt-0.5 text-xs text-obsidian-muted">
              {dpiaDoc.subtitle}
            </div>
          </div>

          <div className="mt-3 space-y-4">
            {dpiaDoc.sections.map((sec, idx) => {
              const blurred = isPaywallLocked && idx >= 2;
              return (
                <section
                  key={sec.heading}
                  className={
                    blurred ? "select-none blur-[4px] opacity-45" : ""
                  }
                  aria-hidden={blurred || undefined}
                >
                  <h3 className="text-xs font-bold uppercase tracking-wide text-obsidian">
                    {sec.heading}
                  </h3>
                  <div className="mt-1 space-y-1 text-xs leading-relaxed text-obsidian-muted">
                    {sec.paragraphs.map((p) => (
                      <p key={p}>{p}</p>
                    ))}
                    {sec.bullets && sec.bullets.length > 0 ? (
                      <ul className="list-disc space-y-1 pl-5 text-obsidian">
                        {sec.bullets.map((b) => (
                          <li key={b}>{b}</li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                </section>
              );
            })}
          </div>
        </div>

        {isPaywallLocked ? (
          <div className="mt-3 flex items-center gap-2 rounded-md border border-amber/30 bg-amber-soft px-3 py-2 text-xs text-obsidian">
            <Lock className="h-3.5 w-3.5 shrink-0 text-amber" aria-hidden="true" />
            <span>
              Mở khóa bên dưới để xem đầy đủ 6 phần Hồ sơ DPIA/TIA A05 và tải
              tệp .DOCX/.HTML chỉnh sửa trực tiếp.
            </span>
          </div>
        ) : null}
      </div>

      {/* Pricing & VietQR Checkout / Status */}
      {unlockedTxId ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald/30 bg-emerald-soft p-5">
          <div className="flex items-start gap-3">
            <CheckCircle2
              className="mt-0.5 h-5 w-5 shrink-0 text-emerald"
              aria-hidden="true"
            />
            <div>
              <div className="text-sm font-semibold text-obsidian">
                Đã xác nhận thanh toán tự động qua SePay Webhook
              </div>
              <div className="mt-0.5 text-xs text-obsidian-muted">
                Mã giao dịch:{" "}
                <span className="font-mono font-semibold text-obsidian">
                  {unlockedTxId}
                </span>{" "}
                · Toàn bộ lỗi vi phạm, Bộ Vá Lỗi Nhanh, Chính sách NĐ 356 và Hồ
                sơ DPIA/TIA A05 (.DOCX/.HTML/PDF) đã mở khóa.
              </div>
            </div>
          </div>
          <Badge variant="emerald">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Đã kích hoạt 100%
          </Badge>
        </div>
      ) : (
        <VietQrCard
          domain={report.domain}
          selectedPlan={selectedPlan}
          onSelectPlan={onSelectPlan}
          onUnlocked={onUnlocked}
        />
      )}
    </div>
  );
}
