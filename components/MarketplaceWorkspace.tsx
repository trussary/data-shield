"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ComplianceEvaluation,
  DossierState,
  ExpertQueueItem,
  PricingTierId,
} from "@/lib/types";
import { VETTED_EXPERTS } from "@/lib/presets";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  Check,
  CheckCircle2,
  Clock,
  FileDown,
  FileWarning,
  Gavel,
  Scale,
  ShieldCheck,
  UserCheck,
} from "lucide-react";

interface MarketplaceWorkspaceProps {
  state: DossierState;
  evaluation: ComplianceEvaluation;
  paywallLocked: boolean;
  queue: ExpertQueueItem[];
  onEscalate: (expertName: string, tier: "review_4990" | "vdpo_2500") => void;
  onUpdateClauseStatus: (
    caseId: string,
    clauseId: string,
    status: "pending" | "approved" | "redline",
    comment?: string
  ) => void;
  onSignOffCase: (caseId: string) => void;
  onOpenPaywallWithTier: (tier: PricingTierId, expertName?: string) => void;
  onExportDocx: () => void;
}

function formatSlaCountdown(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function MarketplaceWorkspace({
  state,
  evaluation,
  paywallLocked,
  queue,
  onEscalate,
  onUpdateClauseStatus,
  onSignOffCase,
  onOpenPaywallWithTier,
  onExportDocx,
}: MarketplaceWorkspaceProps) {
  const [sideView, setSideView] = useState<"business" | "expert">("business");
  const [selectedExpertId, setSelectedExpertId] = useState<string>(VETTED_EXPERTS[0].id);
  const [selectedCaseId, setSelectedCaseId] = useState<string>(queue[0]?.id ?? "");
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [escalationNotice, setEscalationNotice] = useState<string | null>(null);
  const prevTopCaseIdRef = useRef<string | undefined>(queue[0]?.id);

  // Live SLA second ticker for Expert Workspace (wall-clock based, persists across navigation)
  useEffect(() => {
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Auto-select newly prepended case or fallback if selectedCaseId is removed
  useEffect(() => {
    const topId = queue[0]?.id;
    if (topId && topId !== prevTopCaseIdRef.current) {
      prevTopCaseIdRef.current = topId;
      setSelectedCaseId(topId);
      return;
    }
    if (queue.length > 0 && !queue.some((item) => item.id === selectedCaseId)) {
      setSelectedCaseId(queue[0].id);
    }
  }, [queue, selectedCaseId]);

  const getLiveSlaSeconds = (item: ExpertQueueItem): number => {
    if (typeof item.slaDeadlineMs === "number") {
      return Math.max(0, Math.round((item.slaDeadlineMs - nowMs) / 1000));
    }
    return item.slaSecondsRemaining;
  };

  const activeExpert = VETTED_EXPERTS.find((e) => e.id === selectedExpertId) ?? VETTED_EXPERTS[0];
  const activeCase = queue.find((item) => item.id === selectedCaseId) ?? queue[0];

  const handleEscalateClick = (tier: "review_4990" | "vdpo_2500") => {
    if (paywallLocked) {
      onOpenPaywallWithTier(
        tier === "review_4990" ? "expert_review" : "vdpo_monthly",
        activeExpert.name
      );
      return;
    }
    onEscalate(activeExpert.name, tier);
    setEscalationNotice(
      `Đã chuyển hồ sơ ${state.company.companyName} tới ${activeExpert.name}. Bạn có thể chuyển sang "Góc nhìn Luật sư / DPO" để thao tác thẩm định trực tiếp.`
    );
  };

  return (
    <div className="space-y-4">
      {/* Two-Sided View Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5ECF4] bg-white p-3.5 shadow-2xs">
        <div>
          <h2 className="text-sm font-bold text-[#0F172A]">
            Thẩm định Luật sư & DPO Thuê ngoài
          </h2>
          <p className="text-xs text-[#64748B]">
            Chuyển đổi giữa góc nhìn Doanh nghiệp và Không gian thẩm định của Luật sư.
          </p>
        </div>

        <div
          className="inline-flex rounded-xl bg-[#F1F5F9] p-1"
          role="tablist"
          aria-label="Chọn góc nhìn Marketplace"
        >
          <button
            type="button"
            role="tab"
            aria-selected={sideView === "business"}
            onClick={() => setSideView("business")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
              sideView === "business"
                ? "bg-white text-[#1D4ED8] shadow-2xs"
                : "text-[#64748B] hover:text-[#0F172A]"
            }`}
          >
            <Briefcase className="h-3.5 w-3.5" />
            <span>Doanh nghiệp</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={sideView === "expert"}
            onClick={() => setSideView("expert")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
              sideView === "expert"
                ? "bg-white text-[#1D4ED8] shadow-2xs"
                : "text-[#64748B] hover:text-[#0F172A]"
            }`}
          >
            <Scale className="h-3.5 w-3.5" />
            <span>Luật sư / DPO ({queue.length})</span>
          </button>
        </div>
      </div>

      {/* ================================================================= */}
      {/* SIDE A: BUSINESS VIEW (PRICING TIERS + 1-CLICK ESCALATION)        */}
      {/* ================================================================= */}
      {sideView === "business" && (
        <div className="space-y-4">
          {escalationNotice && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-xs text-[#065F46]">
              <div className="flex items-center gap-2 font-medium">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#047857]" />
                <span>{escalationNotice}</span>
              </div>
              <Button
                size="sm"
                variant="emerald"
                onClick={() => {
                  setSideView("expert");
                  if (queue[0]) setSelectedCaseId(queue[0].id);
                }}
              >
                Mở Expert Workspace ngay
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          )}

          {/* 3 Commercial Tiers */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Tier 1: Self-Serve */}
            <div className="flex flex-col justify-between rounded-2xl border border-[#E5ECF4] bg-white p-5 shadow-2xs">
              <div>
                <div className="flex items-center justify-between">
                  <Badge tone="slate">Tier 1 · Tự phục vụ</Badge>
                  <span className="text-[11px] font-medium text-[#64748B]">Thanh toán 1 lần</span>
                </div>
                <h3 className="mt-3 text-base font-bold text-[#0F172A]">
                  Bộ Hồ Sơ A05 Tự Động (.DOCX / PDF)
                </h3>
                <div className="mt-2 flex items-baseline gap-1.5">
                  <span className="text-2xl font-bold text-[#0F172A] tabular-nums">1.990.000đ</span>
                  <span className="text-xs text-[#64748B]">/ bộ hồ sơ · VietQR</span>
                </div>
                <ul className="mt-4 space-y-2 text-xs text-[#334155]">
                  {[
                    "Tải ngay 4 biểu mẫu A05 chuẩn Nghị định 356 (.DOCX & A4 PDF)",
                    "Tự động ánh xạ pháp nhân nước ngoài & phụ lục SCC/DPA cho TIA",
                    "Sơ đồ luồng dữ liệu xuyên biên giới độ phân giải cao",
                    "Checklist 5 bước nộp trực tuyến Cổng dịch vụ công Bộ Công an",
                  ].map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <Check className="h-3.5 w-3.5 shrink-0 text-[#047857] mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-5 pt-4 border-t border-[#F1F5F9]">
                <Button
                  variant="outline"
                  size="lg"
                  className="w-full"
                  onClick={() =>
                    paywallLocked ? onOpenPaywallWithTier("self_serve") : onExportDocx()
                  }
                >
                  <FileDown className="h-4 w-4" />
                  <span>{paywallLocked ? "Mở khóa 1.990.000đ (VietQR)" : "Tải trọn bộ .DOCX ngay"}</span>
                </Button>
              </div>
            </div>

            {/* Tier 2: Expert Review (Best Seller) */}
            <div className="relative flex flex-col justify-between rounded-2xl border-2 border-[#2563EB] bg-white p-5 shadow-md">
              <div className="absolute -top-3 right-4 rounded-full bg-[#2563EB] px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                Đề xuất A05
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <Badge tone="emerald">Tier 2 · Thẩm định Luật sư</Badge>
                  <span className="text-[11px] font-medium text-[#047857]">Cam kết SLA 24h</span>
                </div>
                <h3 className="mt-3 text-base font-bold text-[#0F172A]">
                  Hồ Sơ Đầy Đủ + Luật Sư / DPO Ký Nháy
                </h3>
                <div className="mt-2 flex items-baseline gap-1.5">
                  <span className="text-2xl font-bold text-[#0F172A] tabular-nums">4.990.000đ</span>
                  <span className="text-xs text-[#64748B]">/ trọn gói · VietQR</span>
                </div>
                <ul className="mt-4 space-y-2 text-xs text-[#334155]">
                  {[
                    "Bao gồm toàn bộ quyền lợi Gói Tự Phục Vụ (.DOCX / PDF A4)",
                    "1-Click chuyển hồ sơ tới Luật sư Đoàn LS / DPO CIPP/E thẩm định",
                    "Rà soát redline rủi ro dữ liệu nhạy cảm & điều khoản TIA 5% doanh thu",
                    "Ký nháy xác nhận thẩm định pháp lý + 01 lần chỉnh sửa theo yêu cầu A05",
                  ].map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <Check className="h-3.5 w-3.5 shrink-0 text-[#047857] mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-5 pt-4 border-t border-[#F1F5F9]">
                <Button
                  variant="primary"
                  size="lg"
                  className="w-full"
                  onClick={() => handleEscalateClick("review_4990")}
                >
                  <UserCheck className="h-4 w-4" />
                  <span>Gửi Luật sư thẩm định trong 24h</span>
                </Button>
              </div>
            </div>

            {/* Tier 3: Outsourced vDPO */}
            <div className="flex flex-col justify-between rounded-2xl border border-[#E5ECF4] bg-white p-5 shadow-2xs">
              <div>
                <div className="flex items-center justify-between">
                  <Badge tone="steel">Tier 3 · Thuê bao định kỳ</Badge>
                  <span className="text-[11px] font-medium text-[#0369A1]">Đủ chuẩn NĐ 356</span>
                </div>
                <h3 className="mt-3 text-base font-bold text-[#0F172A]">
                  Dịch vụ DPO Thuê Ngoài (vDPO)
                </h3>
                <div className="mt-2 flex items-baseline gap-1.5">
                  <span className="text-2xl font-bold text-[#0F172A] tabular-nums">2.500.000đ</span>
                  <span className="text-xs text-[#64748B]">/ tháng · Hợp đồng năm</span>
                </div>
                <ul className="mt-4 space-y-2 text-xs text-[#334155]">
                  {[
                    "Chuyên gia đạt chuẩn Điều 13 NĐ 356 đứng tên Nhân sự DPO chính thức",
                    "Tiếp nhận và xử lý sự cố rò rỉ dữ liệu 72 giờ cùng Cục A05",
                    "Cập nhật Hồ sơ DPIA/TIA hàng quý khi doanh nghiệp thêm Cloud/SaaS mới",
                    "Tiết kiệm > 85% chi phí so với tuyển dụng DPO toàn thời gian",
                  ].map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <Check className="h-3.5 w-3.5 shrink-0 text-[#0369A1] mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-5 pt-4 border-t border-[#F1F5F9]">
                <Button
                  variant="secondary"
                  size="lg"
                  className="w-full"
                  onClick={() => handleEscalateClick("vdpo_2500")}
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>Đăng ký Ủy quyền vDPO ngay</span>
                </Button>
              </div>
            </div>
          </div>

          {/* Certified Vietnamese DPO / Lawyer Roster */}
          <div className="rounded-2xl border border-[#E5ECF4] bg-white p-4 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#F1F5F9]">
              <div>
                <h3 className="text-sm font-bold text-[#0F172A]">
                  Chọn Luật sư / Chuyên gia DPO tiếp nhận hồ sơ ({state.company.companyName})
                </h3>
                <p className="text-xs text-[#64748B]">
                  100% chuyên gia có thẻ Luật sư Việt Nam hoặc chứng chỉ quốc tế CIPP/E, ISO 27701.
                </p>
              </div>
              <Badge tone="slate" className="tabular-nums">
                Điểm hồ sơ hiện tại: {evaluation.score}/100 · {evaluation.crossBorderVendors.length} TIA
              </Badge>
            </div>

            <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-3">
              {VETTED_EXPERTS.map((expert) => {
                const selected = expert.id === activeExpert.id;
                return (
                  <button
                    key={expert.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setSelectedExpertId(expert.id)}
                    className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                      selected
                        ? "border-[#2563EB] bg-[#EFF6FF]/60 ring-1 ring-[#2563EB]"
                        : "border-[#E5ECF4] bg-white hover:border-[#CBD5E1]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-[#0F172A]">{expert.name}</div>
                        <div className="text-[11px] font-medium text-[#2563EB]">{expert.credentials}</div>
                      </div>
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                          selected
                            ? "border-[#2563EB] bg-[#2563EB] text-white"
                            : "border-[#CBD5E1] bg-white"
                        }`}
                      >
                        {selected && <Check className="h-3 w-3" />}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-[#475569]">{expert.specialty}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-2 pt-2 border-t border-[#F1F5F9] text-[11px] text-[#334155] tabular-nums">
                      <span>{expert.barOrCertId}</span>
                      <span>·</span>
                      <span className="font-semibold text-[#047857]">{expert.dossiersApproved} hồ sơ A05</span>
                      <span>·</span>
                      <span>TB {expert.avgTurnaroundHours}h</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* SIDE B: EXPERT WORKSPACE (INCOMING DOSSIERS + CLAUSE APPROVAL)    */}
      {/* ================================================================= */}
      {sideView === "expert" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left Queue Column */}
          <div className="lg:col-span-4 space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                Hàng đợi Hồ sơ A05 ({queue.length})
              </span>
              <Badge tone="steel">SLA 24 giờ</Badge>
            </div>

            {queue.map((item) => {
              const selected = activeCase?.id === item.id;
              const liveSla = getLiveSlaSeconds(item);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedCaseId(item.id)}
                  className={`w-full rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                    selected
                      ? "border-[#2563EB] bg-[#EFF6FF]/40 shadow-xs ring-1 ring-[#2563EB]"
                      : "border-[#E5ECF4] bg-white hover:border-[#CBD5E1]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-xs font-bold text-[#0F172A] leading-snug">
                      {item.companyName}
                    </div>
                    {item.status === "signed_off" ? (
                      <Badge tone="emerald">Đã ký duyệt</Badge>
                    ) : item.isFromCurrentSession ? (
                      <Badge tone="crimson">Mới gửi</Badge>
                    ) : (
                      <Badge tone="amber">Đang duyệt</Badge>
                    )}
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-[#64748B] tabular-nums">
                    <span>MST: {item.taxCode}</span>
                    <span>·</span>
                    <span>{item.completenessScore}/100 điểm</span>
                    <span>·</span>
                    <span className="text-[#0369A1] font-medium">{item.crossBorderCount} TIA</span>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between pt-2 border-t border-[#F1F5F9] text-[11px]">
                    <span className="text-[#475569]">{item.assignedExpert}</span>
                    <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#B91C1C] tabular-nums">
                      <Clock className="h-3 w-3" />
                      {item.status === "signed_off" ? "Hoàn tất" : formatSlaCountdown(liveSla)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Detailed Legal Review Panel */}
          {activeCase && (
            <div className="lg:col-span-8 space-y-4">
              {/* Case Header */}
              <div className="rounded-lg border border-[#E2E8F0] bg-white p-4 shadow-2xs">
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#F1F5F9]">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-[#0F172A]">{activeCase.companyName}</h3>
                      <Badge tone={activeCase.tier === "vdpo_2500" ? "steel" : "emerald"}>
                        {activeCase.tier === "vdpo_2500" ? "vDPO 2,5tr/tháng" : "Thẩm định 4,99tr"}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-[#475569] tabular-nums">
                      MST: {activeCase.taxCode} · {activeCase.industry} · Phụ trách: <strong>{activeCase.assignedExpert}</strong>
                    </p>
                  </div>

                  <div className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3 py-1.5 text-right">
                    <div className="text-[10px] font-semibold uppercase text-[#991B1B]">
                      SLA Cam kết 24h
                    </div>
                    <div className="font-mono text-sm font-bold text-[#B91C1C] tabular-nums">
                      {activeCase.status === "signed_off"
                        ? "ĐÃ HOÀN TẤT"
                        : formatSlaCountdown(getLiveSlaSeconds(activeCase))}
                    </div>
                  </div>
                </div>

                {/* Automated Legal Pre-Check Flags */}
                <div className="mt-3">
                  <div className="text-xs font-bold uppercase tracking-wide text-[#334155] mb-2">
                    Cảnh báo Tiền thẩm định Pháp lý Tự động ({activeCase.flags.length})
                  </div>
                  <div className="space-y-2">
                    {activeCase.flags.map((flag) => (
                      <div
                        key={flag.id}
                        className={`flex items-start gap-2.5 rounded-md border p-3 text-xs ${
                          flag.severity === "high"
                            ? "border-[#FECACA] bg-[#FEF2F2]/70 text-[#7F1D1D]"
                            : flag.severity === "medium"
                            ? "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]"
                            : "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]"
                        }`}
                      >
                        {flag.severity === "high" ? (
                          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-[#B91C1C]" />
                        ) : flag.severity === "medium" ? (
                          <FileWarning className="h-4 w-4 shrink-0 mt-0.5 text-[#B45309]" />
                        ) : (
                          <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-[#047857]" />
                        )}
                        <div className="flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <span className="font-bold">{flag.title}</span>
                            <span className="font-mono text-[10.5px] opacity-80">{flag.articleRef}</span>
                          </div>
                          <p className="mt-0.5 opacity-90">{flag.detail}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* 1-Click Clause Approval Table */}
              <div className="rounded-lg border border-[#E2E8F0] bg-white p-4 shadow-2xs">
                <div className="flex items-center justify-between pb-3 border-b border-[#F1F5F9]">
                  <div className="flex items-center gap-2">
                    <Gavel className="h-4 w-4 text-[#0F172A]" />
                    <h4 className="text-sm font-bold text-[#0F172A]">
                      Phê duyệt Từng Biểu mẫu A05 (1-Click Clause Sign-Off)
                    </h4>
                  </div>
                  <span className="text-xs text-[#64748B] tabular-nums">
                    Đã duyệt {activeCase.clauses.filter((c) => c.status === "approved").length}/
                    {activeCase.clauses.length}
                  </span>
                </div>

                <div className="mt-3 divide-y divide-[#F1F5F9]">
                  {activeCase.clauses.map((clause) => (
                    <div
                      key={clause.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <Badge tone="slate">{clause.docCode}</Badge>
                          <span className="text-xs font-semibold text-[#0F172A]">{clause.title}</span>
                        </div>
                        <p className="text-[11px] text-[#64748B]">{clause.comment}</p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateClauseStatus(
                              activeCase.id,
                              clause.id,
                              "approved",
                              "Luật sư đã kiểm tra & phê duyệt đạt chuẩn nộp A05."
                            )
                          }
                          className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-semibold border transition-colors cursor-pointer ${
                            clause.status === "approved"
                              ? "border-[#047857] bg-[#047857] text-white"
                              : "border-[#CBD5E1] bg-white text-[#334155] hover:border-[#047857] hover:text-[#047857]"
                          }`}
                        >
                          <Check className="h-3 w-3" />
                          Duyệt
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateClauseStatus(
                              activeCase.id,
                              clause.id,
                              "redline",
                              "Yêu cầu doanh nghiệp bổ sung phụ lục giải trình trước khi nộp A05."
                            )
                          }
                          className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-semibold border transition-colors cursor-pointer ${
                            clause.status === "redline"
                              ? "border-[#B91C1C] bg-[#B91C1C] text-white"
                              : "border-[#CBD5E1] bg-white text-[#334155] hover:border-[#B91C1C] hover:text-[#B91C1C]"
                          }`}
                        >
                          Redline
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Final Sign-off CTA */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E2E8F0]">
                  <div className="text-xs text-[#475569]">
                    {activeCase.status === "signed_off" ? (
                      <span className="font-semibold text-[#047857]">
                        Hồ sơ đã được ký nháy thẩm định và đồng bộ dấu xác nhận sang Bản xem trước A4.
                      </span>
                    ) : (
                      <span>
                        Bấm ký duyệt để xác nhận trọn bộ 4 biểu mẫu A05 và bàn giao doanh nghiệp.
                      </span>
                    )}
                  </div>
                  <Button
                    variant={activeCase.status === "signed_off" ? "outline" : "emerald"}
                    size="md"
                    disabled={activeCase.status === "signed_off"}
                    onClick={() => onSignOffCase(activeCase.id)}
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span>
                      {activeCase.status === "signed_off"
                        ? "Đã ký duyệt & Bàn giao"
                        : "Ký duyệt & Bàn giao Hồ sơ A05"}
                    </span>
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
