import { NextResponse } from 'next/server';
import { verifyUnlockToken } from '@/features/contract-shield/lib/unlock-token';

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as { token?: string };
    const verified = verifyUnlockToken(body.token);

    if (!verified) {
      return NextResponse.json({ valid: false }, { status: 400 });
    }

    const response = NextResponse.json({
      valid: true,
      orderCode: verified.orderCode,
      plan: verified.plan,
      credits: verified.credits,
    });

    if (body.token) {
      response.cookies.set('hds_unlock_token', body.token, {
        httpOnly: false,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 60 * 60 * 24 * 90,
      });
    }

    return response;
  } catch {
    return NextResponse.json({ valid: false }, { status: 400 });
  }
}
