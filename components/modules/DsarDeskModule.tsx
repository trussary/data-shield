"use client";

import React, { useState } from "react";
import { DossierState } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ModuleWorkspaceShell } from "@/components/modules/ModuleWorkspaceShell";
import { DsarWorkspace } from "@/features/dsar/components/DsarWorkspace";
import {
  CheckCircle2,
  Clock,
  FileCheck2,
  Inbox,
  Plus,
  Send,
  Timer,
  Trash2,
} from "lucide-react";

export type DsarRequestType = "delete" | "access" | "rectify" | "withdraw";

export interface DsarTicket {
  id: string;
  requesterName: string;
  requesterEmail: string;
  type: DsarRequestType;
  createdAt: string;
  hoursRemaining: number;
  status: "open" | "in_progress" | "completed";
  note: string;
}

const REQUEST_TYPE_LABELS: Record<DsarRequestType, string> = {
  delete: "Yêu cầu xóa dữ liệu",
  access: "Yêu cầu truy cập / cung cấp bản sao",
  rectify: "Yêu cầu chỉnh sửa dữ liệu",
  withdraw: "Rút lại sự đồng ý xử lý",
};

const STATUS_LABELS: Record<DsarTicket["status"], string> = {
  open: "Mới tiếp nhận",
  in_progress: "Đang xử lý",
  completed: "Đã hoàn tất",
};

interface DsarDeskModuleProps {
  state: DossierState;
  tickets: DsarTicket[];
  onCreateTicket: (ticket: DsarTicket) => void;
  onUpdateTicketStatus: (id: string, status: DsarTicket["status"]) => void;
  onNotify?: (msg: string) => void;
  statusBadges?: React.ReactNode;
}

export function DsarDeskModule({
  state,
  tickets,
  onCreateTicket,
  onUpdateTicketStatus,
  onNotify,
  statusBadges,
}: DsarDeskModuleProps) {
  const [view, setView] = useState<"desk" | "portal">("desk");
  const [tab, setTab] = useState<"overview" | "workspace" | "hub" | "dpo">("overview");
  const [reqName, setReqName] = useState("");
  const [reqEmail, setReqEmail] = useState("");
  const [reqType, setReqType] = useState<DsarRequestType>("delete");
  const [reqNote, setReqNote] = useState("");

  const openTickets = tickets.filter((t) => t.status !== "completed");
  const openCount = openTickets.length;
  const dueSoonCount = openTickets.filter((t) => t.hoursRemaining <= 12).length;
  const completedCount = tickets.length - openCount;

  const handleSubmitRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqName.trim() || !reqEmail.trim()) return;
    const ticket: DsarTicket = {
      id: `DSAR-${new Date().getFullYear()}-${String(tickets.length + 101)}`,
      requesterName: reqName.trim(),
      requesterEmail: reqEmail.trim(),
      type: reqType,
      createdAt: "Vừa tiếp nhận",
      hoursRemaining: 48,
      status: "open",
      note: reqNote.trim() || "Gửi qua Cổng Quyền Dữ liệu trực tuyến.",
    };
    onCreateTicket(ticket);
    setReqName("");
    setReqEmail("");
    setReqNote("");
    setView("desk");
    onNotify?.(`Đã tạo yêu cầu ${ticket.id} (SLA 48 giờ làm việc)`);
  };

  const escapeHtml = (value: string) =>
    String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const handlePrintCertificate = (ticket: DsarTicket) => {
    const win = window.open("", "_blank", "width=760,height=900");
    if (!win) {
      onNotify?.("Vui lòng cho phép popup để mở Giấy xác nhận.");
      return;
    }
    const dpoName =
      state.dpo.mode === "sme_exempt"
        ? state.company.legalRepName
        : state.dpo.fullName || state.company.legalRepName;
    const dpoEmail =
      state.dpo.mode === "sme_exempt"
        ? state.company.contactEmail
        : state.dpo.email || state.company.contactEmail;
    win.document.write(`<!doctype html><html lang="vi"><head><meta charset="utf-8"/><title>Xác nhận ${escapeHtml(ticket.id)}</title>
      <style>body{font-family:"Times New Roman",serif;padding:40px;line-height:1.6;color:#0f172a;}h1{text-align:center;font-size:18pt;text-transform:uppercase;}</style>
      </head><body>
      <p style="text-align:center;font-weight:700;">${escapeHtml(state.company.companyName)} (MST: ${escapeHtml(state.company.taxCode)})</p>
      <h1>BIÊN BẢN XÁC NHẬN HOÀN TẤT YÊU CẦU QUYỀN DỮ LIỆU</h1>
      <p><strong>Mã hồ sơ:</strong> ${escapeHtml(ticket.id)}</p>
      <p><strong>Chủ thể dữ liệu:</strong> ${escapeHtml(ticket.requesterName)} (${escapeHtml(ticket.requesterEmail)})</p>
      <p><strong>Nội dung yêu cầu:</strong> ${escapeHtml(REQUEST_TYPE_LABELS[ticket.type])}</p>
      <p><strong>Trạng thái:</strong> Đã hoàn tất đúng thời hạn 48 giờ làm việc theo Luật 91/2025/QH15.</p>
      <p><strong>Đầu mối DPO xác nhận:</strong> ${escapeHtml(dpoName)} (${escapeHtml(dpoEmail)})</p>
      <script>window.print()</script></body></html>`);
    win.document.close();
  };

  return (
    <ModuleWorkspaceShell
      moduleId="dsar"
      statusBadges={statusBadges}
      tabAriaLabel="Các màn hình xử lý yêu cầu dữ liệu"
      tabs={[
        { id: "overview", label: "Tổng quan" },
        { id: "workspace", label: "SLA Desk 48h", badge: openCount > 0 ? `${openCount}` : undefined },
        { id: "hub", label: "Kết nối & hồ sơ" },
        { id: "dpo", label: "DPO & giá" },
      ]}
      activeTab={tab}
      onTabChange={setTab}
      metrics={
        tab === "overview"
          ? [
              {
                label: "Yêu cầu đang mở",
                value: `${openCount}`,
                meta: "Cần xử lý trong 48h",
                alert: openCount > 0,
                ok: openCount === 0,
              },
              {
                label: "Sắp hết hạn",
                value: `${dueSoonCount}`,
                meta: "Còn ≤ 12 giờ",
                alert: dueSoonCount > 0,
                ok: dueSoonCount === 0,
              },
              {
                label: "Đã hoàn tất",
                value: `${completedCount}`,
                meta: "Có biên bản xác nhận",
                ok: true,
              },
              {
                label: "Cam kết SLA",
                value: "48 giờ",
                meta: "Luật 91/2025/QH15",
                ok: true,
              },
            ]
          : undefined
      }
    >
      {tab !== "overview" ? (
        <DsarWorkspace embedded activeTab={tab} onTabChange={setTab} />
      ) : (
      <>

      <section className="ds-panel">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <div className="ds-eyebrow">Quyền chủ thể dữ liệu</div>
            <h2 className="ds-section-title mt-0.5">
              {view === "desk" ? "Hàng đợi xử lý" : "Cổng tiếp nhận yêu cầu"}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex items-center gap-0.5 rounded-xl bg-[#F1F5F9] p-1"
              role="tablist"
              aria-label="Chế độ xem yêu cầu dữ liệu"
            >
              <button
                type="button"
                role="tab"
                aria-selected={view === "desk"}
                onClick={() => setView("desk")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11.5px] font-semibold transition-all cursor-pointer ${
                  view === "desk"
                    ? "bg-white text-[#1D4ED8] shadow-[0_1px_2px_rgba(11,18,32,0.08)]"
                    : "text-[#5B6B84] hover:text-[#0B1220]"
                }`}
              >
                <Inbox className="h-3.5 w-3.5" />
                Hàng đợi
                <span
                  className={`rounded-full px-1.5 text-[9.5px] font-bold tabular-nums ${
                    openCount > 0 ? "bg-[#FFF1F2] text-[#BE123C]" : "bg-[#F1F5F9] text-[#64748B]"
                  }`}
                >
                  {openCount}
                </span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={view === "portal"}
                onClick={() => setView("portal")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11.5px] font-semibold transition-all cursor-pointer ${
                  view === "portal"
                    ? "bg-white text-[#1D4ED8] shadow-[0_1px_2px_rgba(11,18,32,0.08)]"
                    : "text-[#5B6B84] hover:text-[#0B1220]"
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
                Tạo yêu cầu
              </button>
            </div>

            <span className="hidden text-[10.5px] text-[#94A3B8] xl:inline">
              Đầu mối: {state.dpo.email || state.company.contactEmail}
            </span>
          </div>
        </div>

        {/* Desk */}
        {view === "desk" && (
          <div>
            {tickets.length === 0 && (
              <div className="px-4 py-10 text-center text-[12px] text-[#5B6B84] sm:px-5">
                Chưa có yêu cầu nào. Tạo yêu cầu đầu tiên để theo dõi đồng hồ SLA 48 giờ.
              </div>
            )}

            {[...tickets]
              .sort((a, b) => {
                const rank = { open: 0, in_progress: 1, completed: 2 } as const;
                return rank[a.status] - rank[b.status];
              })
              .map((ticket) => {
                const overdue = ticket.status !== "completed" && ticket.hoursRemaining <= 0;
                const urgent = ticket.status !== "completed" && ticket.hoursRemaining <= 12;

                return (
                  <div
                    key={ticket.id}
                    className="flex flex-col gap-3 border-b border-[#F1F5F9] px-4 py-3.5 last:border-b-0 sm:flex-row sm:items-center sm:px-5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[11.5px] font-bold text-[#0B1220]">
                          {ticket.id}
                        </span>
                        <Badge
                          tone={
                            ticket.status === "completed"
                              ? "emerald"
                              : ticket.status === "in_progress"
                              ? "steel"
                              : "amber"
                          }
                          dot
                        >
                          {STATUS_LABELS[ticket.status]}
                        </Badge>
                        <Badge tone="slate">{REQUEST_TYPE_LABELS[ticket.type]}</Badge>
                      </div>

                      <div className="mt-1 text-[12px] text-[#334155]">
                        <strong className="font-semibold text-[#0B1220]">
                          {ticket.requesterName}
                        </strong>
                        <span className="text-[#94A3B8]"> · </span>
                        <span className="break-all">{ticket.requesterEmail}</span>
                      </div>

                      <div className="mt-0.5 line-clamp-2 text-[11.5px] leading-relaxed text-[#5B6B84]">
                        {ticket.note}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                      <span
                        className={`inline-flex items-center gap-1 text-[10.5px] font-medium tabular-nums ${
                          ticket.status === "completed"
                            ? "text-[#94A3B8]"
                            : overdue
                            ? "text-[#E11D48]"
                            : urgent
                            ? "text-[#B45309]"
                            : "text-[#5B6B84]"
                        }`}
                      >
                        {ticket.status === "completed" ? (
                          <>
                            <CheckCircle2 className="h-3 w-3 text-[#059669]" />
                            {ticket.createdAt}
                          </>
                        ) : (
                          <>
                            {overdue ? <Timer className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                            {overdue
                              ? `Quá hạn ${Math.abs(ticket.hoursRemaining)}h`
                              : `Còn ${ticket.hoursRemaining}h SLA`}
                          </>
                        )}
                      </span>

                      <div className="flex items-center gap-1.5">
                        {ticket.status !== "completed" ? (
                          <>
                            {ticket.status === "open" && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => onUpdateTicketStatus(ticket.id, "in_progress")}
                              >
                                Tiếp nhận
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="emerald"
                              onClick={() => {
                                onUpdateTicketStatus(ticket.id, "completed");
                                onNotify?.(`Đã hoàn tất ${ticket.id} đúng hạn SLA 48h`);
                              }}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Hoàn tất
                            </Button>
                          </>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handlePrintCertificate(ticket)}
                          >
                            <FileCheck2 className="h-3.5 w-3.5 text-[#059669]" />
                            Biên bản
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>
        )}

        {/* Intake portal */}
        {view === "portal" && (
          <form onSubmit={handleSubmitRequest} className="px-4 py-4 sm:px-5 sm:py-5">
            <p className="mb-4 max-w-[70ch] text-[11.5px] leading-relaxed text-[#5B6B84]">
              Biểu mẫu khách hàng nhìn thấy khi gửi yêu cầu thực hiện quyền theo Luật 91/2025/QH15.
              Hồ sơ tạo tại đây vào thẳng hàng đợi và bắt đầu tính 48 giờ làm việc.
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="dsar-name" className="mb-1 block text-[11px] font-medium text-[#334155]">
                  Họ tên người yêu cầu *
                </label>
                <input
                  id="dsar-name"
                  type="text"
                  required
                  value={reqName}
                  onChange={(e) => setReqName(e.target.value)}
                  placeholder="Nguyễn Văn A"
                  className="w-full rounded-[10px] border border-[#D8E0EA] px-3 py-2 text-[12.5px] outline-none transition-colors focus:border-[#2563EB]"
                />
              </div>
              <div>
                <label htmlFor="dsar-email" className="mb-1 block text-[11px] font-medium text-[#334155]">
                  Email xác thực *
                </label>
                <input
                  id="dsar-email"
                  type="email"
                  required
                  value={reqEmail}
                  onChange={(e) => setReqEmail(e.target.value)}
                  placeholder="khachhang@email.com"
                  className="w-full rounded-[10px] border border-[#D8E0EA] px-3 py-2 text-[12.5px] outline-none transition-colors focus:border-[#2563EB]"
                />
              </div>
            </div>

            <div className="mt-3">
              <span className="mb-1.5 block text-[11px] font-medium text-[#334155]">
                Loại yêu cầu
              </span>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {(Object.keys(REQUEST_TYPE_LABELS) as DsarRequestType[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setReqType(t)}
                    aria-pressed={reqType === t}
                    className={`flex items-center gap-1.5 rounded-[10px] border px-3 py-2 text-left text-[11.5px] font-medium transition-colors cursor-pointer ${
                      reqType === t
                        ? "border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8] ring-1 ring-[#BFDBFE]"
                        : "border-[#E3E9F2] bg-white text-[#475569] hover:bg-[#F8FAFC]"
                    }`}
                  >
                    {t === "delete" && <Trash2 className="h-3.5 w-3.5 text-[#E11D48]" />}
                    {REQUEST_TYPE_LABELS[t]}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-3">
              <label htmlFor="dsar-note" className="mb-1 block text-[11px] font-medium text-[#334155]">
                Chi tiết bổ sung
              </label>
              <textarea
                id="dsar-note"
                rows={2}
                value={reqNote}
                onChange={(e) => setReqNote(e.target.value)}
                placeholder="VD: Xóa toàn bộ lịch sử đơn hàng và số điện thoại..."
                className="w-full rounded-[10px] border border-[#D8E0EA] px-3 py-2 text-[12.5px] outline-none transition-colors focus:border-[#2563EB]"
              />
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10.5px] text-[#94A3B8]">
                Hạn phản hồi: 48 giờ làm việc kể từ khi tiếp nhận
              </span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setView("desk")}>
                  Quay lại hàng đợi
                </Button>
                <Button type="submit" variant="primary" size="sm">
                  <Send className="h-3.5 w-3.5" />
                  Gửi yêu cầu
                </Button>
              </div>
            </div>
          </form>
        )}
      </section>
      </>
      )}
    </ModuleWorkspaceShell>
  );
}
