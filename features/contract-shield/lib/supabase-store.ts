import crypto from 'crypto';
import zlib from 'zlib';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  LawyerLeadRecord,
  OrderRecord,
  PaymentPlan,
  ShareSnapshot,
} from './types';
import { PLAN_PRICING, generateOrderCode, signUnlockToken } from './unlock-token';

// Process-wide in-memory fallback store for zero-config deployments (when Supabase env vars are blank)
declare global {
  var __hdsOrders: Map<string, OrderRecord> | undefined;
  var __hdsLeads: LawyerLeadRecord[] | undefined;
  var __hdsShares: Map<string, ShareSnapshot> | undefined;
}

const memoryOrders = (globalThis.__hdsOrders ??= new Map<string, OrderRecord>());
const memoryLeads = (globalThis.__hdsLeads ??= []);
const memoryShares = (globalThis.__hdsShares ??= new Map<string, ShareSnapshot>());

let cachedSupabase: SupabaseClient | null | undefined;

export function getSupabaseAdmin(): SupabaseClient | null {
  if (cachedSupabase !== undefined) return cachedSupabase;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    cachedSupabase = null;
    return null;
  }
  cachedSupabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cachedSupabase;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  );
}

// ============================================================================
// PAYMENT ORDERS
// ============================================================================
export async function createPaymentOrder(params: {
  plan: PaymentPlan;
  contractRef?: string;
}): Promise<OrderRecord> {
  const pricing = PLAN_PRICING[params.plan];
  const orderCode = generateOrderCode();
  const record: OrderRecord = {
    orderCode,
    plan: params.plan,
    amountVnd: pricing.amountVnd,
    credits: pricing.credits,
    status: 'pending',
    contractRef: params.contractRef,
    createdAt: new Date().toISOString(),
  };

  memoryOrders.set(orderCode, record);

  const sb = getSupabaseAdmin();
  if (sb) {
    await sb.from('payment_orders').insert({
      order_code: record.orderCode,
      plan: record.plan,
      amount_vnd: record.amountVnd,
      credits: record.credits,
      status: record.status,
      contract_ref: record.contractRef || null,
    });
  }

  return record;
}

export async function getPaymentOrder(orderCode: string): Promise<OrderRecord | null> {
  const cleanCode = orderCode.trim().toUpperCase();
  const sb = getSupabaseAdmin();

  if (sb) {
    const { data } = await sb
      .from('payment_orders')
      .select('*')
      .eq('order_code', cleanCode)
      .maybeSingle();

    if (data) {
      return {
        orderCode: data.order_code,
        plan: data.plan as PaymentPlan,
        amountVnd: data.amount_vnd,
        credits: data.credits,
        status: data.status as OrderRecord['status'],
        contractRef: data.contract_ref || undefined,
        sepayTxId: data.sepay_tx_id || undefined,
        unlockToken: data.unlock_token || undefined,
        paidAt: data.paid_at || undefined,
        createdAt: data.created_at,
      };
    }
  }

  return memoryOrders.get(cleanCode) || null;
}

export async function markOrderPaid(params: {
  orderCode: string;
  sepayTxId?: string;
  sepayPayload?: unknown;
  planFallback?: PaymentPlan;
}): Promise<OrderRecord> {
  const cleanCode = params.orderCode.trim().toUpperCase();
  const existing = await getPaymentOrder(cleanCode);
  const plan: PaymentPlan = existing?.plan || params.planFallback || 'single';
  const pricing = PLAN_PRICING[plan];

  const unlockToken =
    existing?.unlockToken ||
    signUnlockToken({
      orderCode: cleanCode,
      plan,
      credits: existing?.credits || pricing.credits,
      contractRef: existing?.contractRef,
    });

  const paidAt = new Date().toISOString();
  const updated: OrderRecord = {
    orderCode: cleanCode,
    plan,
    amountVnd: existing?.amountVnd || pricing.amountVnd,
    credits: existing?.credits || pricing.credits,
    status: 'paid',
    contractRef: existing?.contractRef,
    sepayTxId: params.sepayTxId || existing?.sepayTxId || 'MANUAL',
    unlockToken,
    paidAt,
    createdAt: existing?.createdAt || paidAt,
  };

  memoryOrders.set(cleanCode, updated);

  const sb = getSupabaseAdmin();
  if (sb) {
    await sb.from('payment_orders').upsert(
      {
        order_code: updated.orderCode,
        plan: updated.plan,
        amount_vnd: updated.amountVnd,
        credits: updated.credits,
        status: 'paid',
        contract_ref: updated.contractRef || null,
        sepay_tx_id: updated.sepayTxId || null,
        sepay_payload: params.sepayPayload ?? null,
        unlock_token: updated.unlockToken,
        paid_at: updated.paidAt,
      },
      { onConflict: 'order_code' }
    );
  }

  return updated;
}

export async function listPaymentOrders(): Promise<OrderRecord[]> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data } = await sb
      .from('payment_orders')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);

    if (data && data.length > 0) {
      return data.map((d) => ({
        orderCode: d.order_code,
        plan: d.plan as PaymentPlan,
        amountVnd: d.amount_vnd,
        credits: d.credits,
        status: d.status as OrderRecord['status'],
        contractRef: d.contract_ref || undefined,
        sepayTxId: d.sepay_tx_id || undefined,
        unlockToken: d.unlock_token || undefined,
        paidAt: d.paid_at || undefined,
        createdAt: d.created_at,
      }));
    }
  }

  return Array.from(memoryOrders.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

// ============================================================================
// LAWYER REFERRAL LEADS (Contracts > 200M VNĐ)
// ============================================================================
export async function createLawyerLead(input: {
  fullName: string;
  zaloPhone: string;
  note: string;
  contractTitle: string;
  estimatedRiskVnd: number;
}): Promise<LawyerLeadRecord> {
  const lead: LawyerLeadRecord = {
    id: crypto.randomUUID(),
    fullName: input.fullName.trim(),
    zaloPhone: input.zaloPhone.trim(),
    note: input.note.trim(),
    contractTitle: input.contractTitle.trim(),
    estimatedRiskVnd: Math.max(0, Math.round(input.estimatedRiskVnd || 0)),
    status: 'new',
    createdAt: new Date().toISOString(),
  };

  memoryLeads.unshift(lead);

  const sb = getSupabaseAdmin();
  if (sb) {
    await sb.from('lawyer_leads').insert({
      id: lead.id,
      full_name: lead.fullName,
      zalo_phone: lead.zaloPhone,
      note: lead.note,
      contract_title: lead.contractTitle,
      estimated_risk_vnd: lead.estimatedRiskVnd,
      status: lead.status,
    });
  }

  return lead;
}

export async function listLawyerLeads(): Promise<LawyerLeadRecord[]> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data } = await sb
      .from('lawyer_leads')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);

    if (data && data.length > 0) {
      return data.map((d) => ({
        id: d.id,
        fullName: d.full_name,
        zaloPhone: d.zalo_phone,
        note: d.note || '',
        contractTitle: d.contract_title || '',
        estimatedRiskVnd: Number(d.estimated_risk_vnd) || 0,
        status: d.status as LawyerLeadRecord['status'],
        createdAt: d.created_at,
      }));
    }
  }

  return memoryLeads;
}

// ============================================================================
// SHAREABLE PARTNER NEGOTIATION LINKS (/share/[id])
// Uses Supabase `contract_audits` when configured; otherwise creates a
// stateless deflate-compressed base64url slug (`s_...`) that works across
// serverless cold starts with zero database required!
// ============================================================================
export async function saveShareSnapshot(snapshot: Omit<ShareSnapshot, 'slug'>): Promise<string> {
  const sb = getSupabaseAdmin();

  if (sb) {
    const shortSlug = crypto.randomBytes(5).toString('hex');
    const full: ShareSnapshot = { ...snapshot, slug: shortSlug };
    memoryShares.set(shortSlug, full);

    const { error } = await sb.from('contract_audits').insert({
      slug: shortSlug,
      source: 'custom',
      contract_type: 'commercial_lease',
      doc_title: snapshot.docTitle,
      doc_number: snapshot.docNumber,
      perspective: snapshot.perspective,
      safety_score: 90,
      total_risk_vnd: 0,
      payload: full,
      is_unlocked: true,
    });

    if (!error) return shortSlug;
  }

  // Stateless compressed fallback slug (works on Vercel serverless even without DB)
  const compressed = zlib
    .deflateRawSync(Buffer.from(JSON.stringify(snapshot), 'utf8'))
    .toString('base64url');
  const statelessSlug = `s_${compressed}`;
  memoryShares.set(statelessSlug, { ...snapshot, slug: statelessSlug });
  return statelessSlug;
}

export async function loadShareSnapshot(slug: string): Promise<ShareSnapshot | null> {
  if (!slug) return null;

  const cached = memoryShares.get(slug);
  if (cached) return cached;

  if (slug.startsWith('s_')) {
    try {
      const buf = Buffer.from(slug.slice(2), 'base64url');
      const jsonStr = zlib.inflateRawSync(buf).toString('utf8');
      const parsed = JSON.parse(jsonStr) as Omit<ShareSnapshot, 'slug'>;
      return { ...parsed, slug };
    } catch {
      return null;
    }
  }

  const sb = getSupabaseAdmin();
  if (sb) {
    const { data } = await sb
      .from('contract_audits')
      .select('payload')
      .eq('slug', slug)
      .maybeSingle();

    if (data?.payload) {
      return data.payload as ShareSnapshot;
    }
  }

  return null;
}
