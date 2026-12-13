import { NextResponse } from 'next/server';
import { getPaymentOrder, markOrderPaid } from '@/features/contract-shield/lib/supabase-store';
import { sendTelegramAlert } from '@/features/contract-shield/lib/telegram';
import { formatVND } from '@/features/contract-shield/lib/format';
import type { PaymentPlan } from '@/features/contract-shield/lib/types';

interface SePayWebhookPayload {
  id?: number | string;
  gateway?: string;
  transactionDate?: string;
  accountNumber?: string;
  code?: string | null;
  content?: string;
  transferType?: string;
  transferAmount?: number;
  description?: string;
}

export async function POST(request: Request) {
  try {
    const expectedKey = process.env.SEPAY_WEBHOOK_API_KEY;
    if (expectedKey) {
      const authHeader = request.headers.get('authorization') || '';
      const rawToken = authHeader.replace(/^(Apikey|Bearer)\s+/i, '').trim();
      if (rawToken !== expectedKey) {
        return NextResponse.json({ success: false, error: 'Unauthorized SePay webhook' }, { status: 401 });
      }
    }

    const payload = (await request.json()) as SePayWebhookPayload;

    // Ignore outgoing transfers
    if (payload.transferType && payload.transferType.toLowerCase() !== 'in') {
      return NextResponse.json({ success: true, ignored: 'outgoing_transfer' });
    }

    const amount = Number(payload.transferAmount) || 0;
    const textBlob = `${payload.code || ''} ${payload.content || ''} ${payload.description || ''}`;
    const match = textBlob.match(/HDS\d{4,8}/i);

    if (!match) {
      return NextResponse.json({ success: true, ignored: 'no_hds_order_code' });
    }

    const orderCode = match[0].toUpperCase();
    const existing = await getPaymentOrder(orderCode);
    const requiredAmount = existing?.amountVnd || (amount >= 199_000 ? 199_000 : 39_000);

    if (amount < requiredAmount) {
      await sendTelegramAlert(
        `⚠️ <b>SePay chuyển thiếu tiền</b>\nMã đơn: <code>${orderCode}</code>\nNhận: ${formatVND(
          amount
        )} / Cần: ${formatVND(requiredAmount)}`
      );
      return NextResponse.json({
        success: false,
        error: 'Insufficient transfer amount',
      });
    }

    const planFallback: PaymentPlan = amount >= 199_000 ? 'pro10' : 'single';
    const paidOrder = await markOrderPaid({
      orderCode,
      sepayTxId: String(payload.id || `SEPAY_${Date.now()}`),
      sepayPayload: payload,
      planFallback,
    });

    await sendTelegramAlert(
      `💰 <b>SePay ĐÃ NHẬN ${formatVND(amount)}</b>\nMã đơn: <code>${paidOrder.orderCode}</code>\nGói: ${
        paidOrder.plan === 'pro10' ? 'Pro 10 lượt' : 'Mở khóa 1 HĐ'
      }\nNgân hàng: ${payload.gateway || 'VietQR'}`
    );

    return NextResponse.json({
      success: true,
      orderCode: paidOrder.orderCode,
      status: 'paid',
    });
  } catch (err) {
    console.error('[API /api/webhooks/sepay] Error:', err);
    return NextResponse.json({ success: false, error: 'Webhook processing error' }, { status: 500 });
  }
}
