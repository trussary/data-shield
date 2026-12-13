import { NextResponse } from 'next/server';
import { getPaymentOrder } from '@/features/contract-shield/lib/supabase-store';
import { verifyUnlockToken } from '@/features/contract-shield/lib/unlock-token';

export async function GET(
  _request: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const order = await getPaymentOrder(code);

    if (!order) {
      return NextResponse.json({ status: 'not_found', paid: false }, { status: 404 });
    }

    const response = NextResponse.json({
      orderCode: order.orderCode,
      status: order.status,
      paid: order.status === 'paid',
      plan: order.plan,
      credits: order.credits,
      unlockToken: order.status === 'paid' ? order.unlockToken : undefined,
      paidAt: order.paidAt,
    });

    if (order.status === 'paid' && order.unlockToken && verifyUnlockToken(order.unlockToken)) {
      response.cookies.set('hds_unlock_token', order.unlockToken, {
        httpOnly: false,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 60 * 60 * 24 * 90,
      });
    }

    return response;
  } catch (err) {
    console.error('[API /api/orders/[code]/status] GET error:', err);
    return NextResponse.json(
      { error: 'Không kiểm tra được trạng thái đơn hàng.' },
      { status: 500 }
    );
  }
}
