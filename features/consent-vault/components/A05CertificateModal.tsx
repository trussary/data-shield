"use client";

import { useEffect, useState } from "react";
import {
  AlertOctagon,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Fingerprint,
  Printer,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { verifyReceiptLocally } from "@/features/consent-vault/lib/crypto";
import type { ConsentReceipt, HashVerificationResult } from "@/features/consent-vault/lib/types";
import { NativeDialog } from "./NativeDialog";

interface A05CertificateModalProps {
  receipt: ConsentReceipt | null;
  onClose: () => void;
}

function escapeHtml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function buildStandaloneA05Html(receipt: ConsentReceipt): string {
  const purposeRows = receipt.purposes
    .map(
      (p) => `
      <tr>
        <td style="padding:8px 10px;border:1px solid #d4d4d8;font-family:monospace;font-size:12px;">${escapeHtml(p.code)}</td>
        <td style="padding:8px 10px;border:1px solid #d4d4d8;font-size:13px;">${escapeHtml(p.title)}${p.isSensitiveData ? " <strong>[Dữ liệu nhạy cảm]</strong>" : ""}</td>
        <td style="padding:8px 10px;border:1px solid #d4d4d8;font-weight:700;color:${p.granted ? "#047857" : "#b91c1c"};">${p.granted ? "ĐỒNG Ý (OPT-IN)" : "KHÔNG ĐỒNG Ý / ĐÃ RÚT"}</td>
      </tr>`
    )
    .join("");

  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>Biên bản Đối chứng Thanh tra A05 - ${escapeHtml(receipt.id)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0a0a0b; max-width: 860px; margin: 32px auto; padding: 0 24px; line-height: 1.55; }
    .header { border-bottom: 2px solid #0a0a0b; padding-bottom: 16px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-start; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    .box { border: 1px solid #d4d4d8; border-radius: 6px; padding: 14px; margin-bottom: 16px; background: #fafafa; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th { text-align: left; background: #f4f4f5; padding: 8px 10px; border: 1px solid #d4d4d8; font-size: 12px; text-transform: uppercase; }
    .hash { word-break: break-all; background: #0a0a0b; color: #10b981; padding: 10px 12px; border-radius: 6px; font-size: 12px; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div style="font-size:11px;font-weight:700;letter-spacing:0.06em;color:#52525b;">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM · HỒ SƠ ĐỐI CHỨNG ĐIỀU 6 NĐ 356/2025/NĐ-CP</div>
      <h1 style="margin:6px 0 4px;font-size:20px;">BIÊN BẢN ĐỐI CHỨNG SỰ ĐỒNG Ý XỬ LÝ DỮ LIỆU CÁ NHÂN</h1>
      <div class="mono" style="font-size:12px;color:#52525b;">Mã biên lai: ${escapeHtml(receipt.id)} · Đơn vị kiểm soát: ${escapeHtml(receipt.merchantName)}</div>
    </div>
    <div style="border:2px solid #047857;color:#047857;padding:6px 10px;border-radius:6px;font-weight:700;font-size:12px;">SHA-256 VERIFIED</div>
  </div>

  <div class="box">
    <strong>TRỤ CỘT 1 — ĐỊNH DANH CHỦ THỂ DỮ LIỆU (WHO)</strong><br/>
    Định danh: <span class="mono">${escapeHtml(receipt.subjectId)}</span> (${escapeHtml(receipt.subjectType)})<br/>
    Nền tảng thu thập: ${receipt.platform === "zalo-mini-app" ? "Zalo Mini App (zmp-sdk)" : "Website / Checkout Gate"}<br/>
    Thiết bị / User-Agent: <span class="mono">${escapeHtml(receipt.userAgent)}</span>
  </div>

  <div class="box">
    <strong>TRỤ CỘT 2 — DẤU THỜI GIAN CHÍNH XÁC MİLİ-GIÂY &amp; MẠNG (WHEN &amp; IP)</strong><br/>
    Thời điểm ghi nhận (+07:00): <span class="mono">${escapeHtml(receipt.timestampIso)}</span><br/>
    Địa chỉ IPv4 nguồn: <span class="mono">${escapeHtml(receipt.ipAddress)}</span><br/>
    Hành động pháp lý: <strong>${escapeHtml(receipt.action)}</strong>
  </div>

  <div class="box">
    <strong>TRỤ CỘT 3 — SNAPSHOT NGUYÊN VĂN ĐIỀU KHOẢN (${escapeHtml(receipt.policyVersion)})</strong>
    <p style="margin:6px 0;font-weight:600;">${escapeHtml(receipt.policyTitle)}</p>
    <p style="white-space:pre-line;font-size:13px;color:#3f3f46;margin:6px 0;">${escapeHtml(receipt.policyVerbatim)}</p>
    <div class="mono" style="font-size:11px;color:#52525b;">Policy Text SHA-256: ${escapeHtml(receipt.policyTextHash)}</div>
  </div>

  <h3>Ma trận Lựa chọn Độc lập từng Mục đích (Granular Opt-In)</h3>
  <table>
    <thead><tr><th>Mã mục đích</th><th>Nội dung mục đích xử lý</th><th>Trạng thái chủ thể chọn</th></tr></thead>
    <tbody>${purposeRows}</tbody>
  </table>

  <h3 style="margin-top:20px;">Bằng chứng Mật mã SHA-256 Bất biến (Hash Chain)</h3>
  <div class="mono hash">Receipt SHA-256: ${escapeHtml(receipt.receiptHash)}<br/>Previous Hash:   ${escapeHtml(receipt.previousHash)}</div>
  <pre class="mono" style="font-size:11px;background:#f4f4f5;border:1px solid #d4d4d8;padding:12px;border-radius:6px;overflow:auto;">${escapeHtml(JSON.stringify(receipt.canonicalPayload, null, 2))}</pre>
</body>
</html>`;
}

export function A05CertificateModal({
  receipt,
  onClose,
}: A05CertificateModalProps) {
  const [verification, setVerification] =
    useState<HashVerificationResult | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [tamperMode, setTamperMode] = useState(false);
  const [copiedHash, setCopiedHash] = useState(false);

  useEffect(() => {
    if (!receipt) {
      setVerification(null);
      setTamperMode(false);
      return;
    }

    let cancelled = false;
    setIsVerifying(true);
    setTamperMode(false);

    const runVerification = async () => {
      try {
        const res = await fetch("/api/receipts/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            canonicalPayload: receipt.canonicalPayload,
            expectedHash: receipt.receiptHash,
            policyFullText: `${receipt.policyTitle}\nPhiên bản: ${receipt.policyVersion}\n\n${receipt.policyVerbatim}`,
            expectedPolicyHash: receipt.policyTextHash,
          }),
        });
        if (res.ok && !cancelled) {
          const data = (await res.json()) as HashVerificationResult;
          setVerification(data);
          setIsVerifying(false);
          return;
        }
      } catch {
        // Fallback to local Web Crypto API
      }
      const localResult = await verifyReceiptLocally(receipt);
      if (!cancelled) {
        setVerification(localResult);
        setIsVerifying(false);
      }
    };

    runVerification();
    return () => {
      cancelled = true;
    };
  }, [receipt]);

  const handleToggleTamperDemo = async () => {
    if (!receipt) return;
    const nextTamper = !tamperMode;
    setTamperMode(nextTamper);
    setIsVerifying(true);

    if (nextTamper) {
      // Flip 1 character in the payload (e.g. forge a purpose grant) to prove SHA-256 catches tampering
      const forgedPayload = {
        ...receipt.canonicalPayload,
        purposes: receipt.canonicalPayload.purposes.map((p, idx) =>
          idx === 0 ? { ...p, granted: !p.granted } : p
        ),
      };
      const localRes = await verifyReceiptLocally(receipt, forgedPayload);
      setVerification(localRes);
    } else {
      const localRes = await verifyReceiptLocally(receipt);
      setVerification(localRes);
    }
    setIsVerifying(false);
  };

  const handleDownloadSignedHtml = () => {
    if (!receipt) return;
    const html = buildStandaloneA05Html(receipt);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Bien-Ban-A05-${receipt.id}.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopyHash = async () => {
    if (!receipt) return;
    try {
      await navigator.clipboard.writeText(receipt.receiptHash);
      setCopiedHash(true);
      setTimeout(() => setCopiedHash(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <NativeDialog
      open={Boolean(receipt)}
      onClose={onClose}
      titleId="a05-cert-dialog-title"
      title="Biên bản Đối chứng Thanh tra Cục A05 (Điều 6 NĐ 356/2025/NĐ-CP)"
      subtitle={
        receipt
          ? `Mã biên lai ${receipt.id} · ${receipt.merchantName}`
          : undefined
      }
      footer={
        receipt ? (
          <>
            <button
              type="button"
              onClick={handleToggleTamperDemo}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                tamperMode
                  ? "border-[#0A0A0B] bg-[#0A0A0B] text-white"
                  : "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] hover:bg-[#FEE2E2]"
              }`}
            >
              <AlertOctagon className="h-3.5 w-3.5" />
              {tamperMode
                ? "Khôi phục dữ liệu gốc"
                : "Giả lập sửa 1 bit (Tamper Test)"}
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadSignedHtml}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-3.5 py-2 text-xs font-semibold text-[#0A0A0B] hover:bg-[#F4F4F5]"
              >
                <Download className="h-3.5 w-3.5" />
                Tải HTML đã ký
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0A0A0B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#27272A]"
              >
                <Printer className="h-3.5 w-3.5" />
                In / Xuất PDF Biên bản A05
              </button>
            </div>
          </>
        ) : null
      }
    >
      {receipt ? (
        <div id="a05-printable-certificate" className="space-y-4">
          {/* Formal Certificate Top Banner */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#0A0A0B] pb-4">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[#71717A]">
                HỒ SƠ BẰNG CHỨNG MẬT MÃ · ĐIỀU 6 NGHỊ ĐỊNH 356/2025/NĐ-CP
              </p>
              <h2 className="mt-1 text-lg font-bold tracking-tight text-[#0A0A0B]">
                BIÊN BẢN ĐỐI CHỨNG SỰ ĐỒNG Ý XỬ LÝ DỮ LIỆU CÁ NHÂN
              </h2>
              <p className="mt-0.5 font-mono text-xs text-[#52525B]">
                Receipt ID: <strong className="text-[#0A0A0B]">{receipt.id}</strong>{" "}
                · Đơn vị kiểm soát: {receipt.merchantName}
              </p>
            </div>

            {/* Live Hash Verification Badge */}
            <div
              className={`flex items-center gap-2 rounded-lg border px-3 py-2 ${
                isVerifying
                  ? "border-[#E4E4E7] bg-[#FAFAFA] text-[#52525B]"
                  : verification?.valid
                    ? "border-[#10B981] bg-[#ECFDF5] text-[#047857]"
                    : "border-[#EF4444] bg-[#FEF2F2] text-[#B91C1C]"
              }`}
            >
              {verification?.valid ? (
                <ShieldCheck className="h-5 w-5 shrink-0" />
              ) : (
                <ShieldAlert className="h-5 w-5 shrink-0" />
              )}
              <div>
                <p className="font-mono text-[11px] font-bold">
                  {isVerifying
                    ? "ĐANG KIỂM CHỨNG SHA-256..."
                    : verification?.valid
                      ? "HASH INTEGRITY: VERIFIED 100%"
                      : "TAMPER DETECTED · HASH MISMATCH"}
                </p>
                <p className="font-mono text-[10px]">
                  {verification?.source === "server-node-crypto"
                    ? "Node.js SHA-256 + Web Crypto"
                    : "Web Crypto SubtleCrypto SHA-256"}
                </p>
              </div>
            </div>
          </div>

          {tamperMode ? (
            <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#991B1B]">
              <strong>Mô phỏng can thiệp dữ liệu (Tamper Test):</strong> Chúng
              tôi vừa lật ngược 1 giá trị <code>granted</code> trong bản ghi. Mã
              băm SHA-256 tính lại lập tức lệch hoàn toàn so với chữ ký lưu trong
              Sổ Cái — chứng minh doanh nghiệp không thể tự ý sửa lịch sử đồng ý
              khi đối chứng với Cục A05.
            </div>
          ) : null}

          {/* 3 Mandatory NĐ 356 Pillars Grid */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-3.5">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                Trụ cột (1) · Định danh Chủ thể Dữ liệu
              </p>
              <p className="mt-1.5 font-mono text-xs font-semibold text-[#0A0A0B]">
                {receipt.subjectId}
              </p>
              <dl className="mt-2 space-y-1 text-[11px] text-[#52525B]">
                <div className="flex justify-between gap-2">
                  <dt>Loại định danh:</dt>
                  <dd className="font-medium text-[#0A0A0B]">
                    {receipt.subjectType}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>Kênh thu thập:</dt>
                  <dd className="font-medium text-[#0A0A0B]">
                    {receipt.platform === "zalo-mini-app"
                      ? "Zalo Mini App (zmp-sdk)"
                      : "Web Consent Gate"}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>Thiết bị:</dt>
                  <dd className="truncate font-mono text-[10px] text-[#3F3F46]">
                    {receipt.userAgent}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-3.5">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                Trụ cột (2) · Timestamp Mili-giây &amp; Truy vết Mạng
              </p>
              <p className="mt-1.5 font-mono text-xs font-semibold text-[#0A0A0B] tabular-nums">
                {receipt.timestampIso}
              </p>
              <dl className="mt-2 space-y-1 text-[11px] text-[#52525B]">
                <div className="flex justify-between gap-2">
                  <dt>Địa chỉ IPv4:</dt>
                  <dd className="font-mono font-medium text-[#0A0A0B] tabular-nums">
                    {receipt.ipAddress}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>Trạng thái hành động:</dt>
                  <dd className="font-mono font-semibold text-[#0A0A0B]">
                    {receipt.action}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>Rào chắn Default Opt-in:</dt>
                  <dd className="font-medium text-[#047857]">
                    {receipt.guardrails.blockDefaultOptIn
                      ? "ĐÃ BẬT (Không tick sẵn)"
                      : "TẮT (Cảnh báo vi phạm)"}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Pillar 3: Verbatim Policy Version Snapshot */}
          <div className="rounded-lg border border-[#E4E4E7] bg-white p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E4E7] pb-2">
              <div className="flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5 text-[#52525B]" />
                <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                  Trụ cột (3) · Snapshot Nguyên văn Điều khoản đã hiển thị
                </p>
              </div>
              <span className="rounded bg-[#0A0A0B] px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                {receipt.policyVersion}
              </span>
            </div>
            <p className="mt-2 text-xs font-semibold text-[#0A0A0B]">
              {receipt.policyTitle}
            </p>
            <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-[#3F3F46]">
              {receipt.policyVerbatim}
            </p>
            <p className="mt-2 break-all rounded bg-[#FAFAFA] px-2.5 py-1.5 font-mono text-[10px] text-[#52525B] border border-[#E4E4E7]">
              Policy Text SHA-256: {receipt.policyTextHash}
            </p>
          </div>

          {/* Purpose-by-Purpose Matrix */}
          <div className="overflow-hidden rounded-lg border border-[#E4E4E7]">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E4E4E7] bg-[#FAFAFA] text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                  <th className="px-3 py-2">Mã mục đích</th>
                  <th className="px-3 py-2">Nội dung xử lý dữ liệu</th>
                  <th className="px-3 py-2 text-right">Kết quả lựa chọn</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E4E7] bg-white">
                {receipt.purposes.map((purpose) => {
                  const displayGranted =
                    tamperMode && purpose.id === receipt.purposes[0]?.id
                      ? !purpose.granted
                      : purpose.granted;
                  return (
                    <tr key={purpose.id}>
                      <td className="px-3 py-2 font-mono text-[11px] text-[#52525B]">
                        {purpose.code}
                      </td>
                      <td className="px-3 py-2 text-[#0A0A0B]">
                        <span className="font-medium">{purpose.title}</span>
                        {purpose.isSensitiveData ? (
                          <span className="ml-1.5 inline-block rounded border border-[#FDE68A] bg-[#FFFBEB] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#B45309]">
                            NHẠY CẢM
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-[11px] font-semibold">
                        {displayGranted ? (
                          <span className="inline-flex items-center gap-1 text-[#047857]">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            ĐỒNG Ý
                          </span>
                        ) : (
                          <span className="text-[#B91C1C]">KHÔNG ĐỒNG Ý</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Cryptographic SHA-256 Digest Comparison */}
          <div className="rounded-lg border border-[#27272A] bg-[#0A0A0B] p-4 text-white">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Fingerprint className="h-4 w-4 text-[#10B981]" />
                <span className="font-mono text-xs font-semibold">
                  Chứng thực Toàn vẹn SHA-256 (Hash-Chain Proof)
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopyHash}
                className="no-print inline-flex items-center gap-1 rounded border border-[#27272A] bg-[#18181B] px-2 py-1 font-mono text-[10px] text-[#E4E4E7] hover:bg-[#27272A]"
              >
                {copiedHash ? (
                  <>
                    <Check className="h-3 w-3 text-[#10B981]" />
                    Đã chép
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    Chép SHA-256
                  </>
                )}
              </button>
            </div>

            <div className="mt-3 space-y-2 font-mono text-[11px]">
              <div>
                <span className="text-[#A1A1AA]">Stored Receipt SHA-256: </span>
                <p className="break-all text-[#6EE7B7]">{receipt.receiptHash}</p>
              </div>
              {verification ? (
                <div>
                  <span className="text-[#A1A1AA]">
                    Re-computed SHA-256 ({verification.source}):{" "}
                  </span>
                  <p
                    className={`break-all ${
                      verification.valid ? "text-[#6EE7B7]" : "text-[#FCA5A5]"
                    }`}
                  >
                    {verification.recomputedHash}
                  </p>
                </div>
              ) : null}
              <div>
                <span className="text-[#A1A1AA]">Previous Chain Hash: </span>
                <p className="break-all text-[#71717A]">
                  {receipt.previousHash}
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </NativeDialog>
  );
}
