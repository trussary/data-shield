import { createHash } from "crypto";
import { NextResponse } from "next/server";
import type { ConsentReceipt, ConsentStateDecision } from "@/features/consent-vault/lib/types";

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

function normalizeSubjectIdentity(raw: string): string {
  const cleaned = raw.trim();
  if (!cleaned) return "unknown_subject";

  // Extract Vietnamese mobile number (+84xxxxxxxxx or 0xxxxxxxxx)
  const phoneMatch = cleaned.match(/(?:\+84|84|0)(3|5|7|8|9)\d{8}\b/);
  if (phoneMatch) {
    const digits = phoneMatch[0].replace(/^\+?84/, "0");
    return `vn_phone:${digits}`;
  }

  // Extract Zalo User ID if present
  const zaloMatch = cleaned.match(/zalo_uid_\d+/i);
  if (zaloMatch) {
    return zaloMatch[0].toLowerCase();
  }

  // Extract email if present
  const emailMatch = cleaned.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i);
  if (emailMatch) {
    return `email:${emailMatch[0].toLowerCase()}`;
  }

  return cleaned.toLowerCase().replace(/\s+/g, "_");
}

function verifyReceiptCrypto(receipt: ConsentReceipt): boolean {
  if (
    !receipt ||
    !receipt.canonicalPayload ||
    typeof receipt.receiptHash !== "string"
  ) {
    return false;
  }

  const recomputedHash = createHash("sha256")
    .update(serializeCanonical(receipt.canonicalPayload), "utf8")
    .digest("hex");

  if (recomputedHash !== receipt.receiptHash) {
    return false;
  }

  if (
    typeof receipt.policyTitle === "string" &&
    typeof receipt.policyVersion === "string" &&
    typeof receipt.policyVerbatim === "string" &&
    typeof receipt.policyTextHash === "string"
  ) {
    const policyFullText = `${receipt.policyTitle}\nPhiên bản: ${receipt.policyVersion}\n\n${receipt.policyVerbatim}`;
    const recomputedPolicyHash = createHash("sha256")
      .update(policyFullText, "utf8")
      .digest("hex");
    if (recomputedPolicyHash !== receipt.policyTextHash) {
      return false;
    }
  }

  return true;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      subjectId?: string;
      requestedAction?: string;
      requiredPurposeCode?: string;
      latestReceipt?: ConsentReceipt | null;
    };

    if (!body.subjectId || !body.requiredPurposeCode) {
      return NextResponse.json(
        {
          error:
            "Thiếu tham số bắt buộc: subjectId và requiredPurposeCode để kiểm tra quyền xử lý dữ liệu.",
        },
        { status: 400 }
      );
    }

    const normalizedSubject = normalizeSubjectIdentity(body.subjectId);
    const requestedAction =
      body.requestedAction?.trim() || body.requiredPurposeCode;
    const requiredPurposeCode = body.requiredPurposeCode.trim();
    const latestReceipt = body.latestReceipt ?? null;
    const evaluatedAtIso = new Date().toISOString();
    const channelsAffected = ["Website", "Zalo Mini App", "Backend ZNS/API"];

    if (!latestReceipt) {
      const response: ConsentStateDecision = {
        decision: "BLOCKED_BY_ND356",
        httpEnforcementCode: 403,
        reason: `Không tìm thấy biên lai đồng ý SHA-256 cho chủ thể [${normalizedSubject}]. Theo Điều 6 NĐ 356/2025/NĐ-CP, im lặng không phải là sự đồng ý — từ chối thực thi "${requestedAction}".`,
        normalizedSubject,
        policyVersion: "NONE",
        receiptId: null,
        receiptVerified: false,
        requiredPurposeCode,
        requestedAction,
        channelsAffected,
        evaluatedAtIso,
      };
      return NextResponse.json(response, { status: 200 });
    }

    const receiptVerified = verifyReceiptCrypto(latestReceipt);

    if (!receiptVerified) {
      const response: ConsentStateDecision = {
        decision: "BLOCKED_BY_ND356",
        httpEnforcementCode: 403,
        reason: `Biên lai ${latestReceipt.id} không vượt qua bước đối chiếu băm SHA-256 trên máy chủ Node.js (nghi ngờ sửa đổi dữ liệu). Đã khóa toàn bộ kênh xử lý để bảo toàn bằng chứng.`,
        normalizedSubject,
        policyVersion: latestReceipt.policyVersion,
        receiptId: latestReceipt.id,
        receiptVerified: false,
        requiredPurposeCode,
        requestedAction,
        channelsAffected,
        evaluatedAtIso,
      };
      return NextResponse.json(response, { status: 200 });
    }

    if (
      latestReceipt.action === "REVOKED" ||
      latestReceipt.action === "REJECT_ALL"
    ) {
      const response: ConsentStateDecision = {
        decision: "BLOCKED_BY_ND356",
        httpEnforcementCode: 403,
        reason: `Chủ thể [${normalizedSubject}] đã ${
          latestReceipt.action === "REVOKED"
            ? "RÚT LẠI SỰ ĐỒNG Ý"
            : "TỪ CHỐI TẤT CẢ"
        } tại biên lai ${latestReceipt.id} (${latestReceipt.policyVersion}). Bắt buộc chặn "${requestedAction}" đồng bộ trên Web, Zalo Mini App & Backend ZNS/API.`,
        normalizedSubject,
        policyVersion: latestReceipt.policyVersion,
        receiptId: latestReceipt.id,
        receiptVerified: true,
        requiredPurposeCode,
        requestedAction,
        channelsAffected,
        evaluatedAtIso,
      };
      return NextResponse.json(response, { status: 200 });
    }

    const purposeMatch = Array.isArray(latestReceipt.purposes)
      ? latestReceipt.purposes.find(
          (p) =>
            (p.code === requiredPurposeCode || p.id === requiredPurposeCode) &&
            p.granted === true
        )
      : undefined;

    if (!purposeMatch) {
      const response: ConsentStateDecision = {
        decision: "BLOCKED_BY_ND356",
        httpEnforcementCode: 403,
        reason: `Biên lai ${latestReceipt.id} đã xác thực SHA-256 nhưng KHÔNG chứa quyền đồng ý cho mục đích [${requiredPurposeCode}]. Nghiêm cấm tự ý suy diễn sang mục đích khác theo Điều 6.2 NĐ 356/2025/NĐ-CP.`,
        normalizedSubject,
        policyVersion: latestReceipt.policyVersion,
        receiptId: latestReceipt.id,
        receiptVerified: true,
        requiredPurposeCode,
        requestedAction,
        channelsAffected,
        evaluatedAtIso,
      };
      return NextResponse.json(response, { status: 200 });
    }

    const response: ConsentStateDecision = {
      decision: "ALLOW",
      httpEnforcementCode: 200,
      reason: `Hợp lệ — Biên lai ${latestReceipt.id} (${latestReceipt.policyVersion}) đã xác thực SHA-256 trên máy chủ và có xác nhận Opt-in rõ ràng cho [${purposeMatch.code}]. Cho phép thực thi "${requestedAction}".`,
      normalizedSubject,
      policyVersion: latestReceipt.policyVersion,
      receiptId: latestReceipt.id,
      receiptVerified: true,
      requiredPurposeCode,
      requestedAction,
      channelsAffected,
      evaluatedAtIso,
    };

    return NextResponse.json(response, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Payload JSON không hợp lệ tại Consent State Guard API." },
      { status: 400 }
    );
  }
}
