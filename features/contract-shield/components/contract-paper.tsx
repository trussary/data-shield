'use client';

import React, { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  FileCheck2,
  FileDiff,
  FileText,
  Lock,
  Pencil,
  RotateCcw,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { computeWordDiff } from '@/features/contract-shield/lib/diff-engine';
import { formatShortMoney } from '@/features/contract-shield/lib/format';
import type { ClauseViewItem, ContractDocument } from '@/features/contract-shield/lib/types';
import { ExpandableText } from './ui/expandable-text';
import { ExpandableTextarea } from './ui/expandable-textarea';

export type PaperPreviewMode = 'review' | 'redline' | 'clean';

interface ContractPaperProps {
  contract: ContractDocument;
  clausesView: ClauseViewItem[];
  expandedId: string | null;
  isScanning: boolean;
  isPaywallLocked: boolean;
  exportingDocx: boolean;
  onSelectClause: (clauseId: string, index: number) => void;
  onTogglePatch: (clauseId: string) => void;
  onSaveCustomEdit: (clauseId: string, nextText: string) => void;
  onResetClause: (clauseId: string) => void;
  onPatchAll: () => void;
  onResetAll: () => void;
  onUpdateParties: (updates: { docTitle?: string; sideA?: string; sideB?: string }) => void;
  onExportDocx: () => void;
  onOpenPaywall: () => void;
  clauseRef: (clauseId: string, el: HTMLDivElement | null) => void;
}

export function ContractPaper({
  contract,
  clausesView,
  expandedId,
  isScanning,
  isPaywallLocked,
  exportingDocx,
  onSelectClause,
  onTogglePatch,
  onSaveCustomEdit,
  onResetClause,
  onPatchAll,
  onResetAll,
  onUpdateParties,
  onExportDocx,
  onOpenPaywall,
  clauseRef,
}: ContractPaperProps) {
  const [mode, setMode] = useState<PaperPreviewMode>('review');
  const [showParties, setShowParties] = useState(false);
  const [editingMeta, setEditingMeta] = useState(false);

  // Direct inline clause editing state
  const [editingClauseId, setEditingClauseId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState('');

  const riskyTotal = clausesView.filter((c) => c.p.level !== 'safe').length;
  const fixedCount = clausesView.filter((c) => c.isPatched).length;
  const progressPct = riskyTotal > 0 ? Math.min(100, Math.round((fixedCount / riskyTotal) * 100)) : 100;

  const startEditingClause = (clause: ClauseViewItem, index: number) => {
    if (isPaywallLocked && index >= 2) {
      onOpenPaywall();
      return;
    }
    setEditingClauseId(clause.id);
    setDraftText(clause.activeText);
  };

  const handleSaveDraft = (clauseId: string) => {
    const trimmed = draftText.trim();
    if (trimmed.length > 0) {
      onSaveCustomEdit(clauseId, trimmed);
    }
    setEditingClauseId(null);
  };

  return (
    <div className="rounded-2xl overflow-hidden border border-stone-200/90 shadow-sm bg-white text-slate-800 relative">
      {/* Subtle laser scan beam on contract/perspective switch */}
      {isScanning && (
        <div className="absolute inset-0 z-20 pointer-events-none overflow-hidden bg-emerald-500/5">
          <div className="laser-line absolute left-0 right-0 h-10 bg-gradient-to-b from-transparent via-emerald-400/20 to-emerald-500/30 border-b-2 border-emerald-500/70" />
        </div>
      )}

      {/* TOP PAPER BAR: 3 CLEAR PREVIEW MODES */}
      <div className="px-3.5 sm:px-4 py-3 bg-[#FAF9F6] border-b border-stone-200/80 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="w-4 h-4 text-slate-600 shrink-0" />
            <span className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
              {contract.docTitle}
            </span>
            <span className="text-[11px] font-mono text-slate-500 shrink-0 hidden sm:inline">
              {contract.docNumber}
            </span>
          </div>

          {/* 3 Preview Modes */}
          <div
            role="tablist"
            aria-label="Chế độ xem hợp đồng"
            className="inline-flex bg-stone-200/70 p-0.5 rounded-xl border border-stone-300/60 w-full sm:w-auto"
          >
            {(
              [
                { id: 'review', label: 'Soi bẫy', icon: Eye },
                { id: 'redline', label: 'So sánh sửa', icon: FileDiff },
                { id: 'clean', label: 'Bản chuẩn ký', icon: FileCheck2 },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setMode(tab.id)}
                  className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    active
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* CLEAR APPLY PROGRESS BAR */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-stone-200/70">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <span className="text-xs font-semibold text-slate-600 whitespace-nowrap">
              Đã áp dụng:{' '}
              <strong className="text-emerald-700">
                {fixedCount}/{riskyTotal || clausesView.length}
              </strong>{' '}
              điểm sửa
            </span>
            <div className="hidden sm:block flex-1 max-w-[160px] h-2 rounded-full bg-stone-200 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {fixedCount < riskyTotal && (
              <button
                type="button"
                onClick={onPatchAll}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>Áp dụng tất cả</span>
              </button>
            )}
            {fixedCount > 0 && (
              <button
                type="button"
                onClick={onResetAll}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-stone-100 text-slate-600 border border-stone-200 transition cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Hoàn tác</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* DOCUMENT READING & EDITING BODY */}
      <div className="p-4 sm:p-5 lg:max-h-[74vh] lg:overflow-y-auto space-y-3.5 bg-white">
        {/* Clean Mode Formal Header */}
        {mode === 'clean' ? (
          <div className="rounded-xl bg-[#FAF9F6] border border-stone-200 p-4 space-y-2.5">
            <div className="text-center space-y-0.5">
              <div className="text-xs font-extrabold tracking-wide text-slate-800">
                CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
              </div>
              <div className="text-xs font-semibold text-slate-600 underline underline-offset-4">
                Độc lập - Tự do - Hạnh phúc
              </div>
              <h2 className="text-base font-extrabold text-slate-900 pt-2">
                {contract.docTitle}
              </h2>
              <div className="text-xs text-slate-500">Số: {contract.docNumber}</div>
            </div>

            {editingMeta ? (
              <div className="space-y-2 pt-2 border-t border-stone-200">
                <input
                  type="text"
                  value={contract.docTitle}
                  onChange={(e) => onUpdateParties({ docTitle: e.target.value })}
                  placeholder="Tên hợp đồng"
                  className="w-full rounded-lg bg-white border border-stone-300 px-3 py-2 text-base sm:text-xs font-bold text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
                <input
                  type="text"
                  value={contract.parties.sideA}
                  onChange={(e) => onUpdateParties({ sideA: e.target.value })}
                  placeholder="Thông tin Bên A"
                  className="w-full rounded-lg bg-white border border-stone-300 px-3 py-2 text-base sm:text-xs text-slate-800 focus:border-emerald-600 focus:outline-none"
                />
                <input
                  type="text"
                  value={contract.parties.sideB}
                  onChange={(e) => onUpdateParties({ sideB: e.target.value })}
                  placeholder="Thông tin Bên B"
                  className="w-full rounded-lg bg-white border border-stone-300 px-3 py-2 text-base sm:text-xs text-slate-800 focus:border-emerald-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setEditingMeta(false)}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-900 text-white cursor-pointer"
                >
                  Xong thông tin các bên
                </button>
              </div>
            ) : (
              <div className="text-xs sm:text-[13px] text-slate-700 space-y-1 pt-2 border-t border-stone-200">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="font-semibold text-slate-900">{contract.parties.sideA}</div>
                    <div className="font-semibold text-slate-900">{contract.parties.sideB}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingMeta(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white border border-stone-200 shrink-0 cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>Sửa tên bên</span>
                  </button>
                </div>
                <p className="italic text-slate-500 pt-1">{contract.preamble}</p>
              </div>
            )}
          </div>
        ) : (
          /* Collapsible Administrative Header in Review/Redline mode */
          <div className="rounded-xl bg-[#FAF9F6] border border-stone-200 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowParties((v) => !v)}
              className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              <span>Thông tin các bên &amp; Tóm tắt hợp đồng (nhấn để sửa)</span>
              {showParties ? (
                <ChevronUp className="w-4 h-4 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 shrink-0" />
              )}
            </button>
            {showParties && (
              <div className="px-3.5 pb-3.5 pt-2 border-t border-stone-200 space-y-2 text-xs">
                <input
                  type="text"
                  value={contract.parties.sideA}
                  onChange={(e) => onUpdateParties({ sideA: e.target.value })}
                  className="w-full rounded-lg bg-white border border-stone-300 px-3 py-2 text-base sm:text-xs text-slate-800 focus:border-emerald-600 focus:outline-none"
                />
                <input
                  type="text"
                  value={contract.parties.sideB}
                  onChange={(e) => onUpdateParties({ sideB: e.target.value })}
                  className="w-full rounded-lg bg-white border border-stone-300 px-3 py-2 text-base sm:text-xs text-slate-800 focus:border-emerald-600 focus:outline-none"
                />
                <p className="text-slate-500 italic leading-relaxed">{contract.preamble}</p>
              </div>
            )}
          </div>
        )}

        {/* CLAUSES RENDERED ACCORDING TO MODE */}
        {clausesView.map((c, idx) => {
          const isEditing = editingClauseId === c.id;
          const isSelected = expandedId === c.id;
          const locked = isPaywallLocked && idx >= 2;

          // Subtle calm border colors (gentle on the eyes!)
          const borderTone =
            mode === 'clean'
              ? c.isPatched
                ? 'border-emerald-200 bg-emerald-50/30'
                : 'border-stone-200/80 bg-white'
              : c.level === 'danger'
              ? 'border-stone-200 border-l-4 border-l-rose-500 bg-rose-50/40'
              : c.level === 'warning'
              ? 'border-stone-200 border-l-4 border-l-amber-500 bg-amber-50/40'
              : 'border-stone-200 border-l-4 border-l-emerald-500 bg-emerald-50/35';

          const activeRing = isSelected && mode !== 'clean' ? 'ring-2 ring-slate-900/15 shadow-md' : '';

          const redlineTarget = c.isPatched ? c.activeText : c.p.fairRewrite;
          const wordDiff =
            mode === 'redline' && c.originalText !== redlineTarget
              ? computeWordDiff(c.originalText, redlineTarget)
              : null;

          return (
            <article
              key={c.id}
              ref={(el) => clauseRef(c.id, el as HTMLDivElement | null)}
              onClick={() => {
                if (!isEditing && mode === 'review') {
                  onSelectClause(c.id, idx);
                }
              }}
              className={`rounded-xl border p-3.5 sm:p-4 transition-all ${borderTone} ${activeRing} ${
                mode === 'review' && !isEditing ? 'cursor-pointer hover:border-stone-300' : ''
              }`}
            >
              {/* Clause Heading Row */}
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="min-w-0">
                  {c.parentArticle && mode !== 'clean' && (
                    <div className="text-[10px] font-semibold text-slate-400 truncate">
                      {c.parentArticle}
                    </div>
                  )}
                  <span className="text-xs sm:text-sm font-extrabold text-slate-900">
                    {c.code}: {c.title}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {c.insertedFromMissing ? (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                      ✦ Điều khoản bổ sung
                    </span>
                  ) : c.isCustomEdited ? (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-sky-100 text-sky-800 border border-sky-200">
                      ✎ Tự chỉnh sửa
                    </span>
                  ) : c.isPatched ? (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                      ✓ Đã áp dụng bản vá
                    </span>
                  ) : mode !== 'clean' && c.level === 'danger' ? (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-700 border border-rose-200 tabular-nums">
                      Rủi ro -{formatShortMoney(c.riskVnd)}
                    </span>
                  ) : mode !== 'clean' && c.level === 'warning' ? (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200 tabular-nums">
                      Cần làm rõ
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      An toàn
                    </span>
                  )}
                </div>
              </div>

              {/* DIRECT INLINE EDITOR */}
              {isEditing ? (
                <div
                  className="space-y-2.5 pt-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  <ExpandableTextarea
                    collapsedRows={4}
                    value={draftText}
                    onChange={(e) => setDraftText(e.target.value)}
                    className="w-full rounded-xl bg-white border-2 border-slate-900/20 focus:border-emerald-600 focus:outline-none p-3 text-base sm:text-sm text-slate-900 leading-relaxed"
                    placeholder="Nhập trực tiếp câu chữ bạn muốn đưa vào hợp đồng..."
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {c.p.level !== 'safe' && (
                        <button
                          type="button"
                          onClick={() => setDraftText(c.p.fairRewrite)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Chèn bản vá AI gợi ý</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setDraftText(c.originalText)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-stone-100 hover:bg-stone-200 text-slate-700 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Bản gốc</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5 ml-auto">
                      <button
                        type="button"
                        onClick={() => setEditingClauseId(null)}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-stone-100 cursor-pointer"
                      >
                        Hủy
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveDraft(c.id)}
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Lưu vào HĐ</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : mode === 'redline' && wordDiff ? (
                /* MODE 2: INLINE REDLINE PREVIEW */
                <div className="space-y-2">
                  {!c.isPatched && (
                    <div className="text-[11px] font-semibold text-amber-800 bg-amber-100/70 px-2.5 py-1 rounded-lg inline-block">
                      Xem trước đề xuất thay đổi (chưa áp dụng)
                    </div>
                  )}
                  <ExpandableText
                    collapsedLines={4}
                    className="text-sm leading-relaxed text-slate-700"
                    expandLabel="Xem toàn bộ điều khoản"
                    collapseLabel="Thu gọn"
                  >
                    {wordDiff.map((tok, i) => {
                      if (tok.type === 'delete') {
                        return (
                          <del
                            key={i}
                            className="bg-rose-100 text-rose-800 line-through px-1 rounded mx-0.5"
                          >
                            {tok.value}
                          </del>
                        );
                      }
                      if (tok.type === 'insert') {
                        return (
                          <ins
                            key={i}
                            className="no-underline bg-emerald-100 text-emerald-900 font-semibold px-1 rounded mx-0.5"
                          >
                            {tok.value}
                          </ins>
                        );
                      }
                      return <span key={i}> {tok.value} </span>;
                    })}
                  </ExpandableText>
                </div>
              ) : mode === 'clean' ? (
                /* MODE 3: BẢN SẠCH CHUẨN KÝ — ALWAYS FULL READABLE TEXT */
                <p className="text-sm leading-relaxed text-slate-700 whitespace-pre-line">
                  {c.activeText}
                </p>
              ) : (
                /* MODE 1: SOI BẪY — COMPACT BY DEFAULT WITH 1-TAP EXPAND */
                <ExpandableText
                  collapsedLines={3}
                  className="text-sm leading-relaxed text-slate-700 whitespace-pre-line"
                  expandLabel="Xem toàn bộ điều khoản"
                  collapseLabel="Thu gọn"
                >
                  {c.activeText}
                </ExpandableText>
              )}

              {/* CLEAR ACTION BAR UNDER EACH CLAUSE */}
              {!isEditing && (
                <div
                  className="mt-3 pt-2.5 border-t border-stone-200/70 flex flex-wrap items-center justify-between gap-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    {c.p.level !== 'safe' && (
                      <button
                        type="button"
                        onClick={() => {
                          if (locked) {
                            onOpenPaywall();
                            return;
                          }
                          if (c.isCustomEdited) {
                            onResetClause(c.id);
                          } else {
                            onTogglePatch(c.id);
                          }
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                          c.isPatched
                            ? 'bg-stone-100 hover:bg-stone-200 text-slate-700 border border-stone-200'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                        }`}
                      >
                        {locked ? (
                          <Lock className="w-3.5 h-3.5" />
                        ) : c.isPatched ? (
                          <RotateCcw className="w-3.5 h-3.5" />
                        ) : (
                          <Wand2 className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {c.isPatched ? 'Hoàn tác về gốc' : 'Áp dụng bản vá công bằng'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => startEditingClause(c, idx)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-stone-100 text-slate-700 border border-stone-200 transition cursor-pointer"
                    >
                      {locked ? <Lock className="w-3 h-3 text-rose-500" /> : <Pencil className="w-3.5 h-3.5" />}
                      <span>Sửa trực tiếp</span>
                    </button>
                  </div>

                  {mode !== 'clean' && (
                    <span className="text-[11px] font-medium text-slate-500">
                      ⚖️ {c.p.lawBadge}
                    </span>
                  )}
                </div>
              )}
            </article>
          );
        })}

        {/* Signature Preview & Export CTA inside Clean Mode */}
        {mode === 'clean' && (
          <div className="rounded-xl bg-[#FAF9F6] border border-stone-200 p-4 space-y-4">
            <div className="grid grid-cols-2 gap-4 text-center text-xs pt-1">
              <div>
                <div className="font-extrabold text-slate-800">ĐẠI DIỆN BÊN A</div>
                <div className="text-[11px] text-slate-500 italic mt-0.5">(Ký, ghi rõ họ tên)</div>
                <div className="h-10" />
              </div>
              <div>
                <div className="font-extrabold text-slate-800">ĐẠI DIỆN BÊN B</div>
                <div className="text-[11px] text-slate-500 italic mt-0.5">(Ký, ghi rõ họ tên)</div>
                <div className="h-10" />
              </div>
            </div>

            <button
              type="button"
              disabled={exportingDocx}
              onClick={onExportDocx}
              className="w-full py-3 rounded-xl text-sm font-extrabold bg-slate-900 hover:bg-slate-800 text-white flex items-center justify-center gap-2 shadow-sm transition cursor-pointer disabled:opacity-60"
            >
              <Download className="w-4 h-4 text-emerald-400" />
              <span>
                {exportingDocx
                  ? 'Đang xuất file Word...'
                  : 'Tải file Word (.DOCX) đúng như bản xem trước này'}
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
