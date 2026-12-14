"use client";

import React, { useMemo, useState } from "react";
import { ComplianceEvaluation } from "@/lib/types";
import {
  maskVietnamesePii,
  rehydrateVietnamesePii,
  SAMPLE_AI_PROMPT_VN,
} from "@/lib/vn-pii-masker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ModuleWorkspaceShell } from "@/components/modules/ModuleWorkspaceShell";
import {
  PiiShieldProxyWorkspace,
  type PiiShieldTab,
} from "@/features/pii-shield/components/PiiShieldProxyWorkspace";
import {
  ArrowRightLeft,
  Check,
  Copy,
  Lock,
  Plus,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

interface PiiShieldModuleProps {
  evaluation: ComplianceEvaluation;
  onSyncMeasureToDpia: (measure: string) => void;
  onNotify?: (msg: string) => void;
  statusBadges?: React.ReactNode;
}

export function PiiShieldModule({
  evaluation,
  onSyncMeasureToDpia,
  onNotify,
  statusBadges,
}: PiiShieldModuleProps) {
  const [rawPrompt, setRawPrompt] = useState(SAMPLE_AI_PROMPT_VN);
  const [copied, setCopied] = useState(false);
  const [showRehydrated, setShowRehydrated] = useState(false);
  const [tab, setTab] = useState<"overview" | PiiShieldTab>("overview");

  const aiVendors = evaluation.crossBorderVendors.filter((v) => v.category === "ai");
  const masked = useMemo(() => maskVietnamesePii(rawPrompt), [rawPrompt]);

  const simulatedAiReply = useMemo(() => {
    if (masked.entities.length === 0) {
      return "Chưa phát hiện PII cần che mờ trong văn bản đầu vào.";
    }
    const firstPhone = masked.entities.find((e) => e.type === "VN_PHONE")?.token ?? "[VN_PHONE_01]";
    const firstBank = masked.entities.find((e) => e.type === "BANK_ACC")?.token ?? "[BANK_ACC_01]";
    const firstCccd = masked.entities.find((e) => e.type === "VN_CCCD")?.token ?? "[VN_CCCD_01]";
    return `Kính gửi Quý khách,\nChúng tôi đã xác minh hồ sơ (${firstCccd}) và tiến hành hoàn tiền về tài khoản ${firstBank}. Mọi thông tin bổ sung sẽ được thông báo qua số ${firstPhone}.`;
  }, [masked.entities]);

  const displayedReply = showRehydrated
    ? rehydrateVietnamesePii(simulatedAiReply, masked.entities)
    : simulatedAiReply;

  const handleCopyMasked = async () => {
    try {
      await navigator.clipboard.writeText(masked.maskedText);
      setCopied(true);
      onNotify?.("Đã sao chép văn bản đã che mờ PII an toàn");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const vendorLabel =
    aiVendors.length > 0 ? aiVendors.map((v) => v.shortName).join(", ") : "OpenAI / Claude / Gemini";

  return (
    <ModuleWorkspaceShell
      moduleId="pii"
      statusBadges={statusBadges}
      tabAriaLabel="Các màn hình PII Shield"
      tabs={[
        { id: "overview", label: "Tổng quan" },
        { id: "firewall", label: "AI Firewall" },
        { id: "files", label: "Quét file" },
        { id: "dlp", label: "DLP Console" },
        { id: "gateway", label: "API Gateway" },
        { id: "compliance", label: "Hồ sơ NĐ 356" },
        { id: "pricing", label: "Giá & VietQR" },
      ]}
      activeTab={tab}
      onTabChange={setTab}
      metrics={
        tab === "overview"
          ? [
              {
                label: "PII phát hiện",
                value: `${masked.totalCount}`,
                meta: "Trong nội dung hiện tại",
                alert: masked.totalCount > 0,
                ok: masked.totalCount === 0,
              },
              {
                label: "Nhạy cảm",
                value: `${masked.sensitiveCount}`,
                meta: "CCCD, STK, SĐT…",
                alert: masked.sensitiveCount > 0,
                ok: masked.sensitiveCount === 0,
              },
              {
                label: "Token lưu nội địa",
                value: `${masked.entities.length}`,
                meta: "Không gửi ra nước ngoài",
                ok: true,
              },
              {
                label: "Đích AI xuyên biên giới",
                value: `${aiVendors.length}`,
                meta: vendorLabel,
                ok: aiVendors.length === 0,
              },
            ]
          : undefined
      }
    >
      {tab !== "overview" ? (
        <PiiShieldProxyWorkspace embedded activeTab={tab} onTabChange={setTab} />
      ) : (
      <>

      {/* ---------------------------------------------------------------- */}
      {/* Playground                                                        */}
      {/* ---------------------------------------------------------------- */}
      <section className="ds-panel p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="ds-eyebrow">PII Shield Proxy</div>
            <h2 className="ds-section-title mt-0.5">Che dữ liệu trước khi gọi AI</h2>
            <p className="mt-0.5 max-w-[80ch] text-[11.5px] leading-relaxed text-[#5B6B84]">
              Dán nội dung thật vào ô bên trái. Hệ thống thay CCCD, SĐT, email, số tài khoản, MST
              bằng token trước khi gửi tới {vendorLabel}.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => setRawPrompt(SAMPLE_AI_PROMPT_VN)}>
              <Sparkles className="h-3.5 w-3.5 text-[#2563EB]" />
              Dữ liệu mẫu
            </Button>
            <Button
              size="sm"
              variant="emerald"
              onClick={() =>
                onSyncMeasureToDpia(
                  "Ẩn danh hóa/che mờ PII (CCCD, SĐT, tài khoản ngân hàng) qua PII Shield Proxy trước khi gửi tới AI API và bật chế độ không dùng dữ liệu huấn luyện (Zero Data Retention)."
                )
              }
            >
              <Plus className="h-3.5 w-3.5" />
              Ghi nhận vào Mẫu 02 DPIA
            </Button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
          <div className="rounded-xl border border-[#E3E9F2] bg-[#F8FAFC] p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-semibold text-[#0B1220]">
                Nội dung gốc (chứa PII)
              </span>
              <Badge tone={masked.totalCount > 0 ? "crimson" : "emerald"}>
                {masked.totalCount} PII · {masked.sensitiveCount} nhạy cảm
              </Badge>
            </div>
            <textarea
              rows={8}
              value={rawPrompt}
              onChange={(e) => setRawPrompt(e.target.value)}
              placeholder="Dán nội dung prompt hoặc email khách hàng cần kiểm tra che mờ PII..."
              className="w-full rounded-[10px] border border-[#D8E0EA] bg-white p-3 text-[12px] leading-relaxed text-[#0B1220] outline-none transition-colors focus:border-[#2563EB]"
            />
          </div>

          <div className="rounded-xl border border-[#A7F3D0] bg-[#F0FDF7]/60 p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#065F46]">
                <Lock className="h-3.5 w-3.5 text-[#059669]" />
                Payload gửi AI (0 PII rò rỉ)
              </span>
              <Button size="sm" variant="outline" onClick={handleCopyMasked}>
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-[#059669]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                Sao chép
              </Button>
            </div>
            <pre className="min-h-[168px] whitespace-pre-wrap rounded-[10px] border border-[#D1FAE5] bg-white p-3 font-mono text-[11.5px] leading-relaxed text-[#065F46]">
              {masked.maskedText}
            </pre>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Token map + rehydration                                           */}
      {/* ---------------------------------------------------------------- */}
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-12">
        <section className="ds-panel p-4 sm:p-5 xl:col-span-7">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="ds-eyebrow">Ánh xạ token</div>
              <h2 className="ds-section-title mt-0.5">Bảng token lưu nội địa</h2>
              <p className="mt-0.5 text-[11.5px] text-[#5B6B84]">
                Bảng này chỉ nằm trong máy chủ Việt Nam, không đi cùng payload gửi AI.
              </p>
            </div>
            <Badge tone="steel">Nội địa</Badge>
          </div>

          {masked.entities.length === 0 ? (
            <p className="mt-4 rounded-[10px] border border-dashed border-[#D8E0EA] bg-[#F8FAFC] px-3 py-4 text-center text-[11.5px] text-[#5B6B84]">
              Không phát hiện thực thể PII trong văn bản.
            </p>
          ) : (
            <div className="ds-scroll mt-3 overflow-x-auto">
              <table className="w-full text-left text-[11.5px]">
                <thead>
                  <tr className="border-b border-[#E3E9F2] text-[10.5px] uppercase tracking-wide text-[#94A3B8]">
                    <th className="py-1.5 pr-3 font-semibold">Token</th>
                    <th className="py-1.5 pr-3 font-semibold">Loại dữ liệu</th>
                    <th className="py-1.5 pr-3 font-semibold">Giá trị gốc</th>
                    <th className="py-1.5 font-semibold">Phân loại</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {masked.entities.map((ent) => (
                    <tr key={ent.token}>
                      <td className="py-2 pr-3 font-mono font-bold text-[#1D4ED8]">{ent.token}</td>
                      <td className="py-2 pr-3 text-[#334155]">{ent.label}</td>
                      <td className="py-2 pr-3 font-mono text-[#0B1220]">{ent.original}</td>
                      <td className="py-2">
                        <Badge tone={ent.classification === "sensitive" ? "crimson" : "steel"}>
                          {ent.classification === "sensitive" ? "Nhạy cảm" : "Cơ bản"}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="ds-panel p-4 sm:p-5 xl:col-span-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="ds-eyebrow">Chiều ngược</div>
              <h2 className="ds-section-title mt-0.5 flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#2563EB]" />
                Khôi phục phản hồi AI
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowRehydrated((v) => !v)}
              aria-pressed={showRehydrated}
              className="inline-flex items-center gap-1 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-1 text-[10.5px] font-semibold text-[#1D4ED8] transition-colors hover:bg-[#DBEAFE] cursor-pointer"
            >
              <ArrowRightLeft className="h-3 w-3" />
              {showRehydrated ? "Xem dạng token" : "Khôi phục PII gốc"}
            </button>
          </div>

          <p className="mt-1 text-[11.5px] leading-relaxed text-[#5B6B84]">
            Phản hồi của AI chỉ chứa token. Hệ thống ghép lại PII gốc ngay trên máy chủ nội địa
            trước khi trả về cho người dùng.
          </p>

          <div className="mt-3 rounded-[10px] border border-[#E3E9F2] bg-[#F8FAFC] p-3 text-[11.5px] leading-relaxed whitespace-pre-wrap text-[#334155]">
            {displayedReply}
          </div>
        </section>
      </div>
      </>
      )}
    </ModuleWorkspaceShell>
  );
}
