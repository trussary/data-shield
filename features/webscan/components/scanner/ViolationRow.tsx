"use client";

import React, { useState } from "react";
import { ChevronDown, Code2, Copy, Check, FileCode2, Lock, CheckCircle2, Clock, UserCog } from "lucide-react";
import type { Violation } from "@/features/webscan/types/scanner";
import { formatVnd } from "@/features/webscan/lib/formatters";
import { getRemediationMeta } from "@/features/webscan/lib/remediation";
import { Badge, type BadgeVariant } from "@/features/webscan/components/ui/Badge";

interface ViolationRowProps {
  violation: Violation;
  index: number;
  locked?: boolean;
  onUnlockClick?: () => void;
  resolved?: boolean;
  onToggleResolved?: (id: string) => void;
}

const SEVERITY_META: Record<
  Violation["severity"],
  { label: string; variant: BadgeVariant }
> = {
  critical: { label: "Nghiêm trọng", variant: "crimson" },
  high: { label: "Cảnh báo cao", variant: "amber" },
  medium: { label: "Cần bổ sung", variant: "neutral" },
};

export function ViolationRow({
  violation,
  index,
  locked = false,
  onUnlockClick,
  resolved = false,
  onToggleResolved,
}: ViolationRowProps) {
  const [innerTab, setInnerTab] = useState<"evidence" | "fix">("evidence");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const sev = SEVERITY_META[violation.severity];
  const remMeta = getRemediationMeta(violation.ruleCode);

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setCopiedKey(null);
    }
  };

  if (locked) {
    return (
      <div className="relative overflow-hidden rounded-lg border border-hairline bg-surface">
        <div
          aria-hidden="true"
          className="pointer-events-none select-none px-4 py-3.5 blur-[4px] opacity-60"
        >
          <div className="grid items-center gap-3 md:grid-cols-[118px_1fr_210px_165px_125px]">
            <Badge variant={sev.variant}>{sev.label}</Badge>
            <div className="truncate text-sm font-semibold text-obsidian">
              #{index + 1}. {violation.title}
            </div>
            <div className="truncate font-mono text-xs text-obsidian-muted">
              {violation.legalClause}
            </div>
            <div className="font-mono text-xs font-semibold text-crimson tabular-nums">
              {formatVnd(violation.fineMinVnd)} – {formatVnd(violation.fineMaxVnd)}
            </div>
            <div className="text-right text-xs text-obsidian-muted">Chi tiết &amp; Vá lỗi</div>
          </div>
        </div>
        <div className="absolute inset-0 flex items-center justify-between gap-3 bg-surface/65 px-4">
          <div className="flex items-center gap-2 text-xs font-medium text-obsidian">
            <Lock className="h-3.5 w-3.5 text-obsidian-muted" aria-hidden="true" />
            <span>
              Lỗi #{index + 1} ({violation.shortTag}) — Mở khóa để xem bằng chứng DOM &amp; code vá lỗi
            </span>
          </div>
          {onUnlockClick ? (
            <button
              type="button"
              onClick={onUnlockClick}
              className="shrink-0 rounded-md bg-obsidian px-2.5 py-1 text-xs font-medium text-white hover:bg-[#23262C]"
            >
              Mở khóa 199.000đ
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <details
      className={`ws-disclosure group rounded-lg border bg-surface transition-colors ${
        resolved
          ? "border-emerald/45 bg-emerald-soft/20 open:border-emerald/60"
          : "border-hairline open:border-obsidian/30"
      }`}
    >
      <summary className="px-4 py-3.5 hover:bg-canvas/60">
        <div className="grid items-center gap-2.5 md:grid-cols-[118px_minmax(0,1fr)_220px_175px_128px]">
          <div className="flex items-center gap-1.5">
            {resolved ? (
              <Badge variant="emerald">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                Đã chọn vá
              </Badge>
            ) : (
              <Badge variant={sev.variant}>{sev.label}</Badge>
            )}
          </div>

          <div className="min-w-0">
            <span
              className={`block truncate text-sm font-semibold ${
                resolved ? "text-obsidian-muted line-through decoration-emerald/60" : "text-obsidian"
              }`}
            >
              {violation.title}
            </span>
          </div>

          <div className="truncate font-mono text-[11px] text-obsidian-muted">
            {violation.legalClause}
          </div>

          <div
            className={`font-mono text-xs font-semibold tabular-nums md:text-right ${
              resolved ? "text-emerald line-through" : "text-crimson"
            }`}
          >
            {formatVnd(violation.fineMinVnd)} – {formatVnd(violation.fineMaxVnd)}
          </div>

          <div className="flex items-center gap-1.5 text-xs font-medium text-obsidian md:justify-end">
            {onToggleResolved ? (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onToggleResolved(violation.id);
                }}
                aria-pressed={resolved}
                title={resolved ? "Bỏ đánh dấu đã vá" : "Đánh dấu đã vá để mô phỏng điểm"}
                className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                  resolved
                    ? "border-emerald/40 bg-emerald-soft text-emerald hover:bg-emerald/15"
                    : "border-hairline bg-canvas text-obsidian-muted hover:border-obsidian/40 hover:text-obsidian"
                }`}
              >
                <Check className="h-3 w-3" aria-hidden="true" />
                {resolved ? "Đã vá" : "Chọn vá"}
              </button>
            ) : (
              <span>Chi tiết &amp; Vá lỗi</span>
            )}
            <ChevronDown
              className="ws-chevron h-3.5 w-3.5 shrink-0 text-obsidian-muted"
              aria-hidden="true"
            />
          </div>
        </div>
      </summary>

      <div className="border-t border-hairline bg-canvas/50 px-4 py-4">
        {/* Legal Clause & Owner/Effort Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-hairline bg-surface px-3 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono font-semibold text-obsidian">
              {violation.ruleCode}
            </span>
            <span className="text-obsidian-subtle">·</span>
            <span className="font-mono text-obsidian-muted">{violation.legalClause}</span>
            <span className="text-obsidian-subtle">·</span>
            <span className="font-mono font-medium text-crimson">
              {violation.penaltyClause}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1 rounded border border-hairline bg-canvas px-2 py-0.5 font-medium text-obsidian">
              <UserCog className="h-3 w-3 text-obsidian-muted" aria-hidden="true" />
              {remMeta.ownerRole}
            </span>
            <span className="inline-flex items-center gap-1 rounded border border-hairline bg-canvas px-2 py-0.5 font-mono text-obsidian-muted">
              <Clock className="h-3 w-3 text-obsidian-subtle" aria-hidden="true" />
              {remMeta.effortLabel} · {remMeta.phase}
            </span>
            <span className="text-obsidian-subtle">
              Bằng chứng: <strong className="text-obsidian">{violation.evidenceType}</strong>
            </span>
          </div>
        </div>

        {/* 2 Crisp Progressive Disclosure Tabs */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-b border-hairline pb-2.5">
          <button
            type="button"
            onClick={() => setInnerTab("evidence")}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
              innerTab === "evidence"
                ? "border-obsidian bg-obsidian text-white"
                : "border-hairline bg-surface text-obsidian-muted hover:text-obsidian"
            }`}
          >
            <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
            Bằng chứng DOM / Network thực tế
          </button>
          <button
            type="button"
            onClick={() => setInnerTab("fix")}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
              innerTab === "fix"
                ? "border-obsidian bg-obsidian text-white"
                : "border-hairline bg-surface text-obsidian-muted hover:text-obsidian"
            }`}
          >
            <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
            Code vá lỗi cho Dev &amp; Câu sửa Form
          </button>
        </div>

        {innerTab === "evidence" ? (
          <div className="mt-3 space-y-3">
            <div className="text-xs text-obsidian">
              <span className="font-semibold">Phát hiện kỹ thuật: </span>
              <span className="text-obsidian-muted">{violation.evidenceSummary}</span>
            </div>

            <div className="overflow-hidden rounded-md border border-hairline bg-[#16181D] text-[#E6E8EC]">
              <div className="flex items-center justify-between border-b border-white/10 px-3 py-1.5 text-[11px]">
                <span className="font-mono text-white/70">
                  {violation.evidenceType} Snapshot · {violation.shortTag}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(violation.evidenceSnippet, "evidence")}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-white/80 hover:bg-white/10"
                >
                  {copiedKey === "evidence" ? (
                    <>
                      <Check className="h-3 w-3 text-emerald" aria-hidden="true" />
                      Đã chép
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      Chép bằng chứng
                    </>
                  )}
                </button>
              </div>
              <pre className="overflow-x-auto p-3 font-mono text-[11.5px] leading-relaxed">
                <code>{violation.evidenceSnippet}</code>
              </pre>
            </div>

            <div className="rounded-md border border-hairline bg-surface px-3 py-2.5 text-xs text-obsidian-muted">
              <span className="font-semibold text-obsidian">Đối chiếu Luật: </span>
              {violation.legalExplanation}
            </div>
          </div>
        ) : (
          <div className="mt-3 space-y-3">
            <div className="rounded-md border border-emerald/25 bg-emerald-soft/60 px-3 py-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-emerald">
                  Câu sửa Form / Thông báo gợi ý (Copy dùng ngay)
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(violation.formCopyFix, "copyfix")}
                  className="inline-flex items-center gap-1 rounded border border-emerald/25 bg-white px-2 py-0.5 text-[11px] font-medium text-obsidian hover:bg-canvas"
                >
                  {copiedKey === "copyfix" ? (
                    <>
                      <Check className="h-3 w-3 text-emerald" aria-hidden="true" />
                      Đã chép
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      Chép câu mẫu
                    </>
                  )}
                </button>
              </div>
              <p className="mt-1.5 font-medium text-obsidian">{violation.formCopyFix}</p>
            </div>

            <div className="overflow-hidden rounded-md border border-hairline bg-[#16181D] text-[#E6E8EC]">
              <div className="flex items-center justify-between border-b border-white/10 px-3 py-1.5 text-[11px]">
                <span className="font-mono text-white/70">
                  Patch cho Dev ({violation.devFixLanguage.toUpperCase()})
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(violation.devFixCode, "devfix")}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-white/80 hover:bg-white/10"
                >
                  {copiedKey === "devfix" ? (
                    <>
                      <Check className="h-3 w-3 text-emerald" aria-hidden="true" />
                      Đã chép code
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      Chép code vá lỗi
                    </>
                  )}
                </button>
              </div>
              <pre className="overflow-x-auto p-3 font-mono text-[11.5px] leading-relaxed">
                <code>{violation.devFixCode}</code>
              </pre>
            </div>
          </div>
        )}
      </div>
    </details>
  );
}
