"use client";

import React, { useId, useMemo, useState } from "react";
import {
  Building2,
  Check,
  CheckCircle2,
  Copy,
  QrCode,
  ShieldCheck,
  X,
} from "lucide-react";
import { useDsarStore } from "@/features/dsar/lib/dsar-store";
import { NativeDialog } from "./NativeDialog";

export type PricingTierId = "saas" | "dpo_outsourced";

export interface PricingTier {
  id: PricingTierId;
  name: string;
  monthlyPrice: number;
  priceLabel: string;
  subtitle: string;
  recommended?: boolean;
  features: string[];
}

export const PRICING_TIERS: Record<PricingTierId, PricingTier> = {
  saas: {
    id: "saas",
    name: "SaaS DSAR 48h Portal",
    monthlyPrice: 399_000,
    priceLabel: "399.000đ",
    subtitle: "Tự động hóa cổng quyền dữ liệu & SLA 48 giờ.",
    features: [
      "Cổng White-label (privacy.tencongty.vn)",
      "Xác thực OTP Zalo & phản hồi tự động 03s",
      "Đếm ngược SLA 48h làm việc (tự trừ T7/CN)",
      "Checklist xóa đa hệ thống & Biên bản lưu A05",
    ],
  },
  dpo_outsourced: {
    id: "dpo_outsourced",
    name: "SaaS + Thuê Ngoài DPO Đứng Tên",
    monthlyPrice: 2_990_000,
    priceLabel: "2.990.000đ",
    subtitle: "Trọn gói phần mềm + Chuyên gia DPO đứng tên Cục A05.",
    recommended: true,
    features: [
      "Toàn bộ tính năng SaaS DSAR 48h không giới hạn chi nhánh",
      "Bổ nhiệm DPO đạt chuẩn NĐ 356 (ĐH + ≥ 02 năm kinh nghiệm)",
      "DPO trực tiếp duyệt ticket nhạy cảm & ký Biên Bản",
      "Rà soát hồ sơ DPIA & hỗ trợ giải trình thanh tra A05",
    ],
  },
};

interface VietQrModalProps {
  tierId: PricingTierId | null;
  onClose: () => void;
}

function buildBrandCode(name: string): string {
  const clean = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 10);
  return clean || "ENTERPRISE";
}

function formatVnd(amount: number): string {
  return `${amount.toLocaleString("vi-VN")}đ`;
}

/** Deterministic, crisp 21x21 QR SVG matrix (no external network dependency) */
function DeterministicQrSvg({ seed }: { seed: string }) {
  const cells = useMemo(() => {
    const size = 21;
    const grid: boolean[][] = Array.from({ length: size }, () =>
      Array<boolean>(size).fill(false)
    );

    const drawFinder = (r0: number, c0: number) => {
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 7; c++) {
          const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
          const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          grid[r0 + r][c0 + c] = isBorder || isCenter;
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      grid[6][i] = i % 2 === 0;
      grid[i][6] = i % 2 === 0;
    }

    // Seeded data modules
    let hash = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      hash ^= seed.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const inTopLeft = r < 8 && c < 8;
        const inTopRight = r < 8 && c >= size - 8;
        const inBottomLeft = r >= size - 8 && c < 8;
        if (inTopLeft || inTopRight || inBottomLeft || r === 6 || c === 6) {
          continue;
        }
        hash ^= (r * 31 + c * 17) & 0xff;
        hash = Math.imul(hash, 16777619);
        grid[r][c] = (hash >>> 28) % 2 === 0;
      }
    }

    return grid;
  }, [seed]);

  return (
    <svg
      viewBox="0 0 21 21"
      className="w-40 h-40 sm:w-44 sm:h-44"
      role="img"
      aria-label="Mã QR thanh toán chuyển khoản VietQR"
    >
      <rect width="21" height="21" fill="#FFFFFF" />
      {cells.map((row, r) =>
        row.map((filled, c) =>
          filled ? (
            <rect
              key={`${r}-${c}`}
              x={c}
              y={r}
              width="1"
              height="1"
              fill="#0F172A"
            />
          ) : null
        )
      )}
    </svg>
  );
}

export function VietQrModal({ tierId, onClose }: VietQrModalProps) {
  const titleId = useId();
  const { brand, activatePlan } = useDsarStore();
  const [selectedTierId, setSelectedTierId] = useState<PricingTierId>(
    tierId ?? "dpo_outsourced"
  );
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">(
    "monthly"
  );
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [activated, setActivated] = useState(false);

  React.useEffect(() => {
    if (tierId) {
      setSelectedTierId(tierId);
      setActivated(false);
    }
  }, [tierId]);

  const tier = PRICING_TIERS[selectedTierId];
  const amount =
    billingCycle === "monthly"
      ? tier.monthlyPrice
      : Math.round(tier.monthlyPrice * 12 * 0.85);

  const transferMemo = `DSAR48H ${buildBrandCode(brand.brandName)} ${
    selectedTierId === "dpo_outsourced" ? "DPO" : "SAAS"
  }`;

  const handleCopy = async (field: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleConfirmPayment = () => {
    activatePlan(selectedTierId);
    setActivated(true);
  };

  return (
    <NativeDialog open={Boolean(tierId)} onClose={onClose} labelledBy={titleId}>
      {tierId && (
        <div className="w-full sm:w-[580px] rounded-t-2xl sm:rounded-xl bg-white border border-[#E5E7EB] shadow-2xl overflow-hidden flex flex-col max-h-[92dvh] pb-safe sm:pb-0">
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#E5E7EB] bg-[#F7F8F9]">
            <div className="flex items-center gap-2">
              <QrCode className="w-4 h-4 text-[#0F172A]" />
              <h1 id={titleId} className="text-sm font-semibold text-[#0F172A]">
                Kích hoạt nhanh qua VietQR 24/7
              </h1>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng cửa sổ thanh toán VietQR"
              className="p-2 -mr-1 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 overflow-y-auto space-y-4">
            {/* Tier Switcher inside Modal */}
            <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-[#F7F8F9] border border-[#E5E7EB]">
              {(["saas", "dpo_outsourced"] as PricingTierId[]).map((id) => {
                const item = PRICING_TIERS[id];
                const isSelected = selectedTierId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setSelectedTierId(id);
                      setActivated(false);
                    }}
                    className={`px-3 py-2 rounded-md text-left transition-all cursor-pointer ${
                      isSelected
                        ? "bg-white border border-[#E5E7EB] shadow-xs text-[#0F172A]"
                        : "text-[#64748B] hover:text-[#0F172A]"
                    }`}
                  >
                    <span className="block text-xs font-semibold truncate">
                      {id === "saas" ? "SaaS DSAR 48h" : "SaaS + Thuê Ngoài DPO"}
                    </span>
                    <span className="block font-mono text-[11px] font-medium text-[#475569] mt-0.5 tabular-nums">
                      {item.priceLabel}/tháng
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Billing cycle toggle */}
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 text-[#475569]">
                <Building2 className="w-3.5 h-3.5 text-[#64748B]" />
                Xuất hóa đơn VAT cho:{" "}
                <strong className="text-[#0F172A]">{brand.brandName}</strong>
              </span>
              <div className="inline-flex rounded-md border border-[#E5E7EB] overflow-hidden shrink-0">
                <button
                  type="button"
                  onClick={() => setBillingCycle("monthly")}
                  className={`px-2.5 py-1 font-medium cursor-pointer ${
                    billingCycle === "monthly"
                      ? "bg-[#0F172A] text-white"
                      : "bg-white text-[#475569]"
                  }`}
                >
                  Tháng
                </button>
                <button
                  type="button"
                  onClick={() => setBillingCycle("annual")}
                  className={`px-2.5 py-1 font-medium cursor-pointer ${
                    billingCycle === "annual"
                      ? "bg-[#0F172A] text-white"
                      : "bg-white text-[#475569]"
                  }`}
                >
                  Năm (-15%)
                </button>
              </div>
            </div>

            {activated ? (
              <div className="p-5 rounded-xl bg-emerald-50 border border-emerald-200 text-center space-y-2">
                <CheckCircle2 className="w-8 h-8 text-[#059669] mx-auto" />
                <h2 className="text-base font-semibold text-emerald-900">
                  Đã kích hoạt {tier.name}
                </h2>
                <p className="text-xs text-emerald-800 max-w-md mx-auto leading-relaxed">
                  Hồ sơ bổ nhiệm DPO &amp; cổng white-label{" "}
                  <span className="font-mono font-semibold">{brand.subdomain}</span>{" "}
                  đã sẵn sàng vận hành và lưu vết cho Cục A05.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center rounded-xl border border-[#E5E7EB] p-4 bg-[#FAFAFB]">
                {/* QR Column */}
                <div className="sm:col-span-5 flex flex-col items-center justify-center bg-white rounded-lg border border-[#E5E7EB] p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider uppercase text-[#0F172A] mb-2">
                    <span className="px-1.5 py-0.5 rounded bg-[#DC2626] text-white text-[10px]">
                      VietQR
                    </span>
                    <span className="text-[#475569]">Napas 247</span>
                  </div>
                  <DeterministicQrSvg seed={`${transferMemo}-${amount}`} />
                  <span className="mt-2 font-mono text-xs font-bold text-[#0F172A] tabular-nums">
                    {formatVnd(amount)}
                  </span>
                </div>

                {/* Bank Details Column */}
                <div className="sm:col-span-7 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E5E7EB]">
                    <span className="text-[#64748B]">Ngân hàng</span>
                    <span className="font-semibold text-[#0F172A]">
                      MB Bank (Quân Đội)
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E5E7EB]">
                    <span className="text-[#64748B]">Số tài khoản</span>
                    <button
                      type="button"
                      onClick={() => handleCopy("acct", "08883562025")}
                      className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#0F172A] hover:text-[#059669] cursor-pointer"
                    >
                      <span>0888 356 2025</span>
                      {copiedField === "acct" ? (
                        <Check className="w-3.5 h-3.5 text-[#059669]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-[#64748B]" />
                      )}
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E5E7EB]">
                    <span className="text-[#64748B]">Chủ tài khoản</span>
                    <span className="font-semibold text-[#0F172A] text-right">
                      CONG TY CP DSAR 48H VIET NAM
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E5E7EB]">
                    <span className="text-[#64748B]">Số tiền</span>
                    <span className="font-mono font-bold text-sm text-[#059669] tabular-nums">
                      {formatVnd(amount)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#64748B]">Nội dung CK</span>
                    <button
                      type="button"
                      onClick={() => handleCopy("memo", transferMemo)}
                      className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold px-2 py-1 rounded bg-white border border-[#D1D5DB] text-[#0F172A] hover:border-[#0F172A] cursor-pointer"
                    >
                      <span>{transferMemo}</span>
                      {copiedField === "memo" ? (
                        <Check className="w-3 h-3 text-[#059669]" />
                      ) : (
                        <Copy className="w-3 h-3 text-[#64748B]" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 text-[11.5px] text-[#475569]">
              <ShieldCheck className="w-4 h-4 text-[#059669] shrink-0" />
              <span>
                Kích hoạt cổng <strong>{brand.subdomain}</strong> tự động sau 30 giây, kèm hợp đồng điện tử &amp; Quyết định bổ nhiệm DPO (với gói Thuê ngoài DPO).
              </span>
            </div>
          </div>

          <div className="px-5 py-3.5 border-t border-[#E5E7EB] bg-[#F7F8F9] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 min-h-[44px] rounded-lg border border-[#D1D5DB] bg-white hover:bg-[#F8FAFC] text-xs font-medium text-[#334155] cursor-pointer"
            >
              Đóng
            </button>

            {!activated ? (
              <button
                type="button"
                onClick={handleConfirmPayment}
                className="px-4 min-h-[44px] rounded-lg bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Xác nhận đã chuyển khoản (Giả lập kích hoạt)
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="px-4 min-h-[44px] rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Quay lại Bàn Điều Hành
              </button>
            )}
          </div>
        </div>
      )}
    </NativeDialog>
  );
}
