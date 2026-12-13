"use client";

import React from "react";
import { ComplianceEvaluation, DossierState, MissingFieldItem, RiskAuditItem } from "@/lib/types";
import { evaluateRiskAudit } from "@/lib/compliance-engine";
import { Badge, BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Cookie,
  FileDown,
  FileSignature,
  FileText,
  Globe2,
  Radar,
  Scale,
  Shield,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type { QuestionnaireStep } from "@/components/QuestionnairePane";

export type PlatformModuleId =
  | "overview"
  | "webscan"
  | "dpia"
  | "consent"
  | "dsar"
  | "pii"
  | "contract"
  | "marketplace";

interface OverviewModuleProps {
  state: DossierState;
  evaluation: ComplianceEvaluation;
  consentRecordCount: number;
  dsarOpenCount: number;
  piiShieldEnabled: boolean;
  onSelectModule: (mod: PlatformModuleId) => void;
  onOpenDpiaStep: (step: QuestionnaireStep) => void;
  onExportDocx: () => void;
}

interface PriorityAction {
  id: string;
  title: string;
  detail: string;
  tag: string;
  severity: "critical" | "warning";
  label: string;
  module: PlatformModuleId;
  step?: QuestionnaireStep;
  cta: string;
}

const SECTION_ACTION: Record<
  MissingFieldItem["section"],
  { module: PlatformModuleId; step: QuestionnaireStep; detail: string; cta: string }
> = {
  company: {
    module: "dpia",
    step: "company",
    detail: "Điền đúng theo Giấy chứng nhận đăng ký doanh nghiệp.",
    cta: "Điền thông tin",
  },
  data: {
    module: "dpia",
    step: "data",
    detail: "Chọn đúng các nhóm dữ liệu hệ thống đang thu thập.",
    cta: "Chọn dữ liệu",
  },
  vendors: {
    module: "dpia",
    step: "vendors",
    detail: "Khai báo nơi lưu trữ dữ liệu và nhà cung cấp đang dùng.",
    cta: "Khai báo hạ tầng",
  },
  dpo: {
    module: "dpia",
    step: "dpo",
    detail: "Chỉ định DPO đủ chuẩn NĐ 356 hoặc chọn phương án thuê vDPO.",
    cta: "Xử lý DPO",
  },
};

const RISK_ACTION: Record<
  string,
  { module: PlatformModuleId; step?: QuestionnaireStep; detail: string; cta: string }
> = {
  "risk-ai-cb": {
    module: "pii",
    detail: "Bật PII Shield và ghi nhận biện pháp che dữ liệu vào hồ sơ DPIA.",
    cta: "Ghi nhận biện pháp",
  },
  "risk-ads-optin": {
    module: "consent",
    detail: "Bật banner xin đồng ý cookie trước khi chạy pixel quảng cáo.",
    cta: "Mở sổ cái đồng ý",
  },
  "risk-children": {
    module: "dpia",
    step: "data",
    detail: "Bổ sung quy trình xác minh độ tuổi và đồng ý của người giám hộ.",
    cta: "Bổ sung hồ sơ",
  },
  "risk-sensitive-enc": {
    module: "dpia",
    step: "dpo",
    detail: "Ghi nhận mã hóa AES-256 và phân quyền tối thiểu vào hồ sơ.",
    cta: "Bổ sung biện pháp",
  },
  "risk-breach-72h": {
    module: "dpia",
    step: "dpo",
    detail: "Thêm quy trình báo cáo sự cố trong 72 giờ tới Cục A05.",
    cta: "Bổ sung quy trình",
  },
  "risk-tia-dpa": {
    module: "contract",
    detail: "Ký DPA/SCC với toàn bộ đối tác nhận dữ liệu nước ngoài.",
    cta: "Soát hợp đồng",
  },
  "risk-dpo": {
    module: "dpia",
    step: "dpo",
    detail: "Hoàn tất tư cách DPO để Cục A05 tiếp nhận hồ sơ.",
    cta: "Xử lý DPO",
  },
};

export function OverviewModule({
  state,
  evaluation,
  consentRecordCount,
  dsarOpenCount,
  piiShieldEnabled,
  onSelectModule,
  onOpenDpiaStep,
  onExportDocx,
}: OverviewModuleProps) {
  const riskItems: RiskAuditItem[] = evaluateRiskAudit(state, evaluation);
  const openRisks = riskItems.filter((r) => r.severity !== "ok");
  const criticalRisks = openRisks.filter((r) => r.severity === "high");
  const missing = evaluation.missingFields;
  /** All 4 statutory sections are filled in. */
  const formsComplete = missing.length === 0;
  /** Ready to submit: forms complete and no open legal risk. */
  const isReady = formsComplete && openRisks.length === 0;

  /* ---------------------------------------------------------------- */
  /* Priorities: mandatory gaps first, then legal risks.               */
  /* ---------------------------------------------------------------- */
  const priorities: PriorityAction[] = [
    ...missing
      .slice()
      .sort((a, b) => (a.severity === b.severity ? 0 : a.severity === "critical" ? -1 : 1))
      .map((item) => {
        const target = SECTION_ACTION[item.section];
        return {
          id: item.id,
          title: item.label,
          detail: target.detail,
          tag: item.a05Ref,
          severity: item.severity === "critical" ? "critical" : "warning",
          label: item.severity === "critical" ? "Bắt buộc" : "Nên bổ sung",
          module: target.module,
          step: target.step,
          cta: target.cta,
        } satisfies PriorityAction;
      }),
    ...openRisks
      .filter((risk) => RISK_ACTION[risk.id])
      .map((risk) => {
        const target = RISK_ACTION[risk.id];
        return {
          id: risk.id,
          title: risk.title,
          detail: target.detail,
          tag: risk.legalRef,
          severity: risk.severity === "high" ? "critical" : "warning",
          label: risk.severity === "high" ? "Rủi ro cao" : "Nên sửa",
          module: target.module,
          step: target.step,
          cta: target.cta,
        } satisfies PriorityAction;
      }),
  ].slice(0, 4);

  const handleAction = (action: PriorityAction) => {
    if (action.step && action.module === "dpia") {
      onOpenDpiaStep(action.step);
      return;
    }
    onSelectModule(action.module);
  };

  /* ---------------------------------------------------------------- */
  /* Score pillars (the 4 statutory sections of form A05)              */
  /* ---------------------------------------------------------------- */
  const pillars: {
    label: string;
    step: QuestionnaireStep;
    done: boolean;
    note: string;
  }[] = [
    {
      label: "Thông tin doanh nghiệp",
      step: "company",
      done: !missing.some((m) => m.section === "company"),
      note: "Mẫu 01",
    },
    {
      label: "Dữ liệu cá nhân xử lý",
      step: "data",
      done: state.selectedDataCategoryIds.length > 0,
      note: `${state.selectedDataCategoryIds.length} nhóm`,
    },
    {
      label: "Hạ tầng & nhà cung cấp",
      step: "vendors",
      done: state.selectedVendorIds.length > 0,
      note: `${state.selectedVendorIds.length} dịch vụ`,
    },
    {
      label: "DPO & biện pháp bảo vệ",
      step: "dpo",
      done: evaluation.dpoStatus !== "non_compliant",
      note: evaluation.dpoStatus === "exempt" ? "Miễn trừ" : "Mẫu 04",
    },
  ];

  /* ---------------------------------------------------------------- */
  /* Gauge math                                                        */
  /* ---------------------------------------------------------------- */
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - evaluation.score / 100);
  const gaugeColor =
    evaluation.score >= 85 ? "#059669" : evaluation.score >= 60 ? "#2563EB" : "#E11D48";
  const scoreTone: BadgeTone = isReady
    ? "emerald"
    : formsComplete
    ? "steel"
    : evaluation.score >= 60
    ? "amber"
    : "crimson";

  const elapsedRatio = Math.min(100, Math.max(0, (evaluation.daysElapsed / 60) * 100));
  const isUrgent = evaluation.isOverdue || evaluation.daysRemaining <= 15;
  const startDateFormatted = (() => {
    const parts = (state.company.processingStartDate || "").split("-");
    return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : "—";
  })();

  const modules: {
    id: PlatformModuleId;
    stage: string;
    title: string;
    desc: string;
    metric: string;
    tone: BadgeTone;
    icon: React.ComponentType<{ className?: string }>;
    cta: string;
  }[] = [
    {
      id: "webscan",
      stage: "Bước 1 · Phát hiện",
      title: "Quét website",
      desc: "Biết website đang gửi dữ liệu khách hàng tới đâu và thiếu những gì trước khi lập hồ sơ.",
      metric: "Quét tức thì",
      tone: "steel",
      icon: Radar,
      cta: "Quét ngay",
    },
    {
      id: "dpia",
      stage: "Bước 2 · Hồ sơ pháp lý",
      title: "Hồ sơ DPIA & TIA",
      desc: "Khai báo 4 mục, xuất trọn bộ 4 biểu mẫu A05 cùng sơ đồ luồng dữ liệu.",
      metric: `${evaluation.score}/100 · ${evaluation.crossBorderVendors.length} TIA`,
      tone: missing.length === 0 ? "emerald" : "crimson",
      icon: FileText,
      cta: "Mở hồ sơ",
    },
    {
      id: "contract",
      stage: "Bước 3 · Đối tác",
      title: "Hợp đồng & DPA",
      desc: "Soát điều khoản bảo vệ dữ liệu, thời hạn báo sự cố và điều khoản cấm huấn luyện AI.",
      metric: `${evaluation.crossBorderVendors.length} đối tác cần DPA`,
      tone: evaluation.crossBorderVendors.length > 0 ? "amber" : "emerald",
      icon: FileSignature,
      cta: "Soát hợp đồng",
    },
    {
      id: "consent",
      stage: "Bước 4 · Vận hành",
      title: "Sổ cái đồng ý",
      desc: "Bằng chứng người dùng đã đồng ý, niêm phong SHA-256, không thể sửa sau khi ghi.",
      metric: `${consentRecordCount} biên nhận`,
      tone: consentRecordCount > 0 ? "emerald" : "slate",
      icon: Cookie,
      cta: "Xem sổ cái",
    },
    {
      id: "dsar",
      stage: "Bước 4 · Vận hành",
      title: "Yêu cầu dữ liệu",
      desc: "Theo dõi yêu cầu truy cập / xóa dữ liệu và giữ đúng hạn 48 giờ theo luật.",
      metric: dsarOpenCount > 0 ? `${dsarOpenCount} đang mở` : "Không còn tồn",
      tone: dsarOpenCount > 0 ? "amber" : "emerald",
      icon: ClipboardCheck,
      cta: "Mở bàn xử lý",
    },
    {
      id: "pii",
      stage: "Bước 4 · Vận hành",
      title: "PII Shield cho AI",
      desc: "Che CCCD, số điện thoại, tài khoản ngân hàng trước khi gửi dữ liệu sang mô hình AI.",
      metric: piiShieldEnabled ? "Đã ghi nhận" : "Chưa ghi nhận",
      tone: piiShieldEnabled ? "emerald" : "amber",
      icon: Shield,
      cta: "Kiểm tra",
    },
  ];

  const pipeline: {
    id: PlatformModuleId;
    title: string;
    meta: string;
    state: "done" | "current" | "todo";
  }[] = [
    {
      id: "webscan",
      title: "Phát hiện",
      meta: "Quét website & tracker",
      state: "todo",
    },
    {
      id: "dpia",
      title: "Soạn hồ sơ",
      meta: formsComplete
        ? openRisks.length > 0
          ? `Đủ mẫu · ${openRisks.length} rủi ro`
          : "Đã đủ 4 biểu mẫu"
        : `Còn ${missing.length} mục`,
      state: formsComplete && openRisks.length === 0 ? "done" : "current",
    },
    {
      id: "contract",
      title: "Đối tác & DPA",
      meta:
        evaluation.crossBorderVendors.length > 0
          ? `${evaluation.crossBorderVendors.length} đối tác cần soát`
          : "Không có đối tác nước ngoài",
      state: evaluation.crossBorderVendors.length > 0 ? "todo" : "done",
    },
    {
      id: "consent",
      title: "Vận hành",
      meta: `${consentRecordCount} biên nhận · ${dsarOpenCount} yêu cầu mở`,
      state: consentRecordCount > 0 && dsarOpenCount === 0 ? "done" : "todo",
    },
    {
      id: "dpia",
      title: "Nộp hồ sơ A05",
      meta: isReady
        ? "Sẵn sàng nộp"
        : formsComplete
        ? "Cần xử lý rủi ro"
        : "Chưa đủ điều kiện",
      state: isReady ? "current" : "todo",
    },
  ];

  return (
    <div className="space-y-4">
      {/* ------------------------------------------------------------------ */}
      {/* STATUS + SCORE                                                     */}
      {/* ------------------------------------------------------------------ */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className="ds-panel ds-rise relative overflow-hidden p-5 sm:p-6 lg:col-span-2">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-[#2563EB]/[0.06] blur-2xl"
          />

          <div className="relative">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="steel" dot>
                Trung tâm điều hành
              </Badge>
              <Badge tone={isReady ? "emerald" : criticalRisks.length > 0 ? "crimson" : "amber"} dot>
                {isReady
                  ? "Tuân thủ tốt"
                  : openRisks.length > 0
                  ? `${openRisks.length} rủi ro đang mở`
                  : "Còn mục cần bổ sung"}
              </Badge>
            </div>

            <h1 className="ds-display ds-rise mt-3 text-[23px] leading-[1.2] sm:text-[27px]">
              {isReady
                ? "Hồ sơ đã sẵn sàng nộp"
                : formsComplete
                ? "Đủ 4 biểu mẫu, còn rủi ro cần xử lý"
                : "Hồ sơ chưa đủ điều kiện nộp"}
            </h1>
            <p className="mt-1.5 max-w-[52ch] text-[13px] leading-relaxed text-[#5B6B84]">
              {isReady
                ? "Bộ 4 biểu mẫu A05 đã hoàn tất và không còn rủi ro mở. Bạn có thể xuất .DOCX, ký duyệt và nộp Cục A05."
                : formsComplete
                ? `Đã đủ 4 biểu mẫu A05. Còn ${openRisks.length} điểm rủi ro pháp lý nên xử lý trước khi nộp để tránh bị yêu cầu giải trình.`
                : `Còn ${missing.length} mục bắt buộc cần bổ sung trước khi Cục A05 tiếp nhận hồ sơ.`}
            </p>

            {/* Deadline */}
            <div className="mt-5 rounded-xl border border-[#E3E9F2] bg-[#F8FAFC] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#5B6B84]">
                  <CalendarClock className="h-3.5 w-3.5 text-[#94A3B8]" />
                  Hạn nộp A05 — 60 ngày kể từ ngày bắt đầu xử lý
                </span>
                <span
                  className={`ds-num text-[12.5px] font-semibold ${
                    isUrgent ? "text-[#E11D48]" : "text-[#0B1220]"
                  }`}
                >
                  {evaluation.isOverdue
                    ? `Quá hạn ${Math.abs(evaluation.daysRemaining)} ngày`
                    : `Còn ${evaluation.daysRemaining} ngày`}
                  <span className="ml-1 font-normal text-[#94A3B8]">
                    · {evaluation.deadlineDateFormatted}
                  </span>
                </span>
              </div>
              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E3E9F2]">
                <div
                  className={`h-full rounded-full transition-[width] duration-700 ${
                    isUrgent ? "bg-[#E11D48]" : elapsedRatio > 60 ? "bg-[#D97706]" : "bg-[#2563EB]"
                  }`}
                  style={{ width: `${Math.max(2, elapsedRatio)}%` }}
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[10.5px] text-[#94A3B8]">
                <span>Bắt đầu xử lý {startDateFormatted}</span>
                <span>Đã dùng {Math.min(60, evaluation.daysElapsed)}/60 ngày</span>
              </div>
            </div>

            {/* Key facts */}
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
              {[
                {
                  icon: Globe2,
                  label: "Dữ liệu ra nước ngoài",
                  value: `${evaluation.crossBorderVendors.length} luồng`,
                  note: evaluation.requiresTia ? "Bắt buộc lập TIA" : "Không phát sinh",
                  alarm: evaluation.requiresTia,
                },
                {
                  icon: ShieldAlert,
                  label: "Dữ liệu nhạy cảm",
                  value: `${evaluation.sensitiveDataCount} nhóm`,
                  note: evaluation.hasSensitiveData ? "Cần bảo vệ tăng cường" : "Không có",
                  alarm: evaluation.hasSensitiveData,
                },
                {
                  icon: ShieldCheck,
                  label: "Nhân sự DPO",
                  value:
                    evaluation.dpoStatus === "compliant"
                      ? "Hợp lệ"
                      : evaluation.dpoStatus === "exempt"
                      ? "Miễn trừ"
                      : "Chưa đạt",
                  note:
                    evaluation.dpoStatus === "non_compliant"
                      ? "A05 sẽ từ chối hồ sơ"
                      : "Đúng chuẩn NĐ 356",
                  alarm: evaluation.dpoStatus === "non_compliant",
                },
              ].map((fact) => {
                const Icon = fact.icon;
                return (
                  <div
                    key={fact.label}
                    className="flex items-start gap-2.5 rounded-xl border border-[#EEF2F7] bg-white px-3 py-2.5"
                  >
                    <span
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                        fact.alarm ? "bg-[#FFF1F2] text-[#E11D48]" : "bg-[#ECFDF5] text-[#059669]"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[10.5px] font-medium text-[#94A3B8]">{fact.label}</div>
                      <div className="ds-num text-[13px] font-semibold text-[#0B1220]">
                        {fact.value}
                      </div>
                      <div
                        className={`text-[10.5px] ${
                          fact.alarm ? "text-[#BE123C]" : "text-[#64748B]"
                        }`}
                      >
                        {fact.note}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Primary actions */}
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <Button size="lg" variant="primary" onClick={() => onSelectModule("dpia")}>
                <FileText className="h-4 w-4" />
                {isReady
                  ? "Xem lại hồ sơ A05"
                  : formsComplete
                  ? "Xử lý rủi ro còn lại"
                  : `Hoàn tất hồ sơ (${missing.length} mục)`}
              </Button>
              <Button size="lg" variant="outline" onClick={onExportDocx}>
                <FileDown className="h-4 w-4" />
                Xuất .DOCX
              </Button>
              <Button size="lg" variant="ghost" onClick={() => onSelectModule("marketplace")}>
                <Scale className="h-4 w-4" />
                Gửi luật sư
              </Button>
            </div>
          </div>
        </section>

        {/* Score panel */}
        <section className="ds-panel ds-rise flex flex-col p-5">
          <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
            <div className="min-w-0">
              <div className="ds-eyebrow">Điểm hồ sơ</div>
              <div className="mt-0.5 text-[12.5px] text-[#5B6B84]">Mức hoàn thiện A05</div>
            </div>
            <Badge tone={scoreTone}>
              {isReady ? "Sẵn sàng" : formsComplete ? "Đủ biểu mẫu" : "Chưa đạt"}
            </Badge>
          </div>

          <div className="mt-3 flex items-center justify-center">
            <div className="relative h-[136px] w-[136px]">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 120 120" aria-hidden="true">
                <circle cx="60" cy="60" r={radius} fill="none" stroke="#EEF2F7" strokeWidth="9" />
                <circle
                  cx="60"
                  cy="60"
                  r={radius}
                  fill="none"
                  stroke={gaugeColor}
                  strokeWidth="9"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  strokeLinecap="round"
                  style={{ transition: "stroke-dashoffset 700ms ease" }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="ds-num ds-display text-[34px] leading-none">
                  {evaluation.score}
                </span>
                <span className="mt-0.5 text-[10.5px] font-medium text-[#94A3B8]">trên 100</span>
              </div>
            </div>
          </div>

          <div className="mt-3 space-y-1">
            {pillars.map((pillar) => (
              <button
                key={pillar.step}
                type="button"
                onClick={() => onOpenDpiaStep(pillar.step)}
                className="group flex w-full items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-left transition-colors hover:bg-[#F8FAFC] cursor-pointer"
              >
                <span
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
                    pillar.done
                      ? "bg-[#059669] text-white"
                      : "border border-[#FECDD3] bg-[#FFF1F2] text-[#E11D48]"
                  }`}
                >
                  {pillar.done ? (
                    <Check className="h-2.5 w-2.5 stroke-[3]" />
                  ) : (
                    <AlertTriangle className="h-2.5 w-2.5" />
                  )}
                </span>
                <span className="min-w-0 flex-1 text-[12px] font-medium leading-snug text-[#1E293B]">
                  {pillar.label}
                </span>
                <span className="hidden shrink-0 text-[10.5px] text-[#94A3B8] xl:inline">
                  {pillar.note}
                </span>
                <ArrowRight className="hidden h-3 w-3 shrink-0 text-[#CBD5E1] transition-transform group-hover:translate-x-0.5 group-hover:text-[#2563EB] xl:block" />
              </button>
            ))}
          </div>

          <div className="mt-auto pt-3">
            <div className="rounded-lg bg-[#F8FAFC] px-3 py-2 text-[10.5px] leading-relaxed text-[#5B6B84]">
              Điểm được tính theo trọng số 4 mục của biểu mẫu A05: doanh nghiệp 30, dữ liệu 20, hạ
              tầng 25, DPO 25.
            </div>
          </div>
        </section>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* PRIORITIES + RISK                                                  */}
      {/* ------------------------------------------------------------------ */}
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-3">
        <section className="ds-panel ds-rise p-5 xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="ds-eyebrow">Ưu tiên hôm nay</div>
              <h2 className="ds-section-title mt-0.5">Việc cần làm ngay</h2>
            </div>
            <span className="text-[10.5px] text-[#94A3B8]">
              Sắp theo mức độ ảnh hưởng tới việc nộp hồ sơ
            </span>
          </div>

          {priorities.length === 0 ? (
            <div className="mt-4 flex items-center gap-3 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-4">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-[#059669]" />
              <div>
                <div className="text-[12.5px] font-semibold text-[#065F46]">
                  Không còn việc bắt buộc nào
                </div>
                <div className="text-[11.5px] text-[#047857]">
                  Hồ sơ đạt điều kiện nộp. Bạn có thể xuất .DOCX và gửi Cục A05.
                </div>
              </div>
            </div>
          ) : (
            <ol className="mt-3 divide-y divide-[#F1F5F9]">
              {priorities.map((action, index) => (
                <li key={action.id}>
                  <button
                    type="button"
                    onClick={() => handleAction(action)}
                    className="group flex w-full items-start gap-3 py-3 text-left transition-colors hover:bg-[#F8FAFC] cursor-pointer sm:px-1.5 sm:rounded-xl"
                  >
                    <span
                      className={`ds-num mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
                        action.severity === "critical"
                          ? "bg-[#FFF1F2] text-[#BE123C] ring-1 ring-[#FECDD3]"
                          : "bg-[#FFFBEB] text-[#B45309] ring-1 ring-[#FDE68A]"
                      }`}
                    >
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-[12.5px] font-semibold leading-snug text-[#0B1220]">
                          {action.title}
                        </span>
                        <span
                          className={`rounded-full px-1.5 py-[1px] text-[9.5px] font-semibold ${
                            action.severity === "critical"
                              ? "bg-[#FFF1F2] text-[#BE123C]"
                              : "bg-[#FFFBEB] text-[#B45309]"
                          }`}
                        >
                          {action.label}
                        </span>
                      </span>
                      <span className="mt-0.5 block text-[11.5px] leading-relaxed text-[#5B6B84]">
                        {action.detail}
                      </span>
                      <span className="mt-1 block truncate text-[10px] text-[#94A3B8]">
                        Căn cứ: {action.tag}
                      </span>
                    </span>
                    <span className="mt-0.5 hidden shrink-0 items-center gap-1 text-[11.5px] font-semibold text-[#2563EB] sm:flex">
                      {action.cta}
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                    <ArrowRight className="mt-1 h-3.5 w-3.5 shrink-0 text-[#94A3B8] sm:hidden" />
                  </button>
                </li>
              ))}
            </ol>
          )}

          {priorities.length > 0 && (
            <div className="mt-3 flex items-center justify-between border-t border-[#F1F5F9] pt-3">
              <button
                type="button"
                onClick={() => onSelectModule("dpia")}
                className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
              >
                Xem toàn bộ hồ sơ
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
              <span className="text-[10.5px] text-[#94A3B8]">
                {missing.length} mục thiếu · {openRisks.length} rủi ro
              </span>
            </div>
          )}

          <div className="mt-4 border-t border-[#F1F5F9] pt-3">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <span className="ds-eyebrow">Bằng chứng đã có</span>
              <span className="text-[10px] text-[#94A3B8]">Dùng khi Cục A05 thanh tra</span>
            </div>
            <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {[
                {
                  label: "Biểu mẫu A05",
                  value: `${pillars.filter((p) => p.done).length}/4 mục hoàn tất`,
                  ok: pillars.every((p) => p.done),
                  module: "dpia" as PlatformModuleId,
                  step: "company" as QuestionnaireStep,
                },
                {
                  label: "Đồng ý đã niêm phong",
                  value: `${consentRecordCount} biên nhận SHA-256`,
                  ok: consentRecordCount > 0,
                  module: "consent" as PlatformModuleId,
                },
                {
                  label: "Yêu cầu dữ liệu",
                  value:
                    dsarOpenCount > 0 ? `${dsarOpenCount} đang mở, cần xử lý` : "Không còn tồn",
                  ok: dsarOpenCount === 0,
                  module: "dsar" as PlatformModuleId,
                },
                {
                  label: "Tech stack đã khai báo",
                  value: `${state.selectedVendorIds.length} dịch vụ · ${evaluation.crossBorderVendors.length} luồng quốc tế`,
                  ok: state.selectedVendorIds.length > 0,
                  module: "dpia" as PlatformModuleId,
                  step: "vendors" as QuestionnaireStep,
                },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() =>
                    item.step ? onOpenDpiaStep(item.step) : onSelectModule(item.module)
                  }
                  className="flex items-center gap-2 rounded-lg border border-[#EEF2F7] bg-white px-2.5 py-1.5 text-left transition-colors hover:border-[#CBD5E1] hover:bg-[#F8FAFC] cursor-pointer"
                >
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
                      item.ok
                        ? "bg-[#ECFDF5] text-[#059669]"
                        : "bg-[#FFFBEB] text-[#B45309]"
                    }`}
                  >
                    {item.ok ? (
                      <Check className="h-2.5 w-2.5 stroke-[3]" />
                    ) : (
                      <AlertTriangle className="h-2.5 w-2.5" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[10px] font-medium text-[#94A3B8]">
                      {item.label}
                    </span>
                    <span className="block truncate text-[11px] font-semibold text-[#1E293B]">
                      {item.value}
                    </span>
                  </span>
                  <ArrowRight className="h-3 w-3 shrink-0 text-[#CBD5E1]" />
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Exposure */}
        <section className="ds-panel ds-rise flex flex-col p-5">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FFF1F2] text-[#E11D48]">
              <AlertTriangle className="h-3.5 w-3.5" />
            </span>
            <div>
              <div className="ds-eyebrow">Nếu chậm xử lý</div>
              <h2 className="ds-section-title">Mức phơi nhiễm pháp lý</h2>
            </div>
          </div>

          <p className="mt-3 text-[12px] leading-relaxed text-[#5B6B84]">
            {evaluation.fineExposureNote}
          </p>

          <div className="mt-3 space-y-1.5">
            {[
              {
                label: "Luồng dữ liệu xuyên biên giới",
                value: `${evaluation.crossBorderVendors.length}`,
                danger: evaluation.requiresTia,
              },
              {
                label: "Nhóm dữ liệu nhạy cảm",
                value: `${evaluation.sensitiveDataCount}`,
                danger: evaluation.hasSensitiveData,
              },
              {
                label: "Tư cách DPO",
                value:
                  evaluation.dpoStatus === "compliant"
                    ? "Hợp lệ"
                    : evaluation.dpoStatus === "exempt"
                    ? "Miễn trừ"
                    : "Chưa đạt",
                danger: evaluation.dpoStatus === "non_compliant",
              },
              {
                label: "Điểm rủi ro đang mở",
                value: `${openRisks.length}`,
                danger: openRisks.length > 0,
              },
            ].map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between rounded-lg bg-[#F8FAFC] px-2.5 py-1.5"
              >
                <span className="text-[11.5px] text-[#5B6B84]">{row.label}</span>
                <span
                  className={`ds-num text-[12px] font-semibold ${
                    row.danger ? "text-[#BE123C]" : "text-[#047857]"
                  }`}
                >
                  {row.value}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-auto pt-4">
            <Button
              variant="outline"
              className="w-full"
              onClick={() => onSelectModule("marketplace")}
            >
              <Scale className="h-3.5 w-3.5" />
              Thuê luật sư thẩm định
            </Button>
            <p className="mt-1.5 text-center text-[10px] text-[#94A3B8]">
              Luật sư phản hồi &amp; ký duyệt trong 24 giờ
            </p>
          </div>
        </section>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* PIPELINE                                                           */}
      {/* ------------------------------------------------------------------ */}
      <section className="ds-panel ds-rise p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="ds-eyebrow">Tiến trình</div>
            <h2 className="ds-section-title mt-0.5">5 bước từ phát hiện đến nộp hồ sơ</h2>
          </div>
          <span className="inline-flex items-center gap-1 text-[10.5px] text-[#94A3B8]">
            <Clock className="h-3 w-3" />
            Bấm vào từng bước để mở
          </span>
        </div>

        <div className="ds-scroll mt-3 flex items-stretch gap-1 overflow-x-auto pb-1">
          {pipeline.map((stage, index) => {
            const isDone = stage.state === "done";
            const isCurrent = stage.state === "current";
            return (
              <React.Fragment key={`${stage.id}-${stage.title}`}>
                <button
                  type="button"
                  onClick={() => onSelectModule(stage.id)}
                  className={`group flex min-w-[152px] flex-1 flex-col rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer ${
                    isCurrent
                      ? "border-[#BFDBFE] bg-[#F5F9FF] shadow-[0_1px_2px_rgba(37,99,235,0.08)]"
                      : "border-[#EEF2F7] bg-white hover:border-[#CBD5E1] hover:bg-[#F8FAFC]"
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded-full text-[9.5px] font-bold ${
                        isDone
                          ? "bg-[#059669] text-white"
                          : isCurrent
                          ? "bg-[#2563EB] text-white"
                          : "bg-[#F1F5F9] text-[#94A3B8] ring-1 ring-[#E2E8F0]"
                      }`}
                    >
                      {isDone ? <Check className="h-2.5 w-2.5 stroke-[3]" /> : index + 1}
                    </span>
                    <span
                      className={`truncate text-[12px] font-semibold ${
                        isCurrent ? "text-[#1D4ED8]" : "text-[#1E293B]"
                      }`}
                    >
                      {stage.title}
                    </span>
                  </div>
                  <span className="mt-1 truncate text-[10.5px] text-[#64748B]">{stage.meta}</span>
                  <span
                    className={`mt-1.5 inline-flex w-fit items-center rounded-full px-1.5 py-[1px] text-[9.5px] font-semibold ${
                      isDone
                        ? "bg-[#ECFDF5] text-[#047857]"
                        : isCurrent
                        ? "bg-[#EFF6FF] text-[#1D4ED8]"
                        : "bg-[#F1F5F9] text-[#64748B]"
                    }`}
                  >
                    {isDone ? "Hoàn tất" : isCurrent ? "Đang làm" : "Chưa làm"}
                  </span>
                </button>
                {index < pipeline.length - 1 && (
                  <div className="flex shrink-0 items-center px-0.5 text-[#CBD5E1]">
                    <ArrowRight className="h-3.5 w-3.5" />
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* MODULES                                                            */}
      {/* ------------------------------------------------------------------ */}
      <section>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="ds-eyebrow">Công cụ</div>
            <h2 className="ds-section-title mt-0.5">Mở nhanh phân hệ</h2>
          </div>
          <span className="text-[10.5px] text-[#94A3B8]">Mọi thay đổi được lưu tự động</span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {modules.map((mod) => {
            const Icon = mod.icon;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => onSelectModule(mod.id)}
                className="ds-panel ds-panel-interactive group flex flex-col p-4 text-left cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#EFF6FF] text-[#2563EB] transition-colors group-hover:bg-[#2563EB] group-hover:text-white">
                    <Icon className="h-[17px] w-[17px]" />
                  </span>
                  <Badge tone={mod.tone}>{mod.metric}</Badge>
                </div>

                <div className="mt-3 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#94A3B8]">
                  {mod.stage}
                </div>
                <h3 className="mt-0.5 text-[13.5px] font-semibold text-[#0B1220] group-hover:text-[#1D4ED8]">
                  {mod.title}
                </h3>
                <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-[#5B6B84]">
                  {mod.desc}
                </p>

                <div className="mt-auto flex items-center justify-between pt-3">
                  <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#2563EB]">
                    {mod.cta}
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                  <span className="text-[10px] text-[#CBD5E1] transition-colors group-hover:text-[#94A3B8]">
                    {mod.id === "dpia" ? "4 biểu mẫu" : "Mở phân hệ"}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
