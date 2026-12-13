import crypto from 'crypto';
import type { PaymentPlan } from './types';

export const PLAN_PRICING: Record<
  PaymentPlan,
  { amountVnd: number; credits: number; label: string; subtitle: string }
> = {
  single: {
    amountVnd: 39_000,
    credits: 1,
    label: 'Mở khóa 1 Hợp Đồng',
    subtitle: 'Full toàn bộ bẫy + 3 giọng Zalo + Xuất .DOCX chuẩn ký',
  },
  pro10: {
    amountVnd: 199_000,
    credits: 10,
    label: 'Gói 10 Lượt (Môi giới & Chủ shop)',
    subtitle: 'Chỉ 19.900đ/HĐ — Tiết kiệm 49% • Không hết hạn',
  },
};

export interface UnlockTokenPayload {
  orderCode: string;
  plan: PaymentPlan;
  credits: number;
  contractRef?: string;
  iat: number;
  exp: number;
}

function getSecret(): string {
  return process.env.UNLOCK_TOKEN_SECRET || 'hopdongshield-dev-hmac-secret-2026';
}

export function generateOrderCode(): string {
  const rand = crypto.randomInt(100000, 999999);
  return `HDS${rand}`;
}

export function buildVietQrUrl(orderCode: string, amountVnd: number): {
  qrUrl: string;
  bankId: string;
  accountNo: string;
  accountName: string;
  transferContent: string;
} {
  const bankId = process.env.NEXT_PUBLIC_VIETQR_BANK_ID || 'MB';
  const accountNo = process.env.NEXT_PUBLIC_VIETQR_ACCOUNT_NO || '0988886868';
  const accountName = process.env.NEXT_PUBLIC_VIETQR_ACCOUNT_NAME || 'HOPDONGSHIELD AI';
  const transferContent = orderCode;
  const qrUrl = `https://img.vietqr.io/image/${encodeURIComponent(bankId)}-${encodeURIComponent(
    accountNo
  )}-compact2.png?amount=${amountVnd}&addInfo=${encodeURIComponent(
    transferContent
  )}&accountName=${encodeURIComponent(accountName)}`;

  return { qrUrl, bankId, accountNo, accountName, transferContent };
}

export function signUnlockToken(payload: Omit<UnlockTokenPayload, 'iat' | 'exp'>): string {
  const now = Math.floor(Date.now() / 1000);
  const full: UnlockTokenPayload = {
    ...payload,
    iat: now,
    exp: now + 60 * 60 * 24 * 90, // 90 days validity
  };
  const encoded = Buffer.from(JSON.stringify(full), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyUnlockToken(token: string | undefined | null): UnlockTokenPayload | null {
  if (!token || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;

  const expected = crypto.createHmac('sha256', getSecret()).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as UnlockTokenPayload;
    if (parsed.exp && parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function checkAdminPass(pass: string | null | undefined): boolean {
  const configured = process.env.ADMIN_PASS || 'shield-admin-2026';
  if (!pass) return false;
  const a = Buffer.from(pass);
  const b = Buffer.from(configured);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
