"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Download,
  GitCompare,
  History,
  Trash2,
  XCircle,
} from "lucide-react";
import type { ScanReport } from "@/features/webscan/types/scanner";
import { exportHistoryToCsv } from "@/features/webscan/lib/scan-history";
import {
  formatDateTimeVi,
  formatVndCompact,
  formatVndRange,
} from "@/features/webscan/lib/formatters";
import { ModalDialog } from "@/features/webscan/components/ui/ModalDialog";
import { Button } from "@/features/webscan/components/ui/Button";
import { Badge } from "@/features/webscan/components/ui/Badge";

interface ScanHistoryDrawerProps {
  open: boolean;
  onClose: () => void;
  history: ScanReport[];
  activeReportId: string;
  onLoadReport: (report: ScanReport) => void;
  onDeleteReport: (id: string) => void;
  onClearHistory: () => void;
}

export function ScanHistoryDrawer({
  open,
  onClose,
  history,
  activeReportId,
  onLoadReport,
  onDeleteReport,
  onClearHistory,
}: ScanHistoryDrawerProps) {
  const [compareIds, setCompareIds] = useState<string[]>([]);

  const validCompareIds = useMemo(() => {
    const idSet = new Set(history.map((h) => h.id));
    return compareIds.filter((id) => idSet.has(id)).slice(0, 2);
  }, [compareIds, history]);

  const toggleCompareId = (id: string) => {
    setCompareIds((prev) => {
      const cleaned = prev.filter((item) =>
        history.some((h) => h.id === item)
      );
      if (cleaned.includes(id)) {
        return cleaned.filter((item) => item !== id);
      }
      if (cleaned.length >= 2) {
        return [cleaned[1], id];
      }
      return [...cleaned, id];
    });
  };

  const handleExportCsv = () => {
    if (history.length === 0) return;
    const csv = exportHistoryToCsv(history);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `webscan330-lich-su-quet-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const comparison = useMemo(() => {
    if (validCompareIds.length !== 2) return null;
    const scanA = history.find((h) => h.id === validCompareIds[0]);
    const scanB = history.find((h) => h.id === validCompareIds[1]);
    if (!scanA || !scanB) return null;

    // Order chronologically (older = baseline A, newer = target B) if timestamps differ
    const timeA = new Date(scanA.scannedAtIso).getTime();
    const timeB = new Date(scanB.scannedAtIso).getTime();
    const [base, target] = timeA <= timeB ? [scanA, scanB] : [scanB, scanA];

    const scoreDelta = target.score - base.score;
    const fineMaxDelta = target.fineMaxVnd - base.fineMaxVnd;
    const trackerDelta = target.trackers.length - base.trackers.length;

    const targetCodes = new Set(target.violations.map((v) => v.ruleCode));
    const baseCodes = new Set(base.violations.map((v) => v.ruleCode));

    const resolvedViolations = base.violations.filter(
      (v) => !targetCodes.has(v.ruleCode)
    );
    const remainingViolations = target.violations.filter((v) =>
      baseCodes.has(v.ruleCode)
    );
    const newlyFoundViolations = target.violations.filter(
      (v) => !baseCodes.has(v.ruleCode)
    );

    return {
      base,
      target,
      scoreDelta,
      fineMaxDelta,
      trackerDelta,
      resolvedViolations,
      remainingViolations,
      newlyFoundViolations,
    };
  }, [validCompareIds, history]);

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      size="xl"
      title="Lịch sử Quét & So sánh Đối chiếu (Before/After)"
      subtitle="Lưu tối đa 20 lần quét gần nhất trên trình duyệt. Chọn bất kỳ 2 bản quét để so sánh tiến độ vá lỗi hoặc đối chiếu đối thủ."
    >
      <div className="space-y-4">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
          <div className="flex items-center gap-2 text-xs text-obsidian-muted">
            <History className="h-3.5 w-3.5 text-obsidian" aria-hidden="true" />
            <span>
              Đã lưu{" "}
              <strong className="font-mono text-obsidian tabular-nums">
                {history.length}/20
              </strong>{" "}
              bản quét
            </span>
            {validCompareIds.length > 0 ? (
              <Badge variant="obsidian">
                <GitCompare className="h-3 w-3" aria-hidden="true" />
                Đang chọn so sánh: {validCompareIds.length}/2
              </Badge>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={history.length === 0}
              onClick={handleExportCsv}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Xuất Excel (.CSV)
            </Button>
            {history.length > 0 ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setCompareIds([]);
                  onClearHistory();
                }}
              >
                <Trash2 className="h-3.5 w-3.5 text-crimson" aria-hidden="true" />
                Xóa tất cả
              </Button>
            ) : null}
          </div>
        </div>

        {/* Side-by-Side Comparison View (when 2 scans selected) */}
        {comparison ? (
          <div className="rounded-lg border border-obsidian/25 bg-canvas p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-obsidian">
                <GitCompare className="h-4 w-4" aria-hidden="true" />
                <span className="font-mono">{comparison.base.domain}</span>
                <ArrowRight
                  className="h-3.5 w-3.5 text-obsidian-subtle"
                  aria-hidden="true"
                />
                <span className="font-mono">{comparison.target.domain}</span>
              </div>
              <button
                type="button"
                onClick={() => setCompareIds([])}
                className="text-[11px] font-medium text-obsidian-muted underline hover:text-obsidian"
              >
                Đóng so sánh
              </button>
            </div>

            {/* 3 Delta KPIs */}
            <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
              <div className="rounded-md border border-hairline bg-surface p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-obsidian-subtle">
                  Chênh lệch Điểm Tuân thủ
                </div>
                <div className="mt-1 flex items-baseline gap-2 font-mono text-sm font-bold tabular-nums">
                  <span className="text-obsidian">
                    {comparison.base.score} → {comparison.target.score}
                  </span>
                  <span
                    className={
                      comparison.scoreDelta > 0
                        ? "text-emerald"
                        : comparison.scoreDelta < 0
                        ? "text-crimson"
                        : "text-obsidian-subtle"
                    }
                  >
                    ({comparison.scoreDelta > 0 ? "+" : ""}
                    {comparison.scoreDelta}đ)
                  </span>
                </div>
              </div>

              <div className="rounded-md border border-hairline bg-surface p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-obsidian-subtle">
                  Chênh lệch Mức phạt tối đa
                </div>
                <div className="mt-1 font-mono text-sm font-bold tabular-nums">
                  <span
                    className={
                      comparison.fineMaxDelta < 0
                        ? "text-emerald"
                        : comparison.fineMaxDelta > 0
                        ? "text-crimson"
                        : "text-obsidian"
                    }
                  >
                    {comparison.fineMaxDelta === 0
                      ? "Không đổi"
                      : `${comparison.fineMaxDelta > 0 ? "+" : "-"}${formatVndCompact(
                          Math.abs(comparison.fineMaxDelta)
                        )}`}
                  </span>
                </div>
              </div>

              <div className="rounded-md border border-hairline bg-surface p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-obsidian-subtle">
                  Số Tracker bên thứ ba
                </div>
                <div className="mt-1 flex items-baseline gap-2 font-mono text-sm font-bold tabular-nums">
                  <span className="text-obsidian">
                    {comparison.base.trackers.length} →{" "}
                    {comparison.target.trackers.length}
                  </span>
                  <span
                    className={
                      comparison.trackerDelta < 0
                        ? "text-emerald"
                        : comparison.trackerDelta > 0
                        ? "text-crimson"
                        : "text-obsidian-subtle"
                    }
                  >
                    ({comparison.trackerDelta > 0 ? "+" : ""}
                    {comparison.trackerDelta})
                  </span>
                </div>
              </div>
            </div>

            {/* Violations Diff */}
            <div className="mt-3 grid gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-md border border-emerald/25 bg-surface p-3">
                <div className="flex items-center gap-1.5 font-semibold text-emerald">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Đã khắc phục / Không xuất hiện ở bản 2 (
                  {comparison.resolvedViolations.length})
                </div>
                {comparison.resolvedViolations.length === 0 ? (
                  <p className="mt-1.5 text-[11px] text-obsidian-subtle">
                    Chưa có lỗi nào được gỡ bỏ giữa 2 bản quét.
                  </p>
                ) : (
                  <ul className="mt-1.5 space-y-1 text-[11px] text-obsidian">
                    {comparison.resolvedViolations.map((v) => (
                      <li key={v.id} className="truncate">
                        <span className="font-mono font-semibold text-emerald">
                          {v.ruleCode}
                        </span>{" "}
                        · {v.shortTag}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-md border border-crimson/25 bg-surface p-3">
                <div className="flex items-center gap-1.5 font-semibold text-crimson">
                  <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  Còn tồn đọng / Mới phát sinh (
                  {comparison.remainingViolations.length +
                    comparison.newlyFoundViolations.length}
                  )
                </div>
                {comparison.remainingViolations.length +
                  comparison.newlyFoundViolations.length ===
                0 ? (
                  <p className="mt-1.5 text-[11px] text-obsidian-subtle">
                    Bản 2 không còn vi phạm nào.
                  </p>
                ) : (
                  <ul className="mt-1.5 space-y-1 text-[11px] text-obsidian">
                    {comparison.newlyFoundViolations.map((v) => (
                      <li key={v.id} className="truncate">
                        <span className="font-mono font-semibold text-crimson">
                          [MỚI] {v.ruleCode}
                        </span>{" "}
                        · {v.shortTag}
                      </li>
                    ))}
                    {comparison.remainingViolations.map((v) => (
                      <li key={v.id} className="truncate">
                        <span className="font-mono font-semibold text-amber">
                          {v.ruleCode}
                        </span>{" "}
                        · {v.shortTag}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        ) : null}

        {/* History List */}
        {history.length === 0 ? (
          <div className="rounded-lg border border-hairline bg-canvas p-8 text-center text-xs text-obsidian-muted">
            Chưa có bản quét nào được lưu. Hãy nhập tên miền hoặc chọn Mẫu ngành
            1-Click để hệ thống tự động lưu lịch sử.
          </div>
        ) : (
          <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
            {history.map((item) => {
              const isSelectedForCompare = validCompareIds.includes(item.id);
              const isActive = item.id === activeReportId;
              return (
                <div
                  key={item.id}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-xs transition-colors ${
                    isSelectedForCompare
                      ? "border-obsidian bg-canvas"
                      : "border-hairline bg-surface hover:bg-canvas/60"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <label className="flex cursor-pointer items-center gap-1.5 shrink-0">
                      <input
                        type="checkbox"
                        checked={isSelectedForCompare}
                        onChange={() => toggleCompareId(item.id)}
                        aria-label={`Chọn ${item.domain} để so sánh`}
                        className="accent-obsidian"
                      />
                      <span className="text-[10px] font-medium text-obsidian-subtle">
                        So sánh
                      </span>
                    </label>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate font-mono font-semibold text-obsidian">
                          {item.domain}
                        </span>
                        {isActive ? (
                          <Badge variant="emerald">Đang mở</Badge>
                        ) : null}
                        <span className="font-mono text-[10px] text-obsidian-subtle">
                          {formatDateTimeVi(item.scannedAtIso)}
                        </span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-obsidian-muted">
                        <span>{item.industryLabel}</span>
                        <span>·</span>
                        <span className="font-mono tabular-nums">
                          {item.violations.length} lỗi · {item.trackers.length}{" "}
                          tracker
                        </span>
                        <span>·</span>
                        <span className="font-mono font-semibold text-crimson tabular-nums">
                          {formatVndRange(item.fineMinVnd, item.fineMaxVnd)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Badge
                      variant={
                        item.score < 45
                          ? "crimson"
                          : item.score < 70
                          ? "amber"
                          : "emerald"
                      }
                      className="font-mono tabular-nums"
                    >
                      {item.score}/100
                    </Badge>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        onLoadReport(item);
                        onClose();
                      }}
                    >
                      Mở lại
                    </Button>
                    <button
                      type="button"
                      onClick={() => onDeleteReport(item.id)}
                      aria-label={`Xóa bản quét ${item.domain}`}
                      className="flex h-8 w-8 items-center justify-center rounded-md border border-hairline text-obsidian-subtle hover:border-crimson/40 hover:bg-crimson-soft hover:text-crimson"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </ModalDialog>
  );
}
