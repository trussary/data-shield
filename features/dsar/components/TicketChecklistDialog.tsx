"use client";

import React, { useId, useState } from "react";
import {
  AlertTriangle,
  BellOff,
  CalendarPlus,
  CheckCheck,
  CheckCircle2,
  Clock,
  Download,
  FileCheck2,
  Scale,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import { SCENARIOS } from "@/features/dsar/lib/scenarios";
import {
  formatVietnamDateTime,
  formatVietnamFullTimestamp,
  getTicketSlaState,
} from "@/features/dsar/lib/sla";
import { useDsarStore } from "@/features/dsar/lib/dsar-store";
import { getRequestTypeMeta, type DsarTicket } from "@/features/dsar/lib/types";
import { NativeDialog } from "./NativeDialog";

interface TicketChecklistDialogProps {
  ticket: DsarTicket | null;
  onClose: () => void;
  onCertificateReady: (completedTicket: DsarTicket) => void;
}

const VERIFICATION_LABELS: Record<DsarTicket["verificationMethod"], string> = {
  zalo_otp: "OTP Zalo (6 số)",
  zalo_otp_cccd: "OTP Zalo + Khớp CCCD",
  guardian_vneid: "Giám hộ VNeID (Luật 91)",
};

export function TicketChecklistDialog({
  ticket,
  onClose,
  onCertificateReady,
}: TicketChecklistDialogProps) {
  const titleId = useId();
  const {
    nowMs,
    scenarioId,
    brand,
    toggleChecklistItem,
    selectAllChecklistItems,
    extendTicketSla,
    completeAndSignTicket,
  } = useDsarStore();
  const [isSigning, setIsSigning] = useState(false);
  const [isExtending, setIsExtending] = useState(false);
  const [retentionNote, setRetentionNote] = useState("");
  const [extensionReason, setExtensionReason] = useState(
    "Khối lượng dữ liệu lớn cần đối soát đa chi nhánh & bên thứ 3 theo NĐ 356/2025/NĐ-CP."
  );

  React.useEffect(() => {
    setRetentionNote(ticket?.certificate?.legalRetentionNote ?? "");
  }, [ticket?.id, ticket?.certificate?.legalRetentionNote]);

  const scenario = SCENARIOS[scenarioId];
  const sla = ticket ? getTicketSlaState(ticket, nowMs) : null;

  const checkedCount = ticket
    ? ticket.checklist.filter((c) => c.checked).length
    : 0;
  const totalCount = ticket ? ticket.checklist.length : 0;
  const allChecked = totalCount > 0 && checkedCount === totalCount;

  const handleDownloadDataCopy = () => {
    if (!ticket) return;
    const pkg = {
      document: "BAN_SAO_DU_LIEU_CA_NHAN_DIEU_13_LUAT_91",
      organization: brand.brandName,
      ticketCode: ticket.code,
      customerName: ticket.customerName,
      zaloPhone: ticket.zaloPhone,
      exportedAt: new Date().toISOString(),
      sources: ticket.checklist.map((c) => ({
        system: c.systemName,
        scope: c.detail,
      })),
    };
    const blob = new Blob([JSON.stringify(pkg, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ban-sao-${ticket.code}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExtendSla = async () => {
    if (!ticket || isExtending) return;
    setIsExtending(true);
    try {
      await extendTicketSla(ticket.id, extensionReason);
    } finally {
      setIsExtending(false);
    }
  };

  const handleExecuteAndSign = async () => {
    if (!ticket || isSigning) return;
    setIsSigning(true);
    try {
      const updated = await completeAndSignTicket(ticket.id, retentionNote);
      onClose();
      if (updated) {
        onCertificateReady(updated);
      }
    } finally {
      setIsSigning(false);
    }
  };

  return (
    <NativeDialog open={Boolean(ticket)} onClose={onClose} labelledBy={titleId}>
      {ticket && sla && (
        <div className="w-full sm:w-[580px] rounded-t-2xl sm:rounded-2xl bg-white border border-[#E6EAF0] shadow-2xl overflow-hidden flex flex-col max-h-[92dvh] pb-safe sm:pb-0">
          {/* Mobile sheet drag handle */}
          <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-[#FAFBFD]">
            <span className="w-10 h-1 rounded-full bg-[#CBD5E1]" />
          </div>

          {/* Header */}
          <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-[#EEF2F6] bg-[#FAFBFD]">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-xs font-bold text-[#0F172A] tabular-nums">
                  {ticket.code}
                </span>
                {ticket.status === "completed" ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-[#059669] text-[11px] font-semibold">
                    <CheckCircle2 className="w-3 h-3" />
                    Hoàn tất
                  </span>
                ) : (
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-mono text-[11px] font-semibold tabular-nums ${
                      sla.severity === "critical"
                        ? "bg-red-50 text-[#DC2626]"
                        : sla.severity === "urgent"
                        ? "bg-amber-50 text-[#D97706]"
                        : "bg-emerald-50 text-[#059669]"
                    }`}
                  >
                    <Clock className="w-3 h-3" />
                    48h còn {sla.formattedTimer}
                  </span>
                )}
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-50 text-[#0284C7] text-[10.5px] font-semibold">
                  <ShieldCheck className="w-3 h-3" />
                  {VERIFICATION_LABELS[ticket.verificationMethod]}
                </span>
              </div>
              <h1
                id={titleId}
                className="text-[15px] font-bold text-[#0F172A] mt-1 leading-snug"
              >
                {getRequestTypeMeta(ticket.requestType).title}
              </h1>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng chi tiết yêu cầu"
              className="p-2 -mr-1 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="p-5 overflow-y-auto space-y-4">
            {/* Customer Info + 2-Tier Statutory SLA (NĐ 356/2025/NĐ-CP) */}
            <div className="rounded-xl border border-[#E6EAF0] bg-[#FAFBFD] p-3.5 space-y-2.5 text-xs">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[#64748B]">Chủ thể dữ liệu</span>
                  <p className="font-semibold text-[#0F172A] text-sm mt-0.5">
                    {ticket.customerName}
                  </p>
                  {ticket.guardianName && (
                    <p className="text-[11px] text-[#059669] font-medium mt-0.5">
                      {ticket.guardianName}
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <span className="text-[#64748B]">Zalo xác thực</span>
                  <p className="font-mono font-semibold text-[#0F172A] tabular-nums mt-0.5">
                    {ticket.zaloPhone}
                  </p>
                </div>
              </div>

              <p className="text-xs text-[#334155] leading-relaxed bg-white p-2.5 rounded-lg border border-[#EEF2F6]">
                {ticket.note}
              </p>

              {/* 2-Tier NĐ 356 SLA Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <div className="p-2.5 rounded-lg bg-white border border-emerald-200/80">
                  <span className="block text-[10.5px] font-medium text-[#64748B]">
                    Tầng 1 • Phản hồi 02 ngày LV (48h)
                  </span>
                  <span className="block font-mono text-[11.5px] font-bold text-[#059669] mt-0.5">
                    ✓ Đạt trong 0{ticket.autoReceiptSeconds}s (
                    {formatVietnamFullTimestamp(ticket.createdAt)})
                  </span>
                </div>

                <div className="p-2.5 rounded-lg bg-white border border-[#E6EAF0]">
                  <span className="block text-[10.5px] font-medium text-[#64748B]">
                    Tầng 2 • Hoàn tất ({ticket.fulfillmentWorkingDays} ngày LV
                    {ticket.extension
                      ? ` +${ticket.extension.addedWorkingDays} gia hạn`
                      : ""}
                    )
                  </span>
                  <span className="block font-mono text-[11.5px] font-bold text-[#0F172A] mt-0.5">
                    Hạn: {formatVietnamDateTime(ticket.fulfillmentDeadlineAt)}
                  </span>
                </div>
              </div>
            </div>

            {ticket.sensitiveTag && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-50/80 border border-amber-200 text-xs text-amber-900">
                <ShieldAlert className="w-4 h-4 text-[#D97706] shrink-0" />
                <span>
                  <strong>{ticket.sensitiveTag}:</strong> Bắt buộc xác minh triệt để và lưu hồ sơ kiểm tra Cục A05.
                </span>
              </div>
            )}

            {/* System Deletion Checklist */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                  Checklist 4 hệ thống ({checkedCount}/{totalCount})
                </h2>
                {ticket.status !== "completed" && !allChecked && (
                  <button
                    type="button"
                    onClick={() => selectAllChecklistItems(ticket.id)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] hover:underline cursor-pointer"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    Chọn tất cả
                  </button>
                )}
              </div>

              <div className="divide-y divide-[#EEF2F6] border border-[#E6EAF0] rounded-xl overflow-hidden bg-white">
                {ticket.checklist.map((item) => (
                  <label
                    key={item.id}
                    className={`flex items-start gap-3 p-3.5 transition-colors ${
                      ticket.status === "completed"
                        ? "bg-[#FAFBFD] cursor-default"
                        : "hover:bg-[#F8FAFC] cursor-pointer"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={item.checked}
                      disabled={ticket.status === "completed"}
                      onChange={() => toggleChecklistItem(ticket.id, item.id)}
                      className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] accent-[#0284C7] cursor-pointer disabled:cursor-default shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-sm font-medium ${
                            item.checked ? "text-[#0F172A]" : "text-[#334155]"
                          }`}
                        >
                          {item.systemName}
                        </span>
                        {item.autoStopped && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-[10.5px] font-semibold text-[#059669] shrink-0">
                            <BellOff className="w-3 h-3" />
                            Ngắt tự động
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#64748B] mt-0.5 leading-snug">
                        {item.detail}
                      </p>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Data Copy Download Helper (Điều 13) */}
            {ticket.requestType === "export_copy" && (
              <div className="p-3 rounded-xl bg-sky-50/70 border border-sky-200 flex items-center justify-between gap-3">
                <span className="text-xs text-[#0369A1] font-medium">
                  Trích xuất bản sao dữ liệu cá nhân (Điều 13 Luật 91)
                </span>
                <button
                  type="button"
                  onClick={handleDownloadDataCopy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-sky-200 text-[#0284C7] text-xs font-semibold hover:bg-sky-50 cursor-pointer shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Tải gói (.JSON)</span>
                </button>
              </div>
            )}

            {/* Formal 1-Time SLA Extension (NĐ 356/2025/NĐ-CP) */}
            {ticket.status !== "completed" && (
              ticket.extension ? (
                <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-900 space-y-1">
                  <div className="flex items-center justify-between font-semibold">
                    <span>
                      Đã gửi thông báo gia hạn +{ticket.extension.addedWorkingDays} ngày LV qua Zalo
                    </span>
                    <span className="font-mono text-[11px]">
                      Hạn mới: {formatVietnamDateTime(ticket.extension.newFulfillmentDeadlineAt)}
                    </span>
                  </div>
                  <p className="text-amber-800">{ticket.extension.reason}</p>
                </div>
              ) : (
                <details className="rounded-xl border border-[#E6EAF0] bg-[#FAFBFD]">
                  <summary className="px-3.5 py-2.5 text-xs font-medium text-[#475569] cursor-pointer flex items-center justify-between select-none">
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarPlus className="w-3.5 h-3.5 text-[#0284C7]" />
                      Gia hạn Tầng 2 (+{ticket.fulfillmentWorkingDays} ngày làm việc theo NĐ 356)
                    </span>
                    <span className="text-[11px] text-[#0284C7]">1 lần</span>
                  </summary>
                  <div className="px-3.5 pb-3.5 pt-2 space-y-2 border-t border-[#EEF2F6]">
                    <textarea
                      rows={2}
                      value={extensionReason}
                      onChange={(e) => setExtensionReason(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[#DCE3EC] bg-white text-xs text-[#0F172A] focus:border-[#0284C7] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={isExtending}
                      onClick={handleExtendSla}
                      className="px-3.5 min-h-[38px] rounded-lg border border-[#0284C7] bg-sky-50 hover:bg-sky-100 text-[#0369A1] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {isExtending
                        ? "Đang gửi thông báo Zalo..."
                        : `Xác nhận gia hạn +${ticket.fulfillmentWorkingDays} ngày & Báo Zalo khách`}
                    </button>
                  </div>
                </details>
              )
            )}

            {/* Legal Retention Exception (Luật Kế toán / TCTD) */}
            {ticket.status !== "completed" &&
              ticket.requestType === "delete_data" && (
                <details className="rounded-xl border border-[#E6EAF0] bg-[#FAFBFD]">
                  <summary className="px-3.5 py-2.5 text-xs font-medium text-[#475569] cursor-pointer flex items-center justify-between select-none">
                    <span className="inline-flex items-center gap-1.5">
                      <Scale className="w-3.5 h-3.5 text-[#64748B]" />
                      Ngoại lệ lưu trữ luật định (Hóa đơn VAT / TCTD)
                    </span>
                    <span className="text-[11px] text-[#64748B]">Tùy chọn</span>
                  </summary>
                  <div className="px-3.5 pb-3 pt-1.5 space-y-2 border-t border-[#EEF2F6]">
                    <button
                      type="button"
                      onClick={() =>
                        setRetentionNote(
                          "Giữ lại chứng từ hóa đơn VAT/hợp đồng theo Luật Kế toán & Luật TCTD; đã xóa toàn bộ dữ liệu tiếp thị, ảnh/giọng nói và hồ sơ ngoài phạm vi luật định."
                        )
                      }
                      className="text-[11px] font-medium text-[#0284C7] hover:underline cursor-pointer"
                    >
                      + Điền mẫu ngoại lệ Luật Kế toán / TCTD
                    </button>
                    <textarea
                      rows={2}
                      value={retentionNote}
                      onChange={(e) => setRetentionNote(e.target.value)}
                      placeholder="VD: Giữ lại hóa đơn thuế 10 năm theo Luật Kế toán..."
                      className="w-full px-3 py-2 rounded-lg border border-[#DCE3EC] bg-white text-xs text-[#0F172A] focus:border-[#0284C7] focus:outline-none"
                    />
                  </div>
                </details>
              )}

            {ticket.status !== "completed" && !allChecked && (
              <div className="flex items-center gap-2 text-xs text-[#64748B]">
                <AlertTriangle className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                <span>
                  Ký hoàn tất dưới tên DPO{" "}
                  <strong className="text-[#0F172A]">{scenario.dpoName}</strong>{" "}
                  và tự động gửi Biên bản về Zalo khách.
                </span>
              </div>
            )}
          </div>

          {/* Footer CTA */}
          <div className="px-5 py-4 border-t border-[#EEF2F6] bg-[#FAFBFD] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 min-h-[44px] rounded-xl border border-[#DCE3EC] bg-white hover:bg-[#F8FAFC] text-sm font-medium text-[#334155] transition-colors cursor-pointer"
            >
              Đóng
            </button>

            {ticket.status === "completed" && ticket.certificate ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onCertificateReady(ticket);
                }}
                className="flex-1 sm:flex-initial px-5 min-h-[46px] rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <FileCheck2 className="w-4 h-4" />
                <span>Mở Biên Bản Xác Nhận Đã Xóa</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={isSigning}
                onClick={handleExecuteAndSign}
                className="flex-1 sm:flex-initial px-5 min-h-[46px] rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
              >
                <FileCheck2 className="w-4 h-4 text-emerald-400" />
                <span>
                  {isSigning
                    ? "Đang ký & gửi Zalo..."
                    : "Thực thi Xóa & Ký Biên Bản Hoàn Tất"}
                </span>
              </button>
            )}
          </div>
        </div>
      )}
    </NativeDialog>
  );
}
