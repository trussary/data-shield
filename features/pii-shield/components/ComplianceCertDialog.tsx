"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ShieldCheck,
  X,
  Copy,
  Check,
  Download,
  Printer,
  Fingerprint,
  FileCheck2,
} from "lucide-react";
import {
  PII_ENTITY_META,
  type DetectedEntity,
  type PiiEntityType,
} from "@/features/pii-shield/lib/vn-pii-engine";

export interface ComplianceCertDialogProps {
  open: boolean;
  onClose: () => void;
  maskedContent: string;
  entities: DetectedEntity[];
  sourceLabel: string;
  targetLabel: string;
}

// Standard FIPS 180-4 SHA-256 fallback when SubtleCrypto is unavailable (e.g. non-HTTPS origin)
function sha256FallbackHex(input: string): string {
  const utf8 = new TextEncoder().encode(input);
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
    0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
    0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
    0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
    0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
    0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
    0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
    0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
    0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const bitLen = utf8.length * 8;
  const paddedLen = Math.ceil((utf8.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(utf8);
  padded[utf8.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((v) => v.toString(16).padStart(8, "0"))
    .join("");
}

async function computeSha256Hex(content: string): Promise<string> {
  try {
    if (typeof window !== "undefined" && window.crypto?.subtle) {
      const encoded = new TextEncoder().encode(content);
      const digest = await window.crypto.subtle.digest("SHA-256", encoded);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    }
  } catch {
    // Fall through to deterministic JS SHA-256
  }
  return sha256FallbackHex(content);
}

interface BreakdownRow {
  type: PiiEntityType;
  labelVi: string;
  legalBasis: string;
  classification: "SENSITIVE" | "BASIC";
  count: number;
}

export default function ComplianceCertDialog({
  open,
  onClose,
  maskedContent,
  entities,
  sourceLabel,
  targetLabel,
}: ComplianceCertDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();

  const [sha256, setSha256] = useState<string>("");
  const [issuedAtIso, setIssuedAtIso] = useState<string>("");
  const [issuedAtDisplay, setIssuedAtDisplay] = useState<string>("");
  const [copiedHash, setCopiedHash] = useState<boolean>(false);

  // Sync native <dialog> open/close state
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Close event + Safari light-dismiss fallback for closedby="any"
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = "";
      onClose();
    };
    dialog.addEventListener("close", handleClose);

    if (
      typeof HTMLDialogElement !== "undefined" &&
      !("closedBy" in HTMLDialogElement.prototype)
    ) {
      let pressedOutside = false;
      const isOutside = (e: PointerEvent) => {
        const r = dialog.getBoundingClientRect();
        return (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        );
      };
      const onDown = (e: PointerEvent) => {
        pressedOutside = isOutside(e);
      };
      const onUp = (e: PointerEvent) => {
        if (pressedOutside && isOutside(e)) {
          dialog.close();
        }
      };
      dialog.addEventListener("pointerdown", onDown);
      dialog.addEventListener("pointerup", onUp);
      return () => {
        dialog.removeEventListener("close", handleClose);
        dialog.removeEventListener("pointerdown", onDown);
        dialog.removeEventListener("pointerup", onUp);
      };
    }

    return () => {
      dialog.removeEventListener("close", handleClose);
    };
  }, [onClose]);

  // Compute SHA-256 fingerprint & client timestamp when opened
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const now = new Date();
    setIssuedAtIso(now.toISOString());
    setIssuedAtDisplay(
      now.toLocaleString("vi-VN", {
        hour12: false,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    );

    computeSha256Hex(maskedContent).then((hex) => {
      if (!cancelled) {
        setSha256(hex);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [open, maskedContent]);

  const breakdown = useMemo(() => {
    const countByType = new Map<PiiEntityType, number>();
    for (const ent of entities) {
      countByType.set(ent.type, (countByType.get(ent.type) ?? 0) + 1);
    }

    const rows: BreakdownRow[] = Array.from(countByType.entries())
      .map(([type, count]) => {
        const meta = PII_ENTITY_META[type];
        return {
          type,
          labelVi: meta.labelVi,
          legalBasis: meta.legalBasis,
          classification: meta.classification,
          count,
        };
      })
      .sort((a, b) => {
        if (a.classification !== b.classification) {
          return a.classification === "SENSITIVE" ? -1 : 1;
        }
        return b.count - a.count;
      });

    const sensitiveRows = rows.filter((r) => r.classification === "SENSITIVE");
    const basicRows = rows.filter((r) => r.classification === "BASIC");
    const sensitiveTotal = sensitiveRows.reduce((sum, r) => sum + r.count, 0);
    const basicTotal = basicRows.reduce((sum, r) => sum + r.count, 0);

    return {
      rows,
      sensitiveRows,
      basicRows,
      sensitiveTotal,
      basicTotal,
      totalMasked: sensitiveTotal + basicTotal,
    };
  }, [entities]);

  const certId = sha256 ? `ND356-${sha256.slice(0, 8).toUpperCase()}` : "ND356-PENDING";

  const handleCopyHash = async () => {
    if (!sha256) return;
    try {
      await navigator.clipboard.writeText(sha256);
      setCopiedHash(true);
      setTimeout(() => setCopiedHash(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadAuditJson = () => {
    // STRICT ZERO-PII: Never include raw PII values or original text in the audit certificate
    const payload = {
      certificateId: certId,
      standard: "Nghị định 356/2025/NĐ-CP & Luật 91/2025/QH15",
      complianceAssertion:
        "0 byte PII rời khỏi Việt Nam · Tuân thủ Điều 2 & Điều 10 NĐ 356/2025/NĐ-CP",
      issuedAt: issuedAtIso,
      source: sourceLabel,
      target: targetLabel,
      rawPiiBytesExported: 0,
      maskedPayloadBytes: new TextEncoder().encode(maskedContent).length,
      sha256Fingerprint: sha256,
      summary: {
        totalMaskedEntities: breakdown.totalMasked,
        sensitiveArticle2_4Count: breakdown.sensitiveTotal,
        basicArticle2_3Count: breakdown.basicTotal,
      },
      categories: {
        sensitive_dieu_2_4: breakdown.sensitiveRows.map((r) => ({
          type: r.type,
          labelVi: r.labelVi,
          legalBasis: r.legalBasis,
          count: r.count,
        })),
        basic_dieu_2_3: breakdown.basicRows.map((r) => ({
          type: r.type,
          labelVi: r.labelVi,
          legalBasis: r.legalBasis,
          count: r.count,
        })),
      },
      zeroPiiAttestation: true,
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nd356-audit-${certId.toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    if (typeof window !== "undefined") {
      window.print();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: "any" } as Record<string, string>)}
      className="print-cert-dialog w-full"
    >
      <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700">
              <FileCheck2 className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h1 id={titleId} className="truncate text-sm font-semibold text-[#0F172A]">
                Chứng nhận Tuân thủ NĐ 356/2025
              </h1>
              <p className="font-mono text-[10.5px] text-[#64748B]">
                Zero-PII Cross-Border Audit Receipt
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Đóng"
            className="no-print rounded-md p-1 text-[#64748B] hover:bg-[#E2E8F0]/60 hover:text-[#0F172A] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Printable Body */}
        <div className="custom-scroll max-h-[75dvh] space-y-4 overflow-y-auto p-5">
          {/* Compliance Assertion Banner */}
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-3">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-emerald-900">
                0 byte PII rời khỏi Việt Nam · Tuân thủ Điều 2 &amp; Điều 10 NĐ 356/2025/NĐ-CP
              </p>
              <p className="mt-0.5 font-mono text-[10.5px] text-emerald-700">
                Chứng thư chỉ ghi nhận mã băm SHA-256 &amp; thống kê số lượng — không lưu dữ liệu gốc.
              </p>
            </div>
          </div>

          {/* Metadata Grid */}
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
              <div className="font-mono text-[10px] text-[#64748B]">Mã chứng nhận</div>
              <div className="mt-0.5 font-mono font-bold text-[#0F172A] tabular-nums">
                {certId}
              </div>
            </div>
            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
              <div className="font-mono text-[10px] text-[#64748B]">Thời điểm xác thực</div>
              <div className="mt-0.5 font-mono font-medium text-[#0F172A] tabular-nums">
                {issuedAtDisplay || "—"}
              </div>
            </div>
            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
              <div className="font-mono text-[10px] text-[#64748B]">Nguồn dữ liệu</div>
              <div className="mt-0.5 truncate font-medium text-[#0F172A]" title={sourceLabel}>
                {sourceLabel}
              </div>
            </div>
            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
              <div className="font-mono text-[10px] text-[#64748B]">Đích xử lý</div>
              <div className="mt-0.5 truncate font-medium text-[#0F172A]" title={targetLabel}>
                {targetLabel}
              </div>
            </div>
          </div>

          {/* Category Breakdown Table (Counts Only — Zero Raw PII) */}
          <div className="overflow-hidden rounded-xl border border-[#E2E8F0]">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2">
              <span className="text-xs font-semibold text-[#0F172A]">
                Phân loại thực thể đã ẩn danh
              </span>
              <span className="font-mono text-[11px] font-semibold text-emerald-700 tabular-nums">
                Tổng: {breakdown.totalMasked} · 0B leak
              </span>
            </div>

            {breakdown.rows.length === 0 ? (
              <div className="px-3.5 py-4 text-center font-mono text-xs text-[#64748B]">
                Không phát hiện thực thể PII trong payload này (CLEAN_INPUT).
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#F1F5F9] bg-white font-mono text-[10px] text-[#64748B]">
                  <tr>
                    <th className="px-3.5 py-2 font-medium">Nhóm NĐ 356</th>
                    <th className="px-3.5 py-2 font-medium">Loại dữ liệu</th>
                    <th className="px-3.5 py-2 font-medium">Căn cứ</th>
                    <th className="px-3.5 py-2 text-right font-medium">Số lượng</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] bg-white">
                  {breakdown.rows.map((row) => {
                    const isSensitive = row.classification === "SENSITIVE";
                    return (
                      <tr key={row.type}>
                        <td className="px-3.5 py-2">
                          <span
                            className={`inline-flex items-center rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                              isSensitive
                                ? "bg-rose-50 text-rose-700"
                                : "bg-amber-50 text-amber-800"
                            }`}
                          >
                            {isSensitive ? "Nhạy cảm · Đ2.4" : "Cơ bản · Đ2.3"}
                          </span>
                        </td>
                        <td className="px-3.5 py-2 font-medium text-[#0F172A]">
                          {row.labelVi}
                        </td>
                        <td className="px-3.5 py-2 font-mono text-[10.5px] text-[#64748B]">
                          {row.legalBasis}
                        </td>
                        <td className="px-3.5 py-2 text-right font-mono font-semibold text-[#0F172A] tabular-nums">
                          {row.count}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* SHA-256 Payload Fingerprint */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-mono text-[10.5px] font-semibold text-[#334155]">
                <Fingerprint className="h-3.5 w-3.5 text-sky-600" />
                <span>SHA-256 Payload Fingerprint (Masked)</span>
              </div>
              <button
                type="button"
                onClick={handleCopyHash}
                className="no-print flex items-center gap-1 rounded border border-[#E2E8F0] bg-white px-2 py-0.5 font-mono text-[10px] text-[#475569] hover:text-[#0F172A] cursor-pointer"
              >
                {copiedHash ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-600" />
                    <span className="text-emerald-700">Đã copy</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
            <p className="break-all rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-2 font-mono text-[11px] leading-relaxed text-[#0F172A] select-all">
              {sha256 || "Đang tính mã băm SHA-256..."}
            </p>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="no-print flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3">
          <span className="font-mono text-[10.5px] text-[#64748B]">
            PII Shield Proxy · VN-Edge Audit
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadAuditJson}
              className="flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-emerald-600" />
              <span>Tải JSON Audit</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E293B] cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>In / Lưu PDF</span>
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
