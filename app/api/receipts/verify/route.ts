import { createHash } from "crypto";
import { NextResponse } from "next/server";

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
      canonicalPayload?: Record<string, unknown>;
      expectedHash?: string;
      policyFullText?: string;
      expectedPolicyHash?: string;
    };

    if (!body.canonicalPayload || !body.expectedHash) {
      return NextResponse.json(
        { error: "Thiếu canonicalPayload hoặc expectedHash để đối chứng." },
        { status: 400 }
      );
    }

    const recomputedHash = createHash("sha256")
      .update(serializeCanonical(body.canonicalPayload), "utf8")
      .digest("hex");

    const recomputedPolicyHash = body.policyFullText
      ? createHash("sha256")
          .update(body.policyFullText, "utf8")
          .digest("hex")
      : (body.expectedPolicyHash ?? "");

    const payloadMatch = recomputedHash === body.expectedHash;
    const policyMatch = body.expectedPolicyHash
      ? recomputedPolicyHash === body.expectedPolicyHash
      : true;

    return NextResponse.json({
      valid: payloadMatch && policyMatch,
      recomputedHash,
      expectedHash: body.expectedHash,
      recomputedPolicyHash,
      expectedPolicyHash: body.expectedPolicyHash ?? "",
      verifiedAtIso: new Date().toISOString(),
      source: "server-node-crypto",
    });
  } catch {
    return NextResponse.json(
      { error: "Payload không hợp lệ khi kiểm chứng SHA-256." },
      { status: 400 }
    );
  }
}
