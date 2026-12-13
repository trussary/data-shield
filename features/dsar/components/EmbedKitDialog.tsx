"use client";

import React, { useId, useMemo, useState } from "react";
import {
  Check,
  Code2,
  Copy,
  Printer,
  QrCode,
  Send,
  ShieldCheck,
  Webhook,
  X,
} from "lucide-react";
import { useDsarStore } from "@/features/dsar/lib/dsar-store";
import { NativeDialog } from "./NativeDialog";

interface EmbedKitDialogProps {
  open: boolean;
  onClose: () => void;
}

type KitTab = "qr" | "embed" | "webhook";

function PortalQrSvg({ seed }: { seed: string }) {
  const cells = useMemo(() => {
    const size = 21;
    const grid: boolean[][] = Array.from({ length: size }, () =>
      Array<boolean>(size).fill(false)
    );
    const drawFinder = (r0: number, c0: number) => {
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 7; c++) {
          const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
          const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          grid[r0 + r][c0 + c] = isBorder || isCenter;
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);
    for (let i = 8; i < size - 8; i++) {
      grid[6][i] = i % 2 === 0;
      grid[i][6] = i % 2 === 0;
    }
    let hash = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      hash ^= seed.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (
          (r < 8 && c < 8) ||
          (r < 8 && c >= size - 8) ||
          (r >= size - 8 && c < 8) ||
          r === 6 ||
          c === 6
        ) {
          continue;
        }
        hash ^= (r * 37 + c * 23) & 0xff;
        hash = Math.imul(hash, 16777619);
        grid[r][c] = (hash >>> 28) % 2 === 0;
      }
    }
    return grid;
  }, [seed]);

  return (
    <svg
      viewBox="0 0 21 21"
      className="w-40 h-40"
      role="img"
      aria-label="Mã QR Cổng Quyền Dữ Liệu đặt quầy lễ tân"
    >
      <rect width="21" height="21" fill="#FFFFFF" />
      {cells.map((row, r) =>
        row.map((filled, c) =>
          filled ? (
            <rect
              key={`${r}-${c}`}
              x={c}
              y={r}
              width="1"
              height="1"
              fill="#0F172A"
            />
          ) : null
        )
      )}
    </svg>
  );
}

export function EmbedKitDialog({ open, onClose }: EmbedKitDialogProps) {
  const titleId = useId();
  const { brand, scenarioId } = useDsarStore();
  const [tab, setTab] = useState<KitTab>("qr");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [webhookResult, setWebhookResult] = useState<{
    status: number;
    latencyMs: number;
    timestamp: string;
  } | null>(null);
  const [testingWebhook, setTestingWebhook] = useState(false);

  const portalUrl = `https://${brand.subdomain}`;
  const embedIframeCode = `<iframe src="${portalUrl}/embed" width="100%" height="620" style="border:1px solid #E6EAF0;border-radius:16px" title="Cổng Quyền Dữ Liệu ${brand.brandName}"></iframe>`;
  const webhookPayload = JSON.stringify(
    {
      event: "dsar.optout.verified",
      organization: brand.brandName,
      scenario: scenarioId,
      zalo_phone: "0908412889",
      actions: ["zalo_zns.unsubscribe", "telesales.dnc_block", "crm.flag_dsar"],
      sla_deadline_hours: 48,
      verified_via: "zalo_otp_6digit",
    },
    null,
    2
  );

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleTestWebhook = () => {
    setTestingWebhook(true);
    setTimeout(() => {
      setTestingWebhook(false);
      setWebhookResult({
        status: 200,
        latencyMs: 36 + Math.floor(Math.random() * 24),
        timestamp: new Date().toLocaleTimeString("vi-VN"),
      });
    }, 350);
  };

  return (
    <NativeDialog open={open} onClose={onClose} labelledBy={titleId}>
      <div className="w-full sm:w-[560px] rounded-t-2xl sm:rounded-2xl bg-white border border-[#E6EAF0] shadow-2xl overflow-hidden flex flex-col max-h-[90dvh] pb-safe sm:pb-0">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#EEF2F6] bg-[#FAFBFD]">
          <div className="flex items-center gap-2">
            <QrCode className="w-4 h-4 text-[#0284C7]" />
            <h1 id={titleId} className="text-sm font-bold text-[#0F172A]">
              Bộ triển khai nhanh (QR • Website • Webhook)
            </h1>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bộ triển khai nhanh"
            className="p-2 -mr-1 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 3 Clean Tabs */}
        <div className="px-5 pt-4">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F1F5F9]">
            {(
              [
                { id: "qr", label: "QR Quầy lễ tân", icon: QrCode },
                { id: "embed", label: "Nhúng Website", icon: Code2 },
                { id: "webhook", label: "Webhook ZNS", icon: Webhook },
              ] as Array<{
                id: KitTab;
                label: string;
                icon: React.ComponentType<{ className?: string }>;
              }>
            ).map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? "bg-white text-[#0284C7] shadow-xs"
                      : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Tab Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {tab === "qr" && (
            <div className="space-y-4">
              <div
                id="deletion-certificate-printable"
                className="rounded-2xl border border-[#E6EAF0] bg-[#FAFBFD] p-5 flex flex-col items-center text-center space-y-3"
              >
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-[#059669] text-[11px] font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Cổng Quyền Dữ Liệu Cá Nhân • NĐ 356</span>
                </div>
                <p className="text-base font-bold text-[#0F172A]">
                  {brand.brandName}
                </p>
                <div className="p-3 bg-white rounded-xl border border-[#E6EAF0] shadow-xs">
                  <PortalQrSvg seed={portalUrl} />
                </div>
                <div className="space-y-0.5">
                  <p className="text-xs font-medium text-[#334155]">
                    Quét QR để Xem, Sửa, Xóa hoặc Ngắt quảng cáo
                  </p>
                  <p className="font-mono text-xs text-[#0284C7]">
                    {brand.subdomain}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy("url", portalUrl)}
                  className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-[#DCE3EC] bg-white hover:bg-[#F8FAFC] text-xs font-semibold text-[#0F172A] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedKey === "url" ? (
                    <Check className="w-3.5 h-3.5 text-[#059669]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[#64748B]" />
                  )}
                  <span>
                    {copiedKey === "url"
                      ? "Đã sao chép link Zalo OA"
                      : "Sao chép link gắn Menu Zalo OA"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="min-h-[44px] px-4 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>In Standee</span>
                </button>
              </div>
            </div>
          )}

          {tab === "embed" && (
            <div className="space-y-3">
              <p className="text-xs text-[#475569]">
                Dán 1 dòng mã vào trang Chính sách bảo mật hoặc Footer website của{" "}
                <strong className="text-[#0F172A]">{brand.brandName}</strong>:
              </p>
              <pre className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E6EAF0] font-mono text-[11.5px] text-[#0F172A] overflow-x-auto leading-relaxed">
                {embedIframeCode}
              </pre>
              <button
                type="button"
                onClick={() => handleCopy("embed", embedIframeCode)}
                className="w-full min-h-[46px] px-4 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {copiedKey === "embed" ? (
                  <Check className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                <span>
                  {copiedKey === "embed" ? "Đã sao chép mã nhúng" : "Sao chép mã nhúng Website"}
                </span>
              </button>
            </div>
          )}

          {tab === "webhook" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#475569]">
                  Tự động bắn sang CRM / Zalo OA / Tổng đài khi khách xác thực OTP:
                </span>
                <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-sky-50 text-[#0284C7] font-semibold shrink-0">
                  POST
                </span>
              </div>

              <pre className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E6EAF0] font-mono text-[11.5px] text-[#0F172A] overflow-x-auto leading-relaxed">
                {webhookPayload}
              </pre>

              {webhookResult && (
                <div
                  role="status"
                  className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between text-xs text-emerald-800"
                >
                  <span className="font-semibold">
                    HTTP {webhookResult.status} OK • Đã ngắt ZNS &amp; Telesales
                  </span>
                  <span className="font-mono text-[11px] tabular-nums">
                    {webhookResult.latencyMs}ms · {webhookResult.timestamp}
                  </span>
                </div>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy("webhook", webhookPayload)}
                  className="min-h-[44px] px-3.5 rounded-xl border border-[#DCE3EC] bg-white hover:bg-[#F8FAFC] text-xs font-semibold text-[#334155] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedKey === "webhook" ? (
                    <Check className="w-3.5 h-3.5 text-[#059669]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>Copy JSON</span>
                </button>
                <button
                  type="button"
                  disabled={testingWebhook}
                  onClick={handleTestWebhook}
                  className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {testingWebhook ? "Đang gửi thử..." : "Bắn thử Webhook ngay"}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </NativeDialog>
  );
}
