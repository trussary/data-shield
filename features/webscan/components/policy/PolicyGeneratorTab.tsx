"use client";

import React, { useMemo, useState } from "react";
import { Check, Copy, Download, FileText, Lock } from "lucide-react";
import type { PaywallPlanId, PolicyConfig } from "@/features/webscan/types/scanner";
import {
  BASIC_DATA_OPTIONS,
  SENSITIVE_DATA_OPTIONS,
  THIRD_PARTY_CLOUD_OPTIONS,
  buildPolicyDocument,
  generatePolicyDocx,
  renderPolicyHtml,
} from "@/features/webscan/lib/policy-generator";
import { Button } from "@/features/webscan/components/ui/Button";
import { Badge } from "@/features/webscan/components/ui/Badge";
import { VietQrCard } from "@/features/webscan/components/ui/VietQrCard";

interface PolicyGeneratorTabProps {
  config: PolicyConfig;
  onChange: (next: PolicyConfig) => void;
  isPaywallLocked: boolean;
  selectedPlan: PaywallPlanId;
  onSelectPlan: (plan: PaywallPlanId) => void;
  onUnlocked: (txId: string) => void;
}

export function PolicyGeneratorTab({
  config,
  onChange,
  isPaywallLocked,
  selectedPlan,
  onSelectPlan,
  onUnlocked,
}: PolicyGeneratorTabProps) {
  const [copiedHtml, setCopiedHtml] = useState(false);

  const policyDoc = useMemo(() => buildPolicyDocument(config), [config]);

  const toggleArrayItem = (
    key: "basicDataFields" | "sensitiveDataFields" | "thirdPartyClouds",
    value: string
  ) => {
    const current = config[key];
    const next = current.includes(value)
      ? current.filter((item) => item !== value)
      : [...current, value];
    onChange({ ...config, [key]: next });
  };

  const handleCopyHtml = async () => {
    const html = renderPolicyHtml(config);
    try {
      await navigator.clipboard.writeText(html);
      setCopiedHtml(true);
      setTimeout(() => setCopiedHtml(false), 1800);
    } catch {
      setCopiedHtml(false);
    }
  };

  const handleDownloadHtml = () => {
    const html = renderPolicyHtml(config);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `thong-bao-bvdlcn-nd356-${config.domain || "website"}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadDocx = () => {
    const bytes = generatePolicyDocx(config);
    const blob = new Blob([bytes.buffer as ArrayBuffer], {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `thong-bao-bvdlcn-nd356-${config.domain || "website"}.docx`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[380px_1fr]">
      {/* Left: Interactive Legal Configurator */}
      <div className="space-y-4 rounded-lg border border-hairline bg-surface p-5">
        <div className="border-b border-hairline pb-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-obsidian">
              Cấu hình Thông báo NĐ 356
            </h2>
            <Badge variant="neutral">Luật 91/2025</Badge>
          </div>
          <p className="mt-1 text-xs text-obsidian-muted">
            Chọn trường dữ liệu &amp; đối tác đám mây để sinh văn bản chuẩn.
          </p>
        </div>

        <div className="space-y-3">
          <div>
            <label htmlFor="pol-company" className="block text-xs font-medium text-obsidian">
              Tên Doanh nghiệp / Đơn vị chủ quản
            </label>
            <input
              id="pol-company"
              type="text"
              value={config.companyName}
              onChange={(e) => onChange({ ...config, companyName: e.target.value })}
              className="mt-1 w-full rounded-md border border-hairline bg-canvas px-3 py-2 text-xs text-obsidian focus:border-obsidian focus:bg-surface focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="pol-domain" className="block text-xs font-medium text-obsidian">
                Tên miền áp dụng
              </label>
              <input
                id="pol-domain"
                type="text"
                value={config.domain}
                onChange={(e) => onChange({ ...config, domain: e.target.value })}
                className="mt-1 w-full rounded-md border border-hairline bg-canvas px-3 py-2 font-mono text-xs text-obsidian focus:border-obsidian focus:bg-surface focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="pol-tax" className="block text-xs font-medium text-obsidian">
                Mã số thuế
              </label>
              <input
                id="pol-tax"
                type="text"
                value={config.taxCode}
                onChange={(e) => onChange({ ...config, taxCode: e.target.value })}
                className="mt-1 w-full rounded-md border border-hairline bg-canvas px-3 py-2 font-mono text-xs text-obsidian focus:border-obsidian focus:bg-surface focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="pol-dpo-email" className="block text-xs font-medium text-obsidian">
                Email đầu mối DPO
              </label>
              <input
                id="pol-dpo-email"
                type="email"
                value={config.dpoEmail}
                onChange={(e) => onChange({ ...config, dpoEmail: e.target.value })}
                className="mt-1 w-full rounded-md border border-hairline bg-canvas px-3 py-2 font-mono text-xs text-obsidian focus:border-obsidian focus:bg-surface focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="pol-retention" className="block text-xs font-medium text-obsidian">
                Thời gian lưu trữ
              </label>
              <select
                id="pol-retention"
                value={config.retentionPeriod}
                onChange={(e) => onChange({ ...config, retentionPeriod: e.target.value })}
                className="mt-1 w-full rounded-md border border-hairline bg-canvas px-2.5 py-2 text-xs text-obsidian focus:border-obsidian focus:bg-surface focus:outline-none"
              >
                <option value="24 tháng kể từ lần tương tác cuối hoặc đến khi có yêu cầu xóa">
                  24 tháng
                </option>
                <option value="36 tháng theo quy định chứng từ giao dịch điện tử">
                  36 tháng
                </option>
                <option value="60 tháng đối với hồ sơ y tế / tài chính theo luật chuyên ngành">
                  60 tháng (Y tế / Tài chính)
                </option>
              </select>
            </div>
          </div>
        </div>

        {/* Basic Data Fields */}
        <fieldset className="space-y-1.5 border-t border-hairline pt-3">
          <legend className="text-xs font-semibold text-obsidian">
            Dữ liệu cá nhân cơ bản thu thập
          </legend>
          {BASIC_DATA_OPTIONS.map((item) => {
            const checked = config.basicDataFields.includes(item);
            return (
              <label key={item} className="flex cursor-pointer items-start gap-2 text-xs text-obsidian-muted hover:text-obsidian">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleArrayItem("basicDataFields", item)}
                  className="mt-0.5 rounded border-hairline accent-obsidian"
                />
                <span>{item}</span>
              </label>
            );
          })}
        </fieldset>

        {/* Sensitive Data Fields */}
        <fieldset className="space-y-1.5 border-t border-hairline pt-3">
          <legend className="text-xs font-semibold text-obsidian">
            Dữ liệu cá nhân nhạy cảm (Điều 11)
          </legend>
          {SENSITIVE_DATA_OPTIONS.map((item) => {
            const checked = config.sensitiveDataFields.includes(item);
            return (
              <label key={item} className="flex cursor-pointer items-start gap-2 text-xs text-obsidian-muted hover:text-obsidian">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleArrayItem("sensitiveDataFields", item)}
                  className="mt-0.5 rounded border-hairline accent-obsidian"
                />
                <span>{item}</span>
              </label>
            );
          })}
        </fieldset>

        {/* Third-Party Clouds */}
        <fieldset className="space-y-1.5 border-t border-hairline pt-3">
          <legend className="text-xs font-semibold text-obsidian">
            Cloud &amp; Bên thứ ba nhận dữ liệu
          </legend>
          {THIRD_PARTY_CLOUD_OPTIONS.map((item) => {
            const checked = config.thirdPartyClouds.includes(item);
            return (
              <label key={item} className="flex cursor-pointer items-start gap-2 text-xs text-obsidian-muted hover:text-obsidian">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleArrayItem("thirdPartyClouds", item)}
                  className="mt-0.5 rounded border-hairline accent-obsidian"
                />
                <span>{item}</span>
              </label>
            );
          })}
        </fieldset>
      </div>

      {/* Right: Live Legally Structured Preview + Export */}
      <div className="flex flex-col rounded-lg border border-hairline bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline px-5 py-3.5">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-obsidian" aria-hidden="true" />
            <span className="text-sm font-semibold text-obsidian">
              Bản xem trước Chính sách (10 Mục chuẩn NĐ 356)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleCopyHtml}
              disabled={isPaywallLocked}
            >
              {copiedHtml ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald" aria-hidden="true" />
                  Đã chép HTML
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Copy HTML
                </>
              )}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleDownloadHtml}
              disabled={isPaywallLocked}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Tải .HTML
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleDownloadDocx}
              disabled={isPaywallLocked}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Tải .DOCX
            </Button>
          </div>
        </div>

        <div className="relative flex-1 p-6">
          <article className="space-y-5">
            <div className="border-b border-hairline pb-4">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-obsidian-subtle">
                Mẫu Thông báo chuẩn Luật 91/2025/QH15 &amp; NĐ 356/2025/NĐ-CP
              </div>
              <h3 className="mt-1 text-lg font-bold tracking-tight text-obsidian">
                {policyDoc.title}
              </h3>
              <p className="mt-1 text-xs text-obsidian-muted">{policyDoc.subtitle}</p>
            </div>

            {policyDoc.sections.map((sec, idx) => {
              const blurred = isPaywallLocked && idx >= 2;
              return (
                <section
                  key={sec.heading}
                  className={blurred ? "select-none blur-[4px] opacity-45" : ""}
                  aria-hidden={blurred || undefined}
                >
                  <h4 className="text-xs font-bold uppercase tracking-wide text-obsidian">
                    {sec.heading}
                  </h4>
                  <div className="mt-1.5 space-y-1.5 text-xs leading-relaxed text-obsidian-muted">
                    {sec.paragraphs.map((p) => (
                      <p key={p}>{p}</p>
                    ))}
                    {sec.bullets && sec.bullets.length > 0 ? (
                      <ul className="list-disc space-y-1 pl-5 text-obsidian">
                        {sec.bullets.map((b) => (
                          <li key={b}>{b}</li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                </section>
              );
            })}
          </article>

          {isPaywallLocked ? (
            <div className="mt-6 rounded-lg border border-obsidian/20 bg-canvas p-4">
              <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-obsidian">
                <Lock className="h-4 w-4 text-obsidian" aria-hidden="true" />
                Mở khóa toàn bộ 10 mục Chính sách NĐ 356 &amp; tải file .DOCX/.HTML
              </div>
              <VietQrCard
                domain={config.domain}
                selectedPlan={selectedPlan}
                onSelectPlan={onSelectPlan}
                onUnlocked={onUnlocked}
                compact
              />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
