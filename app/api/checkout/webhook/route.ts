import { createHmac, randomBytes } from "crypto";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      planId?: string;
      planName?: string;
      billingCycle?: "monthly" | "annual";
      amountVnd?: number;
      orderRef?: string;
      companyTaxCode?: string;
    };

    if (!body.planId || !body.amountVnd || !body.orderRef) {
      return NextResponse.json(
        { error: "Thiếu thông tin đơn hàng VietQR." },
        { status: 400 }
      );
    }

    const activatedAtIso = new Date().toISOString();
    const apiKey = `cv_live_${body.planId}_${randomBytes(12).toString("hex")}`;
    const eventId = `evt_vietqr_${randomBytes(6).toString("hex")}`;

    const webhookPayload = {
      id: eventId,
      type: "payment.vietqr.succeeded",
      provider: "NAPAS_247_VIETQR",
      orderRef: body.orderRef,
      planId: body.planId,
      planName: body.planName ?? body.planId,
      billingCycle: body.billingCycle ?? "monthly",
      amountVnd: body.amountVnd,
      currency: "VND",
      companyTaxCode: body.companyTaxCode || "0318492012",
      provisionedApiKeyPrefix: `${apiKey.slice(0, 18)}...`,
      activatedAtIso,
    };

    const webhookSignature = createHmac("sha256", "whsec_consentvault_vn_nd356")
      .update(JSON.stringify(webhookPayload), "utf8")
      .digest("hex");

    return NextResponse.json({
      ok: true,
      apiKey,
      webhookSignature,
      activatedAtIso,
      webhookPayload,
    });
  } catch {
    return NextResponse.json(
      { error: "Không thể xử lý mô phỏng webhook VietQR." },
      { status: 400 }
    );
  }
}
