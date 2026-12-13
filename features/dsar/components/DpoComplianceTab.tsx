"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  QrCode,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { SCENARIOS } from "@/features/dsar/lib/scenarios";
import { useDsarStore } from "@/features/dsar/lib/dsar-store";
import { PRICING_TIERS, type PricingTierId } from "./VietQrModal";

interface DpoComplianceTabProps {
  onOpenVietQr: (tier: PricingTierId) => void;
}

interface CheckerAnswers {
  isSmeStartupExemptionWindow: boolean;
  processesSensitiveData: boolean;
  processesLargeScale: boolean;
  hasQualifiedInternalDpo: boolean;
  has48hDsarAutomation: boolean;
}

const DEFAULTS_BY_SCENARIO: Record<string, CheckerAnswers> = {
  dental: {
    isSmeStartupExemptionWindow: false,
    processesSensitiveData: true,
    processesLargeScale: true,
    hasQualifiedInternalDpo: false,
    has48hDsarAutomation: false,
  },
  fintech: {
    isSmeStartupExemptionWindow: false,
    processesSensitiveData: true,
    processesLargeScale: true,
    hasQualifiedInternalDpo: false,
    has48hDsarAutomation: false,
  },
  edtech: {
    isSmeStartupExemptionWindow: true,
    processesSensitiveData: true,
    processesLargeScale: false,
    hasQualifiedInternalDpo: false,
    has48hDsarAutomation: false,
  },
};

export function DpoComplianceTab({ onOpenVietQr }: DpoComplianceTabProps) {
  const { scenarioId, brand, dpoPlanActive } = useDsarStore();
  const scenario = SCENARIOS[scenarioId];

  const [answers, setAnswers] = useState<CheckerAnswers>(
    DEFAULTS_BY_SCENARIO[scenarioId]
  );

  useEffect(() => {
    setAnswers(DEFAULTS_BY_SCENARIO[scenarioId]);
  }, [scenarioId]);

  const setAnswer = (key: keyof CheckerAnswers, val: boolean) => {
    setAnswers((prev) => ({ ...prev, [key]: val }));
  };

  const mustAppointDpoNow =
    answers.processesSensitiveData ||
    answers.processesLargeScale ||
    !answers.isSmeStartupExemptionWindow;

  const dpoGap = mustAppointDpoNow && !answers.hasQualifiedInternalDpo;
  const dsarGap = !answers.has48hDsarAutomation;
  const recommendedTier: PricingTierId = dpoGap ? "dpo_outsourced" : "saas";

  const riskLevel: "critical" | "warning" | "ready" =
    dpoGap && dsarGap
      ? "critical"
      : dpoGap || dsarGap
      ? "warning"
      : "ready";

  const questions: Array<{
    key: keyof CheckerAnswers;
    label: string;
    hint: string;
  }> = [
    {
      key: "processesSensitiveData",
      label: "Xử lý dữ liệu nhạy cảm?",
      hint: "Y tế, thẩm mỹ, tài chính, sinh trắc học hoặc trẻ em",
    },
    {
      key: "processesLargeScale",
      label: "Quy mô lớn hoặc nhiều chi nhánh?",
      hint: "Chuỗi chi nhánh, CRM/Zalo OA tập khách hàng lớn",
    },
    {
      key: "isSmeStartupExemptionWindow",
      label: "Thuộc diện miễn trừ SME / Startup?",
      hint: "Doanh nghiệp nhỏ < 5 năm (vẫn phải đảm bảo SLA 48h)",
    },
    {
      key: "hasQualifiedInternalDpo",
      label: "Đã có nhân sự DPO đạt chuẩn NĐ 356?",
      hint: "Cao đẳng/Đại học Luật, CNTT, ATTT + ≥ 02 năm kinh nghiệm",
    },
    {
      key: "has48hDsarAutomation",
      label: "Đã tự động phản hồi DSAR 48h & lưu A05?",
      hint: "Tiếp nhận tự động, ngắt ZNS và ký biên bản xóa",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Readiness Checker Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Crisp 5-Row Yes/No Checker */}
        <div className="lg:col-span-7 bg-white border border-[#E6EAF0] rounded-2xl overflow-hidden shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
          <div className="px-5 py-4 border-b border-[#EEF2F6]">
            <h2 className="text-[15px] font-bold text-[#0F172A]">
              Kiểm tra điều kiện DPO (NĐ 356 &amp; Luật 91)
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Chọn Có / Không để đánh giá cho {brand.brandName}
            </p>
          </div>

          <div className="divide-y divide-[#F1F5F9]">
            {questions.map((q) => {
              const value = answers[q.key];
              return (
                <div
                  key={q.key}
                  className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-[#FAFBFD] transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-semibold text-[#0F172A]">
                      {q.label}
                    </p>
                    <p className="text-xs text-[#64748B] mt-0.5">{q.hint}</p>
                  </div>

                  <div className="inline-flex rounded-lg bg-[#F1F5F9] p-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setAnswer(q.key, true)}
                      className={`px-3.5 min-h-[34px] rounded-md text-xs font-semibold transition-all cursor-pointer ${
                        value
                          ? "bg-white text-[#0284C7] shadow-xs"
                          : "text-[#64748B] hover:text-[#0F172A]"
                      }`}
                    >
                      Có
                    </button>
                    <button
                      type="button"
                      onClick={() => setAnswer(q.key, false)}
                      className={`px-3.5 min-h-[34px] rounded-md text-xs font-semibold transition-all cursor-pointer ${
                        !value
                          ? "bg-white text-[#0F172A] shadow-xs"
                          : "text-[#64748B] hover:text-[#0F172A]"
                      }`}
                    >
                      Không
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Clean Verdict & Cost Comparison */}
        <div className="lg:col-span-5 bg-white border border-[#E6EAF0] rounded-2xl p-5 shadow-[0_2px_8px_rgba(15,23,42,0.04)] space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                Kết quả rà soát
              </span>
              <h3 className="text-base font-bold text-[#0F172A] mt-0.5">
                {riskLevel === "critical"
                  ? "Cần bổ nhiệm DPO & Cổng 48h ngay"
                  : riskLevel === "warning"
                  ? "Còn thiếu 1 hạng mục tuân thủ"
                  : "Đạt chuẩn sẵn sàng tiếp đoàn A05"}
              </h3>
            </div>

            {riskLevel === "critical" ? (
              <span className="p-2 rounded-xl bg-red-50 text-[#DC2626] shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </span>
            ) : riskLevel === "warning" ? (
              <span className="p-2 rounded-xl bg-amber-50 text-[#D97706] shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </span>
            ) : (
              <span className="p-2 rounded-xl bg-emerald-50 text-[#059669] shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </span>
            )}
          </div>

          <ul className="space-y-2 text-xs text-[#334155]">
            <li className="flex items-start gap-2">
              <span
                className={`mt-1 w-2 h-2 rounded-full shrink-0 ${
                  dpoGap ? "bg-[#DC2626]" : "bg-[#059669]"
                }`}
              />
              <span>
                {mustAppointDpoNow
                  ? dpoGap
                    ? "Bắt buộc bổ nhiệm DPO (Cao đẳng/ĐH + ≥ 02 năm kinh nghiệm). Mức phạt tối đa tới 5% doanh thu hoặc 3 tỷ đồng."
                    : "Đã đáp ứng nhân sự DPO theo NĐ 356."
                  : "Thuộc diện miễn trừ DPO tạm thời cho SME."}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span
                className={`mt-1 w-2 h-2 rounded-full shrink-0 ${
                  dsarGap ? "bg-[#D97706]" : "bg-[#059669]"
                }`}
              />
              <span>
                {dsarGap
                  ? "Chưa có cổng tự động 48h & biên bản chứng minh gửi Cục A05."
                  : "Đã có quy trình phản hồi DSAR tự động trong 02 ngày làm việc."}
              </span>
            </li>
          </ul>

          {/* Clean Cost Comparison */}
          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#EEF2F6]">
              <span className="block text-[11px] text-[#64748B]">
                DPO nội bộ
              </span>
              <span className="block font-mono text-sm font-bold text-[#94A3B8] line-through tabular-nums mt-1">
                35 – 55tr/th
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80">
              <span className="block text-[11px] font-medium text-emerald-800">
                Thuê ngoài DPO
              </span>
              <span className="block font-mono text-sm font-bold text-[#059669] tabular-nums mt-1">
                2.990.000đ/th
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onOpenVietQr(recommendedTier)}
            className="w-full min-h-[48px] px-4 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <QrCode className="w-4 h-4" />
            <span>
              {recommendedTier === "dpo_outsourced"
                ? "Nâng cấp SaaS + DPO (VietQR)"
                : "Kích hoạt SaaS 48h (VietQR)"}
            </span>
          </button>
        </div>
      </div>

      {/* 2-Tier Clean Pricing Cards */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
          <div className="text-sm font-bold text-[#0F172A]">
            Gói triển khai • Chuyên gia đề xuất:{" "}
            <span className="text-[#0284C7]">{scenario.dpoName}</span>
          </div>
          {dpoPlanActive !== "none" && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-xs font-medium text-[#059669]">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Đang kích hoạt:{" "}
              {dpoPlanActive === "dpo_outsourced"
                ? "SaaS + Thuê ngoài DPO"
                : "SaaS DSAR 48h"}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {(["saas", "dpo_outsourced"] as PricingTierId[]).map((id) => {
            const tier = PRICING_TIERS[id];
            const isRecommended = tier.id === recommendedTier;
            return (
              <div
                key={tier.id}
                className={`rounded-2xl bg-white p-6 flex flex-col justify-between transition-all ${
                  isRecommended
                    ? "border-2 border-[#0284C7] shadow-[0_6px_20px_rgba(2,132,199,0.08)]"
                    : "border border-[#E6EAF0]"
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-[15px] font-bold text-[#0F172A]">
                      {tier.name}
                    </h3>
                    {isRecommended && (
                      <span className="px-2.5 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-[#0284C7] text-[11px] font-semibold whitespace-nowrap shrink-0">
                        Khuyến nghị
                      </span>
                    )}
                  </div>

                  <div className="flex items-baseline gap-1 pb-4 border-b border-[#EEF2F6]">
                    <span className="font-mono text-3xl font-bold text-[#0F172A] tabular-nums">
                      {tier.priceLabel}
                    </span>
                    <span className="text-xs text-[#64748B]">/tháng</span>
                  </div>

                  <ul className="space-y-2.5">
                    {tier.features.map((feat) => (
                      <li
                        key={feat}
                        className="flex items-start gap-2.5 text-xs text-[#334155]"
                      >
                        <Check className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenVietQr(tier.id)}
                  className={`mt-6 w-full min-h-[48px] px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    isRecommended
                      ? "bg-[#0F172A] hover:bg-[#1E293B] text-white"
                      : "bg-white hover:bg-[#F8FAFC] text-[#0F172A] border border-[#DCE3EC]"
                  }`}
                >
                  <span>Thanh toán VietQR</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
