'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Check, CheckCircle2, Copy, Printer, Scale, ShieldCheck } from 'lucide-react';
import { copyTextToClipboard } from '@/features/contract-shield/lib/format';
import type { ShareSnapshot } from '@/features/contract-shield/lib/types';
import { ExpandableText } from './ui/expandable-text';

export function ShareViewClient({ snapshot }: { snapshot: ShareSnapshot }) {
  const [checkedMap, setCheckedMap] = useState<Record<number, boolean>>({});
  const [copiedAll, setCopiedAll] = useState(false);

  const agreedCount = Object.values(checkedMap).filter(Boolean).length;
  const totalProposals = snapshot.proposals.length;
  const consensusPct =
    totalProposals > 0 ? Math.round((agreedCount / totalProposals) * 100) : 100;

  const handleCopySummary = () => {
    const lines = [
      `ĐỀ XUẤT ĐIỀU CHỈNH HÀI HÒA — ${snapshot.docTitle} (${snapshot.docNumber})`,
      ...snapshot.proposals.map(
        (p, idx) =>
          `${idx + 1}. ${p.code} (${p.title}) [${checkedMap[idx] ? 'Đã thống nhất' : 'Đề xuất'}]:\n   "${p.fairRewrite}"`
      ),
    ];
    copyTextToClipboard(lines.join('\n\n'));
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 2000);
  };

  return (
    <div className="min-h-screen bg-stone-50 text-slate-800 pb-16">
      {/* Clean Polite Header */}
      <header className="bg-slate-950 text-white border-b border-slate-800">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <div className="text-xs font-extrabold tracking-tight">HopDongShield AI</div>
              <div className="text-[11px] text-slate-400">
                Đề xuất điều chỉnh hài hòa quyền lợi 2 bên
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={handleCopySummary}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer"
            >
              {copiedAll ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedAll ? 'Đã copy ✓' : 'Copy bản chốt'}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">In / PDF</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-6 space-y-5">
        {/* Intro Card */}
        <section className="bg-white rounded-2xl border border-stone-200 shadow-sm p-5 space-y-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
            <Scale className="w-3.5 h-3.5" />
            <span>Dự thảo hoàn thiện thiện chí ({snapshot.proposals.length} điểm)</span>
          </div>
          <h1 className="text-lg sm:text-xl font-extrabold text-slate-900">
            {snapshot.docTitle}
          </h1>
          <div className="text-xs text-slate-600 space-y-0.5">
            <div>Mã tham chiếu: <strong>{snapshot.docNumber}</strong></div>
            <div>• {snapshot.parties.sideA}</div>
            <div>• {snapshot.parties.sideB}</div>
          </div>
          <p className="text-xs text-slate-500 pt-1">
            Mục tiêu: làm rõ các điểm dễ gây hiểu nhầm theo thông lệ &amp; pháp luật Việt Nam để hai bên yên tâm hợp tác lâu dài. Anh/chị có thể tick chọn các điểm đã thống nhất bên dưới.
          </p>

          {/* Huy hiệu Đồng thuận Cân bằng */}
          <div
            className={`mt-3 rounded-2xl border p-3.5 space-y-2 transition ${
              consensusPct === 100
                ? 'bg-emerald-50 border-emerald-300'
                : consensusPct > 0
                ? 'bg-sky-50/70 border-sky-200'
                : 'bg-[#FAF9F6] border-stone-200'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold">
                {consensusPct === 100 ? (
                  <span className="inline-flex items-center gap-1.5 text-emerald-800">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>✓ Huy hiệu Hợp Đồng Cân Bằng — Đã thống nhất 100%, sẵn sàng ký</span>
                  </span>
                ) : consensusPct > 0 ? (
                  <span className="inline-flex items-center gap-1.5 text-sky-900">
                    <Scale className="w-4 h-4 text-sky-600 shrink-0" />
                    <span>Đang đạt đồng thuận ({consensusPct}%)</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-slate-700">
                    <Scale className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>Chờ đối tác xem xét</span>
                  </span>
                )}
              </div>
              <span className="text-[11px] font-extrabold tabular-nums text-slate-600">
                {agreedCount}/{totalProposals} điểm
              </span>
            </div>

            <div className="w-full h-2 rounded-full bg-stone-200/80 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  consensusPct === 100
                    ? 'bg-emerald-600'
                    : consensusPct > 0
                    ? 'bg-sky-600'
                    : 'bg-slate-400'
                }`}
                style={{ width: `${consensusPct}%` }}
              />
            </div>
          </div>
        </section>

        {/* Progress */}
        <div className="flex items-center justify-between text-xs font-bold text-slate-600 px-1">
          <span>Danh sách điều khoản đề xuất làm rõ</span>
          <span className="text-emerald-700">
            Đã tick đồng ý: {agreedCount}/{snapshot.proposals.length}
          </span>
        </div>

        {/* Proposal Cards */}
        <div className="space-y-3.5">
          {snapshot.proposals.map((item, idx) => {
            const agreed = Boolean(checkedMap[idx]);
            return (
              <article
                key={`${item.code}-${idx}`}
                className={`bg-white rounded-2xl border p-4 sm:p-5 space-y-3 shadow-sm transition ${
                  agreed ? 'border-emerald-400 ring-1 ring-emerald-200' : 'border-stone-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-mono font-bold text-slate-500 mr-2">
                      {item.code}
                    </span>
                    <span className="text-sm font-extrabold text-slate-900">{item.title}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-sky-50 text-sky-800 border border-sky-200">
                      ⚖️ {item.lawBadge}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setCheckedMap((prev) => ({ ...prev, [idx]: !prev[idx] }))
                      }
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer print:hidden ${
                        agreed
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-stone-100 hover:bg-stone-200 text-slate-700 border-stone-300'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{agreed ? 'Đã thống nhất' : 'Đồng ý điểm này'}</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl bg-stone-100 border border-stone-200 p-3">
                    <div className="text-[10px] font-extrabold uppercase text-slate-500 mb-1">
                      Dự thảo hiện tại
                    </div>
                    <ExpandableText collapsedLines={4} className="text-slate-700 leading-relaxed">
                      {item.originalText}
                    </ExpandableText>
                  </div>

                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3">
                    <div className="text-[10px] font-extrabold uppercase text-emerald-700 mb-1">
                      ✓ Đề xuất điều chỉnh hài hòa
                    </div>
                    <ExpandableText
                      collapsedLines={4}
                      className="text-emerald-950 font-medium leading-relaxed"
                      buttonClassName="text-emerald-700 hover:text-emerald-900"
                    >
                      {item.fairRewrite}
                    </ExpandableText>
                  </div>
                </div>

                <div className="rounded-xl bg-sky-50/70 border border-sky-200/70 px-3 py-2 text-xs text-sky-900">
                  <strong>Ghi chú thiện chí:</strong> &ldquo;{item.zaloNote}&rdquo;
                </div>
              </article>
            );
          })}
        </div>

        {/* Footer */}
        <footer className="pt-4 border-t border-stone-200 text-center space-y-2">
          <p className="text-[11px] text-slate-500 leading-relaxed">
            Công cụ AI hỗ trợ rà soát rủi ro &amp; gợi ý đàm phán tham khảo theo pháp luật Việt Nam hiện hành, không thay thế văn bản tư vấn pháp lý chính thức của tổ chức hành nghề luật sư.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:underline print:hidden"
          >
            ← Tạo bản rà soát hợp đồng của riêng bạn trên HopDongShield AI
          </Link>
        </footer>
      </main>
    </div>
  );
}
