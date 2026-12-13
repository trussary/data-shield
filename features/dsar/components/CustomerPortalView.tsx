"use client";

import React, { useEffect, useId, useMemo, useState } from "react";
import {
  ArrowLeft,
  BellOff,
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  ExternalLink,
  FileCheck2,
  Lock,
  Pencil,
  PhoneOff,
  QrCode,
  Search,
  Trash2,
  UserPen,
  Zap,
} from "lucide-react";
import { SCENARIOS } from "@/features/dsar/lib/scenarios";
import {
  formatVietnamDateTime,
  formatVietnamFullTimestamp,
  getTicketSlaState,
} from "@/features/dsar/lib/sla";
import { useDsarStore } from "@/features/dsar/lib/dsar-store";
import {
  getRequestTypeMeta,
  REQUEST_TYPES,
  type DsarTicket,
  type RequestTypeId,
} from "@/features/dsar/lib/types";

interface CustomerPortalViewProps {
  onOpenBrandEditor: () => void;
  onOpenEmbedKit?: () => void;
  onInspectCertificate: (ticket: DsarTicket) => void;
  onSwitchToDeskMobile?: () => void;
}

const REQUEST_ICONS: Record<
  RequestTypeId,
  React.ComponentType<{ className?: string }>
> = {
  withdraw_marketing: PhoneOff,
  delete_data: Trash2,
  export_copy: Download,
  rectify_data: UserPen,
};

function downloadPersonalDataPackage(ticket: DsarTicket, brandName: string) {
  const pkg = {
    document: "BAN_SAO_DU_LIEU_CA_NHAN_LUAT_91_2025",
    organization: brandName,
    ticketCode: ticket.code,
    generatedAt: new Date().toISOString(),
    dataSubject: {
      fullName: ticket.customerName,
      zaloPhone: ticket.zaloPhone,
    },
    dataCategoriesStored: ticket.checklist.map((c) => ({
      sourceSystem: c.systemName,
      scope: c.detail,
      marketingConsentStatus: ticket.autoStoppedMarketing ? "REVOKED" : "ACTIVE",
    })),
    legalNotice:
      "Bản sao được trích xuất tự động theo Điều 13 Luật 91/2025/QH15 & Nghị định 356/2025/NĐ-CP.",
  };

  const blob = new Blob([JSON.stringify(pkg, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `ban-sao-du-lieu-${ticket.code}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function CustomerPortalView({
  onOpenBrandEditor,
  onOpenEmbedKit,
  onInspectCertificate,
  onSwitchToDeskMobile,
}: CustomerPortalViewProps) {
  const {
    scenarioId,
    brand,
    tickets,
    nowMs,
    lastSubmittedTicketId,
    setLastSubmittedTicketId,
    submitCustomerRequest,
  } = useDsarStore();

  const scenario = SCENARIOS[scenarioId];
  const phoneInputId = useId();
  const nameInputId = useId();
  const noteInputId = useId();
  const otpInputId = useId();
  const phoneErrorId = useId();
  const lookupInputId = useId();

  const [portalMode, setPortalMode] = useState<"submit" | "track">("submit");
  const [step, setStep] = useState<"form" | "otp" | "receipt">("form");
  const [requestType, setRequestType] = useState<RequestTypeId>("delete_data");
  const [zaloPhone, setZaloPhone] = useState<string>(scenario.defaultDemoPhone);
  const [customerName, setCustomerName] = useState<string>(
    scenario.defaultDemoName
  );
  const [note, setNote] = useState<string>(
    scenario.defaultNotesByType.delete_data
  );
  const [phoneError, setPhoneError] = useState<string>("");
  const [otpCode, setOtpCode] = useState<string>("");
  const [otpError, setOtpError] = useState<string>("");
  const [simulatedOtp] = useState<string>("482910");
  const [guardianVerified, setGuardianVerified] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [lookupQuery, setLookupQuery] = useState<string>("");

  useEffect(() => {
    const defaultType: RequestTypeId =
      scenarioId === "fintech" ? "withdraw_marketing" : "delete_data";
    setRequestType(defaultType);
    setZaloPhone(SCENARIOS[scenarioId].defaultDemoPhone);
    setCustomerName(SCENARIOS[scenarioId].defaultDemoName);
    setNote(SCENARIOS[scenarioId].defaultNotesByType[defaultType]);
    setPhoneError("");
    setOtpError("");
    setOtpCode("");
    setLookupQuery("");
    setStep("form");
  }, [scenarioId]);

  const liveReceiptTicket = lastSubmittedTicketId
    ? tickets.find((t) => t.id === lastSubmittedTicketId) ?? null
    : null;

  const trackedTicket = useMemo(() => {
    const q = lookupQuery.trim().toLowerCase();
    if (!q) {
      return liveReceiptTicket ?? tickets[0] ?? null;
    }
    return (
      tickets.find(
        (t) =>
          t.code.toLowerCase().includes(q) ||
          t.zaloPhone.replace(/\s+/g, "").includes(q.replace(/\s+/g, ""))
      ) ?? null
    );
  }, [lookupQuery, tickets, liveReceiptTicket]);

  const selectedMeta = getRequestTypeMeta(requestType);

  const handleSelectRequestType = (nextType: RequestTypeId) => {
    setRequestType(nextType);
    setNote(scenario.defaultNotesByType[nextType]);
  };

  const validatePhone = (raw: string): boolean => {
    const digits = raw.replace(/\D/g, "");
    if (digits.length < 9 || digits.length > 11) {
      setPhoneError("Nhập số điện thoại Zalo hợp lệ (10 số).");
      return false;
    }
    setPhoneError("");
    return true;
  };

  const handleProceedToOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validatePhone(zaloPhone)) return;
    setOtpCode("");
    setOtpError("");
    setStep("otp");
  };

  const finalizeTicketSubmission = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const verificationMethod =
        scenarioId === "edtech"
          ? "guardian_vneid"
          : requestType === "delete_data" || requestType === "export_copy"
          ? "zalo_otp_cccd"
          : "zalo_otp";
      await submitCustomerRequest({
        requestType,
        customerName,
        zaloPhone,
        note,
        verificationMethod,
        guardianName:
          scenarioId === "edtech" && guardianVerified
            ? `${customerName} • Đã đối khớp VNeID`
            : undefined,
      });
      setStep("receipt");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = otpCode.replace(/\D/g, "");
    if (cleaned.length !== 6) {
      setOtpError("Nhập đủ 6 chữ số OTP Zalo.");
      return;
    }
    setOtpError("");
    await finalizeTicketSubmission();
  };

  const handleInstantSimulateOtp = async () => {
    setOtpCode(simulatedOtp);
    setOtpError("");
    await finalizeTicketSubmission();
  };

  const handleStartNewRequest = () => {
    setLastSubmittedTicketId(null);
    setOtpCode("");
    setStep("form");
  };

  const receiptSla = liveReceiptTicket
    ? getTicketSlaState(liveReceiptTicket, nowMs)
    : null;

  const trackedSla = trackedTicket
    ? getTicketSlaState(trackedTicket, nowMs)
    : null;

  return (
    <section
      aria-label="Cổng Quyền Dữ Liệu Khách Hàng"
      className="flex flex-col bg-white border border-[#E6EAF0] rounded-2xl overflow-hidden shadow-[0_2px_8px_rgba(15,23,42,0.04)]"
    >
      {/* Minimal White-Label URL Bar */}
      <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-[#F8FAFC] border-b border-[#EEF2F6]">
        <div className="flex items-center gap-1.5 min-w-0 text-xs font-mono text-[#475569]">
          <Lock className="w-3 h-3 text-[#059669] shrink-0" />
          <span className="truncate">{brand.subdomain}</span>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          {onOpenEmbedKit && (
            <button
              type="button"
              onClick={onOpenEmbedKit}
              aria-label="Lấy mã QR quầy lễ tân và mã nhúng"
              title="QR Quầy lễ tân & Mã nhúng"
              className="p-1.5 rounded-md text-[#64748B] hover:text-[#0284C7] hover:bg-white transition-colors cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onOpenBrandEditor}
            aria-label="Đổi tên thương hiệu"
            title="Đổi tên thương hiệu (5s)"
            className="p-1.5 rounded-md text-[#64748B] hover:text-[#0F172A] hover:bg-white transition-colors cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <a
            href="/?mode=portal"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Mở cổng khách hàng trên tab mới"
            title="Mở trên tab mới để demo đồng bộ 2 tab"
            className="p-1.5 rounded-md text-[#64748B] hover:text-[#0F172A] hover:bg-white transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Clean Brand Header + Compact Mode Toggle */}
      <div className="px-5 pt-4 pb-3.5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[16px] font-bold text-[#0F172A] tracking-tight truncate">
            {brand.brandName}
          </h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            Phản hồi tự động 03s • NĐ 356
          </p>
        </div>

        <div className="inline-flex p-0.5 rounded-lg bg-[#F1F5F9] shrink-0">
          <button
            type="button"
            onClick={() => setPortalMode("submit")}
            className={`px-2.5 py-1 rounded-md text-[11.5px] font-semibold transition-all cursor-pointer ${
              portalMode === "submit"
                ? "bg-white text-[#0284C7] shadow-xs"
                : "text-[#64748B] hover:text-[#0F172A]"
            }`}
          >
            Gửi mới
          </button>
          <button
            type="button"
            onClick={() => setPortalMode("track")}
            className={`px-2.5 py-1 rounded-md text-[11.5px] font-semibold transition-all cursor-pointer ${
              portalMode === "track"
                ? "bg-white text-[#0284C7] shadow-xs"
                : "text-[#64748B] hover:text-[#0F172A]"
            }`}
          >
            Tra cứu
          </button>
        </div>
      </div>

      {/* Portal Body */}
      <div className="px-5 pb-5 flex-1">
        {portalMode === "track" ? (
          <div className="space-y-4">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id={lookupInputId}
                type="search"
                value={lookupQuery}
                onChange={(e) => setLookupQuery(e.target.value)}
                placeholder="Nhập mã DSAR-2612-... hoặc SĐT"
                aria-label="Tra cứu mã yêu cầu DSAR"
                className="w-full min-h-[46px] pl-9 pr-3.5 rounded-xl border border-[#DCE3EC] bg-white font-mono text-xs text-[#0F172A] placeholder:font-sans placeholder:text-[#94A3B8] focus:border-[#0284C7] focus:outline-none"
              />
            </div>

            {/* Quick 1-tap ticket code chips */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {tickets.slice(0, 3).map((t) => {
                const selected = trackedTicket?.id === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setLookupQuery(t.code)}
                    className={`px-2 py-1 rounded-md font-mono text-[11px] font-medium transition-colors cursor-pointer ${
                      selected
                        ? "bg-sky-50 text-[#0284C7] border border-sky-200"
                        : "bg-[#F8FAFC] text-[#64748B] border border-[#EEF2F6] hover:text-[#0F172A]"
                    }`}
                  >
                    {t.code}
                  </button>
                );
              })}
            </div>

            {trackedTicket && trackedSla ? (
              <div className="rounded-xl border border-[#E6EAF0] bg-[#FAFBFD] p-4 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-sm font-bold text-[#0F172A] tabular-nums">
                      {trackedTicket.code}
                    </span>
                    <p className="text-xs text-[#64748B]">
                      {getRequestTypeMeta(trackedTicket.requestType).shortTitle}
                    </p>
                  </div>
                  {trackedTicket.status === "completed" ? (
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-[#059669] text-xs font-semibold">
                      Hoàn tất
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white border border-[#E6EAF0] font-mono text-xs font-semibold text-[#0284C7] tabular-nums">
                      <Clock className="w-3 h-3" />
                      {trackedSla.formattedTimer}
                    </span>
                  )}
                </div>

                {/* Live 3-Step Timeline Synced from DPO Desk */}
                <ol className="space-y-2.5 text-xs">
                  <li className="flex items-center gap-2.5 text-[#0F172A]">
                    <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
                    <span>
                      Tầng 1 (48h): Phản hồi trong{" "}
                      <strong className="font-mono">
                        0{trackedTicket.autoReceiptSeconds}s
                      </strong>
                    </span>
                  </li>
                  <li className="flex items-center gap-2.5 text-[#0F172A]">
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 ${
                        trackedTicket.checklist.some((c) => c.checked)
                          ? "text-[#059669]"
                          : "text-[#CBD5E1]"
                      }`}
                    />
                    <span>
                      Tầng 2 ({trackedTicket.fulfillmentWorkingDays} ngày LV):{" "}
                      <strong className="font-mono">
                        {trackedTicket.checklist.filter((c) => c.checked).length}/
                        {trackedTicket.checklist.length}
                      </strong>{" "}
                      hệ thống
                    </span>
                  </li>
                  {trackedTicket.extension && (
                    <li className="flex items-start gap-2 text-amber-800 bg-amber-50/80 border border-amber-200/80 rounded-lg px-2.5 py-2">
                      <Clock className="w-3.5 h-3.5 text-[#D97706] shrink-0 mt-0.5" />
                      <span>
                        Đã gia hạn +{trackedTicket.extension.addedWorkingDays} ngày LV (hạn mới{" "}
                        <strong className="font-mono">
                          {formatVietnamDateTime(
                            trackedTicket.extension.newFulfillmentDeadlineAt
                          )}
                        </strong>
                        ): {trackedTicket.extension.reason}
                      </span>
                    </li>
                  )}
                  <li
                    className={`flex items-center gap-2.5 ${
                      trackedTicket.status === "completed"
                        ? "text-[#0F172A] font-medium"
                        : "text-[#94A3B8]"
                    }`}
                  >
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 ${
                        trackedTicket.status === "completed"
                          ? "text-[#059669]"
                          : "text-[#CBD5E1]"
                      }`}
                    />
                    <span>Ký Biên Bản &amp; gửi Zalo xác nhận</span>
                  </li>
                </ol>

                <div className="space-y-2 pt-1">
                  {trackedTicket.status === "completed" &&
                    trackedTicket.certificate && (
                      <button
                        type="button"
                        onClick={() => onInspectCertificate(trackedTicket)}
                        className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <FileCheck2 className="w-4 h-4" />
                        <span>Xem Biên Bản Xác Nhận</span>
                      </button>
                    )}

                  {trackedTicket.requestType === "export_copy" && (
                    <button
                      type="button"
                      onClick={() =>
                        downloadPersonalDataPackage(trackedTicket, brand.brandName)
                      }
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE3EC] bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-[#0284C7]" />
                      <span>Tải bản sao dữ liệu (.JSON)</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-xs text-center text-[#64748B] py-6">
                Không tìm thấy mã yêu cầu khớp.
              </p>
            )}
          </div>
        ) : step === "form" ? (
          <form onSubmit={handleProceedToOtp} className="space-y-4" noValidate>
            {/* 2x2 Tactile Icon Grid (Short Labels Only) */}
            <fieldset className="space-y-2.5">
              <legend className="text-xs font-medium text-[#475569] mb-2">
                Chọn yêu cầu
              </legend>

              <div className="grid grid-cols-2 gap-2.5">
                {REQUEST_TYPES.map((option) => {
                  const Icon = REQUEST_ICONS[option.id];
                  const selected = requestType === option.id;
                  return (
                    <label
                      key={option.id}
                      className={`group flex flex-col items-start gap-2.5 p-3.5 rounded-xl border cursor-pointer transition-all ${
                        selected
                          ? "border-[#0284C7] bg-sky-50/75 ring-1 ring-[#0284C7]/20"
                          : "border-[#E6EAF0] bg-white hover:border-[#CBD5E1] hover:bg-[#FAFBFD]"
                      }`}
                    >
                      <input
                        type="radio"
                        name="requestType"
                        value={option.id}
                        checked={selected}
                        onChange={() => handleSelectRequestType(option.id)}
                        className="sr-only"
                      />
                      <span
                        className={`flex items-center justify-center w-8 h-8 rounded-lg transition-colors ${
                          selected
                            ? "bg-[#0284C7] text-white"
                            : "bg-[#F1F5F9] text-[#475569] group-hover:text-[#0F172A]"
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <span
                        className={`text-[13px] font-semibold leading-tight ${
                          selected ? "text-[#0369A1]" : "text-[#0F172A]"
                        }`}
                      >
                        {option.tileLabel}
                      </span>
                    </label>
                  );
                })}
              </div>

              <p className="text-xs text-[#64748B] px-0.5">
                {selectedMeta.subtitle}
              </p>
            </fieldset>

            {/* Primary Phone Input */}
            <div className="space-y-1.5">
              <label
                htmlFor={phoneInputId}
                className="block text-xs font-medium text-[#475569]"
              >
                Số điện thoại Zalo <span className="text-[#DC2626]">*</span>
              </label>
              <input
                id={phoneInputId}
                name="zaloPhone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                enterKeyHint="done"
                required
                aria-invalid={phoneError ? "true" : undefined}
                aria-describedby={phoneError ? phoneErrorId : undefined}
                value={zaloPhone}
                onChange={(e) => {
                  setZaloPhone(e.target.value);
                  if (phoneError) setPhoneError("");
                }}
                onBlur={() => {
                  if (zaloPhone.trim()) validatePhone(zaloPhone);
                }}
                placeholder="0908 123 456"
                className={`w-full min-h-[48px] px-3.5 rounded-xl border font-mono tabular-nums text-[#0F172A] bg-white placeholder:text-[#94A3B8] focus:outline-none transition-colors ${
                  phoneError
                    ? "border-[#DC2626] focus:border-[#DC2626]"
                    : "border-[#DCE3EC] focus:border-[#0284C7]"
                }`}
              />
              {phoneError && (
                <p
                  id={phoneErrorId}
                  role="alert"
                  className="text-xs text-[#DC2626]"
                >
                  {phoneError}
                </p>
              )}
            </div>

            {/* Optional Customer Name & Note Collapsed by Default (<details>) */}
            <details className="group rounded-xl border border-[#EEF2F6] bg-[#FAFBFD]">
              <summary className="list-none flex items-center justify-between px-3.5 py-2.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer select-none">
                <span>Tên &amp; chi tiết (đã điền mẫu)</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#94A3B8] transition-transform group-open:rotate-180" />
              </summary>
              <div className="px-3.5 pb-3.5 pt-1 space-y-2.5 border-t border-[#EEF2F6]">
                <div className="space-y-1">
                  <label
                    htmlFor={nameInputId}
                    className="block text-[11px] font-medium text-[#64748B]"
                  >
                    Họ tên
                  </label>
                  <input
                    id={nameInputId}
                    name="customerName"
                    type="text"
                    autoComplete="name"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-[#DCE3EC] bg-white text-sm text-[#0F172A] focus:border-[#0284C7] focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor={noteInputId}
                    className="block text-[11px] font-medium text-[#64748B]"
                  >
                    Ghi chú phạm vi
                  </label>
                  <textarea
                    id={noteInputId}
                    name="note"
                    rows={2}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#DCE3EC] bg-white text-xs text-[#0F172A] focus:border-[#0284C7] focus:outline-none resize-y"
                  />
                </div>
              </div>
            </details>

            <button
              type="submit"
              className="w-full min-h-[50px] px-4 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Zap className="w-4 h-4 text-amber-300 shrink-0" />
              <span>Xác thực OTP Zalo (6 số)</span>
            </button>
          </form>
        ) : step === "otp" ? (
          <form onSubmit={handleVerifyOtpSubmit} className="space-y-4" noValidate>
            <button
              type="button"
              onClick={() => setStep("form")}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#64748B] hover:text-[#0F172A] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Quay lại
            </button>

            <div className="p-3.5 rounded-xl bg-sky-50/70 border border-sky-100 flex items-center justify-between gap-2">
              <div className="text-xs">
                <span className="text-[#64748B] block">Mã OTP Zalo (mẫu)</span>
                <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                  {zaloPhone}
                </span>
              </div>
              <span className="font-mono text-sm font-bold tracking-widest px-2.5 py-1 rounded-lg bg-white border border-sky-200 text-[#0284C7] tabular-nums">
                {simulatedOtp}
              </span>
            </div>

            {/* Smart Identity / Guardian Verification (Transcend-inspired, VN Luật 91) */}
            {(scenarioId === "edtech" ||
              requestType === "delete_data" ||
              requestType === "export_copy") && (
              <label className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80 cursor-pointer">
                <div className="flex items-center gap-2 min-w-0">
                  <input
                    type="checkbox"
                    checked={guardianVerified}
                    onChange={(e) => setGuardianVerified(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#059669] shrink-0"
                  />
                  <span className="text-xs font-medium text-emerald-900 truncate">
                    {scenarioId === "edtech"
                      ? "Xác minh Người giám hộ (VNeID • Trẻ em)"
                      : "Đối khớp CCCD / Chủ tài khoản (Chống giả mạo)"}
                  </span>
                </div>
                <span className="text-[10.5px] font-semibold text-[#059669] shrink-0">
                  {guardianVerified ? "Đã khớp" : "Bật"}
                </span>
              </label>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor={otpInputId}
                className="block text-xs font-medium text-[#475569]"
              >
                Nhập 6 số OTP
              </label>
              <input
                id={otpInputId}
                name="otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                pattern="\d{6}"
                autoFocus
                value={otpCode}
                onChange={(e) => {
                  setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                  if (otpError) setOtpError("");
                }}
                placeholder="••••••"
                className="w-full min-h-[52px] px-4 rounded-xl border border-[#DCE3EC] bg-white text-center font-mono text-xl font-semibold tracking-[0.45em] tabular-nums text-[#0F172A] focus:border-[#0284C7] focus:outline-none"
              />
              {otpError && (
                <p role="alert" className="text-xs text-[#DC2626]">
                  {otpError}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleInstantSimulateOtp}
                className="w-full min-h-[50px] px-4 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
              >
                <Zap className="w-4 h-4 text-amber-300" />
                <span>
                  {isSubmitting
                    ? "Đang gửi..."
                    : `Điền nhanh ${simulatedOtp} & Gửi`}
                </span>
              </button>

              <button
                type="submit"
                disabled={isSubmitting || otpCode.length !== 6}
                className="w-full min-h-[44px] px-4 rounded-xl border border-[#E6EAF0] bg-white hover:bg-[#F8FAFC] text-sm font-medium text-[#334155] disabled:opacity-45 transition-colors cursor-pointer"
              >
                Xác nhận mã đã nhập
              </button>
            </div>
          </form>
        ) : liveReceiptTicket && receiptSla ? (
          <div className="space-y-4" role="status" aria-live="polite">
            {liveReceiptTicket.status === "completed" ? (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5">
                <FileCheck2 className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                <div className="text-xs">
                  <p className="font-semibold text-emerald-900">
                    Đã hoàn tất &amp; Ký Biên Bản
                  </p>
                  <p className="text-emerald-700 mt-0.5">
                    Đã xóa trên {liveReceiptTicket.checklist.length} hệ thống và gửi biên bản qua Zalo.
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-emerald-50/80 border border-emerald-200/80 flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                <div className="text-xs">
                  <p className="font-semibold text-emerald-900">
                    Phản hồi tự động trong 0{liveReceiptTicket.autoReceiptSeconds} giây
                  </p>
                  <p className="text-emerald-700 mt-0.5">
                    Đạt chuẩn 02 ngày làm việc NĐ 356 • Đã chuyển tới DPO Desk.
                  </p>
                </div>
              </div>
            )}

            <div className="rounded-xl border border-[#E6EAF0] bg-[#FAFBFD] divide-y divide-[#EEF2F6]">
              <div className="p-3.5 flex items-center justify-between gap-2">
                <span className="font-mono text-sm font-bold text-[#0F172A] tabular-nums">
                  {liveReceiptTicket.code}
                </span>
                {liveReceiptTicket.status === "completed" ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#059669] text-white text-xs font-medium">
                    Hoàn tất
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white border border-emerald-200 text-[#059669] font-mono text-xs font-semibold tabular-nums">
                    <Clock className="w-3 h-3" />
                    {receiptSla.formattedTimer}
                  </span>
                )}
              </div>

              <dl className="p-3.5 space-y-2 text-xs">
                <div className="flex justify-between gap-3">
                  <dt className="text-[#64748B]">Yêu cầu</dt>
                  <dd className="font-medium text-[#0F172A]">
                    {getRequestTypeMeta(liveReceiptTicket.requestType).shortTitle}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[#64748B]">Zalo</dt>
                  <dd className="font-mono text-[#0F172A] tabular-nums">
                    {liveReceiptTicket.zaloPhone}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[#64748B]">Tiếp nhận</dt>
                  <dd className="font-mono text-[#0F172A] tabular-nums">
                    {formatVietnamFullTimestamp(liveReceiptTicket.createdAt)}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[#64748B]">Hạn 48h làm việc</dt>
                  <dd className="font-mono font-medium text-[#0F172A] tabular-nums">
                    {formatVietnamDateTime(liveReceiptTicket.deadlineAt)}
                  </dd>
                </div>
              </dl>

              {liveReceiptTicket.autoStoppedMarketing && (
                <div className="px-3.5 py-2.5 flex items-center gap-2 bg-white text-xs text-[#334155]">
                  <BellOff className="w-3.5 h-3.5 text-[#059669] shrink-0" />
                  <span>Đã tự động ngắt ZNS &amp; Telesales</span>
                </div>
              )}
            </div>

            <div className="space-y-2">
              {liveReceiptTicket.status === "completed" &&
                liveReceiptTicket.certificate && (
                  <button
                    type="button"
                    onClick={() => onInspectCertificate(liveReceiptTicket)}
                    className="w-full min-h-[46px] px-4 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <FileCheck2 className="w-4 h-4" />
                    <span>Xem Biên Bản Đã Xóa</span>
                  </button>
                )}

              {liveReceiptTicket.requestType === "export_copy" && (
                <button
                  type="button"
                  onClick={() =>
                    downloadPersonalDataPackage(liveReceiptTicket, brand.brandName)
                  }
                  className="w-full min-h-[44px] px-4 rounded-xl border border-[#DCE3EC] bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#0284C7]" />
                  <span>Tải bản sao dữ liệu (.JSON)</span>
                </button>
              )}

              {onSwitchToDeskMobile && liveReceiptTicket.status !== "completed" && (
                <button
                  type="button"
                  onClick={onSwitchToDeskMobile}
                  className="lg:hidden w-full min-h-[46px] px-4 rounded-xl bg-[#0F172A] text-white text-sm font-semibold cursor-pointer"
                >
                  Xem trên DPO Desk →
                </button>
              )}

              <button
                type="button"
                onClick={handleStartNewRequest}
                className="w-full min-h-[42px] px-4 rounded-xl border border-[#E6EAF0] bg-white hover:bg-[#F8FAFC] text-xs font-medium text-[#475569] transition-colors cursor-pointer"
              >
                Gửi yêu cầu mới
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
