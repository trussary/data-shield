"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ShieldCheck,
  AlertTriangle,
  Server,
  Sparkles,
  RotateCcw,
  Copy,
  Check,
  ArrowRight,
} from "lucide-react";
import type { PaywallPlanId, ScanReport, Severity } from "@/features/webscan/types/scanner";
import { ComplianceRadialScore } from "@/features/webscan/components/scanner/ComplianceRadialScore";
import { PenaltyExposureBar } from "@/features/webscan/components/scanner/PenaltyExposureBar";
import { CrossBorderMapStrip } from "@/features/webscan/components/scanner/CrossBorderMapStrip";
import { PolicyAuditCard } from "@/features/webscan/components/scanner/PolicyAuditCard";
import { ViolationRow } from "@/features/webscan/components/scanner/ViolationRow";
import { VietQrCard } from "@/features/webscan/components/ui/VietQrCard";
import { Badge } from "@/features/webscan/components/ui/Badge";
import { Button } from "@/features/webscan/components/ui/Button";
import {
  buildDevHandoffMarkdown,
  computeSimulatedOutcome,
} from "@/features/webscan/lib/remediation";
import { formatVndCompact, formatVndRange } from "@/features/webscan/lib/formatters";

interface RiskCockpitTabProps {
  report: ScanReport;
  isPaywallLocked: boolean;
  selectedPlan: PaywallPlanId;
  onSelectPlan: (plan: PaywallPlanId) => void;
  onUnlocked: (txId: string) => void;
}

const RESOLVED_STORAGE_PREFIX = "webscan330_resolved_v1:";

export function RiskCockpitTab({
  report,
  isPaywallLocked,
  selectedPlan,
  onSelectPlan,
  onUnlocked,
}: RiskCockpitTabProps) {
  const [severityFilter, setSeverityFilter] = useState<"all" | Severity>("all");
  const [resolvedIds, setResolvedIds] = useState<string[]>([]);
  const [copiedMd, setCopiedMd] = useState(false);

  // Hydration-safe load of resolved violation IDs per domain
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(
        `${RESOLVED_STORAGE_PREFIX}${report.domain}`
      );
      if (!raw) {
        setResolvedIds([]);
        return;
      }
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const validIds = new Set(report.violations.map((v) => v.id));
        setResolvedIds(
          parsed.filter(
            (id): id is string => typeof id === "string" && validIds.has(id)
          )
        );
      } else {
        setResolvedIds([]);
      }
    } catch {
      setResolvedIds([]);
    }
  }, [report.domain, report.violations]);

  const persistResolvedIds = (nextIds: string[]) => {
    setResolvedIds(nextIds);
    try {
      window.localStorage.setItem(
        `${RESOLVED_STORAGE_PREFIX}${report.domain}`,
        JSON.stringify(nextIds)
      );
    } catch {
      // Ignore quota / privacy mode errors
    }
  };

  const handleToggleResolved = (id: string) => {
    const exists = resolvedIds.includes(id);
    const next = exists
      ? resolvedIds.filter((item) => item !== id)
      : [...resolvedIds, id];
    persistResolvedIds(next);
  };

  const handleResetResolved = () => {
    persistResolvedIds([]);
  };

  const handleCopyDevHandoff = async () => {
    const md = buildDevHandoffMarkdown(report, resolvedIds);
    try {
      await navigator.clipboard.writeText(md);
      setCopiedMd(true);
      setTimeout(() => setCopiedMd(false), 1800);
    } catch {
      setCopiedMd(false);
    }
  };

  const sim = useMemo(
    () => computeSimulatedOutcome(report, resolvedIds),
    [report, resolvedIds]
  );

  const criticalCount = useMemo(
    () => report.violations.filter((v) => v.severity === "critical").length,
    [report.violations]
  );
  const highCount = useMemo(
    () => report.violations.filter((v) => v.severity === "high").length,
    [report.violations]
  );

  const filteredViolations = useMemo(() => {
    if (severityFilter === "all") return report.violations;
    return report.violations.filter((v) => v.severity === severityFilter);
  }, [report.violations, severityFilter]);

  const scrollToPaywall = () => {
    document
      .getElementById("cockpit-vietqr-gate")
      ?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="space-y-4">
      {/* Telemetry Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-hairline bg-surface px-4 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <Server
            className="h-3.5 w-3.5 text-obsidian-muted"
            aria-hidden="true"
          />
          <span className="font-mono font-semibold text-obsidian">
            {report.domain}
          </span>
          <span className="text-obsidian-subtle">·</span>
          <span className="text-obsidian-muted">{report.industryLabel}</span>
          <Badge
            variant={
              report.scanMode === "live"
                ? "emerald"
                : report.scanMode === "preset"
                ? "neutral"
                : "amber"
            }
          >
            {report.scanMode === "live"
              ? `Live HTML Scan (${report.telemetry.responseTimeMs}ms)`
              : report.scanMode === "preset"
              ? "Mẫu Ngành Chuẩn Hóa"
              : "Fallback Heuristic (WAF/Timeout)"}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-obsidian-muted tabular-nums">
          <span>
            HTTPS:{" "}
            <strong
              className={
                report.telemetry.httpsEnforced
                  ? "text-emerald"
                  : "text-crimson"
              }
            >
              {report.telemetry.httpsEnforced ? "OK" : "THIẾU"}
            </strong>
          </span>
          <span>
            HSTS:{" "}
            <strong
              className={
                report.telemetry.hstsPresent ? "text-emerald" : "text-amber"
              }
            >
              {report.telemetry.hstsPresent ? "BẬT" : "THIẾU"}
            </strong>
          </span>
          <span>
            Cookie Gate:{" "}
            <strong
              className={
                report.telemetry.cookieBannerDetected
                  ? "text-emerald"
                  : "text-crimson"
              }
            >
              {report.telemetry.cookieBannerDetected ? "CÓ" : "KHÔNG"}
            </strong>
          </span>
          {report.telemetry.scannedPages && report.telemetry.scannedPages.length > 0 ? (
            <span>
              Trang quét:{" "}
              <strong className="text-obsidian">
                {report.telemetry.scannedPages.length}
              </strong>
            </span>
          ) : null}
          <span>
            Forms:{" "}
            <strong className="text-obsidian">
              {report.telemetry.formCount}
            </strong>
          </span>
          {typeof report.telemetry.piiInputCount === "number" ? (
            <span>
              PII Inputs:{" "}
              <strong className="text-obsidian">
                {report.telemetry.piiInputCount}
              </strong>
            </span>
          ) : null}
        </div>
      </div>

      {report.telemetry.fallbackReason ? (
        <div className="flex items-center gap-2 rounded-lg border border-amber/30 bg-amber-soft px-4 py-2.5 text-xs text-obsidian">
          <AlertTriangle
            className="h-4 w-4 shrink-0 text-amber"
            aria-hidden="true"
          />
          <span>
            Lưu ý kỹ thuật: {report.telemetry.fallbackReason}. Báo cáo đang sử
            dụng khung đánh giá rủi ro chuẩn hóa theo ngành cho tên miền{" "}
            <strong className="font-mono">{report.domain}</strong>.
          </span>
        </div>
      ) : null}

      {/* Top Executive KPI Row: Radial Score + Penalty Exposure Bar */}
      <div className="grid gap-4 lg:grid-cols-[310px_1fr]">
        <ComplianceRadialScore
          score={report.score}
          riskTier={report.riskTier}
          violationCount={report.violations.length}
        />
        <PenaltyExposureBar
          fineMinVnd={report.fineMinVnd}
          fineMaxVnd={report.fineMaxVnd}
          criticalCount={criticalCount}
          highCount={highCount}
        />
      </div>

      {/* Cross-Border Tracker Map Strip */}
      <CrossBorderMapStrip
        domain={report.domain}
        trackers={report.trackers}
      />

      {/* 2nd-Hop Privacy Policy Audit, Security Headers & Multi-Page Deep Scan Scope */}
      <PolicyAuditCard
        policyAudit={report.telemetry.policyAudit}
        securityHeaders={report.telemetry.securityHeaders}
        piiInputCount={report.telemetry.piiInputCount}
        formCount={report.telemetry.formCount}
        httpsEnforced={report.telemetry.httpsEnforced}
        scannedPages={report.telemetry.scannedPages}
        deepScanEnabled={report.telemetry.deepScanEnabled}
      />

      {/* Interactive Remediation Simulator & Dev Handoff Strip */}
      <div className="rounded-lg border border-hairline bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-obsidian text-white">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              </div>
              <div>
                <div className="text-xs font-semibold text-obsidian">
                  Kế hoạch Vá lỗi &amp; Mô phỏng Điểm Tuân thủ
                </div>
                <div className="text-[11px] text-obsidian-muted">
                  Tích nút <strong className="text-obsidian">Chọn vá</strong>{" "}
                  từng lỗi bên dưới để xem điểm sau khắc phục &amp; mức phạt
                  giảm trừ.
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 rounded-md border border-hairline bg-canvas px-3 py-1.5 font-mono text-xs tabular-nums">
              <span className="text-obsidian-muted">Điểm:</span>
              <strong className="text-obsidian">{report.score}</strong>
              <ArrowRight
                className="h-3 w-3 text-obsidian-subtle"
                aria-hidden="true"
              />
              <strong
                className={
                  sim.scoreGain > 0 ? "text-emerald" : "text-obsidian"
                }
              >
                {sim.projectedScore}/100
              </strong>
              {sim.scoreGain > 0 ? (
                <Badge variant="emerald" className="font-mono text-[10px]">
                  +{sim.scoreGain} điểm
                </Badge>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2 rounded-md border border-hairline bg-canvas px-3 py-1.5 font-mono text-xs tabular-nums">
              <span className="text-obsidian-muted">Giảm rủi ro phạt:</span>
              {sim.fineMaxSaved > 0 ? (
                <strong className="text-emerald">
                  -{formatVndCompact(sim.fineMinSaved)} đến -
                  {formatVndCompact(sim.fineMaxSaved)}
                </strong>
              ) : (
                <span className="text-obsidian-subtle">
                  Còn lại {formatVndRange(sim.remainingFineMin, sim.remainingFineMax)}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {sim.resolvedCount > 0 ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleResetResolved}
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Đặt lại ({sim.resolvedCount}/{sim.totalCount})
              </Button>
            ) : null}
            <Button
              variant="secondary"
              size="sm"
              onClick={handleCopyDevHandoff}
              disabled={isPaywallLocked}
              title={
                isPaywallLocked
                  ? "Mở khóa để sao chép toàn bộ Checklist Dev (.MD)"
                  : "Sao chép Checklist Markdown cho Jira / Linear / GitHub"
              }
            >
              {copiedMd ? (
                <>
                  <Check
                    className="h-3.5 w-3.5 text-emerald"
                    aria-hidden="true"
                  />
                  Đã chép Task (.MD)
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Chép Task Dev (.MD)
                </>
              )}
            </Button>
          </div>
        </div>
      </div>

      {/* Violations Section */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-obsidian">
              Danh sách Vi phạm &amp; Hướng dẫn Vá lỗi (
              {filteredViolations.length})
            </h2>
            {isPaywallLocked && report.violations.length > 2 ? (
              <Badge variant="amber">
                Đang hiển thị 2/{report.violations.length} lỗi miễn phí
              </Badge>
            ) : null}
          </div>

          <div className="flex items-center gap-1 rounded-md border border-hairline bg-surface p-0.5 text-xs">
            {(
              [
                { id: "all", label: "Tất cả" },
                { id: "critical", label: "Nghiêm trọng" },
                { id: "high", label: "Cảnh báo cao" },
                { id: "medium", label: "Cần bổ sung" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSeverityFilter(opt.id)}
                className={`rounded px-2.5 py-1 font-medium transition-colors ${
                  severityFilter === opt.id
                    ? "bg-obsidian text-white"
                    : "text-obsidian-muted hover:text-obsidian"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Column Header Bar on Desktop */}
        <div className="hidden px-4 text-[11px] font-semibold uppercase tracking-wider text-obsidian-subtle md:grid md:grid-cols-[118px_minmax(0,1fr)_220px_175px_128px] md:gap-2.5">
          <span>Mức độ</span>
          <span>Lỗi vi phạm</span>
          <span>Căn cứ pháp lý</span>
          <span className="text-right">Khung phạt NĐ 330</span>
          <span className="text-right">Thao tác</span>
        </div>

        {filteredViolations.length === 0 ? (
          <div className="flex items-center gap-2.5 rounded-lg border border-emerald/25 bg-emerald-soft px-4 py-4 text-xs text-obsidian">
            <ShieldCheck
              className="h-4 w-4 text-emerald"
              aria-hidden="true"
            />
            Không ghi nhận vi phạm nào ở nhóm mức độ đang chọn.
          </div>
        ) : (
          <div className="space-y-2">
            {filteredViolations.map((v, idx) => {
              const rowLocked = isPaywallLocked && idx >= 2;
              return (
                <ViolationRow
                  key={v.id}
                  violation={v}
                  index={idx}
                  locked={rowLocked}
                  onUnlockClick={scrollToPaywall}
                  resolved={!rowLocked && resolvedIds.includes(v.id)}
                  onToggleResolved={rowLocked ? undefined : handleToggleResolved}
                />
              );
            })}
          </div>
        )}

        {/* Embedded VietQR Paywall Card when locked */}
        {isPaywallLocked && report.violations.length > 2 ? (
          <div id="cockpit-vietqr-gate" className="pt-2">
            <VietQrCard
              domain={report.domain}
              selectedPlan={selectedPlan}
              onSelectPlan={onSelectPlan}
              onUnlocked={onUnlocked}
              compact
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
