"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  QrCode,
  ShieldCheck,
  X,
  Building2,
  SlidersHorizontal,
  CheckCircle2,
  Lock,
} from "lucide-react";

export interface PricingTier {
  id: "starter" | "business" | "enterprise";
  name: string;
  subtitle: string;
  monthlyPrice: number;
  maxSeats: number;
  apiQuotaLabel: string;
  badge?: string;
  features: string[];
}

export const PRICING_TIERS: PricingTier[] = [
  {
    id: "starter",
    name: "Starter",
    subtitle: "Tối đa 15 nhân sự",
    monthlyPrice: 299000,
    maxSeats: 15,
    apiQuotaLabel: "50K API req/tháng",
    features: [
      "Browser Extension + API Gateway",
      "Ẩn danh 9 nhóm PII VN (<1ms)",
      "Audit log 30 ngày",
    ],
  },
  {
    id: "business",
    name: "Business DLP",
    subtitle: "Tối đa 50 nhân sự",
    monthlyPrice: 599000,
    maxSeats: 50,
    apiQuotaLabel: "250K API req/tháng",
    badge: "Phổ biến",
    features: [
      "Policy DLP theo phòng ban",
      "Cảnh báo Telegram DPO (>100 SĐT)",
      "Xuất báo cáo Điều 10 NĐ 356",
    ],
  },
  {
    id: "enterprise",
    name: "Enterprise",
    subtitle: "Tối đa 150 nhân sự",
    monthlyPrice: 999000,
    maxSeats: 150,
    apiQuotaLabel: "1M API req/tháng",
    features: [
      "Node riêng tại TP.HCM & Hà Nội",
      "Audit log 365 ngày · GPO/MDM",
      "Hồ sơ Đánh giá tác động NĐ 356",
    ],
  },
];

interface PricingSectionProps {
  onSelectTierForCheckout: (tier: PricingTier, billingCycle: "monthly" | "annual") => void;
  activeLicenseTier: string | null;
}

export function PricingCalculatorSection({
  onSelectTierForCheckout,
  activeLicenseTier,
}: PricingSectionProps) {
  const [seats, setSeats] = useState<number>(35);
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">("monthly");
  const seatInputId = useId();

  const recommendedTierId: PricingTier["id"] =
    seats <= 15 ? "starter" : seats <= 50 ? "business" : "enterprise";

  const formatVnd = (n: number) => `${n.toLocaleString("vi-VN")}đ`;

  return (
    <section
      id="b2b-pricing"
      className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
    >
      <div className="flex flex-col gap-3 border-b border-[#F1F5F9] pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Building2 className="h-4 w-4 text-emerald-600" />
          <h2 className="text-sm font-semibold text-[#0F172A]">
            Bảng giá B2B · VietQR
          </h2>
          <span className="font-mono text-xs text-[#64748B] tabular-nums">
            (299.000đ – 999.000đ/tháng)
          </span>
          {activeLicenseTier && (
            <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-700">
              ACTIVE: {activeLicenseTier}
            </span>
          )}
        </div>

        {/* Compact Seat Slider + Cycle */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5">
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#64748B]" />
            <label htmlFor={seatInputId} className="sr-only">
              Quy mô nhân sự
            </label>
            <input
              id={seatInputId}
              type="range"
              min={5}
              max={150}
              step={5}
              value={seats}
              onChange={(e) => setSeats(Number(e.target.value))}
              className="w-24 cursor-pointer accent-emerald-600"
            />
            <span className="w-16 text-right font-mono text-xs font-semibold text-emerald-700 tabular-nums">
              {seats} seats
            </span>
          </div>

          <div className="flex items-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setBillingCycle("monthly")}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                billingCycle === "monthly"
                  ? "bg-white text-[#0F172A] shadow-xs"
                  : "text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              Tháng
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle("annual")}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                billingCycle === "annual"
                  ? "bg-emerald-50 text-emerald-800 shadow-xs"
                  : "text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              <span>Năm</span>
              <span className="font-mono text-[10px] font-semibold text-emerald-600">-15%</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3 Clean Pricing Cards */}
      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
        {PRICING_TIERS.map((tier) => {
          const isRecommended = tier.id === recommendedTierId;
          const displayMonthly =
            billingCycle === "annual"
              ? Math.round((tier.monthlyPrice * 0.85) / 1000) * 1000
              : tier.monthlyPrice;

          return (
            <div
              key={tier.id}
              className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${
                isRecommended
                  ? "border-emerald-300 bg-emerald-50/30 ring-1 ring-emerald-200/70"
                  : "border-[#E2E8F0] bg-[#F8FAFC]/50"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#0F172A]">{tier.name}</h3>
                  {isRecommended ? (
                    <span className="rounded bg-emerald-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-800">
                      Đề xuất
                    </span>
                  ) : tier.badge ? (
                    <span className="rounded bg-sky-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-sky-800">
                      {tier.badge}
                    </span>
                  ) : null}
                </div>
                <p className="mt-0.5 font-mono text-[11px] text-[#64748B]">
                  {tier.subtitle} · {tier.apiQuotaLabel}
                </p>

                <div className="mt-3 flex items-baseline gap-1 border-b border-[#E2E8F0] pb-3">
                  <span className="font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
                    {formatVnd(displayMonthly)}
                  </span>
                  <span className="text-xs text-[#64748B]">/ tháng</span>
                </div>

                <ul className="mt-3 space-y-1.5 text-xs text-[#334155]">
                  {tier.features.map((feat) => (
                    <li key={feat} className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => onSelectTierForCheckout(tier, billingCycle)}
                className={`mt-4 flex w-full items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  isRecommended
                    ? "border-[#0F172A] bg-[#0F172A] text-white hover:bg-[#1E293B]"
                    : "border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F1F5F9]"
                }`}
              >
                <QrCode className="h-3.5 w-3.5" />
                <span>VietQR · {tier.name}</span>
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ============================================================================
   NATIVE <dialog> VIETQR CHECKOUT MODAL (Light Theme + Modern Web Guidance)
   ============================================================================ */

interface VietQrModalProps {
  open: boolean;
  tier: PricingTier;
  billingCycle: "monthly" | "annual";
  onClose: () => void;
  onPaymentConfirmed: (tierName: string) => void;
}

function DeterministicQrFallback({ seed }: { seed: string }) {
  const size = 21;
  const cells = useMemo(() => {
    let hash = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      hash ^= seed.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const grid: boolean[][] = [];
    for (let r = 0; r < size; r++) {
      const row: boolean[] = [];
      for (let c = 0; c < size; c++) {
        const isFinder =
          (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);
        if (isFinder) {
          const lr = r < 7 ? r : r - (size - 7);
          const lc = c < 7 ? c : c - (size - 7);
          const on =
            lr === 0 ||
            lr === 6 ||
            lc === 0 ||
            lc === 6 ||
            (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4);
          row.push(on);
        } else {
          hash = Math.imul(hash ^ (r * 31 + c * 17), 16777619);
          row.push((hash & 1) === 0);
        }
      }
      grid.push(row);
    }
    return grid;
  }, [seed]);

  return (
    <svg
      viewBox={`0 0 ${size + 2} ${size + 2}`}
      className="h-44 w-44 rounded-lg border border-[#E2E8F0] bg-white p-2"
      aria-label="Mã VietQR thanh toán"
    >
      <rect width={size + 2} height={size + 2} fill="#FFFFFF" />
      {cells.map((row, r) =>
        row.map((on, c) =>
          on ? (
            <rect key={`${r}-${c}`} x={c + 1} y={r + 1} width={1} height={1} fill="#0F172A" />
          ) : null
        )
      )}
    </svg>
  );
}

export function VietQrCheckoutDialog({
  open,
  tier,
  billingCycle,
  onClose,
  onPaymentConfirmed,
}: VietQrModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [qrImgFailed, setQrImgFailed] = useState<boolean>(false);
  const [paidSuccess, setPaidSuccess] = useState<boolean>(false);

  const totalAmount = useMemo(() => {
    if (billingCycle === "annual") {
      return Math.round((tier.monthlyPrice * 12 * 0.85) / 1000) * 1000;
    }
    return tier.monthlyPrice;
  }, [tier.monthlyPrice, billingCycle]);

  const transferMemo = useMemo(
    () => `PIISHIELD ${tier.id.toUpperCase()} ${billingCycle === "annual" ? "12M" : "1M"}`,
    [tier.id, billingCycle]
  );

  const vietQrUrl = useMemo(() => {
    const params = new URLSearchParams({
      amount: String(totalAmount),
      addInfo: transferMemo,
      accountName: "CONG TY CP PII SHIELD VN",
    });
    return `https://img.vietqr.io/image/MB-0988888356-compact2.png?${params.toString()}`;
  }, [totalAmount, transferMemo]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      setQrImgFailed(false);
      setPaidSuccess(false);
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = "";
      onClose();
    };
    dialog.addEventListener("close", handleClose);

    if (typeof HTMLDialogElement !== "undefined" && !("closedBy" in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      const isOutside = (e: PointerEvent) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      const onDown = (e: PointerEvent) => {
        pressedOutside = isOutside(e);
      };
      const onUp = (e: PointerEvent) => {
        if (pressedOutside && isOutside(e)) {
          dialog.close();
        }
      };
      dialog.addEventListener("pointerdown", onDown);
      dialog.addEventListener("pointerup", onUp);
      return () => {
        dialog.removeEventListener("close", handleClose);
        dialog.removeEventListener("pointerdown", onDown);
        dialog.removeEventListener("pointerup", onUp);
      };
    }

    return () => {
      dialog.removeEventListener("close", handleClose);
    };
  }, [onClose]);

  const copyText = async (field: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSimulatePaid = () => {
    setPaidSuccess(true);
    onPaymentConfirmed(tier.name);
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: "any" } as Record<string, string>)}
      className="w-full"
    >
      <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <QrCode className="h-4 w-4 text-emerald-600" />
            <h1 id={titleId} className="text-sm font-semibold text-[#0F172A]">
              VietQR · {tier.name}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Đóng"
            className="rounded-md p-1 text-[#64748B] hover:bg-[#E2E8F0]/60 hover:text-[#0F172A] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5">
          {paidSuccess ? (
            <div className="flex flex-col items-center py-5 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h2 className="mt-3 text-base font-semibold text-[#0F172A]">
                Đã kích hoạt {tier.name}
              </h2>
              <p className="mt-1 text-xs text-[#64748B]">
                API Gateway VN-Edge &amp; gói cài Extension đã sẵn sàng.
              </p>
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                className="mt-4 rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E293B] cursor-pointer"
              >
                Đóng
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-12">
              <div className="flex flex-col items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:col-span-5">
                {qrImgFailed ? (
                  <DeterministicQrFallback seed={`${totalAmount}-${transferMemo}`} />
                ) : (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={vietQrUrl}
                    alt={`Mã VietQR ${totalAmount.toLocaleString("vi-VN")}đ`}
                    onError={() => setQrImgFailed(true)}
                    className="h-48 w-48 rounded-lg bg-white object-contain p-1"
                  />
                )}
                <span className="mt-2 font-mono text-[10px] text-[#64748B]">
                  Quét bằng app ngân hàng VN
                </span>
              </div>

              <div className="flex flex-col justify-between gap-3 sm:col-span-7">
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
                    <span className="text-[#64748B]">Ngân hàng</span>
                    <span className="font-semibold text-[#0F172A]">MB Bank</span>
                  </div>

                  <div className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
                    <span className="text-[#64748B]">STK</span>
                    <button
                      type="button"
                      onClick={() => copyText("acc", "0988888356")}
                      className="flex items-center gap-1.5 font-mono font-semibold text-emerald-700 hover:text-emerald-900 cursor-pointer"
                    >
                      <span>0988888356</span>
                      {copiedField === "acc" ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-[#94A3B8]" />
                      )}
                    </button>
                  </div>

                  <div className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
                    <span className="text-[#64748B]">Chủ TK</span>
                    <span className="font-mono font-medium text-[#0F172A]">
                      CONG TY CP PII SHIELD VN
                    </span>
                  </div>

                  <div className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
                    <span className="text-[#64748B]">
                      {billingCycle === "annual" ? "12 tháng (-15%)" : "1 tháng"}
                    </span>
                    <span className="font-mono text-sm font-bold text-emerald-700 tabular-nums">
                      {totalAmount.toLocaleString("vi-VN")}đ
                    </span>
                  </div>

                  <div className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
                    <span className="text-[#64748B]">Nội dung</span>
                    <button
                      type="button"
                      onClick={() => copyText("memo", transferMemo)}
                      className="flex items-center gap-1.5 font-mono font-semibold text-sky-700 hover:text-sky-900 cursor-pointer"
                    >
                      <span>{transferMemo}</span>
                      {copiedField === "memo" ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-[#94A3B8]" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5 pt-1">
                  <button
                    type="button"
                    onClick={handleSimulatePaid}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span>Mô phỏng đã chuyển khoản</span>
                  </button>
                  <p className="flex items-center justify-center gap-1 font-mono text-[10px] text-[#94A3B8]">
                    <Lock className="h-3 w-3" />
                    Kích hoạt tự động · Có hóa đơn VAT
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}
