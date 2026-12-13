import { NextResponse } from 'next/server';
import {
  isSupabaseConfigured,
  listLawyerLeads,
  listPaymentOrders,
  markOrderPaid,
} from '@/features/contract-shield/lib/supabase-store';
import { checkAdminPass, generateOrderCode, signUnlockToken } from '@/features/contract-shield/lib/unlock-token';
import type { PaymentPlan } from '@/features/contract-shield/lib/types';

function readAdminPass(request: Request): string | null {
  return request.headers.get('x-admin-pass');
}

export async function GET(request: Request) {
  const pass = readAdminPass(request);
  if (!checkAdminPass(pass)) {
    return NextResponse.json({ error: 'Sai mật khẩu quản trị (ADMIN_PASS).' }, { status: 401 });
  }

  const [orders, leads] = await Promise.all([listPaymentOrders(), listLawyerLeads()]);

  return NextResponse.json({
    orders,
    leads,
    meta: {
      supabaseConnected: isSupabaseConfigured(),
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY),
      sepayConfigured: Boolean(process.env.SEPAY_WEBHOOK_API_KEY),
      telegramConfigured: Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID),
    },
  });
}

export async function POST(request: Request) {
  const pass = readAdminPass(request);
  if (!checkAdminPass(pass)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    action?: 'mark_paid' | 'generate_unlock_link';
    orderCode?: string;
    plan?: PaymentPlan;
  };

  if (body.action === 'mark_paid' && body.orderCode) {
    const order = await markOrderPaid({
      orderCode: body.orderCode,
      sepayTxId: `ADMIN_${Date.now()}`,
      planFallback: body.plan === 'pro10' ? 'pro10' : 'single',
    });
    return NextResponse.json({ ok: true, order });
  }

  if (body.action === 'generate_unlock_link') {
    const plan: PaymentPlan = body.plan === 'pro10' ? 'pro10' : 'single';
    const orderCode = body.orderCode?.trim().toUpperCase() || generateOrderCode();
    const order = await markOrderPaid({
      orderCode,
      sepayTxId: `MANUAL_LINK_${Date.now()}`,
      planFallback: plan,
    });
    const token =
      order.unlockToken ||
      signUnlockToken({
        orderCode,
        plan,
        credits: plan === 'pro10' ? 10 : 1,
      });

    return NextResponse.json({
      ok: true,
      orderCode,
      token,
      unlockPath: `/?unlock=${encodeURIComponent(token)}`,
    });
  }

  return NextResponse.json({ error: 'Action không hợp lệ.' }, { status: 400 });
}
