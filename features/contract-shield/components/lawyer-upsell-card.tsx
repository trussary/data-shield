'use client';

import React, { useState } from 'react';
import { CheckCircle2, Loader2, Scale, Send } from 'lucide-react';
import { formatShortMoney } from '@/features/contract-shield/lib/format';
import { readJsonResponse } from '@/features/contract-shield/lib/http';

interface LawyerUpsellCardProps {
  contractTitle: string;
  estimatedRiskVnd: number;
}

export function LawyerUpsellCard({
  contractTitle,
  estimatedRiskVnd,
}: LawyerUpsellCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [fullName, setFullName] = useState('');
  const [zaloPhone, setZaloPhone] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (estimatedRiskVnd < 200_000_000) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/notify-telegram', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'lawyer_lead',
          fullName,
          zaloPhone,
          note,
          contractTitle,
          estimatedRiskVnd,
        }),
      });
      await readJsonResponse(res, 'Không gửi được yêu cầu');
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi kết nối');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 space-y-3 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <div className="w-9 h-9 rounded-xl bg-amber-100 border border-amber-200 flex items-center justify-center shrink-0">
            <Scale className="w-4 h-4 text-amber-700" />
          </div>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-extrabold text-amber-950">
              Hợp đồng giá trị lớn ({formatShortMoney(estimatedRiskVnd)} rủi ro)?
            </div>
            <p className="text-xs text-amber-900/80 leading-snug mt-0.5">
              Gửi Luật sư đối tác rà soát &amp; đóng dấu bảo chứng — Phản hồi qua Zalo trong 2 giờ.
            </p>
          </div>
        </div>

        {!submitted && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="w-full sm:w-auto px-3.5 py-2 rounded-xl text-xs font-extrabold bg-amber-600 hover:bg-amber-700 text-white transition shrink-0 cursor-pointer shadow-sm"
          >
            {expanded ? 'Thu gọn' : 'Nhờ Luật sư rà soát'}
          </button>
        )}
      </div>

      {submitted && (
        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-900 font-semibold">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            Đã tiếp nhận yêu cầu! Luật sư đối tác sẽ nhắn Zalo tới số <b>{zaloPhone}</b> trong vòng 2 giờ.
          </span>
        </div>
      )}

      {expanded && !submitted && (
        <form onSubmit={handleSubmit} className="pt-2.5 border-t border-amber-200/80 space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Họ và tên của bạn *"
              className="w-full rounded-xl bg-white border border-stone-300 focus:border-amber-600 focus:outline-none px-3 py-2 text-base sm:text-xs text-slate-900"
            />
            <input
              type="tel"
              required
              value={zaloPhone}
              onChange={(e) => setZaloPhone(e.target.value)}
              placeholder="SĐT Zalo nhận phản hồi *"
              className="w-full rounded-xl bg-white border border-stone-300 focus:border-amber-600 focus:outline-none px-3 py-2 text-base sm:text-xs text-slate-900"
            />
          </div>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ghi chú ngắn (VD: Cần chốt trước 18h hôm nay, đặt cọc 300tr...)"
            className="w-full rounded-xl bg-white border border-stone-300 focus:border-amber-600 focus:outline-none px-3 py-2 text-base sm:text-xs text-slate-900"
          />
          {error && <div className="text-xs font-semibold text-rose-700">{error}</div>}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-amber-900/75">
              Bảo mật tuyệt đối • Miễn phí báo giá sơ bộ trước khi chốt phí
            </span>
            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>Gửi Luật sư</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
