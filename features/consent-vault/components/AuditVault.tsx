"use client";

import { useMemo, useState } from "react";
import {
  AlertOctagon,
  Check,
  Copy,
  Download,
  FileBadge2,
  FileSpreadsheet,
  Fingerprint,
  Globe,
  Link2,
  Loader2,
  Search,
  ShieldCheck,
  Smartphone,
  X,
} from "lucide-react";
import { verifyHashChain, verifyReceiptLocally } from "@/features/consent-vault/lib/crypto";
import { PRODUCT_SCENARIOS } from "@/features/consent-vault/lib/scenarios";
import type {
  ChainVerificationReport,
  ConsentAction,
  ConsentReceipt,
  PlatformMode,
  ScenarioId,
} from "@/features/consent-vault/lib/types";

interface AuditVaultProps {
  receipts: ConsentReceipt[];
  onOpenCertificate: (receipt: ConsentReceipt) => void;
}

const ACTION_BADGE: Record<
  ConsentAction,
  { label: string; className: string }
> = {
  OPT_IN_ALL: {
    label: "Đồng ý toàn bộ",
    className: "border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]",
  },
  OPT_IN_PARTIAL: {
    label: "Đồng ý một phần",
    className: "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]",
  },
  REJECT_ALL: {
    label: "Từ chối tất cả",
    className: "border-[#E4E4E7] bg-[#F4F4F5] text-[#52525B]",
  },
  REVOKED: {
    label: "Đã rút lại đồng ý",
    className: "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]",
  },
};

export function AuditVault({ receipts, onOpenCertificate }: AuditVaultProps) {
  const [query, setQuery] = useState("");
  const [platformFilter, setPlatformFilter] = useState<"all" | PlatformMode>(
    "all"
  );
  const [scenarioFilter, setScenarioFilter] = useState<"all" | ScenarioId>(
    "all"
  );
  const [statusFilter, setStatusFilter] = useState<"all" | ConsentAction>("all");
  const [verifiedMap, setVerifiedMap] = useState<
    Record<string, { status: "checking" | "valid" | "invalid"; source: string }>
  >({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isVerifyingChain, setIsVerifyingChain] = useState(false);
  const [chainReport, setChainReport] =
    useState<ChainVerificationReport | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return receipts.filter((r) => {
      if (platformFilter !== "all" && r.platform !== platformFilter)
        return false;
      if (scenarioFilter !== "all" && r.scenarioId !== scenarioFilter)
        return false;
      if (statusFilter !== "all" && r.action !== statusFilter) return false;
      if (!q) return true;
      return (
        r.subjectId.toLowerCase().includes(q) ||
        r.receiptHash.toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q) ||
        r.ipAddress.toLowerCase().includes(q) ||
        r.policyVersion.toLowerCase().includes(q) ||
        r.merchantName.toLowerCase().includes(q)
      );
    });
  }, [receipts, query, platformFilter, scenarioFilter, statusFilter]);

  const stats = useMemo(() => {
    const optInFull = receipts.filter((r) => r.action === "OPT_IN_ALL").length;
    const optInPartial = receipts.filter(
      (r) => r.action === "OPT_IN_PARTIAL"
    ).length;
    const revokedOrRejected = receipts.filter(
      (r) => r.action === "REVOKED" || r.action === "REJECT_ALL"
    ).length;
    const zaloCount = receipts.filter(
      (r) => r.platform === "zalo-mini-app"
    ).length;
    return { optInFull, optInPartial, revokedOrRejected, zaloCount };
  }, [receipts]);

  const handleVerifyRow = async (receipt: ConsentReceipt) => {
    setVerifiedMap((prev) => ({
      ...prev,
      [receipt.id]: { status: "checking", source: "Đang băm lại..." },
    }));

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
      if (res.ok) {
        const data = (await res.json()) as { valid: boolean };
        setVerifiedMap((prev) => ({
          ...prev,
          [receipt.id]: {
            status: data.valid ? "valid" : "invalid",
            source: "SHA-256 Verified (Server)",
          },
        }));
        return;
      }
    } catch {
      // Fallback to Web Crypto
    }

    const local = await verifyReceiptLocally(receipt);
    setVerifiedMap((prev) => ({
      ...prev,
      [receipt.id]: {
        status: local.valid ? "valid" : "invalid",
        source: "SHA-256 Verified (Web Crypto)",
      },
    }));
  };

  const handleCopyHash = async (receipt: ConsentReceipt) => {
    try {
      await navigator.clipboard.writeText(receipt.receiptHash);
      setCopiedId(receipt.id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleVerifyChain = async () => {
    setIsVerifyingChain(true);
    try {
      const report = await verifyHashChain(receipts);
      setChainReport(report);
    } finally {
      setIsVerifyingChain(false);
    }
  };

  const triggerDownload = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    const escapeCell = (val: string) => {
      const str = String(val ?? "");
      if (/[",\r\n]/.test(str)) {
        return `"${str.replaceAll('"', '""')}"`;
      }
      return str;
    };

    const headers = [
      "Receipt ID",
      "Timestamp (UTC+07:00)",
      "Action",
      "Subject ID",
      "Subject Type",
      "Platform",
      "Merchant",
      "Policy Version",
      "Granted Purposes",
      "Blocked Scripts",
      "IP Address",
      "Receipt SHA-256",
      "Previous Hash",
    ];

    const rows = filtered.map((r) => [
      r.id,
      r.timestampIso,
      r.action,
      r.subjectId,
      r.subjectType,
      r.platform,
      r.merchantName,
      r.policyVersion,
      r.purposes
        .filter((p) => p.granted)
        .map((p) => p.code)
        .join("; "),
      r.blockedScripts.join("; "),
      r.ipAddress,
      r.receiptHash,
      r.previousHash,
    ]);

    const csvBody = [
      headers.map(escapeCell).join(","),
      ...rows.map((row) => row.map(escapeCell).join(",")),
    ].join("\r\n");

    const stamp = new Date().toISOString().slice(0, 10).replaceAll("-", "");
    triggerDownload(
      `\uFEFF${csvBody}`,
      `consentvault-audit-ledger-${stamp}.csv`,
      "text/csv;charset=utf-8"
    );
  };

  const handleExportJson = () => {
    const stamp = new Date().toISOString().slice(0, 10).replaceAll("-", "");
    const payload = {
      exportedAtIso: new Date().toISOString(),
      regulation: "ND-356/2025/ND-CP",
      totalRecords: filtered.length,
      receipts: filtered,
    };
    triggerDownload(
      JSON.stringify(payload, null, 2),
      `consentvault-audit-ledger-${stamp}.json`,
      "application/json;charset=utf-8"
    );
  };

  return (
    <div className="space-y-5">
      {/* KPI Overview Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E4E4E7] bg-white p-4">
          <p className="text-[11px] font-medium text-[#71717A]">
            Tổng Biên Lai Trong Sổ Cái
          </p>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-bold text-[#0A0A0B] tabular-nums">
              {receipts.length}
            </span>
            <span className="rounded bg-[#ECFDF5] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#047857]">
              100% SHA-256
            </span>
          </div>
          <p className="mt-1 text-[11px] text-[#71717A]">
            {stats.zaloCount} từ Zalo Mini App ·{" "}
            {receipts.length - stats.zaloCount} từ Web
          </p>
        </div>

        <div className="rounded-xl border border-[#E4E4E7] bg-white p-4">
          <p className="text-[11px] font-medium text-[#71717A]">
            Đồng Ý Toàn Bộ (Full Opt-in)
          </p>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-bold text-[#047857] tabular-nums">
              {stats.optInFull}
            </span>
            <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
              {receipts.length
                ? Math.round((stats.optInFull / receipts.length) * 100)
                : 0}
              %
            </span>
          </div>
          <p className="mt-1 text-[11px] text-[#71717A]">
            Chủ thể tự tick chọn tất cả mục đích
          </p>
        </div>

        <div className="rounded-xl border border-[#E4E4E7] bg-white p-4">
          <p className="text-[11px] font-medium text-[#71717A]">
            Đồng Ý Một Phần (Granular)
          </p>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-bold text-[#B45309] tabular-nums">
              {stats.optInPartial}
            </span>
            <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
              {receipts.length
                ? Math.round((stats.optInPartial / receipts.length) * 100)
                : 0}
              %
            </span>
          </div>
          <p className="mt-1 text-[11px] text-[#71717A]">
            Chỉ cấp quyền thiết yếu, chặn Ads/GPS
          </p>
        </div>

        <div className="rounded-xl border border-[#E4E4E7] bg-white p-4">
          <p className="text-[11px] font-medium text-[#71717A]">
            Đã Rút Lại / Từ Chối
          </p>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-bold text-[#B91C1C] tabular-nums">
              {stats.revokedOrRejected}
            </span>
            <span className="rounded bg-[#FEF2F2] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#B91C1C]">
              AUTO-BLOCKED
            </span>
          </div>
          <p className="mt-1 text-[11px] text-[#71717A]">
            Tự động ngắt Pixel &amp; ZNS ngay lập tức
          </p>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="rounded-xl border border-[#E4E4E7] bg-white p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717A]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Tìm kiếm theo SĐT, Zalo ID, Email hoặc Receipt Hash"
              placeholder="Tra cứu nhanh theo SĐT / Zalo ID / Email / Receipt Hash SHA-256..."
              className="w-full rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] py-2 pl-9 pr-3 text-xs text-[#0A0A0B] placeholder:text-[#71717A] focus:border-[#0A0A0B] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Lọc theo nền tảng"
              value={platformFilter}
              onChange={(e) =>
                setPlatformFilter(e.target.value as "all" | PlatformMode)
              }
              className="rounded-lg border border-[#E4E4E7] bg-white px-2.5 py-2 text-xs font-medium text-[#0A0A0B] focus:border-[#0A0A0B] focus:outline-none"
            >
              <option value="all">Tất cả nền tảng</option>
              <option value="zalo-mini-app">Zalo Mini App</option>
              <option value="web-banner">Website / Checkout</option>
            </select>

            <select
              aria-label="Lọc theo kịch bản"
              value={scenarioFilter}
              onChange={(e) =>
                setScenarioFilter(e.target.value as "all" | ScenarioId)
              }
              className="rounded-lg border border-[#E4E4E7] bg-white px-2.5 py-2 text-xs font-medium text-[#0A0A0B] focus:border-[#0A0A0B] focus:outline-none"
            >
              <option value="all">Tất cả kịch bản</option>
              <option value="zalo-fnb">
                {PRODUCT_SCENARIOS["zalo-fnb"].shortLabel}
              </option>
              <option value="fintech-saas">
                {PRODUCT_SCENARIOS["fintech-saas"].shortLabel}
              </option>
              <option value="ecommerce-store">
                {PRODUCT_SCENARIOS["ecommerce-store"].shortLabel}
              </option>
            </select>

            <select
              aria-label="Lọc theo trạng thái đồng ý"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as "all" | ConsentAction)
              }
              className="rounded-lg border border-[#E4E4E7] bg-white px-2.5 py-2 text-xs font-medium text-[#0A0A0B] focus:border-[#0A0A0B] focus:outline-none"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="OPT_IN_ALL">Đồng ý toàn bộ</option>
              <option value="OPT_IN_PARTIAL">Đồng ý một phần</option>
              <option value="REJECT_ALL">Từ chối tất cả</option>
              <option value="REVOKED">Đã rút lại</option>
            </select>
          </div>
        </div>

        {/* Cryptographic Chain Verification & Export Action Strip */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F4F4F5] pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isVerifyingChain || receipts.length === 0}
              onClick={handleVerifyChain}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0A0A0B] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#27272A] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isVerifyingChain ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Đang kiểm chứng toàn chuỗi...
                </>
              ) : (
                <>
                  <Link2 className="h-3.5 w-3.5" />
                  Kiểm chứng toàn chuỗi (Verify Chain)
                </>
              )}
            </button>
            <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
              Đang hiển thị {filtered.length} / {receipts.length} biên lai
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={filtered.length === 0}
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0A0A0B] transition-colors hover:bg-[#F4F4F5] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Export CSV (UTF-8)
            </button>
            <button
              type="button"
              disabled={filtered.length === 0}
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0A0A0B] transition-colors hover:bg-[#F4F4F5] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export JSON
            </button>
          </div>
        </div>

        {/* Inline Hash Chain Verification Result Banner */}
        {chainReport ? (
          <div
            className={`mt-3 flex flex-wrap items-start justify-between gap-3 rounded-lg border p-3.5 text-xs ${
              chainReport.valid
                ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]"
                : "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
            }`}
          >
            <div className="flex items-start gap-2.5">
              {chainReport.valid ? (
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#047857]" />
              ) : (
                <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-[#B91C1C]" />
              )}
              <div>
                <p className="font-mono text-xs font-bold tabular-nums">
                  {chainReport.valid
                    ? `HASH CHAIN INTACT · ${chainReport.totalChecked}/${chainReport.totalChecked} BLOCKS VERIFIED`
                    : `HASH CHAIN COMPROMISED · ${chainReport.invalidHashes.length} INVALID HASH / ${chainReport.brokenLinks.length} BROKEN LINK`}
                </p>
                <p className="mt-0.5 text-[11px]">
                  {chainReport.valid
                    ? `Toàn bộ mã băm SHA-256, mã băm nguyên văn điều khoản và liên kết previousHash từ khối mới nhất về Genesis (0000…) đều trùng khớp tuyệt đối lúc ${chainReport.verifiedAtIso}.`
                    : `Khối lỗi băm: ${chainReport.invalidHashes.join(", ") || "Không"} · Liên kết đứt gãy: ${chainReport.brokenLinks.join(", ") || "Không"}`}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setChainReport(null)}
              aria-label="Đóng thông báo kiểm chứng chuỗi"
              className="rounded p-1 hover:bg-black/5"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}

        {/* Semantic Responsive Table per Modern Web Guidance */}
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="audit-vault-table-caption"
          className="vault-table-wrapper mt-4 rounded-lg border border-[#E4E4E7]"
        >
          <table className="vault-table text-left">
            <caption
              id="audit-vault-table-caption"
              className="sr-only"
            >
              Sổ cái bằng chứng đồng ý mật mã SHA-256 theo Điều 6 Nghị định
              356/2025/NĐ-CP
            </caption>
            <thead>
              <tr className="border-b border-[#E4E4E7] bg-[#FAFAFA] text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                <th scope="col" className="border-b border-[#E4E4E7] px-3.5 py-3">
                  (1) Định danh Chủ thể &amp; Kênh
                </th>
                <th scope="col" className="border-b border-[#E4E4E7] px-3.5 py-3">
                  (2) Timestamp Mili-giây &amp; IP
                </th>
                <th scope="col" className="border-b border-[#E4E4E7] px-3.5 py-3">
                  (3) Điều khoản &amp; Mục đích đã tick
                </th>
                <th scope="col" className="border-b border-[#E4E4E7] px-3.5 py-3">
                  Mã băm SHA-256 &amp; Kiểm chứng
                </th>
                <th
                  scope="col"
                  className="border-b border-[#E4E4E7] px-3.5 py-3 text-right"
                >
                  Đối chứng A05
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E7] bg-white text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-10 text-center text-xs text-[#71717A]"
                  >
                    Không tìm thấy biên lai nào khớp bộ lọc. Hãy thử xóa từ khóa
                    hoặc tạo biên lai mới từ Live Studio.
                  </td>
                </tr>
              ) : (
                filtered.map((receipt) => {
                  const badge = ACTION_BADGE[receipt.action];
                  const rowVerification = verifiedMap[receipt.id];
                  return (
                    <tr
                      key={receipt.id}
                      className={`align-top transition-colors hover:bg-[#FAFAFA] ${
                        receipt.isNew ? "animate-receipt-flash" : ""
                      }`}
                    >
                      {/* Pillar 1: Who */}
                      <th
                        scope="row"
                        className="px-3.5 py-3.5 text-left font-normal"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[11px] font-bold text-[#0A0A0B]">
                            {receipt.id}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        </div>
                        <p className="mt-1 font-mono text-xs font-medium text-[#0A0A0B]">
                          {receipt.subjectId}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[#71717A]">
                          <span className="inline-flex items-center gap-1 rounded bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-[10px] text-[#3F3F46]">
                            {receipt.platform === "zalo-mini-app" ? (
                              <Smartphone className="h-3 w-3" />
                            ) : (
                              <Globe className="h-3 w-3" />
                            )}
                            {receipt.platform === "zalo-mini-app"
                              ? "Zalo Mini App"
                              : "Web Gate"}
                          </span>
                          <span className="truncate max-w-[190px]">
                            {receipt.merchantName}
                          </span>
                        </div>
                      </th>

                      {/* Pillar 2: When & IP */}
                      <td
                        data-label="(2) Timestamp & IP"
                        className="px-3.5 py-3.5"
                      >
                        <p className="font-mono text-[11px] font-semibold text-[#0A0A0B] tabular-nums">
                          {receipt.timestampDisplay}
                        </p>
                        <p className="mt-0.5 font-mono text-[10px] text-[#71717A] tabular-nums">
                          UTC+07:00 · IP {receipt.ipAddress}
                        </p>
                        <p className="mt-1 max-w-[190px] truncate font-mono text-[10px] text-[#71717A]">
                          {receipt.userAgent}
                        </p>
                      </td>

                      {/* Pillar 3: Policy Version & Purposes */}
                      <td
                        data-label="(3) Điều khoản & Mục đích"
                        className="px-3.5 py-3.5"
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="rounded border border-[#E4E4E7] bg-[#FAFAFA] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#0A0A0B]">
                            {receipt.policyVersion}
                          </span>
                          <span className="font-mono text-[10px] text-[#71717A]">
                            doc:{receipt.policyTextHash.slice(0, 8)}
                          </span>
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {receipt.purposes.map((p) => (
                            <span
                              key={p.id}
                              title={p.title}
                              className={`inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10px] ${
                                p.granted
                                  ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]"
                                  : "border-[#E4E4E7] bg-[#FAFAFA] text-[#71717A] line-through"
                              }`}
                            >
                              {p.code}
                            </span>
                          ))}
                        </div>
                      </td>

                      {/* Cryptographic Hash + Inline Verifier */}
                      <td
                        data-label="Mã băm SHA-256"
                        className="px-3.5 py-3.5"
                      >
                        <div className="flex items-center gap-1">
                          <code className="rounded bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-[11px] text-[#0A0A0B]">
                            {receipt.receiptHash.slice(0, 12)}…
                            {receipt.receiptHash.slice(-6)}
                          </code>
                          <button
                            type="button"
                            onClick={() => handleCopyHash(receipt)}
                            aria-label={`Sao chép mã băm ${receipt.id}`}
                            className="inline-flex h-6 w-6 items-center justify-center rounded border border-[#E4E4E7] bg-white text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#0A0A0B]"
                          >
                            {copiedId === receipt.id ? (
                              <Check className="h-3 w-3 text-[#10B981]" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                          </button>
                        </div>

                        <div className="mt-1.5">
                          {rowVerification ? (
                            <span
                              className={`inline-flex items-center gap-1 font-mono text-[10px] font-semibold ${
                                rowVerification.status === "valid"
                                  ? "text-[#047857]"
                                  : rowVerification.status === "checking"
                                    ? "text-[#71717A]"
                                    : "text-[#B91C1C]"
                              }`}
                            >
                              <ShieldCheck className="h-3 w-3" />
                              {rowVerification.source}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleVerifyRow(receipt)}
                              className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[#3F3F46] underline decoration-[#D4D4D8] underline-offset-2 hover:text-[#0A0A0B] hover:decoration-[#0A0A0B]"
                            >
                              <Fingerprint className="h-3 w-3" />
                              Kiểm chứng Hash
                            </button>
                          )}
                        </div>
                      </td>

                      {/* 1-Click Export A05 */}
                      <td
                        data-label="Xuất Biên bản A05"
                        className="px-3.5 py-3.5 text-right"
                      >
                        <button
                          type="button"
                          onClick={() => onOpenCertificate(receipt)}
                          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#0A0A0B] px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#27272A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0B]"
                        >
                          <FileBadge2 className="h-3.5 w-3.5" />
                          Biên bản A05
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
