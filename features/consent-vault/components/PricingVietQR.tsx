"use client";

import { useMemo, useState } from "react";
import {
  Building2,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  QrCode,
  ShieldCheck,
  Terminal,
  Zap,
} from "lucide-react";
import { buildDeterministicQrMatrix } from "@/features/consent-vault/lib/crypto";
import { PRICING_TIERS } from "@/features/consent-vault/lib/scenarios";
import type { ActiveSubscription, PricingTier } from "@/features/consent-vault/lib/types";
import { NativeDialog } from "./NativeDialog";

interface PricingVietQRProps {
  activeSubscription: ActiveSubscription | null;
  onSubscriptionActivated: (sub: ActiveSubscription) => void;
}

function formatVnd(amount: number): string {
  return `${new Intl.NumberFormat("vi-VN").format(amount)}đ`;
}

export function PricingVietQR({
  activeSubscription,
  onSubscriptionActivated,
}: PricingVietQRProps) {
  const [mau, setMau] = useState(45_000);
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">(
    "monthly"
  );
  const [checkoutTier, setCheckoutTier] = useState<PricingTier | null>(null);
  const [orderRef, setOrderRef] = useState("CVVN26128492");
  const [taxCode, setTaxCode] = useState("0318492012");
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [isSimulatingWebhook, setIsSimulatingWebhook] = useState(false);
  const [webhookResult, setWebhookResult] = useState<{
    apiKey: string;
    webhookSignature: string;
    webhookPayload: Record<string, unknown>;
  } | null>(null);

  const recommendedTierId = useMemo(() => {
    if (mau <= 10_000) return "starter";
    if (mau <= 100_000) return "growth";
    return "enterprise";
  }, [mau]);

  const computeAmount = (tier: PricingTier) => {
    if (billingCycle === "monthly") return tier.monthlyVnd;
    return Math.round(tier.monthlyVnd * 12 * 0.8);
  };

  const recommendedTier =
    PRICING_TIERS.find((t) => t.id === recommendedTierId) ?? PRICING_TIERS[1];
  const effectiveMonthlyForRecommended =
    billingCycle === "monthly"
      ? recommendedTier.monthlyVnd
      : Math.round(recommendedTier.monthlyVnd * 0.8);
  const costPerUserVnd = (effectiveMonthlyForRecommended / mau).toFixed(1);

  const openCheckout = (tier: PricingTier) => {
    const suffix = Math.floor(1000 + Math.random() * 9000);
    setOrderRef(`CVVN${tier.id.slice(0, 3).toUpperCase()}${suffix}`);
    setWebhookResult(null);
    setCheckoutTier(tier);
  };

  const qrMatrix = useMemo(() => {
    if (!checkoutTier) return [];
    const amount = computeAmount(checkoutTier);
    const napasPayload = `00020101021238570010A00000072701270006970422011303184920128880208QRIBFTTA530370454${amount}5802VN62${orderRef}`;
    return buildDeterministicQrMatrix(napasPayload);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkoutTier, billingCycle, orderRef]);

  const handleCopy = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      setTimeout(() => setCopiedField(null), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleSimulateWebhook = async () => {
    if (!checkoutTier) return;
    setIsSimulatingWebhook(true);
    const amountVnd = computeAmount(checkoutTier);

    try {
      const res = await fetch("/api/checkout/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planId: checkoutTier.id,
          planName: checkoutTier.name,
          billingCycle,
          amountVnd,
          orderRef,
          companyTaxCode: taxCode,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        apiKey: string;
        webhookSignature: string;
        activatedAtIso: string;
        webhookPayload: Record<string, unknown>;
      };

      if (res.ok && data.ok) {
        setWebhookResult({
          apiKey: data.apiKey,
          webhookSignature: data.webhookSignature,
          webhookPayload: data.webhookPayload,
        });
        onSubscriptionActivated({
          planId: checkoutTier.id,
          planName: checkoutTier.name,
          billingCycle,
          amountVnd,
          orderRef,
          apiKey: data.apiKey,
          webhookSignature: data.webhookSignature,
          activatedAtIso: data.activatedAtIso,
        });
      }
    } finally {
      setIsSimulatingWebhook(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Active Subscription Banner if already upgraded */}
      {activeSubscription ? (
        <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#047857]" />
              <div>
                <p className="text-xs font-bold text-[#065F46]">
                  Đã kích hoạt gói {activeSubscription.planName} (
                  {activeSubscription.billingCycle === "annual"
                    ? "Thanh toán năm -20%"
                    : "Thanh toán tháng"}
                  ) qua VietQR NAPAS 247
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-[#047857]">
                  Mã đơn: {activeSubscription.orderRef} · Số tiền:{" "}
                  {formatVnd(activeSubscription.amountVnd)} · Production Key:{" "}
                  <strong>{activeSubscription.apiKey}</strong>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleCopy("active-key", activeSubscription.apiKey)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#A7F3D0] bg-white px-3 py-1.5 font-mono text-[11px] font-semibold text-[#047857] hover:bg-[#F0FDF4]"
            >
              {copiedField === "active-key" ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Đã chép API Key
                </>
              ) : (
                <>
                  <KeyRound className="h-3.5 w-3.5" />
                  Chép API Key
                </>
              )}
            </button>
          </div>
        </div>
      ) : null}

      {/* Interactive MAU Estimator */}
      <section className="rounded-xl border border-[#E4E4E7] bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
              MAU PRICING SIMULATOR · TỐI ƯU CHI PHÍ TUÂN THỦ NĐ 356
            </p>
            <h2 className="mt-1 text-base font-bold tracking-tight text-[#0A0A0B]">
              Ước tính chi phí theo lượng Người dùng hoạt động hàng tháng (MAU)
            </h2>
          </div>

          {/* Billing Cycle Switch */}
          <div className="inline-flex items-center rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-1">
            <button
              type="button"
              onClick={() => setBillingCycle("monthly")}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                billingCycle === "monthly"
                  ? "bg-[#0A0A0B] text-white"
                  : "text-[#52525B] hover:text-[#0A0A0B]"
              }`}
            >
              Theo tháng
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle("annual")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                billingCycle === "annual"
                  ? "bg-[#0A0A0B] text-white"
                  : "text-[#52525B] hover:text-[#0A0A0B]"
              }`}
            >
              Theo năm
              <span className="rounded bg-[#10B981] px-1.5 py-0.5 font-mono text-[10px] text-[#0A0A0B]">
                -20%
              </span>
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <div className="flex items-baseline justify-between">
              <label
                htmlFor="mau-range-slider"
                className="text-xs font-medium text-[#52525B]"
              >
                Quy mô truy cập Web + Zalo Mini App hàng tháng
              </label>
              <span className="font-mono text-xl font-bold text-[#0A0A0B] tabular-nums">
                {new Intl.NumberFormat("vi-VN").format(mau)} MAU
              </span>
            </div>
            <input
              id="mau-range-slider"
              type="range"
              min={5000}
              max={250000}
              step={5000}
              value={mau}
              onChange={(e) => setMau(Number(e.target.value))}
              className="mt-3 h-2 w-full cursor-pointer appearance-none rounded-lg bg-[#E4E4E7] accent-[#0A0A0B]"
            />
            <div className="mt-1.5 flex justify-between font-mono text-[10px] text-[#71717A] tabular-nums">
              <span>5.000 MAU</span>
              <span>10.000 (Starter)</span>
              <span>100.000 (Growth)</span>
              <span>250.000+ (Enterprise)</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:col-span-5">
            <div className="rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                Gói đề xuất
              </p>
              <p className="mt-1 text-sm font-bold text-[#0A0A0B]">
                {recommendedTier.name}
              </p>
              <p className="mt-0.5 font-mono text-xs font-semibold text-[#047857] tabular-nums">
                {formatVnd(effectiveMonthlyForRecommended)}/tháng
              </p>
            </div>
            <div className="rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                Chi phí / 1 Biên lai SHA-256
              </p>
              <p className="mt-1 font-mono text-sm font-bold text-[#0A0A0B] tabular-nums">
                ~{costPerUserVnd}đ
              </p>
              <p className="mt-0.5 text-[10px] text-[#71717A]">
                Đã gồm lưu trữ &amp; xuất A05
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3-Tier B2B Pricing Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {PRICING_TIERS.map((tier) => {
          const isMatched = tier.id === recommendedTierId;
          const isActivePlan = activeSubscription?.planId === tier.id;
          const displayMonthly =
            billingCycle === "monthly"
              ? tier.monthlyVnd
              : Math.round(tier.monthlyVnd * 0.8);
          const totalInvoice = computeAmount(tier);

          return (
            <div
              key={tier.id}
              className={`flex flex-col justify-between rounded-xl border p-5 transition-all ${
                isMatched
                  ? "border-[#0A0A0B] bg-white ring-1 ring-[#0A0A0B] shadow-sm"
                  : "border-[#E4E4E7] bg-white"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-[#0A0A0B]">
                    {tier.name}
                  </h3>
                  {isActivePlan ? (
                    <span className="rounded bg-[#ECFDF5] px-2 py-0.5 font-mono text-[10px] font-bold text-[#047857] border border-[#A7F3D0]">
                      ĐANG SỬ DỤNG
                    </span>
                  ) : isMatched ? (
                    <span className="rounded bg-[#0A0A0B] px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                      PHÙ HỢP {new Intl.NumberFormat("vi-VN").format(mau)} MAU
                    </span>
                  ) : tier.recommended ? (
                    <span className="rounded border border-[#E4E4E7] bg-[#FAFAFA] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#52525B]">
                      PHỔ BIẾN NHẤT
                    </span>
                  ) : null}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#71717A]">
                  {tier.tagline}
                </p>

                <div className="mt-4 border-y border-[#E4E4E7] py-4">
                  <div className="flex items-baseline gap-1">
                    <span className="font-mono text-2xl font-bold tracking-tight text-[#0A0A0B] tabular-nums">
                      {formatVnd(displayMonthly)}
                    </span>
                    <span className="text-xs text-[#71717A]">/ tháng</span>
                  </div>
                  <p className="mt-1 font-mono text-[11px] text-[#52525B]">
                    {tier.mauLabel} · Lưu sổ cái {tier.retentionYears} năm
                  </p>
                  {billingCycle === "annual" ? (
                    <p className="mt-1 font-mono text-[10px] text-[#047857]">
                      Thanh toán năm: {formatVnd(totalInvoice)} (xuất hóa đơn
                      VAT)
                    </p>
                  ) : null}
                </div>

                <ul className="mt-4 space-y-2.5 text-xs text-[#3F3F46]">
                  {tier.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#10B981]" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => openCheckout(tier)}
                className={`mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0B] ${
                  isMatched
                    ? "bg-[#0A0A0B] text-white hover:bg-[#27272A]"
                    : "border border-[#E4E4E7] bg-white text-[#0A0A0B] hover:bg-[#F4F4F5]"
                }`}
              >
                <QrCode className="h-4 w-4" />
                Thanh toán VietQR B2B ({formatVnd(totalInvoice)})
              </button>
            </div>
          );
        })}
      </div>

      {/* Dynamic VietQR B2B Checkout Modal (<dialog>) */}
      <NativeDialog
        open={Boolean(checkoutTier)}
        onClose={() => setCheckoutTier(null)}
        titleId="vietqr-checkout-title"
        title={
          checkoutTier
            ? `Thanh toán VietQR B2B — Gói ${checkoutTier.name}`
            : "Thanh toán VietQR B2B"
        }
        subtitle="Chuyển khoản nhanh NAPAS 247 · Tự động kích hoạt API Key qua Webhook trong 3 giây"
        maxWidthClass="max-w-3xl"
      >
        {checkoutTier ? (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
              {/* Left: Dynamic Deterministic VietQR SVG */}
              <div className="flex flex-col items-center justify-center rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-4 md:col-span-5">
                <div className="mb-2 flex items-center gap-1.5 font-mono text-[11px] font-bold tracking-wider text-[#0A0A0B]">
                  <span>VIETQR</span>
                  <span className="text-[#D4D4D8]">|</span>
                  <span className="text-[#047857]">NAPAS 247</span>
                </div>

                <div className="rounded-xl border border-[#E4E4E7] bg-white p-3 shadow-xs">
                  <svg
                    viewBox="0 0 25 25"
                    className="h-44 w-44"
                    role="img"
                    aria-label={`Mã VietQR thanh toán đơn ${orderRef}`}
                  >
                    <rect width="25" height="25" fill="#FFFFFF" />
                    {qrMatrix.map((row, rIdx) =>
                      row.map((cell, cIdx) =>
                        cell ? (
                          <rect
                            key={`${rIdx}-${cIdx}`}
                            x={cIdx}
                            y={rIdx}
                            width={1}
                            height={1}
                            fill="#0A0A0B"
                          />
                        ) : null
                      )
                    )}
                  </svg>
                </div>

                <p className="mt-2.5 font-mono text-xs font-bold text-[#0A0A0B] tabular-nums">
                  {formatVnd(computeAmount(checkoutTier))}
                </p>
                <p className="mt-0.5 text-center text-[11px] text-[#71717A]">
                  Quét bằng ứng dụng Ngân hàng VN hoặc MoMo / ZaloPay
                </p>
              </div>

              {/* Right: Transfer Details & VAT Tax Code */}
              <div className="flex flex-col justify-between space-y-3 md:col-span-7">
                <div className="space-y-2.5 rounded-xl border border-[#E4E4E7] bg-white p-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#71717A]">Ngân hàng thụ hưởng</span>
                    <span className="font-semibold text-[#0A0A0B]">
                      MB Bank (Quân Đội)
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#71717A]">Chủ tài khoản</span>
                    <span className="font-semibold text-[#0A0A0B]">
                      CÔNG TY CP CONSENTVAULT VIỆT NAM
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#71717A]">Số tài khoản</span>
                    <button
                      type="button"
                      onClick={() => handleCopy("stk", "0318492012888")}
                      className="inline-flex items-center gap-1.5 font-mono font-bold text-[#0A0A0B] hover:underline"
                    >
                      0318492012888
                      {copiedField === "stk" ? (
                        <Check className="h-3.5 w-3.5 text-[#10B981]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-[#71717A]" />
                      )}
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#71717A]">Nội dung chuyển khoản</span>
                    <button
                      type="button"
                      onClick={() => handleCopy("memo", orderRef)}
                      className="inline-flex items-center gap-1.5 rounded bg-[#FAFAFA] px-2 py-0.5 font-mono font-bold text-[#0A0A0B] border border-[#E4E4E7]"
                    >
                      {orderRef}
                      {copiedField === "memo" ? (
                        <Check className="h-3.5 w-3.5 text-[#10B981]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-[#71717A]" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="vat-tax-code"
                    className="mb-1 flex items-center gap-1.5 text-xs font-medium text-[#3F3F46]"
                  >
                    <Building2 className="h-3.5 w-3.5 text-[#71717A]" />
                    Mã số thuế (Xuất hóa đơn điện tử VAT tự động)
                  </label>
                  <input
                    id="vat-tax-code"
                    type="text"
                    value={taxCode}
                    onChange={(e) => setTaxCode(e.target.value)}
                    className="w-full rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 font-mono text-xs text-[#0A0A0B] focus:border-[#0A0A0B] focus:outline-none"
                  />
                </div>

                <button
                  type="button"
                  disabled={isSimulatingWebhook}
                  onClick={handleSimulateWebhook}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0A0A0B] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#27272A] disabled:opacity-60"
                >
                  <Zap className="h-4 w-4 text-[#10B981]" />
                  {isSimulatingWebhook
                    ? "Đang nhận Webhook từ NAPAS 247..."
                    : "Mô phỏng Webhook Thanh Toán Thành Công"}
                </button>
              </div>
            </div>

            {/* Live Webhook Verification Console Output */}
            {webhookResult ? (
              <div className="overflow-hidden rounded-xl border border-[#10B981]/40 bg-[#0A0A0B] text-white">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#27272A] px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-[#10B981]" />
                    <span className="font-mono text-xs font-semibold text-[#6EE7B7]">
                      200 OK · payment.vietqr.succeeded (HMAC-SHA256 Verified)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy("modal-key", webhookResult.apiKey)}
                    className="inline-flex items-center gap-1 rounded border border-[#27272A] bg-[#18181B] px-2.5 py-1 font-mono text-[10px] text-[#E4E4E7] hover:bg-[#27272A]"
                  >
                    {copiedField === "modal-key" ? (
                      <>
                        <Check className="h-3 w-3 text-[#10B981]" />
                        Đã chép API Key
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        Chép Production Key
                      </>
                    )}
                  </button>
                </div>
                <div className="p-4 font-mono text-[11px] leading-relaxed">
                  <p className="mb-2 text-[#A1A1AA]">
                    <Terminal className="mr-1.5 inline h-3.5 w-3.5 text-[#10B981]" />
                    X-ConsentVault-Signature:{" "}
                    <span className="text-[#E4E4E7]">
                      {webhookResult.webhookSignature.slice(0, 36)}…
                    </span>
                  </p>
                  <p className="mb-2 text-[#6EE7B7]">
                    Provisioned SDK Key: {webhookResult.apiKey}
                  </p>
                  <pre className="overflow-x-auto rounded bg-[#141416] p-3 text-[10px] text-[#D4D4D8]">
                    {JSON.stringify(webhookResult.webhookPayload, null, 2)}
                  </pre>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </NativeDialog>
    </div>
  );
}
