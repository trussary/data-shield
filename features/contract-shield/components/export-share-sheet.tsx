'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  EyeOff,
  FileCode2,
  FileDiff,
  FilePlus2,
  FileText,
  Link2,
  Loader2,
  Lock,
  MessageCircle,
  Share2,
  ShieldCheck,
  Wand2,
} from 'lucide-react';
import { Drawer } from './ui/drawer';
import { Switch } from './ui/switch';
import { ExpandableText } from './ui/expandable-text';
import { buildBulkZaloMessage, ZALO_TONE_LABELS } from '@/features/contract-shield/lib/format';
import type {
  ClauseViewItem,
  ContractDocument,
  ContractStats,
  ZaloTone,
} from '@/features/contract-shield/lib/types';

interface ExportShareSheetProps {
  open: boolean;
  onClose: () => void;
  contract: ContractDocument;
  clausesView: ClauseViewItem[];
  stats: ContractStats;
  isPaywallLocked: boolean;
  exportingDocx: boolean;
  sharingLink: boolean;
  lastShareUrl: string | null;
  restorePrivacy: boolean;
  onChangeRestorePrivacy: (v: boolean) => void;
  onPatchAll: () => void;
  onCopyBulkZalo: (tone: ZaloTone) => void;
  onCreateShareLink: () => void;
  onExport: (type: 'docx' | 'addendum' | 'redline_docx' | 'html' | 'txt') => void;
  onOpenPaywall: () => void;
}

export function ExportShareSheet({
  open,
  onClose,
  contract,
  clausesView,
  stats,
  isPaywallLocked,
  exportingDocx,
  sharingLink,
  lastShareUrl,
  restorePrivacy,
  onChangeRestorePrivacy,
  onPatchAll,
  onCopyBulkZalo,
  onCreateShareLink,
  onExport,
  onOpenPaywall,
}: ExportShareSheetProps) {
  const [tone, setTone] = useState<ZaloTone>('soft');
  const [copiedJustNow, setCopiedJustNow] = useState(false);

  const riskyTotal = useMemo(
    () => clausesView.filter((c) => c.p.level !== 'safe').length,
    [clausesView]
  );
  const fixedCount = stats.patched;
  const unfixedCount = Math.max(0, riskyTotal - fixedCount);
  const hasMaskedData = Boolean(
    contract.maskedMap && Object.keys(contract.maskedMap).length > 0
  );

  const zaloPreview = useMemo(
    () => buildBulkZaloMessage(contract, clausesView, tone),
    [contract, clausesView, tone]
  );

  const handleCopyClick = () => {
    if (isPaywallLocked) {
      onClose();
      onOpenPaywall();
      return;
    }
    onCopyBulkZalo(tone);
    setCopiedJustNow(true);
    setTimeout(() => setCopiedJustNow(false), 2200);
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      widthClass="sm:max-w-lg"
      title="Xuất Hợp Đồng & Gửi Đàm Phán"
      icon={<Share2 className="w-4 h-4 text-emerald-600 shrink-0" />}
    >
      <div className="space-y-5">
        {/* 1. CONTRACT READINESS SUMMARY CARD */}
        <div className="rounded-2xl bg-[#FAF9F6] border border-stone-200 p-3.5 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Hợp đồng đang chọn
              </div>
              <div className="text-sm font-extrabold text-slate-900 truncate mt-0.5">
                {contract.docTitle}
              </div>
            </div>
            <span
              className={`shrink-0 px-2.5 py-1 rounded-xl text-xs font-extrabold border tabular-nums ${
                stats.score >= 80
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : stats.score >= 50
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : 'bg-rose-50 text-rose-700 border-rose-200'
              }`}
            >
              {stats.score}/100
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-200/80">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Đã áp dụng{' '}
                <strong className="text-slate-900">
                  {fixedCount}/{riskyTotal || clausesView.length}
                </strong>{' '}
                điểm chỉnh sửa
              </span>
            </div>

            {unfixedCount > 0 && !isPaywallLocked && (
              <button
                type="button"
                onClick={onPatchAll}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer transition"
              >
                <Wand2 className="w-3 h-3" />
                <span>Vá nhanh {unfixedCount} điểm còn lại</span>
              </button>
            )}
          </div>

          {hasMaskedData && (
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-stone-200/80">
              <span className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                <EyeOff className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                Khôi phục CCCD/SĐT/STK gốc vào file xuất
              </span>
              <Switch checked={restorePrivacy} onChange={onChangeRestorePrivacy} />
            </div>
          )}
        </div>

        {/* PAYWALL BANNER IF LOCKED */}
        {isPaywallLocked && (
          <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <Lock className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-rose-900">
                  Mở khóa đầy đủ để xuất file &amp; tạo link
                </div>
                <div className="text-[11px] text-rose-700/90 mt-0.5">
                  Chỉ 39.000đ mở toàn bộ bẫy, file Word chuẩn ký và tin nhắn Zalo tổng hợp.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenPaywall();
              }}
              className="px-3.5 py-2 rounded-xl text-xs font-extrabold bg-rose-600 hover:bg-rose-700 text-white shrink-0 shadow-sm cursor-pointer"
            >
              Mở 39k
            </button>
          </div>
        )}

        {/* 2. SECTION: GỬI ĐÀM PHÁN CHO ĐỐI TÁC */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <MessageCircle className="w-3.5 h-3.5 text-sky-600" />
              Gửi đàm phán cho đối tác
            </h2>
            <span className="text-[11px] text-slate-400">
              Gộp gọn {riskyTotal} điểm trong 1 lần gửi
            </span>
          </div>

          {/* Zalo Bulk Message Card with Tone Switch + Live Snippet */}
          <div className="rounded-2xl bg-sky-50/70 border border-sky-200/90 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-extrabold text-sky-950">
                Tin nhắn Zalo tổng hợp
              </span>
              <div className="inline-flex bg-white/90 p-0.5 rounded-lg border border-sky-200">
                {(['soft', 'professional', 'firm'] as ZaloTone[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTone(t)}
                    className={`px-2 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                      tone === t
                        ? 'bg-sky-600 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {ZALO_TONE_LABELS[t].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl bg-white/90 border border-sky-200/70 px-3 py-2.5">
              <ExpandableText
                collapsedLines={3}
                className="text-xs text-slate-700 leading-relaxed whitespace-pre-line"
                expandLabel="Mở rộng toàn bộ tin nhắn"
                collapseLabel="Thu gọn tin nhắn"
              >
                {zaloPreview}
              </ExpandableText>
            </div>

            <button
              type="button"
              onClick={handleCopyClick}
              className={`w-full py-2.5 px-3.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 transition cursor-pointer shadow-sm ${
                copiedJustNow
                  ? 'bg-emerald-600 text-white'
                  : 'bg-sky-600 hover:bg-sky-700 text-white'
              }`}
            >
              {isPaywallLocked ? (
                <Lock className="w-3.5 h-3.5" />
              ) : copiedJustNow ? (
                <Check className="w-4 h-4" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>
                {copiedJustNow
                  ? 'Đã copy tin nhắn tổng hợp — dán vào Zalo ngay!'
                  : `Copy gửi Zalo (${ZALO_TONE_LABELS[tone].label})`}
              </span>
            </button>
          </div>

          {/* Polite Partner Share Link Card */}
          <div className="rounded-2xl bg-white border border-stone-200 p-3.5 space-y-2.5 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                  <Link2 className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-extrabold text-slate-900">
                    Link đề xuất lịch sự gửi đối tác
                  </div>
                  <div className="text-[11px] text-slate-500 leading-snug">
                    Trang web gọn đẹp chỉ hiện các điểm đề xuất hài hòa, đối tác mở xem ngay trên điện thoại.
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={sharingLink}
                onClick={() => {
                  if (isPaywallLocked) {
                    onClose();
                    onOpenPaywall();
                    return;
                  }
                  onCreateShareLink();
                }}
                className="px-3 py-2 rounded-xl text-xs font-extrabold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 shrink-0 cursor-pointer disabled:opacity-50"
              >
                {sharingLink ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : lastShareUrl ? (
                  'Tạo mới'
                ) : (
                  'Tạo link'
                )}
              </button>
            </div>

            {lastShareUrl && (
              <div className="flex items-center justify-between gap-2 rounded-xl bg-emerald-50/70 border border-emerald-200 px-3 py-2 text-xs">
                <span className="text-emerald-900 font-semibold truncate">
                  ✓ Đã copy link vào bộ nhớ tạm
                </span>
                <Link
                  href={lastShareUrl}
                  target="_blank"
                  className="inline-flex items-center gap-1 font-extrabold text-emerald-700 hover:underline shrink-0"
                >
                  <span>Xem thử</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
            )}
          </div>
        </section>

        {/* 3. SECTION: TẢI BẢN HỢP ĐỒNG & BÁO CÁO */}
        <section className="space-y-2.5">
          <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5 text-emerald-600" />
            Tải file hợp đồng &amp; báo cáo
          </h2>

          {/* Featured Primary Export: Word .DOCX */}
          <button
            type="button"
            disabled={exportingDocx}
            onClick={() => {
              if (isPaywallLocked) {
                onClose();
                onOpenPaywall();
                return;
              }
              onExport('docx');
            }}
            className="w-full rounded-2xl bg-slate-900 hover:bg-slate-800 text-white p-4 text-left flex items-center justify-between gap-3 shadow-md transition cursor-pointer disabled:opacity-60"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-400 flex items-center justify-center shrink-0">
                {exportingDocx ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Download className="w-5 h-5" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-extrabold">Tải Hợp đồng Word (.DOCX)</span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-emerald-500 text-slate-950">
                    CHUẨN KÝ
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                  Đã ghép sẵn mọi điều khoản bạn sửa — mở bằng Word / Google Docs để in ký ngay.
                </p>
              </div>
            </div>
            {isPaywallLocked && <Lock className="w-4 h-4 text-rose-400 shrink-0" />}
          </button>

          {/* Addendum .DOCX Export Card */}
          <button
            type="button"
            disabled={exportingDocx}
            onClick={() => {
              if (isPaywallLocked) {
                onClose();
                onOpenPaywall();
                return;
              }
              onExport('addendum');
            }}
            className="w-full rounded-2xl bg-emerald-50/75 hover:bg-emerald-50 border border-emerald-200 p-3.5 text-left flex items-center justify-between gap-3 shadow-sm transition cursor-pointer disabled:opacity-60"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-white border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                {exportingDocx ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <FilePlus2 className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs sm:text-sm font-extrabold text-emerald-950">
                    Phụ lục sửa đổi (.DOCX)
                  </span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-white text-emerald-700 border border-emerald-200">
                    DỄ CHỐT KÝ
                  </span>
                </div>
                <p className="text-[11px] text-emerald-900/80 mt-0.5 leading-snug">
                  Dùng khi đối tác giữ nguyên HĐ mẫu, chỉ ký Phụ lục đính kèm
                </p>
              </div>
            </div>
            {isPaywallLocked && <Lock className="w-4 h-4 text-rose-500 shrink-0" />}
          </button>

          {/* Word Redline (.DOCX) Export Card */}
          <button
            type="button"
            disabled={exportingDocx}
            onClick={() => {
              if (isPaywallLocked) {
                onClose();
                onOpenPaywall();
                return;
              }
              onExport('redline_docx');
            }}
            className="w-full rounded-2xl bg-sky-50/75 hover:bg-sky-50 border border-sky-200 p-3.5 text-left flex items-center justify-between gap-3 shadow-sm transition cursor-pointer disabled:opacity-60"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-white border border-sky-200 text-sky-700 flex items-center justify-center shrink-0">
                {exportingDocx ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <FileDiff className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs sm:text-sm font-extrabold text-sky-950">
                    Word Redline (.DOCX)
                  </span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-white text-sky-700 border border-sky-200">
                    ĐỐI CHIẾU WORD
                  </span>
                </div>
                <p className="text-[11px] text-sky-900/80 mt-0.5 leading-snug">
                  Gạch đỏ phần bỏ, tô xanh phần sửa — mở ngay bằng MS Word / Google Docs
                </p>
              </div>
            </div>
            {isPaywallLocked && <Lock className="w-4 h-4 text-rose-500 shrink-0" />}
          </button>

          {/* Two Clean Secondary Export Cards */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                if (isPaywallLocked) {
                  onClose();
                  onOpenPaywall();
                  return;
                }
                onExport('html');
              }}
              className="rounded-2xl bg-white hover:bg-[#FAF9F6] border border-stone-200 p-3.5 text-left space-y-1.5 shadow-sm transition cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <div className="w-8 h-8 rounded-lg bg-sky-50 border border-sky-200 text-sky-700 flex items-center justify-center">
                  <FileCode2 className="w-4 h-4" />
                </div>
                <span className="text-[10px] font-bold text-slate-400">.HTML / PDF</span>
              </div>
              <div className="text-xs font-extrabold text-slate-900">Bản Redline in PDF</div>
              <p className="text-[11px] text-slate-500 leading-snug">
                Bảng so sánh gốc vs sửa để in hoặc gửi sếp duyệt.
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                if (isPaywallLocked) {
                  onClose();
                  onOpenPaywall();
                  return;
                }
                onExport('txt');
              }}
              className="rounded-2xl bg-white hover:bg-[#FAF9F6] border border-stone-200 p-3.5 text-left space-y-1.5 shadow-sm transition cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <div className="w-8 h-8 rounded-lg bg-stone-100 border border-stone-200 text-slate-700 flex items-center justify-center">
                  <FileText className="w-4 h-4" />
                </div>
                <span className="text-[10px] font-bold text-slate-400">.TXT</span>
              </div>
              <div className="text-xs font-extrabold text-slate-900">Văn bản thuần (.TXT)</div>
              <p className="text-[11px] text-slate-500 leading-snug">
                Gọn nhẹ để dán nhanh vào Email, Notes hoặc Zalo.
              </p>
            </button>
          </div>
        </section>
      </div>
    </Drawer>
  );
}
