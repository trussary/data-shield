'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Loader2, ShieldCheck, Unlock } from 'lucide-react';
import { Modal } from './ui/modal';
import { PLAN_PRICING } from '@/features/contract-shield/lib/unlock-token';
import { copyTextToClipboard, formatVND } from '@/features/contract-shield/lib/format';
import { readJsonResponse } from '@/features/contract-shield/lib/http';
import type { PaymentPlan } from '@/features/contract-shield/lib/types';

interface PaymentModalProps {
  open: boolean;
  onClose: () => void;
  contractRef?: string;
  onUnlocked: (payload: {
    orderCode: string;
    plan: PaymentPlan;
    credits: number;
    unlockToken: string;
  }) => void;
}

interface OrderState {
  orderCode: string;
  amountVnd: number;
  qrUrl: string;
  bankId: string;
  accountNo: string;
  accountName: string;
  transferContent: string;
}

export function PaymentModal({
  open,
  onClose,
  contractRef,
  onUnlocked,
}: PaymentModalProps) {
  const [plan, setPlan] = useState<PaymentPlan>('single');
  const [order, setOrder] = useState<OrderState | null>(null);
  const [creating, setCreating] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const createOrder = useCallback(
    async (selectedPlan: PaymentPlan) => {
      setCreating(true);
      setError(null);
      try {
        const res = await fetch('/api/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ plan: selectedPlan, contractRef }),
        });
        const data = await readJsonResponse<{
          order: { orderCode: string; amountVnd: number };
          vietqr: {
            qrUrl: string;
            bankId: string;
            accountNo: string;
            accountName: string;
            transferContent: string;
          };
        }>(res, 'Không tạo được mã VietQR');
        setOrder({
          orderCode: data.order.orderCode,
          amountVnd: data.order.amountVnd,
          qrUrl: data.vietqr.qrUrl,
          bankId: data.vietqr.bankId,
          accountNo: data.vietqr.accountNo,
          accountName: data.vietqr.accountName,
          transferContent: data.vietqr.transferContent,
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Lỗi kết nối VietQR');
      } finally {
        setCreating(false);
      }
    },
    [contractRef]
  );

  useEffect(() => {
    if (open) {
      createOrder(plan);
    } else {
      setOrder(null);
      setError(null);
    }
  }, [open, plan, createOrder]);

  useEffect(() => {
    if (!open || !order?.orderCode) return;
    let active = true;

    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/orders/${encodeURIComponent(order.orderCode)}/status`, {
          cache: 'no-store',
        });
        if (!res.ok || !active) return;
        const data = await readJsonResponse<{
          paid?: boolean;
          unlockToken?: string;
          orderCode: string;
          plan: PaymentPlan;
          credits: number;
        }>(res);
        if (data.paid && data.unlockToken) {
          clearInterval(timer);
          onUnlocked({
            orderCode: data.orderCode,
            plan: data.plan,
            credits: data.credits,
            unlockToken: data.unlockToken,
          });
          onClose();
        }
      } catch {
        // Ignore transient network poll hiccups
      }
    }, 3000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [open, order?.orderCode, onUnlocked, onClose]);

  const handleCopyContent = () => {
    if (!order) return;
    copyTextToClipboard(order.transferContent);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      maxWidthClass="max-w-md"
      title={`Mở khóa toàn bộ báo cáo — ${formatVND(PLAN_PRICING[plan].amountVnd)}`}
      icon={<Unlock className="w-4 h-4 text-rose-600 shrink-0" />}
    >
      <div className="p-4 space-y-3.5">
        <div className="grid grid-cols-2 gap-2">
          {(['single', 'pro10'] as PaymentPlan[]).map((key) => {
            const p = PLAN_PRICING[key];
            const active = plan === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setPlan(key)}
                className={`text-left p-3 rounded-xl border transition cursor-pointer ${
                  active
                    ? 'bg-rose-50 border-rose-400 text-slate-900 shadow-sm'
                    : 'bg-[#FAF9F6] border-stone-200 text-slate-600 hover:border-stone-300'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-sm font-extrabold text-slate-900">
                    {formatVND(p.amountVnd)}
                  </span>
                  {key === 'pro10' && (
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-emerald-100 text-emerald-800">
                      -49%
                    </span>
                  )}
                </div>
                <div className="text-xs font-bold mt-0.5 truncate">{p.label}</div>
                <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">{p.subtitle}</div>
              </button>
            );
          })}
        </div>

        <div className="bg-[#FAF9F6] border border-stone-200 rounded-2xl p-3.5 text-slate-900 flex flex-col items-center">
          <div className="w-48 h-48 rounded-xl border border-stone-200 overflow-hidden bg-white flex items-center justify-center p-1">
            {creating || !order ? (
              <Loader2 className="w-6 h-6 text-slate-400 animate-spin" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={order.qrUrl}
                alt={`VietQR ${order.orderCode}`}
                className="w-full h-full object-contain"
              />
            )}
          </div>

          {order && (
            <div className="mt-3 w-full space-y-1.5 text-xs">
              <div className="flex items-center justify-between bg-white border border-stone-200 px-3 py-2 rounded-xl">
                <span className="text-slate-600 font-semibold">
                  {order.bankId} • {order.accountNo}
                </span>
                <span className="font-extrabold text-rose-600">{formatVND(order.amountVnd)}</span>
              </div>
              <div className="flex items-center justify-between bg-amber-50 border border-amber-200 px-3 py-2 rounded-xl">
                <span className="text-slate-700 font-semibold">Nội dung CK:</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono font-extrabold text-slate-900">
                    {order.transferContent}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyContent}
                    className="p-1.5 rounded-lg bg-amber-200/80 hover:bg-amber-300 text-slate-900 cursor-pointer"
                    title="Copy nội dung chuyển khoản"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-center gap-2 text-xs text-slate-600 bg-emerald-50/70 border border-emerald-200 rounded-xl py-2.5 px-3">
          <Loader2 className="w-3.5 h-3.5 text-emerald-600 animate-spin shrink-0" />
          <span>SePay tự kiểm tra mỗi 3 giây — mở khóa ngay trong 2 giây sau chuyển khoản.</span>
        </div>

        <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          <span>Tự lưu báo cáo đã mở khóa trên máy • Không cần tạo tài khoản</span>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700 font-semibold">
            {error}
          </div>
        )}
      </div>
    </Modal>
  );
}
