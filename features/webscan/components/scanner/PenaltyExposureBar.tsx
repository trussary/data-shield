import React from "react";
import { formatVnd, formatVndCompact } from "@/features/webscan/lib/formatters";

interface PenaltyExposureBarProps {
  fineMinVnd: number;
  fineMaxVnd: number;
  criticalCount: number;
  highCount: number;
}

export function PenaltyExposureBar({
  fineMinVnd,
  fineMaxVnd,
  criticalCount,
  highCount,
}: PenaltyExposureBarProps) {
  const maxScale = Math.max(400_000_000, Math.ceil(fineMaxVnd / 100_000_000) * 100_000_000);
  const startPct = Math.min(92, Math.max(0, (fineMinVnd / maxScale) * 100));
  const endPct = Math.min(100, Math.max(startPct + 6, (fineMaxVnd / maxScale) * 100));
  const widthPct = Math.max(4, endPct - startPct);

  const isZero = fineMaxVnd === 0;
  const barColor =
    fineMaxVnd >= 150_000_000
      ? "bg-crimson"
      : fineMaxVnd >= 50_000_000
      ? "bg-amber"
      : "bg-emerald";

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => Math.round(maxScale * ratio));

  return (
    <div className="flex flex-col justify-between rounded-lg border border-hairline bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-obsidian-subtle">
            Khung Rủi Ro Phạt Hành Chính (NĐ 330/2026/NĐ-CP)
          </div>
          <div
            className={`mt-1.5 font-mono text-xl font-bold tracking-tight tabular-nums sm:text-2xl ${
              isZero ? "text-emerald" : "text-crimson"
            }`}
          >
            {isZero
              ? "0đ (Chưa phát hiện rủi ro chính)"
              : `${formatVnd(fineMinVnd)} – ${formatVnd(fineMaxVnd)}`}
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="rounded border border-crimson/25 bg-crimson-soft px-2 py-0.5 font-mono font-semibold text-crimson tabular-nums">
            {criticalCount} Nghiêm trọng
          </span>
          <span className="rounded border border-amber/25 bg-amber-soft px-2 py-0.5 font-mono font-semibold text-amber tabular-nums">
            {highCount} Cảnh báo cao
          </span>
        </div>
      </div>

      {/* Horizontal Scale Bar */}
      <div className="mt-4">
        <div
          role="img"
          aria-label={`Khung rủi ro phạt ước tính từ ${formatVnd(fineMinVnd)} đến ${formatVnd(
            fineMaxVnd
          )} trên thang tối đa ${formatVnd(maxScale)}`}
          className="relative h-3 w-full overflow-hidden rounded-full border border-hairline bg-canvas"
        >
          {/* Subtle base zone */}
          <div
            className="absolute inset-y-0 left-0 bg-[#E8E8E4]"
            style={{ width: `${startPct}%` }}
          />
          {/* Highlighted exposure range */}
          {!isZero ? (
            <div
              className={`absolute inset-y-0 rounded-full ${barColor}`}
              style={{ left: `${startPct}%`, width: `${widthPct}%` }}
            />
          ) : null}
        </div>

        {/* Scale ticks */}
        <div className="mt-2 flex items-center justify-between font-mono text-[10px] text-obsidian-subtle tabular-nums">
          {ticks.map((val, idx) => (
            <span key={val}>
              {idx === 0 ? "0đ" : formatVndCompact(val)}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
