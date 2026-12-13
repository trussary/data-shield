"use client";

import React, { useMemo, useState } from "react";
import { CheckCircle2, Copy, Check, ShieldCheck, RefreshCw } from "lucide-react";
import type { PaywallPlanId } from "@/features/webscan/types/scanner";
import { formatVnd, sanitizeTransferCode } from "@/features/webscan/lib/formatters";
import { Button } from "@/features/webscan/components/ui/Button";
import { Badge } from "@/features/webscan/components/ui/Badge";

interface VietQrCardProps {
  domain: string;
  selectedPlan: PaywallPlanId;
  onSelectPlan: (plan: PaywallPlanId) => void;
  onUnlocked: (txId: string) => void;
  compact?: boolean;
}

const PLAN_DETAILS: Record<
  PaywallPlanId,
  { name: string; priceVnd: number; shortBenefit: string; items: string[] }
> = {
  "audit-fix": {
    name: "Báo cáo Vá lỗi Toàn diện",
    priceVnd: 199_000,
    shortBenefit: "Mở khóa ngay toàn bộ lỗi & Chính sách NĐ 356",
    items: [
      "Mở khóa 100% lỗi DOM/Network & Code vá lỗi",
      "Xuất Chính sách BVDLCN chuẩn NĐ 356 (.DOCX / .HTML)",
      "Xuất Báo cáo Executive PDF gửi Ban Giám đốc",
    ],
  },
  "dpia-full": {
    name: "Hồ sơ DPIA & TIA Trọn gói",
    priceVnd: 2_990_000,
    shortBenefit: "Đủ bộ hồ sơ nộp Cục A05 trong 60 ngày",
    items: [
      "Bao gồm toàn bộ quyền lợi Báo cáo Vá lỗi 199.000đ",
      "Bộ hồ sơ Đánh giá tác động xử lý DLCN (DPIA)",
      "Hồ sơ Đánh giá chuyển dữ liệu ra nước ngoài (TIA)",
      "1 buổi rà soát trực tiếp 30 phút với chuyên gia",
    ],
  },
};

function generateDeterministicQrMatrix(seedStr: string): boolean[][] {
  const size = 21;
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const drawFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const border = r === 0 || r === 6 || c === 0 || c === 6;
        const inner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[r0 + r][c0 + c] = border || inner;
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

  // Deterministic pseudo-random payload cells based on domain + plan
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const isReserved = (r: number, c: number) => {
    const inTopLeft = r < 8 && c < 8;
    const inTopRight = r < 8 && c >= size - 8;
    const inBottomLeft = r >= size - 8 && c < 8;
    return inTopLeft || inTopRight || inBottomLeft || r === 6 || c === 6;
  };

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (isReserved(r, c)) continue;
      hash ^= (r * 31 + c * 17) & 0xff;
      hash = Math.imul(hash, 16777619);
      grid[r][c] = ((hash >>> 0) % 100) < 48;
    }
  }

  return grid;
}

export function VietQrCard({
  domain,
  selectedPlan,
  onSelectPlan,
  onUnlocked,
  compact = false,
}: VietQrCardProps) {
  const [simulating, setSimulating] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const plan = PLAN_DETAILS[selectedPlan];
  const transferCode = useMemo(
    () => `${sanitizeTransferCode(domain)}${selectedPlan === "dpia-full" ? " DPIA" : ""}`,
    [domain, selectedPlan]
  );
  const qrMatrix = useMemo(
    () => generateDeterministicQrMatrix(`${transferCode}:${plan.priceVnd}`),
    [transferCode, plan.priceVnd]
  );

  const handleCopyTransfer = async () => {
    try {
      await navigator.clipboard.writeText(transferCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      setCopiedCode(false);
    }
  };

  const handleSimulateSePay = () => {
    if (simulating) return;
    setSimulating(true);
    setTimeout(() => {
      const txId = `SEPAY-${Math.floor(100000 + Math.random() * 900000)}`;
      setSimulating(false);
      onUnlocked(txId);
    }, 950);
  };

  return (
    <div className="rounded-lg border border-hairline bg-surface p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant="obsidian">VietQR · SePay Tự Động</Badge>
            <span className="font-mono text-[11px] text-obsidian-subtle">
              Mở khóa sau 3 giây
            </span>
          </div>
          <h2 className="mt-1.5 text-sm font-semibold text-obsidian">
            Mở khóa toàn bộ báo cáo kỹ thuật &amp; Chính sách NĐ 356
          </h2>
        </div>
        <div className="flex rounded-md border border-hairline bg-canvas p-0.5">
          <button
            type="button"
            onClick={() => onSelectPlan("audit-fix")}
            className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
              selectedPlan === "audit-fix"
                ? "bg-obsidian text-white"
                : "text-obsidian-muted hover:text-obsidian"
            }`}
          >
            Báo cáo 199.000đ
          </button>
          <button
            type="button"
            onClick={() => onSelectPlan("dpia-full")}
            className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
              selectedPlan === "dpia-full"
                ? "bg-obsidian text-white"
                : "text-obsidian-muted hover:text-obsidian"
            }`}
          >
            Hồ sơ DPIA 2.990.000đ
          </button>
        </div>
      </div>

      <div className={`mt-4 grid gap-5 ${compact ? "md:grid-cols-[164px_1fr]" : "md:grid-cols-[188px_1fr]"}`}>
        {/* Crisp SVG VietQR Matrix */}
        <div className="flex flex-col items-center rounded-lg border border-hairline bg-canvas p-3">
          <div className="mb-1.5 flex w-full items-center justify-between text-[10px] font-semibold tracking-wide text-obsidian-muted">
            <span>VIETQR</span>
            <span className="font-mono text-obsidian">MB BANK</span>
          </div>
          <div className="rounded-md border border-hairline bg-white p-2">
            <svg
              role="img"
              aria-label={`Mã VietQR thanh toán ${formatVnd(plan.priceVnd)} nội dung ${transferCode}`}
              viewBox="0 0 21 21"
              className={compact ? "h-32 w-32" : "h-36 w-36"}
              shapeRendering="crispEdges"
            >
              <rect width="21" height="21" fill="#FFFFFF" />
              {qrMatrix.map((row, r) =>
                row.map((cell, c) =>
                  cell ? (
                    <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#121316" />
                  ) : null
                )
              )}
            </svg>
          </div>
          <div className="mt-2 font-mono text-xs font-semibold text-obsidian tabular-nums">
            {formatVnd(plan.priceVnd)}
          </div>
        </div>

        {/* Transfer details & Webhook simulator */}
        <div className="flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-sm font-semibold text-obsidian">{plan.name}</span>
              <span className="font-mono text-base font-bold text-obsidian tabular-nums">
                {formatVnd(plan.priceVnd)}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-obsidian-muted">{plan.shortBenefit}</p>

            <ul className="mt-3 space-y-1.5">
              {plan.items.map((item) => (
                <li key={item} className="flex items-start gap-2 text-xs text-obsidian">
                  <CheckCircle2
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <div className="mt-3 grid grid-cols-2 gap-2 rounded-md border border-hairline bg-canvas p-2.5 text-xs">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-obsidian-subtle">
                  Ngân hàng &amp; STK
                </div>
                <div className="mt-0.5 font-mono font-medium text-obsidian">
                  MB · 0330 9120 2500
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-obsidian-subtle">
                  Nội dung chuyển khoản
                </div>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <code className="font-mono font-semibold text-obsidian">{transferCode}</code>
                  <button
                    type="button"
                    onClick={handleCopyTransfer}
                    aria-label="Sao chép nội dung chuyển khoản"
                    className="rounded p-0.5 text-obsidian-muted hover:bg-white hover:text-obsidian"
                  >
                    {copiedCode ? (
                      <Check className="h-3.5 w-3.5 text-emerald" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="flex items-center gap-1.5 text-[11px] text-obsidian-subtle">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald" aria-hidden="true" />
              Webhook SePay đối soát tự động 24/7
            </span>
            <Button
              variant="primary"
              size="sm"
              onClick={handleSimulateSePay}
              disabled={simulating}
            >
              {simulating ? (
                <>
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  Đang nhận Webhook SePay...
                </>
              ) : (
                "Mô phỏng SePay Webhook (Mở khóa ngay)"
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
