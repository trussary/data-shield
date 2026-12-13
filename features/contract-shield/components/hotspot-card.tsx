'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  HelpCircle,
  Lock,
  MessageCircle,
  Pencil,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Wand2,
} from 'lucide-react';
import { formatShortMoney, formatVND, ZALO_TONE_LABELS } from '@/features/contract-shield/lib/format';
import type { ClauseViewItem, ZaloTone } from '@/features/contract-shield/lib/types';
import { ExpandableText } from './ui/expandable-text';
import { ExpandableTextarea } from './ui/expandable-textarea';

interface HotspotCardProps {
  clause: ClauseViewItem;
  index: number;
  isOpen: boolean;
  locked: boolean;
  copied: boolean;
  defaultZaloTone: ZaloTone;
  onToggleExpand: () => void;
  onCopyZalo: (tone: ZaloTone) => void;
  onTogglePatch: () => void;
  onSaveCustomEdit: (nextText: string) => void;
  onResetClause: () => void;
  onOpenPaywall: () => void;
  onAskAI?: () => void;
  onJumpToPaper?: () => void;
  cardRef?: (el: HTMLDivElement | null) => void;
}

type DetailTab = 'diff' | 'risk' | 'zalo';

export function HotspotCard({
  clause,
  isOpen,
  locked,
  copied,
  defaultZaloTone,
  onToggleExpand,
  onCopyZalo,
  onTogglePatch,
  onSaveCustomEdit,
  onResetClause,
  onOpenPaywall,
  onAskAI,
  onJumpToPaper,
  cardRef,
}: HotspotCardProps) {
  const [detailTab, setDetailTab] = useState<DetailTab>('diff');
  const [zaloTone, setZaloTone] = useState<ZaloTone>(defaultZaloTone);
  const [showLawQuote, setShowLawQuote] = useState(false);

  // Direct inline custom edit inside the card too!
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(clause.activeText);

  const badgeInfo = clause.isCustomEdited
    ? {
        label: 'ĐÃ TỰ SỬA',
        cls: 'bg-sky-50 text-sky-700 border-sky-200',
        icon: <Pencil className="w-3.5 h-3.5 text-sky-600 shrink-0" />,
      }
    : clause.isPatched
    ? {
        label: 'ĐÃ ÁP DỤNG',
        cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        icon: <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />,
      }
    : clause.level === 'danger'
    ? {
        label: 'BẪY ĐỎ',
        cls: 'bg-rose-50 text-rose-700 border-rose-200',
        icon: <ShieldAlert className="w-3.5 h-3.5 text-rose-600 shrink-0" />,
      }
    : clause.level === 'warning'
    ? {
        label: 'MẬP MỜ',
        cls: 'bg-amber-50 text-amber-800 border-amber-200',
        icon: <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />,
      }
    : {
        label: 'AN TOÀN',
        cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        icon: <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />,
      };

  const activeTone: ZaloTone = zaloTone || defaultZaloTone;

  return (
    <div
      ref={cardRef}
      className={`relative rounded-2xl border transition-all duration-200 ${
        isOpen
          ? 'bg-white border-slate-300 shadow-md'
          : 'bg-white border-stone-200/90 hover:border-stone-300 shadow-sm'
      }`}
    >
      {/* BLUR PAYWALL OVERLAY FOR LOCKED CARDS (#3+) */}
      {locked && (
        <div className="absolute inset-0 z-10 rounded-2xl bg-white/80 backdrop-blur-md flex items-center justify-between gap-2 px-4 border border-rose-200">
          <div className="flex items-center gap-2 min-w-0">
            <Lock className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="text-xs sm:text-sm font-bold text-slate-900 truncate">
              Ẩn {clause.code} • Rủi ro{' '}
              {clause.p.riskVnd > 0 ? `-${formatShortMoney(clause.p.riskVnd)}` : 'cần rà soát'}
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenPaywall}
            className="px-3.5 py-2 rounded-xl text-xs font-extrabold bg-rose-600 hover:bg-rose-700 text-white shrink-0 cursor-pointer shadow-sm transition"
          >
            Mở khóa 39k
          </button>
        </div>
      )}

      {/* COMPACT 1-2 LINE HEADER (CALM & MOBILE-FRIENDLY TAP TARGETS) */}
      <div
        onClick={() => {
          if (locked) {
            onOpenPaywall();
            return;
          }
          onToggleExpand();
        }}
        className={`p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 cursor-pointer ${
          locked ? 'blur-[4px] select-none pointer-events-none' : ''
        }`}
      >
        <div className="flex items-start sm:items-center gap-2 min-w-0 flex-1">
          <span className="mt-0.5 sm:mt-0">{badgeInfo.icon}</span>
          <span
            className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold border shrink-0 ${badgeInfo.cls}`}
          >
            {badgeInfo.label}
          </span>
          <div className="min-w-0 flex-1">
            <span className="text-xs font-mono text-slate-500 mr-1.5">{clause.code}</span>
            <span className="text-[13px] sm:text-sm font-bold text-slate-900 leading-snug">
              {clause.p.shortTag}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-1.5 shrink-0">
          {clause.p.riskVnd > 0 ? (
            <span
              className={`px-2 py-1 rounded-lg text-xs font-extrabold border tabular-nums ${
                clause.isPatched
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 line-through'
                  : 'bg-rose-50 text-rose-700 border-rose-200'
              }`}
            >
              -{formatVND(clause.p.riskVnd)}
            </span>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (locked) {
                  onOpenPaywall();
                  return;
                }
                onCopyZalo(activeTone);
              }}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                copied
                  ? 'bg-emerald-600 text-white'
                  : 'bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200'
              }`}
              title="Copy nhanh câu nhắn Zalo đàm phán"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Đã copy</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Zalo</span>
                </>
              )}
            </button>

            <button
              type="button"
              aria-expanded={isOpen}
              className={`inline-flex items-center gap-0.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                isOpen
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-[#FAF9F6] text-slate-600 border-stone-200 hover:text-slate-900'
              }`}
            >
              <span>Chi tiết</span>
              {isOpen ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* PROGRESSIVE DISCLOSURE ACCORDION — 3 CLEAR SUB-TABS */}
      {isOpen && !locked && (
        <div className="px-3.5 sm:px-4 pb-4 pt-3 border-t border-stone-200/80 space-y-3 bg-[#FAF9F6]/70 rounded-b-2xl">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="inline-flex bg-stone-200/70 p-0.5 rounded-xl border border-stone-200 w-full sm:w-auto">
              {(
                [
                  { id: 'diff', label: 'Trước / Sau' },
                  { id: 'risk', label: 'Rủi ro & Luật VN' },
                  { id: 'zalo', label: 'Câu nhắn Zalo' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDetailTab(t.id)}
                  className={`flex-1 sm:flex-initial px-2.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    detailTab === t.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
              {clause.p.level !== 'safe' && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (clause.isCustomEdited) {
                      onResetClause();
                    } else {
                      onTogglePatch();
                    }
                  }}
                  className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                    clause.isPatched
                      ? 'bg-white border-stone-300 text-slate-700 hover:bg-stone-100'
                      : 'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700 shadow-sm'
                  }`}
                >
                  {clause.isPatched ? (
                    <RotateCcw className="w-3.5 h-3.5" />
                  ) : (
                    <Wand2 className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {clause.isPatched ? 'Hoàn tác về gốc' : '✓ Áp dụng vào HĐ'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setDetailTab('diff');
                  setDraft(clause.isPatched ? clause.activeText : clause.p.fairRewrite);
                  setEditing((v) => !v);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-white border border-stone-200 text-slate-700 hover:bg-stone-100 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>{editing ? 'Đóng sửa' : 'Tự sửa'}</span>
              </button>

              {onAskAI && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onAskAI();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 cursor-pointer transition"
                  title="Hỏi Trợ lý Luật sư AI về điều khoản này"
                >
                  <Bot className="w-3.5 h-3.5 text-sky-600" />
                  <span>Hỏi AI</span>
                </button>
              )}
            </div>
          </div>

          {/* SUB-TAB 1: TRƯỚC / SAU + DIRECT INLINE CUSTOM EDITOR */}
          {detailTab === 'diff' && (
            <div className="space-y-2.5">
              {editing ? (
                <div className="p-3 rounded-xl bg-white border border-emerald-300 space-y-2.5 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-emerald-800">
                      ✎ Tự chỉnh sửa câu chữ cho {clause.code}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDraft(clause.p.fairRewrite)}
                      className="text-[11px] font-bold text-sky-700 hover:underline cursor-pointer"
                    >
                      Dùng gợi ý AI
                    </button>
                  </div>
                  <ExpandableTextarea
                    collapsedRows={4}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    className="w-full rounded-xl bg-[#FAF9F6] border border-stone-300 focus:border-emerald-600 focus:outline-none p-2.5 text-base sm:text-xs text-slate-900 leading-relaxed"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-stone-100 cursor-pointer"
                    >
                      Hủy
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (draft.trim()) onSaveCustomEdit(draft.trim());
                        setEditing(false);
                      }}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Lưu &amp; Áp dụng vào HĐ</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs sm:text-[13px]">
                  <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-200/80">
                    <div className="text-[10px] font-extrabold uppercase text-rose-700 mb-1">
                      ✕ Bản gốc bất lợi
                    </div>
                    <ExpandableText
                      collapsedLines={3}
                      className="text-slate-700 leading-relaxed"
                      buttonClassName="text-rose-700 hover:text-rose-900"
                    >
                      {clause.originalText}
                    </ExpandableText>
                  </div>
                  <div className="p-3 rounded-xl bg-emerald-50/75 border border-emerald-200">
                    <div className="text-[10px] font-extrabold uppercase text-emerald-700 mb-1">
                      {clause.isCustomEdited
                        ? '✎ Bản bạn vừa tự chỉnh sửa'
                        : '✓ Bản vá công bằng đề xuất'}
                    </div>
                    <ExpandableText
                      collapsedLines={3}
                      className="text-emerald-950 leading-relaxed"
                      buttonClassName="text-emerald-700 hover:text-emerald-900"
                    >
                      {clause.isCustomEdited ? clause.activeText : clause.p.fairRewrite}
                    </ExpandableText>
                  </div>
                </div>
              )}

              {onJumpToPaper && (
                <button
                  type="button"
                  onClick={onJumpToPaper}
                  className="lg:hidden w-full py-2 rounded-xl text-xs font-bold bg-white border border-stone-200 text-slate-700 hover:bg-stone-100 cursor-pointer"
                >
                  Xem vị trí điều khoản này trên bản Hợp đồng →
                </button>
              )}
            </div>
          )}

          {/* SUB-TAB 2: RỦI RO & LUẬT VN */}
          {detailTab === 'risk' && (
            <div className="space-y-2.5 text-xs sm:text-[13px] bg-white rounded-xl border border-stone-200 p-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-1 rounded-lg bg-sky-50 text-sky-800 border border-sky-200 font-bold text-xs">
                  ⚖️ {clause.p.lawBadge}
                </span>
                {/(2023|2024|2025|2026|91\/2025|134\/2025|71\/2025)/.test(clause.p.lawBadge) && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-extrabold">
                    <ShieldCheck className="w-3 h-3" />
                    <span>Hiệu lực 2026</span>
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setShowLawQuote((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-sky-700 cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>{showLawQuote ? 'Ẩn trích dẫn luật' : 'Xem trích dẫn điều luật'}</span>
                </button>
              </div>

              <p className="text-slate-800 font-medium leading-relaxed">{clause.p.oneLineRisk}</p>

              {showLawQuote && (
                <div className="p-3 rounded-xl bg-[#FAF9F6] border border-sky-200/80 text-xs text-slate-700 leading-relaxed">
                  {clause.p.lawQuote}
                </div>
              )}
            </div>
          )}

          {/* SUB-TAB 3: CÂU NHẮN ZALO (3 SẮC THÁI) */}
          {detailTab === 'zalo' && (
            <div className="p-3.5 rounded-xl bg-white border border-stone-200 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex bg-stone-100 p-0.5 rounded-xl border border-stone-200 w-full sm:w-auto">
                  {(['soft', 'professional', 'firm'] as ZaloTone[]).map((toneKey) => (
                    <button
                      key={toneKey}
                      type="button"
                      onClick={() => setZaloTone(toneKey)}
                      className={`flex-1 sm:flex-initial px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                        activeTone === toneKey
                          ? 'bg-sky-600 text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {ZALO_TONE_LABELS[toneKey].label}
                    </button>
                  ))}
                </div>
                <span className="text-[11px] text-slate-500">
                  {ZALO_TONE_LABELS[activeTone].hint}
                </span>
              </div>

              <div className="bg-[#FAF9F6] p-3 rounded-xl border border-stone-200">
                <ExpandableText
                  collapsedLines={3}
                  className="text-xs sm:text-[13px] text-slate-800 italic leading-relaxed"
                >
                  &ldquo;{clause.p.zaloScripts[activeTone]}&rdquo;
                </ExpandableText>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCopyZalo(activeTone);
                }}
                className={`w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  copied
                    ? 'bg-emerald-600 text-white'
                    : 'bg-sky-600 hover:bg-sky-700 text-white shadow-sm'
                }`}
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Đã copy câu gửi Zalo ✓</span>
                  </>
                ) : (
                  <>
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>Copy gửi Zalo ({ZALO_TONE_LABELS[activeTone].label})</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
