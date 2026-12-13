'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileDiff,
  FileUp,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { compareContractVersions } from '@/features/contract-shield/lib/diff-engine';
import { readJsonResponse } from '@/features/contract-shield/lib/http';
import type { ClauseViewItem, ContractDocument, DiffClauseStatus } from '@/features/contract-shield/lib/types';
import { ExpandableText } from './ui/expandable-text';
import { ExpandableTextarea } from './ui/expandable-textarea';

interface DiffCheckerProps {
  activeContract?: ContractDocument | null;
  clausesView?: ClauseViewItem[];
}

function formatContractForDiff(
  contract: ContractDocument,
  clausesView: ClauseViewItem[] | undefined,
  usePatched: boolean
): string {
  const sourceClauses =
    usePatched && clausesView && clausesView.length > 0
      ? clausesView.map((c) => `${c.code}: ${c.title}\n${c.activeText}`)
      : contract.clauses.map((c) => `${c.code}: ${c.title}\n${c.originalText}`);

  return `${contract.docTitle}\n\n${sourceClauses.join('\n\n')}`;
}

export function DiffChecker({ activeContract, clausesView }: DiffCheckerProps = {}) {
  const [v1, setV1] = useState('');
  const [v2, setV2] = useState('');
  const [loadingSide, setLoadingSide] = useState<'v1' | 'v2' | null>(null);
  const v1FileRef = useRef<HTMLInputElement>(null);
  const v2FileRef = useRef<HTMLInputElement>(null);

  const hasContent = v1.trim().length > 0 || v2.trim().length > 0;
  const report = useMemo(
    () => (hasContent ? compareContractVersions(v1, v2) : null),
    [v1, v2, hasContent]
  );

  const handleFileImport = async (file: File | undefined, side: 'v1' | 'v2') => {
    if (!file) return;
    setLoadingSide(side);
    try {
      let text = '';
      if (file.name.toLowerCase().endsWith('.txt')) {
        text = await file.text();
      } else {
        const fd = new FormData();
        fd.append('file', file);
        const res = await fetch('/api/extract-text', { method: 'POST', body: fd });
        const data = await readJsonResponse<{ text?: string }>(res, 'Không đọc được nội dung file.');
        if (data.text) text = data.text;
      }
      if (text) {
        if (side === 'v1') setV1(text);
        else setV2(text);
      }
    } finally {
      setLoadingSide(null);
    }
  };

  const statusMeta = (status: DiffClauseStatus) => {
    switch (status) {
      case 'fixed_properly':
        return {
          label: 'ĐÃ SỬA CHUẨN',
          cardCls: 'border-emerald-200 bg-white border-l-4 border-l-emerald-500',
          badgeCls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          icon: <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />,
        };
      case 'sneaky_trap':
        return {
          label: 'BẪY SỬA NGẦM MỚI',
          cardCls: 'border-rose-300 bg-rose-50/40 border-l-4 border-l-rose-600 shadow-sm',
          badgeCls: 'bg-rose-600 text-white border-rose-600',
          icon: <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />,
        };
      case 'unfixed_trap':
        return {
          label: 'BẪY CHƯA SỬA',
          cardCls: 'border-rose-200 bg-white border-l-4 border-l-rose-400',
          badgeCls: 'bg-rose-50 text-rose-700 border-rose-200',
          icon: <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />,
        };
      case 'modified_neutral':
        return {
          label: 'CÓ CHỈNH SỬA',
          cardCls: 'border-amber-200 bg-white border-l-4 border-l-amber-400',
          badgeCls: 'bg-amber-50 text-amber-800 border-amber-200',
          icon: <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />,
        };
      default:
        return {
          label: 'GIỮ NGUYÊN',
          cardCls: 'border-stone-200 bg-white',
          badgeCls: 'bg-stone-100 text-slate-500 border-stone-200',
          icon: <FileDiff className="w-4 h-4 text-slate-400 shrink-0" />,
        };
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <FileDiff className="w-4 h-4 text-sky-600" />
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
              Soi Bẫy Sửa Ngầm Phút Chót (V1 vs. V2)
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Đặt bản gốc (V1) cạnh bản đối tác gửi lại trước giờ ký (V2) để phát hiện bẫy chưa sửa hoặc câu chữ gài ngầm mới.
          </p>
        </div>

        {report && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              ✓ {report.fixedCount} Đã sửa
            </span>
            <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
              ⚠ {report.sneakyCount} Bẫy gài mới
            </span>
            <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
              ✕ {report.unfixedCount} Chưa sửa
            </span>
            <button
              type="button"
              onClick={() => {
                setV1('');
                setV2('');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#FAF9F6] hover:bg-rose-50 text-slate-600 hover:text-rose-700 border border-stone-200 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>Xóa trắng</span>
            </button>
          </div>
        )}
      </div>

      {/* Dual Inputs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="bg-white border border-stone-200 rounded-2xl p-3.5 shadow-sm space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="text-xs font-extrabold text-slate-800">Bản gốc ban đầu (V1)</span>
            <div className="flex flex-wrap items-center gap-1.5">
              {activeContract && (
                <>
                  <button
                    type="button"
                    onClick={() => setV1(formatContractForDiff(activeContract, clausesView, false))}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-[#FAF9F6] hover:bg-stone-100 text-slate-700 border border-stone-200 cursor-pointer transition"
                  >
                    <span>Nạp bản gốc đang mở</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setV1(formatContractForDiff(activeContract, clausesView, true))}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 cursor-pointer transition"
                  >
                    <span>Nạp bản đã sửa đang mở</span>
                  </button>
                </>
              )}
              <input
                ref={v1FileRef}
                type="file"
                accept=".docx,.pdf,.txt"
                onChange={(e) => handleFileImport(e.target.files?.[0], 'v1')}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => v1FileRef.current?.click()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 cursor-pointer"
              >
                <FileUp className="w-3.5 h-3.5" />
                <span>{loadingSide === 'v1' ? 'Đang đọc...' : 'Tải .DOCX/.TXT'}</span>
              </button>
            </div>
          </div>
          <ExpandableTextarea
            collapsedRows={5}
            value={v1}
            onChange={(e) => setV1(e.target.value)}
            placeholder="Tải file hoặc dán nội dung bản hợp đồng V1 ban đầu..."
            className="w-full rounded-xl bg-[#FAF9F6] border border-stone-300 focus:border-sky-600 focus:bg-white focus:outline-none p-3 text-base sm:text-xs text-slate-800 leading-relaxed"
          />
        </div>

        <div className="bg-white border border-stone-200 rounded-2xl p-3.5 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-emerald-800">
              Bản đối tác gửi lại trước khi ký (V2)
            </span>
            <input
              ref={v2FileRef}
              type="file"
              accept=".docx,.pdf,.txt"
              onChange={(e) => handleFileImport(e.target.files?.[0], 'v2')}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => v2FileRef.current?.click()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 cursor-pointer"
            >
              <FileUp className="w-3.5 h-3.5" />
              <span>{loadingSide === 'v2' ? 'Đang đọc...' : 'Tải .DOCX/.TXT'}</span>
            </button>
          </div>
          <ExpandableTextarea
            collapsedRows={5}
            value={v2}
            onChange={(e) => setV2(e.target.value)}
            placeholder="Tải file hoặc dán nội dung bản hợp đồng V2 đối tác vừa gửi lại..."
            className="w-full rounded-xl bg-[#FAF9F6] border border-stone-300 focus:border-emerald-600 focus:bg-white focus:outline-none p-3 text-base sm:text-xs text-slate-800 leading-relaxed"
          />
        </div>
      </div>

      {/* Results or Calm Empty Prompt */}
      {!report ? (
        <div className="rounded-2xl bg-white border border-dashed border-stone-300 p-8 text-center space-y-2">
          <FileDiff className="w-8 h-8 text-stone-400 mx-auto" />
          <p className="text-sm font-bold text-slate-700">
            Chưa có nội dung đối chiếu
          </p>
          <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
            Hãy tải file `.DOCX` / `.TXT` hoặc dán Bản gốc (V1) và Bản đối tác gửi lại (V2) ở hai khung trên — hệ thống sẽ tự động tô màu từng chữ thay đổi và cảnh báo ngay nếu phát hiện bẫy bị gài ngầm.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 px-1">
            <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
            <span>Kết quả đối chiếu từng điều khoản ({report.items.length})</span>
          </div>

          {report.items.map((item) => {
            const meta = statusMeta(item.status);
            return (
              <div key={item.id} className={`rounded-2xl border p-4 space-y-2.5 ${meta.cardCls}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {meta.icon}
                    <span className="text-sm font-extrabold text-slate-900">{item.code}</span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold border ${meta.badgeCls}`}
                    >
                      {meta.label}
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-slate-700">{item.summary}</span>
                </div>

                <div className="rounded-xl bg-[#FAF9F6] text-slate-800 p-3.5 border border-stone-200">
                  <ExpandableText
                    collapsedLines={4}
                    className="text-sm leading-relaxed"
                    expandLabel="Xem toàn bộ điều khoản"
                    collapseLabel="Thu gọn"
                  >
                    {item.wordDiff.map((tok, idx) => {
                      if (tok.type === 'delete') {
                        return (
                          <del
                            key={idx}
                            className="bg-rose-100 text-rose-800 line-through px-1 rounded mx-0.5"
                          >
                            {tok.value}
                          </del>
                        );
                      }
                      if (tok.type === 'insert') {
                        return (
                          <ins
                            key={idx}
                            className={`no-underline font-semibold px-1 rounded mx-0.5 ${
                              item.status === 'sneaky_trap'
                                ? 'bg-rose-600 text-white'
                                : 'bg-emerald-100 text-emerald-900'
                            }`}
                          >
                            {tok.value}
                          </ins>
                        );
                      }
                      return <span key={idx}> {tok.value} </span>;
                    })}
                  </ExpandableText>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
