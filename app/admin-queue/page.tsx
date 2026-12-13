'use client';

import React, { useCallback, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Link2,
  Loader2,
  RefreshCw,
  Scale,
  Shield,
  Unlock,
} from 'lucide-react';
import { copyTextToClipboard, formatVND } from '@/features/contract-shield/lib/format';
import { readJsonResponse } from '@/features/contract-shield/lib/http';
import type { LawyerLeadRecord, OrderRecord, PaymentPlan } from '@/features/contract-shield/lib/types';

interface AdminMeta {
  supabaseConnected: boolean;
  geminiConfigured: boolean;
  sepayConfigured: boolean;
  telegramConfigured: boolean;
}

export default function AdminQueuePage() {
  const [adminPass, setAdminPass] = useState('');
  const [authenticated, setAuthenticated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [leads, setLeads] = useState<LawyerLeadRecord[]>([]);
  const [meta, setMeta] = useState<AdminMeta | null>(null);

  const [genPlan, setGenPlan] = useState<PaymentPlan>('single');
  const [generatedLink, setGeneratedLink] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const fetchDashboard = useCallback(async (pass: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin', {
        headers: { 'x-admin-pass': pass },
        cache: 'no-store',
      });
      const data = await readJsonResponse<{
        orders?: OrderRecord[];
        leads?: LawyerLeadRecord[];
        meta?: AdminMeta | null;
      }>(res, 'Sai mật khẩu quản trị');
      setOrders(data.orders || []);
      setLeads(data.leads || []);
      setMeta(data.meta || null);
      setAuthenticated(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi xác thực');
      setAuthenticated(false);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    fetchDashboard(adminPass);
  };

  const handleMarkPaid = async (orderCode: string, plan: PaymentPlan) => {
    const res = await fetch('/api/admin', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-pass': adminPass,
      },
      body: JSON.stringify({ action: 'mark_paid', orderCode, plan }),
    });
    if (res.ok) {
      fetchDashboard(adminPass);
    }
  };

  const handleGenerateUnlockLink = async () => {
    const res = await fetch('/api/admin', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-pass': adminPass,
      },
      body: JSON.stringify({ action: 'generate_unlock_link', plan: genPlan }),
    });
    try {
      const data = await readJsonResponse<{ unlockPath?: string }>(res);
      if (data.unlockPath) {
        const full = `${window.location.origin}${data.unlockPath}`;
        setGeneratedLink(full);
        copyTextToClipboard(full);
        setCopiedKey('gen');
        setTimeout(() => setCopiedKey(null), 2000);
        fetchDashboard(adminPass);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tạo được link mở khóa');
    }
  };

  const copyText = (key: string, text: string) => {
    copyTextToClipboard(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  if (!authenticated) {
    return (
      <div className="min-h-screen bg-[#F6F5F0] text-slate-800 flex items-center justify-center p-4">
        <form
          onSubmit={handleLogin}
          className="max-w-sm w-full rounded-2xl bg-white border border-stone-200 p-6 space-y-4 shadow-sm"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center">
              <KeyRound className="w-4 h-4 text-emerald-700" />
            </div>
            <div>
              <h1 className="text-sm font-extrabold text-slate-900">HopDongShield Admin Queue</h1>
              <p className="text-[11px] text-slate-500">
                Quản lý đơn VietQR, tạo link mở khóa 1-click &amp; Lead Luật sư
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="admin-pass-input" className="text-xs font-bold text-slate-700">
              Mật khẩu quản trị
            </label>
            <input
              id="admin-pass-input"
              type="password"
              required
              value={adminPass}
              onChange={(e) => setAdminPass(e.target.value)}
              placeholder="Nhập ADMIN_PASS"
              className="w-full rounded-xl bg-[#FAF9F6] border border-stone-300 focus:border-emerald-600 focus:bg-white focus:outline-none px-3 py-2 text-base sm:text-xs text-slate-900"
            />
          </div>

          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700 font-semibold">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl text-xs font-extrabold bg-slate-900 hover:bg-slate-800 text-white flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Đăng nhập bảng điều khiển</span>
          </button>

          <div className="text-center">
            <Link href="/" className="text-xs text-slate-500 hover:text-slate-900">
              ← Quay lại trang chính
            </Link>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F5F0] text-slate-800 pb-12">
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-stone-200">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
              <Shield className="w-4 h-4" />
            </div>
            <span className="text-sm font-extrabold text-slate-900">
              Admin Queue — HopDongShield AI
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fetchDashboard(adminPass)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-[#FAF9F6] border border-stone-200 text-slate-700 hover:bg-stone-100 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Làm mới</span>
            </button>
            <Link
              href="/"
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-900 text-white"
            >
              Mở App
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 pt-5 space-y-5">
        {meta && (
          <div className="flex flex-wrap items-center gap-2">
            <StatusChip label="Gemini AI" ok={meta.geminiConfigured} fallback="Heuristic" />
            <StatusChip label="Supabase DB" ok={meta.supabaseConnected} fallback="Stateless/RAM" />
            <StatusChip label="SePay Webhook" ok={meta.sepayConfigured} fallback="Chưa bật" />
            <StatusChip label="Telegram Bot" ok={meta.telegramConfigured} fallback="Chưa bật" />
          </div>
        )}

        <section className="rounded-2xl bg-white border border-stone-200 p-4 space-y-3 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                <Link2 className="w-4 h-4 text-emerald-600" />
                Tạo Link Mở Khóa 1-Click (Gửi Zalo cho khách CK thủ công)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Ký token HMAC-SHA256 hợp lệ 90 ngày — khách bấm link là mở khóa ngay không cần đăng nhập.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={genPlan}
                onChange={(e) => setGenPlan(e.target.value as PaymentPlan)}
                className="bg-[#FAF9F6] border border-stone-300 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-900"
              >
                <option value="single">Gói 1 HĐ (39.000đ)</option>
                <option value="pro10">Gói 10 lượt Pro (199.000đ)</option>
              </select>
              <button
                type="button"
                onClick={handleGenerateUnlockLink}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer shadow-sm"
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>Tạo &amp; Copy Link</span>
              </button>
            </div>
          </div>

          {generatedLink && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 flex items-center justify-between gap-2">
              <code className="text-[11px] text-emerald-900 truncate">{generatedLink}</code>
              <button
                type="button"
                onClick={() => copyText('gen', generatedLink)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-emerald-300 text-emerald-800 text-xs font-bold shrink-0 cursor-pointer"
              >
                {copiedKey === 'gen' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copiedKey === 'gen' ? 'Đã copy' : 'Copy'}</span>
              </button>
            </div>
          )}
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <section className="rounded-2xl bg-white border border-stone-200 p-4 space-y-3 shadow-sm">
            <h2 className="text-sm font-extrabold text-slate-900">
              Đơn thanh toán VietQR / SePay ({orders.length})
            </h2>
            {orders.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">Chưa có đơn hàng nào.</p>
            ) : (
              <div className="space-y-2">
                {orders.map((ord) => (
                  <div
                    key={ord.orderCode}
                    className="rounded-xl bg-[#FAF9F6] border border-stone-200 p-3 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-extrabold text-slate-900">
                          {ord.orderCode}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold ${
                            ord.status === 'paid'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {ord.status === 'paid' ? 'ĐÃ THANH TOÁN' : 'CHỜ CK'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {formatVND(ord.amountVnd)} • {ord.credits} lượt •{' '}
                        {new Date(ord.createdAt).toLocaleString('vi-VN')}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {ord.status !== 'paid' ? (
                        <button
                          type="button"
                          onClick={() => handleMarkPaid(ord.orderCode, ord.plan)}
                          className="px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                        >
                          Duyệt tay
                        </button>
                      ) : ord.unlockToken ? (
                        <button
                          type="button"
                          onClick={() =>
                            copyText(
                              ord.orderCode,
                              `${window.location.origin}/?unlock=${encodeURIComponent(
                                ord.unlockToken!
                              )}`
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-sky-50 text-sky-800 border border-sky-200 cursor-pointer"
                        >
                          {copiedKey === ord.orderCode ? (
                            <Check className="w-3 h-3" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>Copy Link</span>
                        </button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl bg-white border border-stone-200 p-4 space-y-3 shadow-sm">
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
              <Scale className="w-4 h-4 text-amber-600" />
              Lead Luật Sư Giá Trị Lớn (&gt;200tr) — ({leads.length})
            </h2>
            {leads.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                Chưa có lead giới thiệu luật sư nào.
              </p>
            ) : (
              <div className="space-y-2">
                {leads.map((lead) => (
                  <div
                    key={lead.id}
                    className="rounded-xl bg-amber-50/50 border border-amber-200 p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-slate-900">{lead.fullName}</span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-rose-50 text-rose-700 border border-rose-200">
                        Rủi ro {formatVND(lead.estimatedRiskVnd)}
                      </span>
                    </div>
                    <div className="text-xs font-mono font-bold text-emerald-700">
                      Zalo: {lead.zaloPhone}
                    </div>
                    <div className="text-[11px] text-slate-700">{lead.contractTitle}</div>
                    {lead.note && (
                      <div className="text-[11px] text-slate-500 italic">
                        &ldquo;{lead.note}&rdquo;
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

function StatusChip({ label, ok, fallback }: { label: string; ok: boolean; fallback: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold border ${
        ok
          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
          : 'bg-white text-slate-500 border-stone-200'
      }`}
    >
      <CheckCircle2 className={`w-3.5 h-3.5 ${ok ? 'text-emerald-600' : 'text-stone-400'}`} />
      <span>
        {label}: {ok ? 'Live' : fallback}
      </span>
    </span>
  );
}
