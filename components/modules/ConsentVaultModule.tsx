"use client";

import React, { useMemo, useState } from "react";
import { ComplianceEvaluation, DossierState } from "@/lib/types";
import {
  ConsentLedgerRecord,
  createConsentRecord,
  GENESIS_HASH,
  verifyConsentChain,
} from "@/lib/consent-crypto";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { ModuleWorkspaceShell } from "@/components/modules/ModuleWorkspaceShell";
import {
  ConsentVaultApp,
  type ActiveTab as ConsentTab,
} from "@/features/consent-vault/components/ConsentVaultApp";
import {
  CheckCircle2,
  Fingerprint,
  Link2,
  Lock,
  Plus,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";

interface ConsentVaultModuleProps {
  state: DossierState;
  evaluation: ComplianceEvaluation;
  records: ConsentLedgerRecord[];
  onAppendRecord: (record: ConsentLedgerRecord) => void;
  onSyncMeasureToDpia: (measure: string) => void;
  statusBadges?: React.ReactNode;
}

const ACTION_LABELS: Record<ConsentLedgerRecord["action"], string> = {
  OPT_IN: "Đồng ý tất cả",
  ESSENTIAL_ONLY: "Chỉ thiết yếu",
  CUSTOM: "Lưu lựa chọn",
  REVOKED: "Rút lại đồng ý",
};

export function ConsentVaultModule({
  state,
  evaluation,
  records,
  onAppendRecord,
  onSyncMeasureToDpia,
  statusBadges,
}: ConsentVaultModuleProps) {
  const [subjectRef, setSubjectRef] = useState("khachhang@congty.vn");
  const [allowAnalytics, setAllowAnalytics] = useState(false);
  const [allowAds, setAllowAds] = useState(false);
  const [allowAi, setAllowAi] = useState(false);
  const [chainValid, setChainValid] = useState<boolean | null>(null);
  const [recording, setRecording] = useState(false);
  const [lastAction, setLastAction] = useState<ConsentLedgerRecord["action"] | null>(null);

  const hasAiVendors = evaluation.crossBorderVendors.some((v) => v.category === "ai");

  const purposesTemplate = useMemo(
    () => [
      { id: "essential", label: "Vận hành thiết yếu", granted: true },
      { id: "analytics", label: "Phân tích hiệu năng (GA4/Sentry)", granted: allowAnalytics },
      { id: "ads", label: "Quảng cáo & Đo lường (Meta/TikTok)", granted: allowAds },
      ...(hasAiVendors
        ? [{ id: "ai", label: "Xử lý trợ lý AI (OpenAI/Claude/Gemini)", granted: allowAi }]
        : []),
    ],
    [allowAnalytics, allowAds, allowAi, hasAiVendors]
  );

  const grantedPurposeCount = purposesTemplate.filter((p) => p.granted).length;
  const revokedCount = records.filter((r) => r.action === "REVOKED").length;
  const latestRecord = records[records.length - 1];

  const handleRecordConsent = async (action: ConsentLedgerRecord["action"]) => {
    setRecording(true);
    try {
      const purposes = purposesTemplate.map((p) => {
        if (p.id === "essential") return { ...p, granted: action !== "REVOKED" };
        if (action === "OPT_IN") return { ...p, granted: true };
        if (action === "ESSENTIAL_ONLY" || action === "REVOKED") return { ...p, granted: false };
        return p;
      });
      const prevHash = records.length > 0 ? records[records.length - 1].recordHash : GENESIS_HASH;
      const newRec = await createConsentRecord({
        subjectRef: subjectRef.trim() || "user-anonymous",
        action,
        purposes,
        policyVersion: "v2026.1-ND356",
        previousHash: prevHash,
      });
      onAppendRecord(newRec);
      setChainValid(null);
      setLastAction(action);
    } finally {
      setRecording(false);
    }
  };

  const handleVerifyChain = async () => {
    const ok = await verifyConsentChain(records);
    setChainValid(ok);
  };

  const [tab, setTab] = useState<"overview" | ConsentTab>("overview");

  const tabs: { id: "overview" | ConsentTab; label: string; badge?: string }[] = [
    { id: "overview", label: "Tổng quan" },
    { id: "studio", label: "Studio & SDK" },
    { id: "scanner", label: "Kiểm toán & DPIA" },
    { id: "lifecycle", label: "Phiên bản & phân tích" },
    { id: "vault", label: "Sổ cái bằng chứng", badge: `${records.length}` },
    { id: "dsr", label: "Quyền chủ thể & SLA" },
    { id: "pricing", label: "Giá & VietQR" },
  ];

  return (
    <ModuleWorkspaceShell
      moduleId="consent"
      statusBadges={statusBadges}
      tabAriaLabel="Các màn hình Sổ cái đồng ý"
      tabs={tabs}
      activeTab={tab}
      onTabChange={setTab}
      metrics={
        tab === "overview"
          ? [
              {
                label: "Biên nhận đã ký",
                value: `${records.length}`,
                meta: "Không thể sửa đổi",
                ok: records.length > 0,
              },
              {
                label: "Chuỗi SHA-256",
                value: chainValid === null ? "Chưa kiểm" : chainValid ? "Toàn vẹn" : "Có sai lệch",
                meta: chainValid === null ? "Bấm kiểm chứng bên dưới" : `${records.length} bản ghi`,
                ok: chainValid === true,
                alert: chainValid === false,
              },
              {
                label: "Mục đích đang bật",
                value: `${grantedPurposeCount}/${purposesTemplate.length}`,
                meta: "Theo lựa chọn hiện tại",
                ok: true,
              },
              {
                label: "Rút lại đồng ý",
                value: `${revokedCount}`,
                meta: "Đã ghi nhận đầy đủ",
                ok: revokedCount === 0,
              },
            ]
          : undefined
      }
    >
      {tab !== "overview" ? (
        <ConsentVaultApp embedded activeTab={tab} onTabChange={setTab} />
      ) : (
      <>

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-12">
        {/* -------------------------------------------------------------- */}
        {/* Consent capture                                                */}
        {/* -------------------------------------------------------------- */}
        <section className="ds-panel p-4 sm:p-5 xl:col-span-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="ds-eyebrow">Ghi nhận đồng ý</div>
              <h2 className="ds-section-title mt-0.5">Mô phỏng Opt-in</h2>
            </div>
            <Badge tone="emerald" dot>
              Không tích sẵn
            </Badge>
          </div>

          <p className="mt-1 text-[11.5px] leading-relaxed text-[#5B6B84]">
            Mọi lựa chọn đều mặc định tắt. Sau khi ghi nhận, hệ thống ký băm SHA-256 và nối vào
            chuỗi bằng chứng của {state.company.companyName}.
          </p>

          <div className="mt-4">
            <label
              htmlFor="cv-subject"
              className="mb-1 block text-[11px] font-medium text-[#334155]"
            >
              Định danh chủ thể dữ liệu (email / user ID)
            </label>
            <input
              id="cv-subject"
              type="text"
              value={subjectRef}
              onChange={(e) => setSubjectRef(e.target.value)}
              className="w-full rounded-[10px] border border-[#D8E0EA] px-3 py-2 text-[12.5px] text-[#0B1220] outline-none transition-colors focus:border-[#2563EB]"
            />
          </div>

          <div className="mt-3 space-y-1.5">
            {purposesTemplate.map((p) => {
              const isEssential = p.id === "essential";
              const isAi = p.id === "ai";
              return (
                <div
                  key={p.id}
                  className={`flex items-center justify-between gap-3 rounded-[10px] border px-3 py-2.5 ${
                    isAi
                      ? "border-[#FECDD3] bg-[#FFF7F8]"
                      : isEssential
                      ? "border-[#EEF2F7] bg-[#F8FAFC]"
                      : "border-[#EEF2F7] bg-white"
                  }`}
                >
                  <span
                    className={`min-w-0 text-[12px] ${
                      isAi ? "font-medium text-[#9F1239]" : "text-[#334155]"
                    }`}
                  >
                    {p.label}
                  </span>
                  {isEssential ? (
                    <Badge tone="emerald">Luôn bật</Badge>
                  ) : (
                    <Switch
                      checked={p.granted}
                      onCheckedChange={(checked) => {
                        if (p.id === "analytics") setAllowAnalytics(checked);
                        if (p.id === "ads") setAllowAds(checked);
                        if (p.id === "ai") setAllowAi(checked);
                        setChainValid(null);
                      }}
                      activeColorClass={isAi ? "bg-[#E11D48]" : undefined}
                      label={p.label}
                    />
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button
              variant="primary"
              size="sm"
              disabled={recording}
              onClick={() => handleRecordConsent("OPT_IN")}
            >
              Đồng ý tất cả
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={recording}
              onClick={() => handleRecordConsent("ESSENTIAL_ONLY")}
            >
              Chỉ thiết yếu
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={recording}
              onClick={() => handleRecordConsent("CUSTOM")}
            >
              Lưu lựa chọn
            </Button>
            <Button
              variant="crimson"
              size="sm"
              disabled={recording}
              onClick={() => handleRecordConsent("REVOKED")}
            >
              Rút lại đồng ý
            </Button>
          </div>

          {lastAction && (
            <div className="ds-rise mt-3 flex items-start gap-2 rounded-[10px] border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-2 text-[11.5px] text-[#065F46]">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#059669]" />
              <span>
                Đã ký biên nhận <strong>{ACTION_LABELS[lastAction].toLowerCase()}</strong> cho{" "}
                {latestRecord?.subjectRef ?? subjectRef}. Bấm “Kiểm chứng chuỗi” để xác nhận toàn vẹn.
              </span>
            </div>
          )}

          <div className="mt-4 border-t border-[#F1F5F9] pt-3">
            <Button
              variant="emerald"
              size="sm"
              className="w-full"
              onClick={() =>
                onSyncMeasureToDpia(
                  "Triển khai Consent Vault (Opt-in không tích sẵn + sổ cái bằng chứng đồng ý SHA-256) phục vụ xuất trình Cục A05."
                )
              }
            >
              <Plus className="h-3.5 w-3.5" />
              Ghi nhận biện pháp vào Mẫu 02 DPIA
            </Button>
          </div>
        </section>

        {/* -------------------------------------------------------------- */}
        {/* Evidence ledger                                                */}
        {/* -------------------------------------------------------------- */}
        <section className="ds-panel p-4 sm:p-5 xl:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-2 pb-3">
            <div>
              <div className="ds-eyebrow">Sổ cái bằng chứng</div>
              <h2 className="ds-section-title mt-0.5 flex items-center gap-1.5">
                Biên nhận SHA-256
                <span className="ds-num rounded-full bg-[#F1F5F9] px-1.5 py-[1px] text-[10.5px] font-semibold text-[#475569]">
                  {records.length}
                </span>
              </h2>
              <p className="mt-0.5 text-[11.5px] text-[#5B6B84]">
                Mỗi biên nhận nối vào mã băm của bản ghi trước — sửa một bản ghi là gãy cả chuỗi.
              </p>
            </div>
            <Button size="sm" variant="outline" onClick={handleVerifyChain}>
              <ShieldCheck className="h-3.5 w-3.5 text-[#059669]" />
              Kiểm chứng chuỗi
            </Button>
          </div>

          {chainValid !== null && (
            <div
              className={`mb-3 flex items-center gap-2 rounded-[10px] border px-3 py-2 text-[11.5px] font-medium ${
                chainValid
                  ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]"
                  : "border-[#FECDD3] bg-[#FFF1F2] text-[#9F1239]"
              }`}
            >
              {chainValid ? (
                <>
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#059669]" />
                  <span>
                    Chuỗi toàn vẹn 100% — {records.length} bản ghi chưa bị sửa đổi, dùng được làm
                    chứng cứ.
                  </span>
                </>
              ) : (
                <>
                  <ShieldAlert className="h-4 w-4 shrink-0 text-[#E11D48]" />
                  <span>Phát hiện sai lệch chữ ký chuỗi băm — cần rà soát ngay.</span>
                </>
              )}
            </div>
          )}

          <div className="ds-scroll max-h-[520px] space-y-2 overflow-y-auto pr-0.5">
            {records.length === 0 && (
              <div className="rounded-[10px] border border-dashed border-[#D8E0EA] bg-[#F8FAFC] px-3 py-6 text-center text-[11.5px] text-[#5B6B84]">
                Chưa có biên nhận nào. Ghi nhận đồng ý ở cột bên trái để tạo bản ghi đầu tiên.
              </div>
            )}

            {[...records].reverse().map((rec, index) => {
              const isLatest = index === 0;
              return (
                <article
                  key={rec.id}
                  className={`rounded-[10px] border p-3 ${
                    isLatest ? "border-[#BFDBFE] bg-[#F8FBFF]" : "border-[#EEF2F7] bg-white"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="font-mono text-[11.5px] font-bold text-[#0B1220]">
                        {rec.id}
                      </span>
                      <span className="truncate text-[11.5px] text-[#475569]">
                        {rec.subjectRef}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Badge
                        tone={
                          rec.action === "REVOKED"
                            ? "crimson"
                            : rec.action === "OPT_IN"
                            ? "emerald"
                            : "steel"
                        }
                      >
                        {ACTION_LABELS[rec.action]}
                      </Badge>
                      <span className="ds-num text-[10.5px] text-[#94A3B8]">{rec.timestamp}</span>
                    </div>
                  </div>

                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {rec.purposes.map((p) => (
                      <span
                        key={p.id}
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                          p.granted
                            ? "border-[#A7F3D0] bg-[#F0FDF7] text-[#047857]"
                            : "border-[#E2E8F0] bg-white text-[#94A3B8] line-through"
                        }`}
                      >
                        {p.label}
                      </span>
                    ))}
                  </div>

                  <div className="mt-2 flex items-center gap-1.5 border-t border-[#EEF2F7] pt-1.5 font-mono text-[10px] text-[#64748B]">
                    <Link2 className="h-3 w-3 shrink-0 text-[#2563EB]" />
                    <span className="truncate">SHA-256: {rec.recordHash}</span>
                    <Lock className="ml-auto h-3 w-3 shrink-0 text-[#94A3B8]" />
                  </div>
                </article>
              );
            })}
          </div>

          <div className="mt-3 flex items-start gap-1.5 border-t border-[#F1F5F9] pt-2.5 text-[10.5px] leading-relaxed text-[#94A3B8]">
            <Fingerprint className="h-3.5 w-3.5 shrink-0 text-[#CBD5E1]" />
            <span>
              Bản ghi gốc: {records[0] ? `${records[0].id} · ${records[0].recordHash.slice(0, 16)}…` : "chưa khởi tạo"}.
              Biên nhận được ký cục bộ trên trình duyệt, không gửi dữ liệu ra ngoài.
            </span>
          </div>
        </section>
      </div>
      </>
      )}
    </ModuleWorkspaceShell>
  );
}
