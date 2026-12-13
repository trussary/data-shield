'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Code2,
  Download,
  FileCheck2,
  Handshake,
  Home,
  KeyRound,
  Loader2,
  Scale,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  CONTRACT_TEMPLATES,
  generateCleanContractFromTemplate,
  getTemplateDefaultValues,
  getTemplateSpec,
  type TemplateId,
} from '@/features/contract-shield/lib/contract-templates';
import { generatePatchedDocxBlob } from '@/features/contract-shield/lib/export-docx';
import { computeContractView } from '@/features/contract-shield/lib/format';
import type { ContractDocument } from '@/features/contract-shield/lib/types';

interface TemplateBuilderProps {
  onCreated: (doc: ContractDocument) => void;
  onNotify: (msg: string) => void;
}

const TEMPLATE_ICONS: Record<TemplateId, React.ReactNode> = {
  deposit: <KeyRound className="w-4 h-4 text-emerald-600" />,
  lease: <Home className="w-4 h-4 text-sky-600" />,
  freelance: <Code2 className="w-4 h-4 text-amber-600" />,
  labor: <Briefcase className="w-4 h-4 text-emerald-700" />,
  bcc: <Handshake className="w-4 h-4 text-sky-700" />,
};

export function TemplateBuilder({ onCreated, onNotify }: TemplateBuilderProps) {
  const [selectedId, setSelectedId] = useState<TemplateId>('lease');
  const [fieldValuesByTpl, setFieldValuesByTpl] = useState<
    Record<TemplateId, Record<string, string>>
  >(() => ({
    deposit: getTemplateDefaultValues('deposit'),
    lease: getTemplateDefaultValues('lease'),
    freelance: getTemplateDefaultValues('freelance'),
    labor: getTemplateDefaultValues('labor'),
    bcc: getTemplateDefaultValues('bcc'),
  }));
  const [downloadingDocx, setDownloadingDocx] = useState(false);

  const selectedSpec = useMemo(() => getTemplateSpec(selectedId), [selectedId]);
  const activeValues = fieldValuesByTpl[selectedId];

  const previewDoc = useMemo(
    () => generateCleanContractFromTemplate(selectedId, activeValues),
    [selectedId, activeValues]
  );

  const handleFieldChange = (key: string, value: string) => {
    setFieldValuesByTpl((prev) => ({
      ...prev,
      [selectedId]: {
        ...prev[selectedId],
        [key]: value,
      },
    }));
  };

  const handleOpenInWorkspace = () => {
    const freshDoc = generateCleanContractFromTemplate(selectedId, activeValues);
    onCreated(freshDoc);
  };

  const handleDownloadWord = async () => {
    setDownloadingDocx(true);
    try {
      const freshDoc = generateCleanContractFromTemplate(selectedId, activeValues);
      const view = computeContractView(freshDoc, 'sideB', {}, {});
      const blob = await generatePatchedDocxBlob({
        contract: freshDoc,
        clausesView: view.clausesView,
        perspective: 'sideB',
        applyAllFairRewrites: false,
        restorePrivacy: true,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `HopDongChuanSach_${selectedId}_${freshDoc.docNumber.replace(/[^a-zA-Z0-9-_]/g, '_')}.docx`;
      a.click();
      URL.revokeObjectURL(url);
      onNotify('✓ Đã tải ngay Hợp đồng Chuẩn Sạch bản Word (.DOCX) miễn phí!');
    } catch {
      onNotify('Không xuất được file Word lúc này. Vui lòng thử lại.');
    } finally {
      setDownloadingDocx(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* HERO HEADER */}
      <section className="rounded-3xl bg-white border border-stone-200 p-4 sm:p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Tạo Hợp Đồng Chuẩn Sạch 60 Giây • Miễn phí tải Word</span>
          </div>
          <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
            Chọn mẫu hợp đồng không bẫy ẩn, đúng luật Việt Nam 2024–2026
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 max-w-2xl leading-relaxed">
            Điền nhanh thông tin hai bên &amp; số tiền — hệ thống tự dựng đủ 6 điều khoản cân bằng hai chiều, tải ngay file `.DOCX` chuẩn ký hoặc mở thẳng vào Workspace để tinh chỉnh &amp; gửi link đối tác.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-[#FAF9F6] border border-stone-200 text-xs font-extrabold text-emerald-700">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>0 bẫy ẩn • Điểm 98/100</span>
          </span>
        </div>
      </section>

      {/* 5 SELECTABLE TEMPLATE CARDS */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        {CONTRACT_TEMPLATES.map((tpl) => {
          const active = tpl.id === selectedId;
          return (
            <button
              key={tpl.id}
              type="button"
              onClick={() => setSelectedId(tpl.id)}
              className={`rounded-2xl border p-3.5 text-left transition cursor-pointer flex flex-col justify-between gap-2.5 ${
                active
                  ? 'bg-white border-emerald-600 ring-2 ring-emerald-500/20 shadow-md'
                  : 'bg-white/90 border-stone-200 hover:border-stone-300 shadow-sm'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="w-8 h-8 rounded-xl bg-[#FAF9F6] border border-stone-200 flex items-center justify-center shrink-0">
                    {TEMPLATE_ICONS[tpl.id]}
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold border ${
                      active
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-[#FAF9F6] text-slate-600 border-stone-200'
                    }`}
                  >
                    {tpl.badge}
                  </span>
                </div>
                <div>
                  <div className="text-xs font-extrabold text-slate-900 leading-snug">
                    {tpl.name}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1 leading-relaxed line-clamp-2">
                    {tpl.subtitle}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-1 pt-1 border-t border-stone-100">
                {tpl.primaryLaws.slice(0, 2).map((law) => (
                  <span
                    key={law}
                    className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-sky-50 text-sky-800 border border-sky-200/70 truncate max-w-full"
                  >
                    {law}
                  </span>
                ))}
              </div>
            </button>
          );
        })}
      </section>

      {/* FORM + LIVE PREVIEW SPLIT */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT: COMPACT 2-COLUMN FORM */}
        <div className="lg:col-span-5 rounded-3xl bg-white border border-stone-200 p-4 sm:p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-stone-200">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                Bước 1 • Nhập thông tin chính
              </div>
              <h2 className="text-sm font-extrabold text-slate-900 mt-0.5">
                {selectedSpec.name}
              </h2>
            </div>
            <FileCheck2 className="w-5 h-5 text-emerald-600 shrink-0" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {selectedSpec.fields.map((field) => (
              <div
                key={field.key}
                className={field.half ? 'sm:col-span-1' : 'sm:col-span-2'}
              >
                <label
                  htmlFor={`tpl-field-${selectedId}-${field.key}`}
                  className="block text-[11px] font-bold text-slate-600 mb-1"
                >
                  {field.label}
                </label>
                <input
                  id={`tpl-field-${selectedId}-${field.key}`}
                  type={field.type || 'text'}
                  value={activeValues[field.key] ?? ''}
                  onChange={(e) => handleFieldChange(field.key, e.target.value)}
                  placeholder={field.placeholder}
                  className="w-full rounded-xl bg-[#FAF9F6] focus:bg-white border border-stone-300 focus:border-emerald-600 focus:outline-none px-3 py-2 text-base sm:text-xs font-medium text-slate-900 transition"
                />
              </div>
            ))}
          </div>

          {/* Legal badges */}
          <div className="rounded-2xl bg-[#FAF9F6] border border-stone-200 p-3 space-y-1.5">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1">
              <Scale className="w-3.5 h-3.5 text-sky-600" />
              <span>Khung pháp lý áp dụng (Cập nhật 2026)</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {selectedSpec.primaryLaws.map((law) => (
                <span
                  key={law}
                  className="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-white border border-sky-200 text-sky-800"
                >
                  ⚖️ {law}
                </span>
              ))}
            </div>
          </div>

          {/* TWO CLEAR CTAs */}
          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={handleOpenInWorkspace}
              className="w-full py-3 px-4 rounded-2xl text-xs sm:text-sm font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <span>Mở vào Workspace để sửa &amp; gửi link</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              disabled={downloadingDocx}
              onClick={handleDownloadWord}
              className="w-full py-3 px-4 rounded-2xl text-xs sm:text-sm font-extrabold bg-slate-900 hover:bg-slate-800 text-white shadow-sm flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
            >
              {downloadingDocx ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Đang tạo file Word (.DOCX)...</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4 text-emerald-400" />
                  <span>Tải ngay file Word (.DOCX) chuẩn ký</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* RIGHT: LIVE PREVIEW PAPER */}
        <div className="lg:col-span-7 rounded-3xl bg-white border border-stone-200 shadow-sm overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 bg-[#FAF9F6] border-b border-stone-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Xem trước trực tiếp • {previewDoc.clauses.length} điều khoản chuẩn ký
              </div>
              <div className="text-sm font-extrabold text-slate-900 mt-0.5">
                {previewDoc.docTitle}
              </div>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Cân bằng 2 chiều</span>
            </span>
          </div>

          <div className="p-4 sm:p-6 space-y-4 max-h-[680px] overflow-y-auto">
            {/* Formal VN header */}
            <div className="text-center space-y-0.5 pb-3 border-b border-stone-200">
              <div className="text-xs font-extrabold uppercase tracking-wide text-slate-800">
                CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
              </div>
              <div className="text-[11px] font-semibold text-slate-600 underline underline-offset-4">
                Độc lập - Tự do - Hạnh phúc
              </div>
              <div className="pt-2 text-sm sm:text-base font-extrabold text-slate-900">
                {previewDoc.docTitle}
              </div>
              <div className="text-[11px] italic text-slate-500">Số: {previewDoc.docNumber}</div>
            </div>

            {/* Parties & preamble */}
            <div className="rounded-2xl bg-[#FAF9F6] border border-stone-200 p-3.5 text-xs space-y-1 text-slate-700">
              <div className="font-bold text-slate-900">{previewDoc.parties.sideA}</div>
              <div className="font-bold text-slate-900">{previewDoc.parties.sideB}</div>
              <p className="text-slate-600 pt-1 leading-relaxed">{previewDoc.preamble}</p>
            </div>

            {/* Clauses */}
            <div className="space-y-3">
              {previewDoc.clauses.map((clause) => (
                <article
                  key={clause.id}
                  className="rounded-2xl border border-stone-200 bg-white p-3.5 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs sm:text-[13px] font-extrabold text-slate-900">
                      <span className="text-emerald-700 mr-1.5">{clause.code}.</span>
                      {clause.title}
                    </h3>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-sky-50 text-sky-800 border border-sky-200">
                      ⚖️ {clause.perspectives.sideB.lawBadge}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">{clause.originalText}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
