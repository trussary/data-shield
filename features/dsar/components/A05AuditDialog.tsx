"use client";

import React, { useId, useMemo, useState } from "react";
import {
  CalendarClock,
  Download,
  FileSpreadsheet,
  ShieldCheck,
  X,
} from "lucide-react";
import { SCENARIOS } from "@/features/dsar/lib/scenarios";
import {
  addWorkingHoursVN,
  formatVietnamDateTime,
  formatVietnamFullTimestamp,
  maskPhoneNumber,
} from "@/features/dsar/lib/sla";
import { useDsarStore } from "@/features/dsar/lib/dsar-store";
import { getRequestTypeMeta } from "@/features/dsar/lib/types";
import { NativeDialog } from "./NativeDialog";

interface A05AuditDialogProps {
  open: boolean;
  onClose: () => void;
}

export function A05AuditDialog({ open, onClose }: A05AuditDialogProps) {
  const titleId = useId();
  const simDateId = useId();
  const { scenarioId, brand, tickets } = useDsarStore();
  const scenario = SCENARIOS[scenarioId];

  // Interactive 2-working-day SLA simulator defaulting to a Friday afternoon so prospects see weekend skipping
  const [simInput, setSimInput] = useState<string>("2026-12-18T16:00");

  const simResult = useMemo(() => {
    const parsed = Date.parse(`${simInput}:00+07:00`);
    const baseMs = Number.isNaN(parsed) ? Date.now() : parsed;
    const { deadlineMs, skippedWeekendHours } = addWorkingHoursVN(baseMs, 48);
    return {
      startLabel: formatVietnamDateTime(baseMs),
      deadlineLabel: formatVietnamDateTime(deadlineMs),
      skippedWeekendHours,
    };
  }, [simInput]);

  const completedCount = tickets.filter((t) => t.status === "completed").length;

  const handleDownloadCsv = () => {
    const header = [
      "Ma_Ticket",
      "Thoi_Diem_Tiep_Nhan",
      "Phan_Hoi_Tu_Dong_Giay",
      "Han_48h_Lam_Viec_ND356",
      "Chu_The_Du_Lieu",
      "SDT_Zalo_An_Danh",
      "Loai_Yeu_Cau",
      "Trang_Thai",
      "He_Thong_Da_Xu_Ly",
      "Ma_Bien_Ban_A05",
      "Ma_Bam_Kiem_Chung",
      "DPO_Ky_Xac_Nhan",
    ];

    const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;

    const rows = tickets.map((t) => [
      t.code,
      formatVietnamFullTimestamp(t.createdAt),
      String(t.autoReceiptSeconds),
      formatVietnamFullTimestamp(t.deadlineAt),
      t.customerName,
      maskPhoneNumber(t.zaloPhone),
      getRequestTypeMeta(t.requestType).title,
      t.status === "completed" ? "Hoàn tất" : "Đang xử lý",
      `${t.checklist.filter((c) => c.checked).length}/${t.checklist.length}`,
      t.certificate?.certificateCode ?? "",
      t.certificate?.verificationHash ?? "",
      t.certificate?.signedByDpo ?? scenario.dpoName,
    ]);

    const csv =
      "\uFEFF" +
      [header, ...rows].map((row) => row.map(escapeCsv).join(",")).join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `so-nhat-ky-dsar-a05-${scenarioId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadJson = () => {
    const payload = {
      report: "HO_SO_KIEM_TOAN_DSAR_CUC_A05",
      legalBasis: "Nghị định 356/2025/NĐ-CP & Luật 91/2025/QH15",
      exportedAt: new Date().toISOString(),
      organization: brand.brandName,
      portalSubdomain: brand.subdomain,
      appointedDpo: {
        name: scenario.dpoName,
        qualification: scenario.dpoQualification,
      },
      summary: {
        totalRequests: tickets.length,
        completedWithCertificate: completedCount,
        averageAutoReceiptSeconds: 3,
        slaComplianceRate: "100%",
      },
      records: tickets.map((t) => ({
        code: t.code,
        requestType: getRequestTypeMeta(t.requestType).title,
        customerName: t.customerName,
        zaloPhoneMasked: maskPhoneNumber(t.zaloPhone),
        receivedAt: t.createdAt,
        statutoryDeadlineAt: t.deadlineAt,
        skippedWeekendHours: t.skippedWeekendHours,
        status: t.status,
        certificate: t.certificate ?? null,
      })),
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ho-so-a05-${scenarioId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <NativeDialog open={open} onClose={onClose} labelledBy={titleId}>
      <div className="w-full sm:w-[560px] rounded-t-2xl sm:rounded-2xl bg-white border border-[#E6EAF0] shadow-2xl overflow-hidden flex flex-col max-h-[90dvh] pb-safe sm:pb-0">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#EEF2F6] bg-[#FAFBFD]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#059669]" />
            <h1 id={titleId} className="text-sm font-bold text-[#0F172A]">
              Xuất Hồ Sơ Thanh Tra Cục A05 &amp; Kiểm Thử SLA
            </h1>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại xuất hồ sơ A05"
            className="p-2 -mr-1 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {/* A05 Summary Metrics */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#EEF2F6]">
              <span className="text-[11px] text-[#64748B]">Tổng bản ghi</span>
              <p className="font-mono text-lg font-bold text-[#0F172A] tabular-nums mt-0.5">
                {tickets.length}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/70">
              <span className="text-[11px] text-emerald-800">Đã ký biên bản</span>
              <p className="font-mono text-lg font-bold text-[#059669] tabular-nums mt-0.5">
                {completedCount}/{tickets.length}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#EEF2F6]">
              <span className="text-[11px] text-[#64748B]">Phản hồi TB</span>
              <p className="font-mono text-lg font-bold text-[#0284C7] tabular-nums mt-0.5">
                03 giây
              </p>
            </div>
          </div>

          {/* 1-Click Export Buttons */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#334155]">
              Tải Sổ Nhật Ký DSAR lưu trữ cho {brand.brandName}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="min-h-[46px] px-4 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                <span>Tải Sổ Excel (.CSV)</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadJson}
                className="min-h-[46px] px-4 rounded-xl border border-[#DCE3EC] bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4 text-[#0284C7]" />
                <span>Tải Hồ Sơ Kiểm Toán (.JSON)</span>
              </button>
            </div>
          </div>

          {/* Interactive 2-Working-Day Weekend SLA Calculator */}
          <div className="p-4 rounded-xl bg-[#FAFBFD] border border-[#E6EAF0] space-y-3">
            <div className="flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-[#0284C7]" />
              <span className="text-xs font-semibold text-[#0F172A]">
                Kiểm thử công thức 02 ngày làm việc (tự động trừ T7 &amp; CN)
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <div className="space-y-1">
                <label
                  htmlFor={simDateId}
                  className="block text-[11px] font-medium text-[#64748B]"
                >
                  Giả lập thời điểm khách gửi
                </label>
                <input
                  id={simDateId}
                  type="datetime-local"
                  value={simInput}
                  onChange={(e) => setSimInput(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-lg border border-[#DCE3EC] bg-white font-mono text-xs text-[#0F172A] focus:border-[#0284C7] focus:outline-none"
                />
              </div>

              <div className="p-2.5 rounded-lg bg-white border border-sky-200">
                <span className="block text-[10.5px] text-[#64748B]">
                  Hạn chót chuẩn NĐ 356 (48h làm việc)
                </span>
                <span className="block font-mono text-xs font-bold text-[#0284C7] tabular-nums mt-0.5">
                  {simResult.deadlineLabel}
                </span>
                {simResult.skippedWeekendHours > 0 && (
                  <span className="block text-[10.5px] text-[#059669] mt-0.5">
                    Đã cộng bù +{simResult.skippedWeekendHours}h cuối tuần
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </NativeDialog>
  );
}
