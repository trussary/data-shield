"use client";

import React, { useId, useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileCheck2,
  Printer,
  Send,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  formatVietnamFullTimestamp,
  maskPhoneNumber,
} from "@/features/dsar/lib/sla";
import { getRequestTypeMeta, type DsarTicket } from "@/features/dsar/lib/types";
import { NativeDialog } from "./NativeDialog";

interface DeletionCertificateDialogProps {
  ticket: DsarTicket | null;
  onClose: () => void;
}

export function DeletionCertificateDialog({
  ticket,
  onClose,
}: DeletionCertificateDialogProps) {
  const titleId = useId();
  const [copiedHash, setCopiedHash] = useState(false);

  const cert = ticket?.certificate;

  const handleCopyHash = async () => {
    if (!cert) return;
    try {
      await navigator.clipboard.writeText(cert.verificationHash);
      setCopiedHash(true);
      setTimeout(() => setCopiedHash(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDownloadAuditJson = () => {
    if (!ticket || !cert) return;
    const payload = {
      document: "BIEN_BAN_XAC_NHAN_XU_LY_DU_LIEU_CA_NHAN",
      legalBasis: cert.legalBasis,
      certificateCode: cert.certificateCode,
      ticketCode: ticket.code,
      organization: cert.brandName,
      dataSubject: {
        name: ticket.customerName,
        zaloPhoneMasked: maskPhoneNumber(ticket.zaloPhone),
      },
      requestType: getRequestTypeMeta(ticket.requestType).title,
      receivedAt: ticket.createdAt,
      statutoryDeadlineAt: ticket.deadlineAt,
      autoReceiptSeconds: ticket.autoReceiptSeconds,
      completedAndSignedAt: cert.signedAt,
      signedByDpo: cert.signedByDpo,
      dpoQualification: cert.dpoQualification,
      systemsPurged: cert.systemsPurged,
      zaloDeliveredAt: cert.zaloDeliveredAt,
      a05InspectionArchive: cert.a05ArchiveStatus,
      verificationHash: cert.verificationHash,
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${cert.certificateCode}-audit-a05.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <NativeDialog open={Boolean(ticket && cert)} onClose={onClose} labelledBy={titleId}>
      {ticket && cert && (
        <div className="w-full sm:w-[620px] rounded-t-2xl sm:rounded-xl bg-white border border-[#E5E7EB] shadow-2xl overflow-hidden flex flex-col max-h-[90dvh] pb-safe sm:pb-0">
          {/* Top Modal Header */}
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E5E7EB] bg-[#F7F8F9]">
            <div className="flex items-center gap-2 min-w-0">
              <FileCheck2 className="w-4 h-4 text-[#059669] shrink-0" />
              <h1 id={titleId} className="text-sm font-semibold text-[#0F172A] truncate">
                Biên Bản Xác Nhận Đã Xóa Dữ Liệu
              </h1>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng biên bản xác nhận"
              className="p-2 -mr-1 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Printable Certificate Content */}
          <div
            id="deletion-certificate-printable"
            className="p-5 overflow-y-auto space-y-4 bg-white"
          >
            {/* Status Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
              <div className="flex items-center gap-2 font-medium">
                <Send className="w-3.5 h-3.5 text-[#059669] shrink-0" />
                <span>
                  Đã gửi tự động qua Zalo{" "}
                  <span className="font-mono font-semibold">
                    {ticket.zaloPhone}
                  </span>
                </span>
              </div>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-emerald-200 text-[11px] font-semibold text-[#059669]">
                <ShieldCheck className="w-3 h-3" />
                Đã lưu kho kiểm tra Cục A05
              </span>
            </div>

            {/* Formal Document Header */}
            <div className="border border-[#E5E7EB] rounded-lg p-4 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 pb-3 border-b border-[#E5E7EB]">
                <div>
                  <p className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B]">
                    {cert.brandName}
                  </p>
                  <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
                    BIÊN BẢN XÁC NHẬN HOÀN TẤT YÊU CẦU DỮ LIỆU
                  </h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Căn cứ pháp lý: {cert.legalBasis}
                  </p>
                </div>
                <div className="sm:text-right shrink-0">
                  <span className="block text-[10px] uppercase tracking-wider text-[#64748B]">
                    Số biên bản
                  </span>
                  <span className="font-mono text-xs font-bold text-[#0F172A] tabular-nums">
                    {cert.certificateCode}
                  </span>
                </div>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 text-xs">
                <div>
                  <dt className="text-[#64748B]">Chủ thể dữ liệu</dt>
                  <dd className="font-semibold text-[#0F172A] mt-0.5">
                    {ticket.customerName}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#64748B]">Số điện thoại Zalo xác thực</dt>
                  <dd className="font-mono font-medium text-[#0F172A] tabular-nums mt-0.5">
                    {ticket.zaloPhone}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#64748B]">Nội dung yêu cầu</dt>
                  <dd className="font-medium text-[#0F172A] mt-0.5">
                    {getRequestTypeMeta(ticket.requestType).title}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#64748B]">Mã yêu cầu (DSAR ID)</dt>
                  <dd className="font-mono font-medium text-[#0F172A] tabular-nums mt-0.5">
                    {ticket.code}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#64748B]">Tiếp nhận &amp; phản hồi tự động</dt>
                  <dd className="font-mono text-[#0F172A] tabular-nums mt-0.5">
                    {formatVietnamFullTimestamp(ticket.createdAt)} (0{ticket.autoReceiptSeconds}s)
                  </dd>
                </div>
                <div>
                  <dt className="text-[#64748B]">Thời điểm hoàn tất &amp; ký số</dt>
                  <dd className="font-mono font-semibold text-[#059669] tabular-nums mt-0.5">
                    {formatVietnamFullTimestamp(cert.signedAt)}
                  </dd>
                </div>
              </dl>

              {/* Systems Verified */}
              <div className="pt-3 border-t border-[#E5E7EB]">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#475569] mb-2">
                  Danh mục hệ thống đã thực thi &amp; xác minh ({cert.systemsPurged.length}/{cert.systemsPurged.length})
                </h3>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {cert.systemsPurged.map((sys) => (
                    <li
                      key={sys}
                      className="flex items-center gap-2 text-xs text-[#0F172A] bg-[#F7F8F9] px-2.5 py-1.5 rounded border border-[#E5E7EB]"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#059669] shrink-0" />
                      <span className="truncate">{sys}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Legal Retention Exception Note (when applicable) */}
              {cert.legalRetentionNote && (
                <div className="pt-3 border-t border-[#E5E7EB]">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#475569] mb-1">
                    Ghi chú ngoại lệ lưu trữ theo luật chuyên ngành
                  </h3>
                  <p className="text-xs text-[#334155] bg-amber-50/70 border border-amber-200/80 rounded-lg px-3 py-2 leading-relaxed">
                    {cert.legalRetentionNote}
                  </p>
                </div>
              )}

              {/* DPO Signature & Hash */}
              <div className="pt-3 border-t border-[#E5E7EB] flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-[#64748B]">
                    Người phụ trách bảo vệ dữ liệu ký xác nhận (DPO)
                  </span>
                  <p className="text-sm font-semibold text-[#0F172A] mt-0.5">
                    {cert.signedByDpo}
                  </p>
                  <p className="text-[11px] text-[#64748B]">
                    {cert.dpoQualification}
                  </p>
                </div>

                <div className="sm:text-right">
                  <span className="block text-[10px] uppercase tracking-wider text-[#64748B]">
                    Mã băm niêm phong hồ sơ A05
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyHash}
                    className="mt-0.5 inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#0F172A] bg-[#F7F8F9] hover:bg-[#EEF2F6] px-2 py-1 rounded border border-[#E5E7EB] transition-colors"
                    title="Sao chép mã kiểm chứng"
                  >
                    <span>{cert.verificationHash}</span>
                    {copiedHash ? (
                      <Check className="w-3 h-3 text-[#059669]" />
                    ) : (
                      <Copy className="w-3 h-3 text-[#64748B]" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Modal Footer */}
          <div className="px-5 py-3.5 border-t border-[#E5E7EB] bg-[#F7F8F9] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadAuditJson}
                className="inline-flex items-center gap-1.5 px-3 min-h-[42px] rounded-lg border border-[#D1D5DB] bg-white hover:bg-[#F8FAFC] text-xs font-medium text-[#0F172A] transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Tải hồ sơ A05 (.JSON)
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 min-h-[42px] rounded-lg border border-[#D1D5DB] bg-white hover:bg-[#F8FAFC] text-xs font-medium text-[#0F172A] transition-colors cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                In biên bản
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-4 min-h-[42px] rounded-lg bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Hoàn tất
            </button>
          </div>
        </div>
      )}
    </NativeDialog>
  );
}
