"use client";

import React, { useMemo, useState } from "react";
import { ComplianceEvaluation } from "@/lib/types";
import { analyzeDpaContract, SAMPLE_RISKY_DPA } from "@/lib/dpa-contract-analyzer";
import { VENDOR_DPA_URLS } from "@/lib/tech-scanner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ModuleWorkspaceShell } from "@/components/modules/ModuleWorkspaceShell";
import { WorkspaceClient } from "@/features/contract-shield/components/workspace-client";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Plus,
  Sparkles,
} from "lucide-react";

interface DpaContractModuleProps {
  evaluation: ComplianceEvaluation;
  onSyncMeasureToDpia: (measure: string) => void;
  onNotify?: (msg: string) => void;
  statusBadges?: React.ReactNode;
}

export function DpaContractModule({
  evaluation,
  onSyncMeasureToDpia,
  onNotify,
  statusBadges,
}: DpaContractModuleProps) {
  const [contractText, setContractText] = useState(SAMPLE_RISKY_DPA);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [tab, setTab] = useState<"overview" | "workspace">("overview");

  const analysis = useMemo(() => analyzeDpaContract(contractText), [contractText]);
  const trapCount = analysis.findings.filter((f) => f.severity !== "ok").length;

  const dpaVendorLinks = useMemo(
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

  const handleCopyClause = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      onNotify?.("Đã sao chép điều khoản sửa đổi công bằng");
      setTimeout(() => setCopiedId((p) => (p === id ? null : p)), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <ModuleWorkspaceShell
      moduleId="contract"
      statusBadges={statusBadges}
      tabAriaLabel="Các màn hình hợp đồng & DPA"
      tabs={[
        { id: "overview", label: "Tổng quan" },
        { id: "workspace", label: "Bàn làm việc hợp đồng" },
      ]}
      activeTab={tab}
      onTabChange={setTab}
      metrics={
        tab === "overview"
          ? [
              {
                label: "Độ an toàn DPA",
                value: `${analysis.safetyScore}/100`,
                meta: "Càng cao càng ít bẫy",
                alert: analysis.safetyScore < 50,
                ok: analysis.safetyScore >= 80,
              },
              {
                label: "Điều khoản rủi ro",
                value: `${trapCount}`,
                meta: "Cần đàm phán lại",
                alert: trapCount > 0,
                ok: trapCount === 0,
              },
              {
                label: "Đối tác nước ngoài",
                value: `${evaluation.crossBorderVendors.length}`,
                meta: "Cần DPA / SCC",
                alert: evaluation.crossBorderVendors.length > 0,
              },
              {
                label: "Trang DPA chính thức",
                value: `${dpaVendorLinks.length}`,
                meta: "Của tech stack đang chọn",
                ok: true,
              },
            ]
          : undefined
      }
    >
      {tab === "workspace" ? (
        <WorkspaceClient embedded />
      ) : (
      <>

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-12">
        {/* Contract input */}
        <div className="space-y-3 xl:col-span-5">
          <section className="ds-panel p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="ds-eyebrow">Văn bản cần rà</div>
                <h2 className="ds-section-title mt-0.5">Nội dung DPA của đối tác</h2>
              </div>
              <button
                type="button"
                onClick={() => setContractText(SAMPLE_RISKY_DPA)}
                className="inline-flex items-center gap-1 rounded-full border border-[#DDD6FE] bg-[#F5F3FF] px-2.5 py-1 text-[10.5px] font-medium text-[#6D28D9] transition-colors hover:bg-[#EDE9FE] cursor-pointer"
              >
                <Sparkles className="h-3 w-3" />
                DPA mẫu nhiều bẫy
              </button>
            </div>

            <textarea
              rows={12}
              value={contractText}
              onChange={(e) => setContractText(e.target.value)}
              placeholder="Dán điều khoản bảo mật / Phụ lục DPA từ nhà cung cấp SaaS hoặc đối tác gia công..."
              className="mt-3 w-full rounded-[10px] border border-[#D8E0EA] bg-[#F8FAFC] p-3 text-[12px] leading-relaxed text-[#0B1220] outline-none transition-colors focus:border-[#2563EB] focus:bg-white"
            />

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F1F5F9] pt-3">
              <span className="text-[10.5px] text-[#94A3B8]">
                Rà soát cục bộ, không tải văn bản lên máy chủ.
              </span>
              <Button
                size="sm"
                variant="emerald"
                onClick={() =>
                  onSyncMeasureToDpia(
                    "Đã rà soát và ký Phụ lục Xử lý Dữ liệu (DPA/SCC) có điều khoản thông báo sự cố 24h, cấm huấn luyện AI và nghĩa vụ xóa dữ liệu khi chấm dứt hợp đồng."
                  )
                }
              >
                <Plus className="h-3.5 w-3.5" />
                Ghi nhận vào DPIA
              </Button>
            </div>
          </section>

          {dpaVendorLinks.length > 0 && (
            <section className="ds-panel p-4">
              <div className="ds-eyebrow">Tech stack đang chọn</div>
              <h3 className="ds-section-title mt-0.5">Trang DPA chính thức ({dpaVendorLinks.length})</h3>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {dpaVendorLinks.map((v) => (
                  <a
                    key={v.id}
                    href={v.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-1 text-[10.5px] font-medium text-[#1D4ED8] transition-colors hover:bg-[#DBEAFE]"
                  >
                    {v.name} DPA
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Findings */}
        <section className="ds-panel p-4 sm:p-5 xl:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#F1F5F9] pb-3">
            <div>
              <div className="ds-eyebrow">Kết quả rà soát</div>
              <h2 className="ds-section-title mt-0.5">
                Điều khoản cần sửa ({trapCount})
              </h2>
              <p className="mt-0.5 text-[11.5px] text-[#5B6B84]">
                Mỗi điểm rủi ro kèm câu chữ thay thế để đàm phán lại với đối tác.
              </p>
            </div>
            <Badge tone={trapCount > 0 ? "crimson" : "emerald"} dot>
              {trapCount > 0 ? `${trapCount} điểm cần đàm phán` : "An toàn ký kết"}
            </Badge>
          </div>

          <div className="mt-3 space-y-2.5">
            {analysis.findings.map((f) => (
              <article
                key={f.id}
                className={`rounded-xl border p-3.5 ${
                  f.severity === "critical"
                    ? "border-[#FECDD3] bg-[#FFF7F8]"
                    : f.severity === "high"
                    ? "border-[#FDE68A] bg-[#FFFDF5]"
                    : "border-[#D1FAE5] bg-[#F7FEFA]"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div
                    className={`flex items-center gap-1.5 text-[12px] font-semibold ${
                      f.severity === "critical"
                        ? "text-[#9F1239]"
                        : f.severity === "high"
                        ? "text-[#92400E]"
                        : "text-[#065F46]"
                    }`}
                  >
                    {f.severity === "ok" ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#059669]" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>{f.title}</span>
                  </div>
                  <span className="rounded-full border border-[#E3E9F2] bg-white px-2 py-0.5 text-[9.5px] font-medium text-[#475569]">
                    {f.legalRef}
                  </span>
                </div>

                <p
                  className={`mt-1 text-[11.5px] leading-relaxed ${
                    f.severity === "critical"
                      ? "text-[#881337]"
                      : f.severity === "high"
                      ? "text-[#78350F]"
                      : "text-[#065F46]"
                  }`}
                >
                  {f.diagnosis}
                </p>

                {f.fairClauseSuggestion && (
                  <div className="mt-2 rounded-lg border border-[#E3E9F2] bg-white p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10.5px] font-semibold text-[#1D4ED8]">
                        Câu chữ sửa đổi công bằng
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyClause(f.id, f.fairClauseSuggestion!)}
                        className="inline-flex items-center gap-1 rounded-md bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-semibold text-[#1D4ED8] transition-colors hover:bg-[#DBEAFE] cursor-pointer"
                      >
                        {copiedId === f.id ? (
                          <Check className="h-3 w-3 text-[#059669]" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        Sao chép
                      </button>
                    </div>
                    <p className="mt-1 text-[11px] italic leading-relaxed text-[#334155]">
                      {f.fairClauseSuggestion}
                    </p>
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      </div>
      </>
      )}
    </ModuleWorkspaceShell>
  );
}
