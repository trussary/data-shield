import React from "react";
import { Badge } from "@/features/webscan/components/ui/Badge";

interface ComplianceRadialScoreProps {
  score: number;
  riskTier: string;
  violationCount: number;
}

export function ComplianceRadialScore({
  score,
  riskTier,
  violationCount,
}: ComplianceRadialScoreProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    clamped < 45 ? "#DC2626" : clamped < 75 ? "#D97706" : "#059669";
  const badgeVariant =
    clamped < 45 ? "crimson" : clamped < 75 ? "amber" : "emerald";

  return (
    <div className="flex items-center gap-5 rounded-lg border border-hairline bg-surface p-5">
      <div className="relative flex h-[124px] w-[124px] shrink-0 items-center justify-center">
        <svg
          role="img"
          aria-label={`Điểm tuân thủ dữ liệu cá nhân ${clamped} trên 100`}
          viewBox="0 0 124 124"
          className="h-full w-full -rotate-90"
        >
          <circle
            cx="62"
            cy="62"
            r={radius}
            fill="none"
            stroke="#ECECE8"
            strokeWidth="10"
          />
          <circle
            cx="62"
            cy="62"
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-mono text-3xl font-bold leading-none tracking-tight text-obsidian tabular-nums">
            {clamped}
          </span>
          <span className="mt-1 font-mono text-[11px] font-medium text-obsidian-subtle tabular-nums">
            / 100
          </span>
        </div>
      </div>

      <div className="min-w-0 flex-1">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-obsidian-subtle">
          Điểm Tuân Thủ BVDLCN
        </div>
        <div className="mt-2">
          <Badge variant={badgeVariant}>{riskTier}</Badge>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 border-t border-hairline pt-2.5 text-xs">
          <div>
            <div className="text-[11px] text-obsidian-subtle">Tổng lỗi</div>
            <div className="font-mono font-semibold text-obsidian tabular-nums">
              {violationCount} lỗi
            </div>
          </div>
          <div>
            <div className="text-[11px] text-obsidian-subtle">Chuẩn chiếu</div>
            <div className="font-mono font-semibold text-obsidian">91/2025</div>
          </div>
        </div>
      </div>
    </div>
  );
}
