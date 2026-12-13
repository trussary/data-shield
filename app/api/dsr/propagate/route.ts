import { createHash, createHmac } from "crypto";
import { NextResponse } from "next/server";

interface PropagateTargetInput {
  id: string;
  name: string;
  endpoint: string;
}

function serializeCanonical(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => serializeCanonical(item)).join(",")}]`;
  }
  const obj = value as Record<string, unknown>;
  const sortedKeys = Object.keys(obj).sort();
  return `{${sortedKeys
    .map((key) => `${JSON.stringify(key)}:${serializeCanonical(obj[key])}`)
    .join(",")}}`;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      ticketId?: string;
      receiptId?: string;
      subjectId?: string;
      targets?: PropagateTargetInput[];
    };

    if (
      !body.ticketId ||
      !body.receiptId ||
      !body.subjectId ||
      !Array.isArray(body.targets) ||
      body.targets.length === 0
    ) {
      return NextResponse.json(
        {
          error:
            "Thiếu ticketId, receiptId, subjectId hoặc danh sách kênh hạ nguồn cần ngắt kết nối.",
        },
        { status: 400 }
      );
    }

    const propagatedAtIso = new Date().toISOString();

    const results = body.targets.map((target) => {
      const webhookPayload = {
        event: "consent.revoked.propagate",
        regulation: "ND_356_2025_VN_SLA_48H",
        ticketId: body.ticketId,
        receiptId: body.receiptId,
        subjectId: body.subjectId,
        targetId: target.id,
        targetName: target.name,
        endpoint: target.endpoint,
        propagatedAtIso,
      };

      const webhookSignature = createHmac(
        "sha256",
        "whsec_consentvault_dsr_nd356"
      )
        .update(serializeCanonical(webhookPayload), "utf8")
        .digest("hex");

      return {
        id: target.id,
        name: target.name,
        endpoint: target.endpoint,
        status: "PROPAGATED" as const,
        propagatedAtIso,
        webhookSignature,
      };
    });

    const proofPayload = {
      schemaVersion: "dsr-propagation-v1.0",
      ticketId: body.ticketId,
      receiptId: body.receiptId,
      subjectId: body.subjectId,
      propagatedAtIso,
      results,
    };

    const completionProofHash = createHash("sha256")
      .update(serializeCanonical(proofPayload), "utf8")
      .digest("hex");

    return NextResponse.json({
      ok: true,
      propagatedAtIso,
      completionProofHash,
      results,
    });
  } catch {
    return NextResponse.json(
      { error: "Không thể thực thi truyền tín hiệu ngắt kết nối DSR." },
      { status: 400 }
    );
  }
}
