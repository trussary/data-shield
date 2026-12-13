"use client";

import React, { useMemo, useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PricingTierId } from "@/lib/types";
import { CheckCircle2, Copy, CreditCard, Loader2, ShieldCheck } from "lucide-react";

interface PaywallModalProps {
  open: boolean;
  onClose: () => void;
  selectedTier: PricingTierId;
  onSelectTier: (tier: PricingTierId) => void;
  companyTaxCode: string;
  onPaymentConfirmed: (tier: PricingTierId) => void;
}

const TIER_INFO: Record<
  PricingTierId,
  { name: string; amountText: string; amountNum: number; desc: string }
> = {
  self_serve: {
    name: "Gói Tự Phục Vụ (A05 Pack)",
    amountText: "1.990.000đ",
    amountNum: 1990000,
    desc: "Trọn bộ 4 biểu mẫu .DOCX & PDF A4 chuẩn NĐ 356 + Sơ đồ luồng dữ liệu TIA.",
  },
  expert_review: {
    name: "Gói Thẩm Định Luật Sư / DPO (24h)",
    amountText: "4.990.000đ",
    amountNum: 4990000,
    desc: "Trọn bộ hồ sơ + Luật sư/DPO rà soát redline & ký nháy xác nhận trong 24 giờ.",
  },
  vdpo_monthly: {
    name: "DPO Thuê Ngoài (vDPO Hàng Tháng)",
    amountText: "2.500.000đ/tháng",
    amountNum: 2500000,
    desc: "Ủy quyền DPO hợp pháp theo Điều 13 NĐ 356, đại diện làm việc với Cục A05.",
  },
};

/** Deterministic crisp SVG QR matrix seeded from transfer reference */
function VietQrSvg({ seed }: { seed: string }) {
  const cells = useMemo(() => {
    const size = 21;
    let hash = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      hash ^= seed.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }

    const matrix: boolean[][] = Array.from({ length: size }, () =>
      Array.from({ length: size }, () => false)
    );

    const drawFinder = (ox: number, oy: number) => {
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 7; c++) {
          const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
          const isInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          matrix[oy + r][ox + c] = isBorder || isInner;
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(size - 7, 0);
    drawFinder(0, size - 7);

    let state = hash >>> 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const inTopLeft = r < 8 && c < 8;
        const inTopRight = r < 8 && c >= size - 8;
        const inBottomLeft = r >= size - 8 && c < 8;
        if (inTopLeft || inTopRight || inBottomLeft) continue;
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        matrix[r][c] = (state & 3) === 0 || (state & 7) === 1;
      }
    }

    const rects: { x: number; y: number }[] = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (matrix[r][c]) rects.push({ x: c, y: r });
      }
    }
    return rects;
  }, [seed]);

  return (
    <svg
      viewBox="0 0 25 25"
      className="h-44 w-44 rounded border border-[#E2E8F0] bg-white p-1"
      role="img"
      aria-label="Mã thanh toán VietQR"
    >
      <rect width="25" height="25" fill="#FFFFFF" />
      <g transform="translate(2, 2)">
        {cells.map((cell, idx) => (
          <rect
            key={idx}
            x={cell.x}
            y={cell.y}
            width="0.96"
            height="0.96"
            fill="#0F172A"
            rx="0.1"
          />
        ))}
      </g>
    </svg>
  );
}

export function PaywallModal({
  open,
  onClose,
  selectedTier,
  onSelectTier,
  companyTaxCode,
  onPaymentConfirmed,
}: PaywallModalProps) {
  const [verifying, setVerifying] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [copiedMemo, setCopiedMemo] = useState(false);

  const tier = TIER_INFO[selectedTier];
  const cleanTax = (companyTaxCode || "0318456291").replace(/[^0-9A-Za-z]/g, "").slice(0, 13);
  const memo = `DATASHIELD ${cleanTax} ${selectedTier === "self_serve" ? "G1" : selectedTier === "expert_review" ? "G2" : "VDPO"}`;

  const handleSimulateSePay = () => {
    setVerifying(true);
    setTimeout(() => {
      setVerifying(false);
      setConfirmed(true);
      setTimeout(() => {
        onPaymentConfirmed(selectedTier);
        setConfirmed(false);
      }, 900);
    }, 950);
  };

  const handleCopyMemo = async () => {
    try {
      await navigator.clipboard.writeText(memo);
      setCopiedMemo(true);
      setTimeout(() => setCopiedMemo(false), 1800);
    } catch {
      // Clipboard not available
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Thanh toán VietQR · Kích hoạt Hồ sơ A05 Tức thì"
      subtitle="Xác nhận giao dịch tự động 24/7 qua cổng SePay Webhook · Xuất hóa đơn VAT đầy đủ"
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4">
        {/* Tier Switcher */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {(["self_serve", "expert_review", "vdpo_monthly"] as PricingTierId[]).map((id) => {
            const info = TIER_INFO[id];
            const active = selectedTier === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTier(id)}
                className={`rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                  active
                    ? "border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8] ring-1 ring-[#2563EB]"
                    : "border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-semibold">
                    {id === "self_serve"
                      ? "Tự phục vụ"
                      : id === "expert_review"
                      ? "Thẩm định LS"
                      : "vDPO Tháng"}
                  </span>
                  {id === "expert_review" && (
                    <span className="rounded bg-[#047857] px-1.5 py-0.5 text-[9px] font-bold text-white">
                      BEST
                    </span>
                  )}
                </div>
                <div className="mt-1 text-sm font-bold tabular-nums">{info.amountText}</div>
              </button>
            );
          })}
        </div>

        {/* VietQR + Bank Info Card */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
          <div className="sm:col-span-5 flex flex-col items-center justify-center rounded-md border border-[#E2E8F0] bg-white p-3">
            <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold text-[#0369A1]">
              <CreditCard className="h-3.5 w-3.5" />
              <span>VietQR · NAPAS 247</span>
            </div>
            <VietQrSvg seed={`${memo}-${tier.amountNum}`} />
            <div className="mt-2 text-[11px] font-semibold text-[#0F172A] tabular-nums">
              {tier.amountText}
            </div>
          </div>

          <div className="sm:col-span-7 flex flex-col justify-between space-y-3 text-xs">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#0F172A]">{tier.name}</span>
                <Badge tone="emerald">VAT Included</Badge>
              </div>
              <p className="text-[#475569]">{tier.desc}</p>

              <div className="rounded-md border border-[#E2E8F0] bg-white p-3 space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Ngân hàng</span>
                  <span className="font-semibold text-[#0F172A]">Techcombank (TCB)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Số tài khoản</span>
                  <span className="font-semibold text-[#0F172A] tabular-nums">1903 8868 9120 25</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Chủ tài khoản</span>
                  <span className="font-semibold text-[#0F172A]">CTCP DATASHIELD VN</span>
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-[#F1F5F9]">
                  <span className="text-[#64748B]">Nội dung CK</span>
                  <button
                    type="button"
                    onClick={handleCopyMemo}
                    className="inline-flex items-center gap-1 rounded bg-[#F1F5F9] px-2 py-0.5 font-mono text-[11px] font-bold text-[#0F172A] hover:bg-[#E2E8F0] cursor-pointer"
                  >
                    <span>{memo}</span>
                    <Copy className="h-3 w-3" />
                  </button>
                </div>
                {copiedMemo && (
                  <div className="text-right text-[10px] font-medium text-[#047857]">
                    Đã sao chép nội dung chuyển khoản
                  </div>
                )}
              </div>
            </div>

            {/* Simulated SePay Webhook Button */}
            <div className="pt-1">
              {confirmed ? (
                <div className="flex items-center justify-center gap-2 rounded-md border border-[#A7F3D0] bg-[#ECFDF5] py-2.5 text-xs font-semibold text-[#047857]">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>SePay Webhook: Đã nhận {tier.amountText} · Đang mở khóa...</span>
                </div>
              ) : (
                <Button
                  variant="emerald"
                  size="lg"
                  className="w-full"
                  disabled={verifying}
                  onClick={handleSimulateSePay}
                >
                  {verifying ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Đang xác thực SePay Webhook...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-4 w-4" />
                      <span>Mô phỏng SePay — Xác nhận Thanh toán ({tier.amountText})</span>
                    </>
                  )}
                </Button>
              )}
              <p className="mt-1.5 text-center text-[10.5px] text-[#64748B]">
                Chế độ trình diễn (Pitch Demo): Bấm nút trên để mô phỏng xác nhận chuyển khoản VietQR tức thì.
              </p>
            </div>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
