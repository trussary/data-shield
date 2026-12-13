"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ComplianceEvaluation, DossierState } from "@/lib/types";
import { evaluateRiskAudit } from "@/lib/compliance-engine";
import { VENDOR_DPA_URLS } from "@/lib/tech-scanner";
import { PlatformModuleId } from "@/components/modules/OverviewModule";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FileDown,
  FileWarning,
  Plus,
  Send,
  ShieldCheck,
  TrendingDown,
} from "lucide-react";

interface SubmissionGuidePanelProps {
  state: DossierState;
  evaluation: ComplianceEvaluation;
  onAddSecurityMeasure: (measure: string) => void;
  onExportDocx: () => void;
  onSwitchModule?: (mod: PlatformModuleId) => void;
}

const CHECKLIST_STORAGE_KEY = "data_shield_a05_submission_steps_v1";

function riskTierLabel(score: number): { label: string; tone: "crimson" | "amber" | "emerald"; bar: string } {
  if (score >= 65) return { label: "Rủi ro cao", tone: "crimson", bar: "bg-[#E11D48]" };
  if (score >= 35) return { label: "Trung bình", tone: "amber", bar: "bg-[#D97706]" };
  return { label: "An toàn", tone: "emerald", bar: "bg-[#059669]" };
}

export function SubmissionGuidePanel({
  state,
  evaluation,
  onAddSecurityMeasure,
  onExportDocx,
  onSwitchModule,
}: SubmissionGuidePanelProps) {
  const [completedStepIds, setCompletedStepIds] = useState<string[]>([]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(CHECKLIST_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setCompletedStepIds(parsed);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleStep = (id: string) => {
    if (id === "step-complete" && evaluation.missingFields.length > 0) {
      return;
    }
    setCompletedStepIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      try {
        localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const riskItems = useMemo(() => evaluateRiskAudit(state, evaluation), [state, evaluation]);
  const issueCount = riskItems.filter((r) => r.severity !== "ok").length;
  const okCount = riskItems.filter((r) => r.severity === "ok").length;

  // Inherent vs Residual Risk Score (CNIL PIA inspired visual reduction)
  const riskMetrics = useMemo(() => {
    const highRiskVendors = evaluation.crossBorderVendors.filter((v) => v.riskLevel === "high").length;
    const inherent = Math.min(
      95,
      20 +
        evaluation.sensitiveDataCount * 12 +
        evaluation.crossBorderVendors.length * 7 +
        highRiskVendors * 10 +
        (state.company.estimatedDataSubjects >= 100000 ? 12 : 4)
    );

    const mitigation =
      Math.min(42, state.securityMeasures.length * 7) +
      (evaluation.dpoStatus !== "non_compliant" ? 14 : 0) +
      (issueCount === 0 ? 12 : 0);

    const residual = Math.max(12, inherent - mitigation);
    const reductionPct = Math.round(((inherent - residual) / inherent) * 100);
    return { inherent, residual, reductionPct };
  }, [evaluation, state.securityMeasures.length, state.company.estimatedDataSubjects, issueCount]);

  const inherentMeta = riskTierLabel(riskMetrics.inherent);
  const residualMeta = riskTierLabel(riskMetrics.residual);

  const dpaLinks = useMemo(
    () =>
      evaluation.crossBorderVendors
        .map((v) => ({
          id: v.id,
          name: v.shortName,
          url: v.dpaUrl || VENDOR_DPA_URLS[v.id],
        }))
        .filter((x): x is { id: string; name: string; url: string } => Boolean(x.url)),
    [evaluation.crossBorderVendors]
  );

  const submissionSteps = useMemo(() => {
    const cbNames = evaluation.crossBorderVendors.map((v) => v.shortName).join(", ");
    return [
      {
        id: "step-complete",
        title: "Hoàn thiện 4 biểu mẫu A05 & Xuất file .DOCX",
        detail:
          evaluation.missingFields.length === 0
            ? "Hồ sơ đã đạt 100/100 điểm. Sẵn sàng tải xuống và rà soát bản in A4."
            : `Còn ${evaluation.missingFields.length} mục bắt buộc cần bổ sung trước khi tải file.`,
        autoDone: evaluation.missingFields.length === 0,
      },
      {
        id: "step-sign",
        title: "Ký & đóng dấu pháp nhân (hoặc ký số USB Token)",
        detail: `Người đại diện (${state.company.legalRepName || "Chưa nhập"}) ký Mẫu 01, Mẫu 02${
          evaluation.requiresTia ? ", Mẫu 03 (TIA)" : ""
        } và Quyết định bổ nhiệm DPO (Mẫu 04).`,
      },
      {
        id: "step-dpa",
        title: evaluation.requiresTia
          ? `Đính kèm phụ lục DPA/SCC (${evaluation.crossBorderVendors.length} đối tác quốc tế)`
          : "Lưu phụ lục bảo mật nội địa (Không cần TIA)",
        detail: evaluation.requiresTia
          ? `Tải bản PDF thỏa thuận DPA/SCC từ các đường dẫn chính thức bên dưới cho: ${cbNames}.`
          : "100% hạ tầng đặt tại Việt Nam — chỉ cần đính kèm điều khoản bảo mật với bên xử lý nội địa.",
      },
      {
        id: "step-submit",
        title: `Nộp hồ sơ tới Cục A05 trước ngày ${evaluation.deadlineDateFormatted}`,
        detail:
          "Nộp trực tuyến qua Cổng thông tin Quốc gia về bảo vệ DLCN (baovedlcn.gov.vn) hoặc gửi 01 bộ bản chính tới Cục A05 — Bộ Công an (47 Phạm Văn Đồng, Cầu Giấy, Hà Nội).",
      },
      {
        id: "step-archive",
        title: "Lưu hồ sơ tại doanh nghiệp & Cập nhật khi đổi Tech Stack",
        detail:
          "Lưu 01 bộ gốc phục vụ kiểm tra định kỳ của Bộ Công an; gửi thông báo cập nhật trong 10 ngày khi bổ sung nhà cung cấp quốc tế mới hoặc thay đổi DPO.",
      },
    ];
  }, [state.company.legalRepName, evaluation]);

  const isStepDone = (s: { id: string; autoDone?: boolean }) =>
    s.id === "step-complete"
      ? Boolean(s.autoDone)
      : completedStepIds.includes(s.id) || Boolean(s.autoDone);

  const doneChecklistCount = submissionSteps.filter(isStepDone).length;

  return (
    <div className="space-y-4">
      {/* ================================================================= */}
      {/* CARD 1: VISUAL RISK REDUCTION (BEFORE vs AFTER CONTROLS)          */}
      {/* ================================================================= */}
      <div className="rounded-2xl border border-[#E5ECF4] bg-white p-4 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
              <TrendingDown className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#0F172A]">
                Ma trận Giảm thiểu Rủi ro
              </h3>
              <p className="text-xs text-[#64748B]">
                So sánh trước & sau khi áp dụng {state.securityMeasures.length} biện pháp bảo vệ
              </p>
            </div>
          </div>
          <Badge tone="emerald" className="tabular-nums">
            Giảm {riskMetrics.reductionPct}% rủi ro
          </Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-11 gap-2.5 items-center rounded-xl border border-[#E5ECF4] bg-[#F8FAFC] p-3">
          {/* Before */}
          <div className="sm:col-span-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#475569]">Rủi ro gốc (Chưa bảo vệ)</span>
              <Badge tone={inherentMeta.tone} className="tabular-nums">
                {riskMetrics.inherent}/100
              </Badge>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
              <div
                className={`h-full rounded-full transition-all duration-300 ${inherentMeta.bar}`}
                style={{ width: `${riskMetrics.inherent}%` }}
              />
            </div>
            <div className="text-[11px] text-[#64748B]">{inherentMeta.label}</div>
          </div>

          <div className="hidden sm:flex sm:col-span-1 justify-center text-[#94A3B8]">
            <ArrowRight className="h-4 w-4" />
          </div>

          {/* After */}
          <div className="sm:col-span-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#0F172A]">Rủi ro còn lại (Sau bảo vệ)</span>
              <Badge tone={residualMeta.tone} className="tabular-nums">
                {riskMetrics.residual}/100
              </Badge>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
              <div
                className={`h-full rounded-full transition-all duration-300 ${residualMeta.bar}`}
                style={{ width: `${riskMetrics.residual}%` }}
              />
            </div>
            <div className="text-[11px] text-[#475569] font-medium">{residualMeta.label}</div>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* CARD 2: AUTOMATED RISK AUDIT & 1-CLICK REMEDIATION                */}
      {/* ================================================================= */}
      <div className="rounded-2xl border border-[#E5ECF4] bg-white p-4 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#F1F5F9]">
          <div className="flex items-center gap-2">
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                issueCount > 0 ? "bg-[#FFF1F2] text-[#E11D48]" : "bg-[#ECFDF5] text-[#059669]"
              }`}
            >
              {issueCount > 0 ? (
                <AlertTriangle className="h-4 w-4" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#0F172A]">
                Rà soát rủi ro tự động
              </h3>
              <p className="text-xs text-[#64748B]">
                Bấm bổ sung biện pháp để giảm điểm rủi ro & cập nhật Mẫu 02
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 tabular-nums">
            {issueCount > 0 && <Badge tone="crimson">{issueCount} cần khắc phục</Badge>}
            <Badge tone="emerald">{okCount} đạt chuẩn</Badge>
          </div>
        </div>

        <div className="space-y-2">
          {riskItems.map((item) => (
            <div
              key={item.id}
              className={`rounded-xl border p-3 text-xs transition-colors ${
                item.severity === "high"
                  ? "border-[#FECDD3] bg-[#FFF1F2]/70 text-[#881337]"
                  : item.severity === "medium"
                  ? "border-[#FDE68A] bg-[#FFFBEB]/80 text-[#92400E]"
                  : "border-[#A7F3D0] bg-[#ECFDF5]/60 text-[#065F46]"
              }`}
            >
              <div className="flex items-start gap-2.5">
                {item.severity === "high" ? (
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-[#E11D48]" />
                ) : item.severity === "medium" ? (
                  <FileWarning className="h-4 w-4 shrink-0 mt-0.5 text-[#D97706]" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-[#059669]" />
                )}

                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="font-semibold">{item.title}</span>
                    <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-medium text-[#475569] border border-black/5">
                      {item.legalRef}
                    </span>
                  </div>
                  <p className="mt-1 opacity-90 leading-relaxed">{item.detail}</p>

                  {(() => {
                    const moduleAction: {
                      mod: PlatformModuleId;
                      label: string;
                    } | null =
                      item.id === "risk-ai-cb"
                        ? { mod: "pii", label: "Mở PII Shield AI →" }
                        : item.id === "risk-ads-optin"
                        ? { mod: "consent", label: "Mở Consent Vault →" }
                        : item.id === "risk-tia-dpa"
                        ? { mod: "contract", label: "Mở Hợp đồng DPA →" }
                        : item.id === "risk-breach-72h"
                        ? { mod: "dsar", label: "Mở DSAR 48h Desk →" }
                        : null;

                    if (!item.recommendedMeasure && !moduleAction) return null;

                    return (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {item.recommendedMeasure && (
                          <button
                            type="button"
                            onClick={() => onAddSecurityMeasure(item.recommendedMeasure!)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#BFDBFE] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8] hover:bg-[#EFF6FF] transition-colors shadow-2xs cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                            <span>Bổ sung vào Mẫu 02 DPIA</span>
                          </button>
                        )}
                        {moduleAction && onSwitchModule && (
                          <button
                            type="button"
                            onClick={() => onSwitchModule(moduleAction.mod)}
                            className="inline-flex items-center gap-1 rounded-lg border border-black/10 bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-[#334155] hover:border-[#93C5FD] hover:text-[#1D4ED8] transition-colors shadow-2xs cursor-pointer"
                          >
                            <span>{moduleAction.label}</span>
                          </button>
                        )}
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ================================================================= */}
      {/* CARD 3: 5-STEP A05 SUBMISSION CHECKLIST + OFFICIAL DPA LINKS      */}
      {/* ================================================================= */}
      <div className="rounded-2xl border border-[#E5ECF4] bg-white p-4 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#F1F5F9]">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
              <ClipboardCheck className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#0F172A]">
                Lộ trình 5 bước nộp Cục A05
              </h3>
              <p className="text-xs text-[#64748B]">
                Tự động lưu tiến độ trên trình duyệt
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Badge tone="steel" className="tabular-nums">
              {doneChecklistCount}/{submissionSteps.length}
            </Badge>
            <Button size="sm" variant="emerald" onClick={onExportDocx}>
              <FileDown className="h-3.5 w-3.5" />
              <span>Tải .DOCX</span>
            </Button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
          <div
            className="h-full rounded-full bg-[#2563EB] transition-all duration-300"
            style={{ width: `${(doneChecklistCount / submissionSteps.length) * 100}%` }}
          />
        </div>

        <div className="space-y-2">
          {submissionSteps.map((step, index) => {
            const isChecked = isStepDone(step);
            return (
              <div key={step.id} className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => toggleStep(step.id)}
                  className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-all cursor-pointer ${
                    isChecked
                      ? "border-[#A7F3D0] bg-[#ECFDF5]/40"
                      : "border-[#E5ECF4] bg-white hover:border-[#CBD5E1] hover:bg-[#F8FAFC]"
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold transition-colors ${
                      isChecked
                        ? "border-[#059669] bg-[#059669] text-white"
                        : "border-[#CBD5E1] bg-white text-[#64748B]"
                    }`}
                  >
                    {isChecked ? <Check className="h-3 w-3 stroke-[3]" /> : index + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div
                      className={`text-xs font-semibold ${
                        isChecked
                          ? "text-[#065F46] line-through decoration-[#059669]/40"
                          : "text-[#0F172A]"
                      }`}
                    >
                      {step.title}
                    </div>
                    <p className="mt-0.5 text-[11.5px] text-[#64748B] leading-relaxed">
                      {step.detail}
                    </p>
                  </div>
                </button>

                {/* Official Vendor DPA/SCC Quick Links directly under Step 3 */}
                {step.id === "step-dpa" && dpaLinks.length > 0 && (
                  <div className="pl-8 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-medium text-[#64748B]">Tải nhanh DPA/SCC:</span>
                    {dpaLinks.map((link) => (
                      <a
                        key={link.id}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-medium text-[#1D4ED8] hover:bg-[#DBEAFE] transition-colors"
                      >
                        <span>{link.name}</span>
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-2 rounded-xl bg-[#F8FAFC] border border-[#E5ECF4] px-3 py-2 text-[11px] text-[#475569]">
          <Send className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
          <span>
            <strong>Địa chỉ tiếp nhận:</strong> Cục An ninh mạng và phòng, chống tội phạm sử dụng công nghệ cao (A05) — 47 Phạm Văn Đồng, Cầu Giấy, Hà Nội.
          </span>
        </div>
      </div>
    </div>
  );
}
