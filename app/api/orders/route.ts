import { NextResponse } from 'next/server';
import { createPaymentOrder } from '@/features/contract-shield/lib/supabase-store';
import { buildVietQrUrl, PLAN_PRICING } from '@/features/contract-shield/lib/unlock-token';
import type { PaymentPlan } from '@/features/contract-shield/lib/types';

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      plan?: PaymentPlan;
      contractRef?: string;
    };

    const plan: PaymentPlan = body.plan === 'pro10' ? 'pro10' : 'single';
    const order = await createPaymentOrder({
      plan,
      contractRef: body.contractRef,
    });
    const qr = buildVietQrUrl(order.orderCode, order.amountVnd);

    return NextResponse.json({
      order,
      pricing: PLAN_PRICING[plan],
      vietqr: qr,
      sepayLive: Boolean(process.env.SEPAY_WEBHOOK_API_KEY),
    });
  } catch (err) {
    console.error('[API /api/orders] Error:', err);
    return NextResponse.json(
      { error: 'Không thể khởi tạo đơn thanh toán VietQR.' },
      { status: 500 }
    );
  }
}
