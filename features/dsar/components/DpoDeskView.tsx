"use client";

import React, { useMemo, useState } from "react";
import {
  ChevronRight,
  Download,
  FileCheck2,
  QrCode,
  RotateCcw,
  Search,
} from "lucide-react";
import { SCENARIOS } from "@/features/dsar/lib/scenarios";
import { getTicketSlaState, maskPhoneNumber } from "@/features/dsar/lib/sla";
import { useDsarStore } from "@/features/dsar/lib/dsar-store";
import { getRequestTypeMeta, type DsarTicket } from "@/features/dsar/lib/types";

interface DpoDeskViewProps {
  onSelectTicket: (ticket: DsarTicket) => void;
  onInspectCertificate: (ticket: DsarTicket) => void;
  onGoToDpoTab: () => void;
  onOpenA05Audit?: () => void;
  onOpenEmbedKit?: () => void;
}

type FilterTab = "all" | "pending" | "urgent" | "completed";

export function DpoDeskView({
  onSelectTicket,
  onInspectCertificate,
  onGoToDpoTab,
  onOpenA05Audit,
  onOpenEmbedKit,
}: DpoDeskViewProps) {
  const {
    scenarioId,
    tickets,
    nowMs,
    dpoPlanActive,
    resetCurrentScenario,
  } = useDsarStore();

  const scenario = SCENARIOS[scenarioId];
  const [filterTab, setFilterTab] = useState<FilterTab>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const enriched = useMemo(() => {
    return tickets.map((ticket) => ({
      ticket,
      sla: getTicketSlaState(ticket, nowMs),
    }));
  }, [tickets, nowMs]);

  const metrics = useMemo(() => {
    const total = enriched.length;
    const breached = enriched.filter(
      (e) => e.ticket.status !== "completed" && e.sla.isBreached
    ).length;
    const onTimeRate =
      total === 0 ? 100 : Math.round(((total - breached) / total) * 100);
    const urgentUnderSix = enriched.filter(
      (e) => e.ticket.status !== "completed" && e.sla.isUnderSixHours
    ).length;
    const autoStoppedCount = enriched.filter(
      (e) => e.ticket.autoStoppedMarketing
    ).length;

    return {
      total,
      onTimeRate,
      urgentUnderSix,
      autoStoppedCount,
    };
  }, [enriched]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enriched
      .filter(({ ticket, sla }) => {
        if (filterTab === "pending" && ticket.status === "completed") return false;
        if (
          filterTab === "urgent" &&
          (ticket.status === "completed" || !sla.isUnderSixHours)
        ) {
          return false;
        }
        if (filterTab === "completed" && ticket.status !== "completed") return false;

        if (!q) return true;
        return (
          ticket.code.toLowerCase().includes(q) ||
          ticket.customerName.toLowerCase().includes(q) ||
          ticket.zaloPhone.replace(/\s+/g, "").includes(q.replace(/\s+/g, "")) ||
          ticket.note.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.ticket.isLiveArrival && !b.ticket.isLiveArrival) return -1;
        if (!a.ticket.isLiveArrival && b.ticket.isLiveArrival) return 1;
        if (a.ticket.status === "completed" && b.ticket.status !== "completed") {
          return 1;
        }
        if (a.ticket.status !== "completed" && b.ticket.status === "completed") {
          return -1;
        }
        return a.sla.remainingMs - b.sla.remainingMs;
      });
  }, [enriched, filterTab, searchQuery]);

  return (
    <section
      aria-label="Bàn Điều Hành DPO và Đếm Ngược SLA 48 Giờ"
      className="flex flex-col space-y-4"
    >
      {/* 4 Airy Minimal KPI Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white border border-[#E6EAF0] rounded-2xl px-4 py-3.5 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
          <span className="text-xs font-medium text-[#64748B]">Đúng hạn 48h</span>
          <div className="mt-1.5 font-mono text-2xl font-bold text-[#059669] tabular-nums">
            {metrics.onTimeRate}%
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            setFilterTab((prev) => (prev === "urgent" ? "all" : "urgent"))
          }
          className={`text-left bg-white border rounded-2xl px-4 py-3.5 shadow-[0_1px_3px_rgba(15,23,42,0.03)] transition-all cursor-pointer ${
            filterTab === "urgent"
              ? "border-[#D97706] bg-amber-50/40"
              : "border-[#E6EAF0] hover:border-[#CBD5E1]"
          }`}
        >
          <span className="text-xs font-medium text-[#64748B]">Gấp (&lt;6h)</span>
          <div
            className={`mt-1.5 font-mono text-2xl font-bold tabular-nums ${
              metrics.urgentUnderSix > 0 ? "text-[#DC2626]" : "text-[#0F172A]"
            }`}
          >
            {metrics.urgentUnderSix}
          </div>
        </button>

        <div className="bg-white border border-[#E6EAF0] rounded-2xl px-4 py-3.5 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
          <span className="text-xs font-medium text-[#64748B]">Đã ngắt ZNS</span>
          <div className="mt-1.5 font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
            {metrics.autoStoppedCount}
          </div>
        </div>

        <button
          type="button"
          onClick={onGoToDpoTab}
          className="text-left bg-white border border-[#E6EAF0] hover:border-[#0284C7] rounded-2xl px-4 py-3.5 shadow-[0_1px_3px_rgba(15,23,42,0.03)] transition-all cursor-pointer"
        >
          <span className="text-xs font-medium text-[#64748B]">DPO đứng tên</span>
          <div className="mt-1.5 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#059669] shrink-0" />
            <span className="text-[13px] font-semibold text-[#0F172A] truncate">
              {dpoPlanActive === "dpo_outsourced"
                ? scenario.dpoName
                : "Chưa bổ nhiệm"}
            </span>
          </div>
        </button>
      </div>

      {/* Main Queue Surface */}
      <div className="bg-white border border-[#E6EAF0] rounded-2xl overflow-hidden shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
        {/* Single Clean Toolbar */}
        <div className="px-4 sm:px-5 py-3 border-b border-[#EEF2F6] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Lọc danh sách yêu cầu"
            className="inline-flex items-center gap-0.5 bg-[#F1F5F9] p-0.5 rounded-lg self-start overflow-x-auto max-w-full"
          >
            {(
              [
                { id: "all", label: `Tất cả (${enriched.length})` },
                {
                  id: "pending",
                  label: `Chờ (${
                    enriched.filter((e) => e.ticket.status !== "completed").length
                  })`,
                },
                { id: "urgent", label: `Gấp (${metrics.urgentUnderSix})` },
                {
                  id: "completed",
                  label: `Xong (${
                    enriched.filter((e) => e.ticket.status === "completed").length
                  })`,
                },
              ] as Array<{ id: FilterTab; label: string }>
            ).map((tab) => {
              const active = filterTab === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setFilterTab(tab.id)}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                    active
                      ? "bg-white text-[#0F172A] font-semibold shadow-xs"
                      : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <search className="relative flex-1 sm:w-44">
              <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm tên, SĐT..."
                aria-label="Tìm kiếm yêu cầu"
                className="w-full min-h-[36px] pl-8 pr-3 rounded-lg border border-[#E6EAF0] bg-[#F8FAFC] focus:bg-white text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0284C7] focus:outline-none transition-colors"
              />
            </search>
            {onOpenEmbedKit && (
              <button
                type="button"
                onClick={onOpenEmbedKit}
                title="QR Quầy lễ tân, Mã nhúng & Webhook"
                className="inline-flex items-center gap-1.5 px-2.5 min-h-[36px] rounded-lg border border-[#E6EAF0] bg-white text-[#475569] hover:text-[#0284C7] hover:border-[#0284C7]/40 text-xs font-medium transition-colors cursor-pointer shrink-0"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">QR / Nhúng</span>
              </button>
            )}
            {onOpenA05Audit && (
              <button
                type="button"
                onClick={onOpenA05Audit}
                title="Xuất Sổ Nhật Ký Cục A05 (Excel/JSON) & Kiểm thử SLA"
                className="inline-flex items-center gap-1.5 px-2.5 min-h-[36px] rounded-lg border border-[#E6EAF0] bg-white text-[#475569] hover:text-[#059669] hover:border-emerald-300 text-xs font-medium transition-colors cursor-pointer shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">Xuất A05</span>
              </button>
            )}
            <button
              type="button"
              onClick={resetCurrentScenario}
              aria-label="Nạp lại dữ liệu mẫu"
              title="Nạp lại dữ liệu mẫu"
              className="p-2 rounded-lg border border-[#E6EAF0] bg-white text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FAFC] transition-colors cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Clean 2-Line Scannable Ticket Rows */}
        <div className="divide-y divide-[#F1F5F9]">
          {filteredRows.length === 0 ? (
            <div className="py-12 px-4 text-center">
              <p className="text-sm font-medium text-[#334155]">
                Không có yêu cầu nào khớp bộ lọc.
              </p>
              <p className="text-xs text-[#94A3B8] mt-1">
                Thử gửi yêu cầu ở Cổng Khách Hàng bên trái để xem đồng bộ tức thì.
              </p>
            </div>
          ) : (
            filteredRows.map(({ ticket, sla }) => {
              const checkedCount = ticket.checklist.filter((c) => c.checked).length;
              const totalCount = ticket.checklist.length;
              const reqMeta = getRequestTypeMeta(ticket.requestType);

              const slaPillClass =
                sla.severity === "completed"
                  ? "bg-emerald-50 text-[#059669]"
                  : sla.severity === "critical"
                  ? "bg-red-50 text-[#DC2626]"
                  : sla.severity === "urgent"
                  ? "bg-amber-50 text-[#D97706]"
                  : "bg-emerald-50 text-[#059669]";

              const dotColor =
                sla.severity === "completed"
                  ? "bg-[#059669]"
                  : sla.severity === "critical"
                  ? "bg-[#DC2626]"
                  : sla.severity === "urgent"
                  ? "bg-[#D97706]"
                  : "bg-[#059669]";

              return (
                <div
                  key={ticket.id}
                  className={`flex items-center justify-between gap-3 sm:gap-4 px-4 sm:px-5 py-4 hover:bg-[#FAFBFD] transition-colors ${
                    ticket.isLiveArrival ? "animate-ticket-arrival" : "bg-white"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectTicket(ticket)}
                    className="flex-1 min-w-0 text-left flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 cursor-pointer"
                  >
                    {/* Live Ticking SLA Pill */}
                    <div className="flex items-center justify-between sm:justify-start sm:w-[108px] shrink-0">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-mono text-xs font-semibold tabular-nums ${slaPillClass}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
                        {ticket.status === "completed"
                          ? "Hoàn tất"
                          : sla.formattedTimer}
                      </span>
                      <span className="sm:hidden font-mono text-[11px] text-[#94A3B8] tabular-nums">
                        {checkedCount}/{totalCount}
                      </span>
                    </div>

                    {/* 2-Line Scannable Summary */}
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[14px] font-semibold text-[#0F172A] truncate">
                          {ticket.customerName}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-[#F1F5F9] text-[#475569] text-[11px] font-medium">
                          {reqMeta.shortTitle}
                        </span>
                        {ticket.isLiveArrival && (
                          <span className="px-2 py-0.5 rounded-md bg-sky-100 text-[#0284C7] text-[11px] font-semibold">
                            Mới
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 text-xs text-[#64748B] truncate">
                        <span className="font-mono tabular-nums text-[11.5px]">
                          {ticket.code}
                        </span>
                        <span>·</span>
                        <span className="font-mono tabular-nums text-[11.5px]">
                          {maskPhoneNumber(ticket.zaloPhone)}
                        </span>
                        {ticket.sensitiveTag && (
                          <>
                            <span>·</span>
                            <span className="text-[#B45309] font-medium truncate">
                              {ticket.sensitiveTag}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </button>

                  {/* Right: Compact Progress + Light Refined Action */}
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="hidden sm:inline-block font-mono text-xs text-[#64748B] tabular-nums">
                      {checkedCount}/{totalCount}
                    </span>

                    {ticket.status === "completed" && ticket.certificate ? (
                      <button
                        type="button"
                        onClick={() => onInspectCertificate(ticket)}
                        className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/70 text-[#059669] text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <FileCheck2 className="w-3.5 h-3.5" />
                        <span>Biên bản</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onSelectTicket(ticket)}
                        className="inline-flex items-center gap-1 px-3 min-h-[36px] rounded-lg border border-[#DCE3EC] bg-white hover:border-[#0284C7] hover:bg-sky-50/60 hover:text-[#0284C7] text-[#0F172A] text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <span>Xử lý</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Minimal SLA Legend Footer */}
        <div className="px-5 py-3 bg-[#FAFBFD] border-t border-[#EEF2F6] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
          <div className="flex items-center gap-3.5">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#059669]" />
              &gt;24h
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#D97706]" />
              &lt;12h
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#DC2626]" />
              &lt;2h
            </span>
          </div>
          <span>Bấm vào dòng để mở Checklist 4 hệ thống &amp; Ký Biên Bản</span>
        </div>
      </div>
    </section>
  );
}
