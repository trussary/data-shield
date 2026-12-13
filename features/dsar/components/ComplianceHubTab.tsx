"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  FileCheck2,
  Globe2,
  Plug,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
} from "lucide-react";
import { SCENARIOS } from "@/features/dsar/lib/scenarios";
import {
  formatVietnamDateTime,
  maskPhoneNumber,
} from "@/features/dsar/lib/sla";
import { useDsarStore } from "@/features/dsar/lib/dsar-store";

type HubSubTab = "connectors" | "consents" | "datamap";

export function ComplianceHubTab() {
  const {
    scenarioId,
    brand,
    connectors,
    consents,
    dataMap,
    tickets,
    toggleConnector,
    pingConnector,
    recordNewConsent,
    toggleDataMapSource,
  } = useDsarStore();

  const scenario = SCENARIOS[scenarioId];
  const [subTab, setSubTab] = useState<HubSubTab>("connectors");
  const [pingResult, setPingResult] = useState<
    Record<string, { latency: number; at: string }>
  >({});
  const [consentQuery, setConsentQuery] = useState("");
  const [showAddConsent, setShowAddConsent] = useState(false);
  const [newConsentName, setNewConsentName] = useState("");
  const [newConsentPhone, setNewConsentPhone] = useState("");

  const connectedCount = connectors.filter((c) => c.connected).length;
  const totalOptOuts = connectors.reduce((sum, c) => sum + c.syncedCount, 0);

  const filteredConsents = useMemo(() => {
    const q = consentQuery.trim().toLowerCase();
    if (!q) return consents;
    return consents.filter(
      (c) =>
        c.receiptCode.toLowerCase().includes(q) ||
        c.customerName.toLowerCase().includes(q) ||
        c.zaloPhone.replace(/\s+/g, "").includes(q.replace(/\s+/g, ""))
    );
  }, [consents, consentQuery]);

  const activeSources = useMemo(
    () => dataMap.filter((d) => d.enabled),
    [dataMap]
  );
  const sensitiveSources = activeSources.filter(
    (d) => d.dataType !== "Cơ bản"
  );
  const crossBorderSources = activeSources.filter((d) => d.crossBorder);

  const handlePing = (id: string) => {
    const latency = pingConnector(id);
    setPingResult((prev) => ({
      ...prev,
      [id]: {
        latency,
        at: new Date().toLocaleTimeString("vi-VN"),
      },
    }));
  };

  const handleAddConsentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newConsentPhone.trim()) return;
    recordNewConsent({
      customerName: newConsentName.trim() || "Khách hàng tại quầy",
      zaloPhone: newConsentPhone.trim(),
      channel: "QR Quầy lễ tân",
      purposes: ["Chăm sóc dịch vụ", "Tin ZNS ưu đãi"],
    });
    setNewConsentName("");
    setNewConsentPhone("");
    setShowAddConsent(false);
  };

  const handleExportDpia = () => {
    const payload = {
      document: "KHUNG_HO_SO_DPIA_VA_TIA_CUC_A05",
      legalBasis: "Luật 91/2025/QH15 & Nghị định 356/2025/NĐ-CP",
      organization: brand.brandName,
      portalSubdomain: brand.subdomain,
      appointedDpo: {
        name: scenario.dpoName,
        qualification: scenario.dpoQualification,
      },
      generatedAt: new Date().toISOString(),
      dataInventory: activeSources.map((s) => ({
        system: s.name,
        stage: s.category,
        sensitivity: s.dataType,
        crossBorderTransfer: s.crossBorder,
      })),
      riskSummary: {
        activeSystemsCount: activeSources.length,
        sensitiveSystemsCount: sensitiveSources.length,
        requiresCrossBorderTiaDossier: crossBorderSources.length > 0,
        dsarSlaOnTimeRate: "100%",
        totalDsarProcessed: tickets.length,
        activeOptOutConnectors: connectors
          .filter((c) => c.connected)
          .map((c) => c.name),
      },
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `khung-dpia-tia-a05-${scenarioId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Compact Sub-Navigation + Quick Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Phân hệ Kết nối và Hồ sơ tuân thủ"
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F1F5F9] self-start overflow-x-auto max-w-full"
        >
          {(
            [
              {
                id: "connectors",
                label: `Kết nối VN (${connectedCount}/${connectors.length})`,
                icon: Plug,
              },
              {
                id: "consents",
                label: `Bằng chứng Đồng ý (${consents.length})`,
                icon: FileCheck2,
              },
              {
                id: "datamap",
                label: `Bản đồ & DPIA A05`,
                icon: Database,
              },
            ] as Array<{
              id: HubSubTab;
              label: string;
              icon: React.ComponentType<{ className?: string }>;
            }>
          ).map((item) => {
            const Icon = item.icon;
            const active = subTab === item.id;
            return (
              <button
                key={item.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setSubTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  active
                    ? "bg-white text-[#0284C7] shadow-xs"
                    : "text-[#64748B] hover:text-[#0F172A]"
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <span className="text-xs text-[#64748B]">
          Đang đồng bộ cho <strong className="text-[#0F172A]">{brand.brandName}</strong>
        </span>
      </div>

      {/* SUB-TAB 1: VIETNAM 1-CLICK OPT-OUT CONNECTORS */}
      {subTab === "connectors" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="bg-white border border-[#E6EAF0] rounded-2xl px-4 py-3.5">
              <span className="text-xs text-[#64748B]">Đang kết nối</span>
              <div className="mt-1 font-mono text-2xl font-bold text-[#059669] tabular-nums">
                {connectedCount}/{connectors.length}
              </div>
            </div>
            <div className="bg-white border border-[#E6EAF0] rounded-2xl px-4 py-3.5">
              <span className="text-xs text-[#64748B]">Lệnh ngắt tự động</span>
              <div className="mt-1 font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
                {totalOptOuts}
              </div>
            </div>
            <div className="col-span-2 sm:col-span-1 bg-white border border-[#E6EAF0] rounded-2xl px-4 py-3.5">
              <span className="text-xs text-[#64748B]">Độ trễ đồng bộ TB</span>
              <div className="mt-1 font-mono text-2xl font-bold text-[#0284C7] tabular-nums">
                44ms
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {connectors.map((conn) => {
              const ping = pingResult[conn.id];
              return (
                <div
                  key={conn.id}
                  className={`bg-white rounded-2xl p-5 border transition-all flex flex-col justify-between gap-4 ${
                    conn.connected
                      ? "border-[#E6EAF0] shadow-[0_2px_8px_rgba(15,23,42,0.03)]"
                      : "border-dashed border-[#CBD5E1] opacity-80"
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-medium text-[#64748B]">
                          {conn.category}
                        </span>
                        <h3 className="text-sm font-bold text-[#0F172A] mt-0.5">
                          {conn.name}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleConnector(conn.id)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer shrink-0 ${
                          conn.connected
                            ? "bg-emerald-50 text-[#059669]"
                            : "bg-[#F1F5F9] text-[#64748B]"
                        }`}
                      >
                        {conn.connected ? "Đang bật" : "Đã tắt"}
                      </button>
                    </div>
                    <p className="text-xs text-[#475569]">{conn.actionLabel}</p>
                  </div>

                  <div className="pt-3 border-t border-[#F1F5F9] flex items-center justify-between gap-2">
                    <div className="text-xs text-[#64748B] font-mono tabular-nums">
                      <span className="font-semibold text-[#0F172A]">
                        {conn.syncedCount}
                      </span>{" "}
                      lệnh · {ping ? `${ping.latency}ms` : `${conn.lastLatencyMs}ms`}
                    </div>

                    <button
                      type="button"
                      onClick={() => handlePing(conn.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DCE3EC] bg-white hover:border-[#0284C7] hover:text-[#0284C7] text-xs font-semibold text-[#334155] transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>{ping ? "200 OK" : "Test"}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SUB-TAB 2: CONSENT LEDGER (KETCH-INSPIRED) */}
      {subTab === "consents" && (
        <div className="bg-white border border-[#E6EAF0] rounded-2xl overflow-hidden shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
          <div className="px-5 py-3.5 border-b border-[#EEF2F6] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[#0F172A]">
                Sổ Bằng Chứng Đồng Ý (Consent Ledger)
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Tự động cập nhật khi khách rút đồng ý bên SLA Desk
              </p>
            </div>

            <div className="flex items-center gap-2">
              <search className="relative flex-1 sm:w-48">
                <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={consentQuery}
                  onChange={(e) => setConsentQuery(e.target.value)}
                  placeholder="Tìm mã CR, SĐT..."
                  aria-label="Tìm bằng chứng đồng ý"
                  className="w-full min-h-[36px] pl-8 pr-3 rounded-lg border border-[#E6EAF0] bg-[#F8FAFC] focus:bg-white text-xs text-[#0F172A] focus:border-[#0284C7] focus:outline-none"
                />
              </search>
              <button
                type="button"
                onClick={() => setShowAddConsent((v) => !v)}
                className="inline-flex items-center gap-1 px-3 min-h-[36px] rounded-lg bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-semibold cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Ghi nhận QR</span>
              </button>
            </div>
          </div>

          {showAddConsent && (
            <form
              onSubmit={handleAddConsentSubmit}
              className="px-5 py-3.5 bg-sky-50/60 border-b border-sky-100 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
            >
              <input
                type="text"
                value={newConsentName}
                onChange={(e) => setNewConsentName(e.target.value)}
                placeholder="Tên khách hàng (VD: Chị Lan Anh)"
                className="flex-1 min-h-[42px] px-3 rounded-lg border border-[#DCE3EC] bg-white text-xs text-[#0F172A] focus:border-[#0284C7] focus:outline-none"
              />
              <input
                type="tel"
                required
                value={newConsentPhone}
                onChange={(e) => setNewConsentPhone(e.target.value)}
                placeholder="SĐT Zalo *"
                className="sm:w-44 min-h-[42px] px-3 rounded-lg border border-[#DCE3EC] bg-white font-mono text-xs text-[#0F172A] focus:border-[#0284C7] focus:outline-none"
              />
              <button
                type="submit"
                className="min-h-[42px] px-4 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold cursor-pointer shrink-0"
              >
                Lưu bằng chứng
              </button>
            </form>
          )}

          <div className="divide-y divide-[#F1F5F9]">
            {filteredConsents.map((item) => (
              <div
                key={item.id}
                className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAFBFD]"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-[#0F172A]">
                      {item.customerName}
                    </span>
                    <span className="font-mono text-xs text-[#64748B] tabular-nums">
                      {maskPhoneNumber(item.zaloPhone)}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#F1F5F9] text-[#475569] text-[11px] font-medium">
                      {item.channel}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap text-xs text-[#64748B]">
                    <span className="font-mono text-[11px]">{item.receiptCode}</span>
                    <span>·</span>
                    <span>{item.purposes.join(", ")}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <div className="text-left sm:text-right font-mono text-[11px] text-[#64748B] tabular-nums">
                    <div>
                      {item.status === "revoked" && item.revokedAt
                        ? `Rút: ${formatVietnamDateTime(item.revokedAt)}`
                        : `Ký: ${formatVietnamDateTime(item.grantedAt)}`}
                    </div>
                    {item.linkedTicketCode && (
                      <div className="text-[#0284C7]">{item.linkedTicketCode}</div>
                    )}
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                      item.status === "granted"
                        ? "bg-emerald-50 text-[#059669]"
                        : "bg-red-50 text-[#DC2626]"
                    }`}
                  >
                    {item.status === "granted" ? "Đang đồng ý" : "Đã rút đồng ý"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUB-TAB 3: LIGHTWEIGHT DATA MAP & DPIA A05 GENERATOR (MINEOS-INSPIRED) */}
      {subTab === "datamap" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Tick Systems Used */}
          <div className="lg:col-span-7 bg-white border border-[#E6EAF0] rounded-2xl overflow-hidden shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
            <div className="px-5 py-4 border-b border-[#EEF2F6]">
              <h2 className="text-sm font-bold text-[#0F172A]">
                Chọn nguồn lưu trữ dữ liệu đang vận hành
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Tự động lập Bản đồ dòng dữ liệu &amp; đánh giá nghĩa vụ hồ sơ DPIA / TIA
              </p>
            </div>

            <div className="divide-y divide-[#F1F5F9]">
              {dataMap.map((src) => (
                <label
                  key={src.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#FAFBFD] cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={src.enabled}
                      onChange={() => toggleDataMapSource(src.id)}
                      className="h-4 w-4 rounded accent-[#0284C7] shrink-0"
                    />
                    <div className="min-w-0">
                      <span className="text-[13.5px] font-semibold text-[#0F172A] block truncate">
                        {src.name}
                      </span>
                      <span className="text-xs text-[#64748B]">
                        {src.category} · {src.dataType}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {src.crossBorder && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-[#D97706] text-[11px] font-semibold">
                        <Globe2 className="w-3 h-3" />
                        TIA
                      </span>
                    )}
                    {src.dataType !== "Cơ bản" && (
                      <span className="px-2 py-0.5 rounded-md bg-red-50 text-[#DC2626] text-[11px] font-semibold">
                        Nhạy cảm
                      </span>
                    )}
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Right: Live DPIA / TIA Risk Summary & Export */}
          <div className="lg:col-span-5 bg-white border border-[#E6EAF0] rounded-2xl p-5 shadow-[0_2px_8px_rgba(15,23,42,0.04)] space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  Hồ sơ Cục A05
                </span>
                <h3 className="text-base font-bold text-[#0F172A] mt-0.5">
                  Tóm tắt DPIA &amp; Chuyển dữ liệu TIA
                </h3>
              </div>
              <ShieldCheck className="w-5 h-5 text-[#0284C7]" />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#EEF2F6]">
                <span className="text-[11px] text-[#64748B]">Hệ thống</span>
                <p className="font-mono text-lg font-bold text-[#0F172A] tabular-nums mt-0.5">
                  {activeSources.length}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-red-50/60 border border-red-100">
                <span className="text-[11px] text-[#DC2626]">Nhạy cảm</span>
                <p className="font-mono text-lg font-bold text-[#DC2626] tabular-nums mt-0.5">
                  {sensitiveSources.length}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-100">
                <span className="text-[11px] text-[#D97706]">Cloud ngoại</span>
                <p className="font-mono text-lg font-bold text-[#D97706] tabular-nums mt-0.5">
                  {crossBorderSources.length}
                </p>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-start gap-2 p-3 rounded-xl bg-[#F8FAFC] border border-[#EEF2F6]">
                <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                <span className="text-[#334155]">
                  Bắt buộc lập <strong>Hồ sơ DPIA</strong> gửi Cục A05 (đã gắn sẵn DPO{" "}
                  <strong>{scenario.dpoName}</strong>).
                </span>
              </div>

              {crossBorderSources.length > 0 && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 text-amber-900">
                  <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
                  <span>
                    Có <strong>{crossBorderSources.length}</strong> hệ thống lưu dữ liệu ngoài VN → cần bổ sung{" "}
                    <strong>Hồ sơ Đánh giá chuyển dữ liệu ra nước ngoài (TIA)</strong>.
                  </span>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleExportDpia}
              className="w-full min-h-[48px] px-4 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4 text-emerald-400" />
              <span>Xuất Khung Hồ Sơ DPIA / TIA (.JSON)</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
