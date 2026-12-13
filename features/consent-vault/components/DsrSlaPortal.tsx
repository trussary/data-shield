"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileBadge2,
  Globe,
  Loader2,
  Search,
  Send,
  ShieldCheck,
  ShieldOff,
  Smartphone,
  UserCheck,
  Webhook,
} from "lucide-react";
import type {
  ConsentAction,
  ConsentReceipt,
  DsrDownstreamTarget,
  DsrTicket,
} from "@/features/consent-vault/lib/types";

interface DsrSlaPortalProps {
  tickets: DsrTicket[];
  receipts: ConsentReceipt[];
  onTicketPropagated: (
    ticketId: string,
    payload: {
      propagatedAtIso: string;
      completionProofHash: string;
      results: Array<{
        id: string;
        status: "PROPAGATED";
        propagatedAtIso: string;
        webhookSignature: string;
      }>;
    }
  ) => void;
  onPortalRevoke: (
    subjectId: string,
    referenceReceipt: ConsentReceipt
  ) => Promise<{ receipt: ConsentReceipt; ticket: DsrTicket }>;
  onOpenCertificate: (receipt: ConsentReceipt) => void;
}

const ACTION_LABEL: Record<ConsentAction, { label: string; badge: string }> = {
  OPT_IN_ALL: {
    label: "Đồng ý toàn bộ",
    badge: "border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]",
  },
  OPT_IN_PARTIAL: {
    label: "Đồng ý một phần",
    badge: "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]",
  },
  REJECT_ALL: {
    label: "Từ chối tất cả",
    badge: "border-[#E4E4E7] bg-[#F4F4F5] text-[#52525B]",
  },
  REVOKED: {
    label: "Đã rút lại đồng ý",
    badge: "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]",
  },
};

function formatSlaCountdown(
  dueIso: string,
  nowMs: number
): {
  label: string;
  urgent: boolean;
  overdue: boolean;
} {
  const diffMs = new Date(dueIso).getTime() - nowMs;
  if (diffMs <= 0) {
    return { label: "QUÁ HẠN SLA 48H", urgent: true, overdue: true };
  }
  const totalMinutes = Math.floor(diffMs / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return {
    label: `Còn ${String(hours).padStart(2, "0")}h ${String(minutes).padStart(2, "0")}m / 48h`,
    urgent: hours < 12,
    overdue: false,
  };
}

export function DsrSlaPortal({
  tickets,
  receipts,
  onTicketPropagated,
  onPortalRevoke,
  onOpenCertificate,
}: DsrSlaPortalProps) {
  const [activeView, setActiveView] = useState<"queue" | "portal">("queue");
  const [propagatingId, setPropagatingId] = useState<string | null>(null);
  const [propagateError, setPropagateError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Self-service portal state
  const [portalQuery, setPortalQuery] = useState("");
  const [isRevoking, setIsRevoking] = useState(false);
  const [portalConfirmation, setPortalConfirmation] = useState<{
    receipt: ConsentReceipt;
    ticket: DsrTicket;
  } | null>(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => clearInterval(timer);
  }, []);

  const kpis = useMemo(() => {
    const openCount = tickets.filter((t) => t.status === "OPEN").length;
    const completedCount = tickets.filter((t) => t.status === "COMPLETED").length;
    let totalTargets = 0;
    let propagatedTargets = 0;
    for (const ticket of tickets) {
      totalTargets += ticket.targets.length;
      propagatedTargets += ticket.targets.filter(
        (target) => target.status === "PROPAGATED"
      ).length;
    }
    return { openCount, completedCount, totalTargets, propagatedTargets };
  }, [tickets]);

  const quickSubjects = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<{ subjectId: string; latestAction: ConsentAction }> = [];
    for (const r of receipts) {
      if (!seen.has(r.subjectId)) {
        seen.add(r.subjectId);
        list.push({ subjectId: r.subjectId, latestAction: r.action });
      }
      if (list.length >= 6) break;
    }
    return list;
  }, [receipts]);

  // Default portal query to first active (non-revoked) subject if empty
  const effectivePortalQuery =
    portalQuery ||
    quickSubjects.find(
      (s) => s.latestAction === "OPT_IN_ALL" || s.latestAction === "OPT_IN_PARTIAL"
    )?.subjectId ||
    quickSubjects[0]?.subjectId ||
    "";

  const matchedReceipts = useMemo(() => {
    const q = effectivePortalQuery.trim().toLowerCase();
    if (!q) return [];
    return receipts.filter((r) => r.subjectId.toLowerCase().includes(q));
  }, [receipts, effectivePortalQuery]);

  const latestSubjectReceipt = matchedReceipts[0] ?? null;
  const canRevokeSubject =
    latestSubjectReceipt !== null &&
    latestSubjectReceipt.action !== "REVOKED" &&
    latestSubjectReceipt.action !== "REJECT_ALL";

  const handlePropagate = async (ticket: DsrTicket) => {
    setPropagatingId(ticket.id);
    setPropagateError(null);
    try {
      const res = await fetch("/api/dsr/propagate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticketId: ticket.id,
          receiptId: ticket.receiptId,
          subjectId: ticket.subjectId,
          targets: ticket.targets.map((t) => ({
            id: t.id,
            name: t.name,
            endpoint: t.endpoint,
          })),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        propagatedAtIso?: string;
        completionProofHash?: string;
        results?: Array<{
          id: string;
          status: "PROPAGATED";
          propagatedAtIso: string;
          webhookSignature: string;
        }>;
      };

      if (!res.ok || !data.ok || !data.propagatedAtIso || !data.completionProofHash || !data.results) {
        setPropagateError(
          data.error ?? "Không thể gửi webhook ngắt kết nối hạ nguồn."
        );
        return;
      }

      onTicketPropagated(ticket.id, {
        propagatedAtIso: data.propagatedAtIso,
        completionProofHash: data.completionProofHash,
        results: data.results,
      });
    } catch {
      setPropagateError("Lỗi kết nối API /api/dsr/propagate.");
    } finally {
      setPropagatingId(null);
    }
  };

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleTriggerPortalRevoke = async () => {
    if (!latestSubjectReceipt) return;
    setIsRevoking(true);
    try {
      const result = await onPortalRevoke(
        latestSubjectReceipt.subjectId,
        latestSubjectReceipt
      );
      setPortalConfirmation(result);
    } finally {
      setIsRevoking(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top 2-View Segmented Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E4E4E7] bg-white p-3">
        <div
          role="tablist"
          aria-label="Chế độ quản lý Quyền Chủ Thể"
          className="inline-flex rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeView === "queue"}
            onClick={() => setActiveView("queue")}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors ${
              activeView === "queue"
                ? "bg-[#0A0A0B] text-white"
                : "text-[#52525B] hover:text-[#0A0A0B]"
            }`}
          >
            <Webhook className="h-3.5 w-3.5" />
            Hàng Đợi Xử Lý Rút Đồng Ý (SLA 48h)
            <span
              className={`rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                activeView === "queue"
                  ? "bg-white/20 text-white"
                  : kpis.openCount > 0
                    ? "bg-[#FEF2F2] text-[#B91C1C]"
                    : "bg-[#E4E4E7] text-[#3F3F46]"
              }`}
            >
              {kpis.openCount} mở
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeView === "portal"}
            onClick={() => setActiveView("portal")}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors ${
              activeView === "portal"
                ? "bg-[#0A0A0B] text-white"
                : "text-[#52525B] hover:text-[#0A0A0B]"
            }`}
          >
            <UserCheck className="h-3.5 w-3.5" />
            Cổng Tự Tra Cứu Quyền Chủ Thể (End-User)
          </button>
        </div>

        <span className="font-mono text-[11px] text-[#71717A]">
          NĐ 356/2025 · Phản hồi ≤ 02 ngày làm việc (48h) · Hoàn tất ≤ 15 ngày
        </span>
      </div>

      {/* VIEW 1: DSR Revocation Queue & Webhook Propagation */}
      {activeView === "queue" ? (
        <div className="space-y-5">
          {/* Summary KPI Strip */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[#E4E4E7] bg-white p-4">
              <p className="text-[11px] font-medium text-[#71717A]">
                Ticket Đang Mở (Cần phản hồi &lt; 48h)
              </p>
              <div className="mt-1.5 flex items-baseline justify-between">
                <span
                  className={`font-mono text-2xl font-bold tabular-nums ${
                    kpis.openCount > 0 ? "text-[#B45309]" : "text-[#047857]"
                  }`}
                >
                  {kpis.openCount}
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                    kpis.openCount > 0
                      ? "bg-[#FFFBEB] text-[#B45309]"
                      : "bg-[#ECFDF5] text-[#047857]"
                  }`}
                >
                  {kpis.openCount > 0 ? "SLA RUNNING" : "ALL CLEAR"}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-[#71717A]">
                Tự động sinh khi chủ thể bấm Rút đồng ý
              </p>
            </div>

            <div className="rounded-xl border border-[#E4E4E7] bg-white p-4">
              <p className="text-[11px] font-medium text-[#71717A]">
                Đã Hoàn Tất Trong Hạn SLA
              </p>
              <div className="mt-1.5 flex items-baseline justify-between">
                <span className="font-mono text-2xl font-bold text-[#047857] tabular-nums">
                  {kpis.completedCount}
                </span>
                <span className="rounded bg-[#ECFDF5] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#047857]">
                  SHA-256 PROOF
                </span>
              </div>
              <p className="mt-1 text-[11px] text-[#71717A]">
                Có biên lai hoàn tất &amp; chữ ký HMAC-SHA256
              </p>
            </div>

            <div className="rounded-xl border border-[#E4E4E7] bg-white p-4">
              <p className="text-[11px] font-medium text-[#71717A]">
                Tổng Kênh Hạ Nguồn Đã Ngắt Kết Nối
              </p>
              <div className="mt-1.5 flex items-baseline justify-between">
                <span className="font-mono text-2xl font-bold text-[#0A0A0B] tabular-nums">
                  {kpis.propagatedTargets} / {kpis.totalTargets}
                </span>
                <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
                  {kpis.totalTargets
                    ? Math.round(
                        (kpis.propagatedTargets / kpis.totalTargets) * 100
                      )
                    : 100}
                  %
                </span>
              </div>
              <p className="mt-1 text-[11px] text-[#71717A]">
                Zalo ZNS OA · Meta/TikTok Audience · CRM
              </p>
            </div>
          </div>

          {propagateError ? (
            <div className="flex items-center gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs text-[#B91C1C]">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{propagateError}</span>
            </div>
          ) : null}

          {/* Ticket List */}
          {tickets.length === 0 ? (
            <div className="rounded-xl border border-[#E4E4E7] bg-white p-10 text-center">
              <ShieldCheck className="mx-auto h-8 w-8 text-[#10B981]" />
              <p className="mt-2 text-sm font-semibold text-[#0A0A0B]">
                Chưa có yêu cầu Rút lại sự đồng ý nào đang chờ xử lý
              </p>
              <p className="mt-1 text-xs text-[#71717A]">
                Hãy thử chuyển sang Cổng Tự Tra Cứu Quyền Chủ Thể hoặc bấm Rút đồng ý trong Live Studio để tạo ticket SLA 48h thời gian thực.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {tickets.map((ticket) => {
                const sla = formatSlaCountdown(ticket.responseDueIso, nowMs);
                const linkedReceipt = receipts.find(
                  (r) => r.id === ticket.receiptId
                );
                const isPropagating = propagatingId === ticket.id;

                return (
                  <article
                    key={ticket.id}
                    className="rounded-xl border border-[#E4E4E7] bg-white p-5"
                  >
                    {/* Ticket Header */}
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E4E4E7] pb-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#0A0A0B]">
                            {ticket.id}
                          </span>
                          {ticket.status === "COMPLETED" ? (
                            <span className="inline-flex items-center gap-1 rounded border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 font-mono text-[10px] font-bold text-[#047857]">
                              <CheckCircle2 className="h-3 w-3" />
                              ĐÃ HOÀN TẤT SLA
                            </span>
                          ) : (
                            <span
                              className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                                sla.urgent
                                  ? "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
                                  : "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]"
                              }`}
                            >
                              <Clock className="h-3 w-3" />
                              {sla.label}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 rounded bg-[#F4F4F5] px-2 py-0.5 font-mono text-[10px] text-[#3F3F46]">
                            {ticket.platform === "zalo-mini-app" ? (
                              <Smartphone className="h-3 w-3" />
                            ) : (
                              <Globe className="h-3 w-3" />
                            )}
                            {ticket.merchantName}
                          </span>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                          <span className="text-[#52525B]">
                            Chủ thể:{" "}
                            <code className="font-mono font-semibold text-[#0A0A0B]">
                              {ticket.subjectId}
                            </code>
                          </span>
                          <span className="text-[#52525B]">
                            Biên lai gốc:{" "}
                            {linkedReceipt ? (
                              <button
                                type="button"
                                onClick={() => onOpenCertificate(linkedReceipt)}
                                className="inline-flex items-center gap-1 font-mono font-semibold text-[#0A0A0B] underline decoration-[#A1A1AA] underline-offset-2 hover:decoration-[#0A0A0B]"
                              >
                                <FileBadge2 className="h-3 w-3" />
                                {ticket.receiptId}
                              </button>
                            ) : (
                              <code className="font-mono font-semibold text-[#0A0A0B]">
                                {ticket.receiptId}
                              </code>
                            )}
                          </span>
                        </div>

                        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[10px] text-[#71717A] tabular-nums">
                          <span>
                            Tiếp nhận:{" "}
                            {new Date(ticket.createdAtIso).toLocaleString("vi-VN")}
                          </span>
                          <span>
                            Hạn phản hồi 48h:{" "}
                            {new Date(ticket.responseDueIso).toLocaleString("vi-VN")}
                          </span>
                          <span>
                            Hạn xóa/ngắt tối đa 15 ngày:{" "}
                            {new Date(ticket.executionDueIso).toLocaleDateString(
                              "vi-VN"
                            )}
                          </span>
                        </div>
                      </div>

                      {ticket.status === "OPEN" ? (
                        <button
                          type="button"
                          disabled={isPropagating}
                          onClick={() => handlePropagate(ticket)}
                          className="inline-flex items-center gap-2 rounded-lg bg-[#0A0A0B] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#27272A] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {isPropagating ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              Đang ký &amp; phát Webhook...
                            </>
                          ) : (
                            <>
                              <Send className="h-3.5 w-3.5" />
                              Thực thi Ngắt kết nối &amp; Phát Webhook
                            </>
                          )}
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-2 font-mono text-[11px] font-semibold text-[#047857]">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Hoàn tất{" "}
                          {ticket.completedAtIso
                            ? new Date(ticket.completedAtIso).toLocaleTimeString(
                                "vi-VN"
                              )
                            : ""}
                        </span>
                      )}
                    </div>

                    {/* Downstream Target Checklist */}
                    <div className="mt-4">
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                        Danh sách kênh hạ nguồn cần ngắt đồng bộ (Downstream Propagation)
                      </p>
                      <div className="mt-2 grid gap-2.5 md:grid-cols-3">
                        {ticket.targets.map((target: DsrDownstreamTarget) => (
                          <div
                            key={target.id}
                            className={`rounded-lg border p-3 ${
                              target.status === "PROPAGATED"
                                ? "border-[#A7F3D0] bg-[#ECFDF5]/40"
                                : "border-[#E4E4E7] bg-[#FAFAFA]"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="text-xs font-semibold text-[#0A0A0B]">
                                  {target.name}
                                </p>
                                <p className="font-mono text-[10px] text-[#71717A]">
                                  {target.channel}
                                </p>
                              </div>
                              <span
                                className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                                  target.status === "PROPAGATED"
                                    ? "bg-[#10B981] text-white"
                                    : "bg-[#FEF3C7] text-[#B45309]"
                                }`}
                              >
                                {target.status}
                              </span>
                            </div>

                            <p className="mt-2 truncate font-mono text-[10px] text-[#52525B]">
                              {target.endpoint}
                            </p>

                            {target.webhookSignature ? (
                              <div className="mt-2 flex items-center justify-between gap-1 rounded border border-[#A7F3D0] bg-white px-2 py-1">
                                <code className="truncate font-mono text-[10px] text-[#047857]">
                                  hmac:{target.webhookSignature.slice(0, 14)}…
                                </code>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleCopy(
                                      `${ticket.id}-${target.id}`,
                                      target.webhookSignature!
                                    )
                                  }
                                  aria-label={`Sao chép chữ ký HMAC ${target.name}`}
                                  className="text-[#52525B] hover:text-[#0A0A0B]"
                                >
                                  {copiedKey === `${ticket.id}-${target.id}` ? (
                                    <Check className="h-3 w-3 text-[#10B981]" />
                                  ) : (
                                    <Copy className="h-3 w-3" />
                                  )}
                                </button>
                              </div>
                            ) : (
                              <p className="mt-2 font-mono text-[10px] text-[#71717A]">
                                Chờ phát tín hiệu ngắt đồng bộ…
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Immutable Completion Proof Hash */}
                    {ticket.completionProofHash ? (
                      <div className="mt-4 rounded-lg border border-[#27272A] bg-[#0A0A0B] p-3 text-white">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#6EE7B7]">
                            COMPLETION PROOF SHA-256 · BẰNG CHỨNG NGẮT HẠ NGUỒN
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy(
                                `proof-${ticket.id}`,
                                ticket.completionProofHash!
                              )
                            }
                            className="inline-flex items-center gap-1 rounded border border-[#27272A] bg-[#18181B] px-2 py-0.5 font-mono text-[10px] text-[#E4E4E7] hover:bg-[#27272A]"
                          >
                            {copiedKey === `proof-${ticket.id}` ? (
                              <>
                                <Check className="h-3 w-3 text-[#10B981]" />
                                Đã chép
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                Chép Proof Hash
                              </>
                            )}
                          </button>
                        </div>
                        <p className="mt-1.5 break-all font-mono text-[11px] text-[#10B981]">
                          {ticket.completionProofHash}
                        </p>
                      </div>
                    ) : null}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* VIEW 2: End-User Self-Service Portal Preview */
        <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
          <div className="rounded-xl border border-[#E4E4E7] bg-white p-5">
            <div className="border-b border-[#E4E4E7] pb-4">
              <span className="inline-flex items-center gap-1.5 rounded border border-[#E4E4E7] bg-[#FAFAFA] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#3F3F46]">
                EMBEDDABLE WIDGET · /privacy-portal
              </span>
              <h2 className="mt-2 text-base font-bold tracking-tight text-[#0A0A0B]">
                Cổng Tự Tra Cứu &amp; Rút Lại Sự Đồng Ý Dành Cho Chủ Thể Dữ Liệu
              </h2>
              <p className="mt-0.5 text-xs text-[#71717A]">
                Khách hàng nhập SĐT, Zalo User ID hoặc Email để kiểm tra toàn bộ biên lai đồng ý đã cấp và thực hiện quyền rút lại sự đồng ý ngay lập tức theo Điều 9 &amp; Điều 6 NĐ 356.
              </p>
            </div>

            {/* Subject Lookup Bar */}
            <div className="mt-4">
              <label
                htmlFor="dsr-portal-search"
                className="block text-[11px] font-semibold text-[#3F3F46]"
              >
                Nhập SĐT / Zalo User ID / Email của Chủ thể dữ liệu
              </label>
              <div className="relative mt-1.5">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717A]" />
                <input
                  id="dsr-portal-search"
                  type="search"
                  value={effectivePortalQuery}
                  onChange={(e) => {
                    setPortalQuery(e.target.value);
                    setPortalConfirmation(null);
                  }}
                  placeholder="Ví dụ: 0903419822, zalo_uid_7401928311 hoặc duy.khang.nguyen@gmail.com"
                  className="w-full rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] py-2.5 pl-9 pr-3 font-mono text-xs text-[#0A0A0B] focus:border-[#0A0A0B] focus:bg-white focus:outline-none"
                />
              </div>

              {/* Quick-fill Subject Chips from Audit Vault */}
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[10px] font-semibold text-[#71717A]">
                  Chủ thể trong Sổ cái:
                </span>
                {quickSubjects.map((item) => {
                  const selected = effectivePortalQuery === item.subjectId;
                  return (
                    <button
                      key={item.subjectId}
                      type="button"
                      onClick={() => {
                        setPortalQuery(item.subjectId);
                        setPortalConfirmation(null);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-[10px] transition-colors ${
                        selected
                          ? "border-[#0A0A0B] bg-[#0A0A0B] text-white"
                          : "border-[#E4E4E7] bg-[#FAFAFA] text-[#3F3F46] hover:border-[#0A0A0B] hover:bg-white"
                      }`}
                    >
                      <span className="max-w-[180px] truncate">
                        {item.subjectId}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Confirmation Banner after Live Revocation */}
            {portalConfirmation ? (
              <div className="mt-4 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-[#047857]">
                      ✓ Đã ghi nhận Rút lại toàn bộ sự đồng ý &amp; Tạo Ticket SLA 48h
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-[#065F46]">
                      Biên lai REVOKED: {portalConfirmation.receipt.id} · SHA-256:{" "}
                      {portalConfirmation.receipt.receiptHash.slice(0, 18)}…
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-[#065F46]">
                      Ticket DSR mới: {portalConfirmation.ticket.id} (đang đếm ngược 48h)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveView("queue")}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0A0A0B] px-3 py-2 text-xs font-semibold text-white hover:bg-[#27272A]"
                  >
                    Mở Hàng Đợi SLA để phát Webhook
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ) : null}

            {/* Subject Receipt History */}
            <div className="mt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#52525B]">
                  Lịch sử biên lai SHA-256 ({matchedReceipts.length} bản ghi)
                </p>
                {latestSubjectReceipt ? (
                  <button
                    type="button"
                    disabled={!canRevokeSubject || isRevoking}
                    onClick={handleTriggerPortalRevoke}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#EF4444] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#DC2626] disabled:cursor-not-allowed disabled:bg-[#E4E4E7] disabled:text-[#71717A]"
                  >
                    {isRevoking ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Đang ký biên lai REVOKED...
                      </>
                    ) : (
                      <>
                        <ShieldOff className="h-3.5 w-3.5" />
                        {canRevokeSubject
                          ? "Rút lại toàn bộ sự đồng ý"
                          : "Đã rút lại / không còn quyền cấp"}
                      </>
                    )}
                  </button>
                ) : null}
              </div>

              {matchedReceipts.length === 0 ? (
                <div className="mt-3 rounded-lg border border-dashed border-[#D4D4D8] bg-[#FAFAFA] p-6 text-center text-xs text-[#71717A]">
                  Không tìm thấy biên lai đồng ý nào khớp với định danh trên. Hãy chọn một chủ thể mẫu phía trên.
                </div>
              ) : (
                <div className="mt-3 space-y-2.5">
                  {matchedReceipts.map((r, idx) => {
                    const meta = ACTION_LABEL[r.action];
                    return (
                      <div
                        key={r.id}
                        className="rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-3.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-[#0A0A0B]">
                              {r.id}
                            </span>
                            <span
                              className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${meta.badge}`}
                            >
                              {meta.label}
                            </span>
                            {idx === 0 ? (
                              <span className="rounded bg-[#0A0A0B] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-white">
                                TRẠNG THÁI HIỆN TẠI
                              </span>
                            ) : null}
                          </div>
                          <span className="font-mono text-[10px] text-[#71717A] tabular-nums">
                            {r.timestampDisplay}
                          </span>
                        </div>

                        <p className="mt-1.5 text-xs text-[#3F3F46]">
                          {r.merchantName} · Phiên bản điều khoản{" "}
                          <code className="font-mono font-semibold text-[#0A0A0B]">
                            {r.policyVersion}
                          </code>
                        </p>

                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {r.purposes.map((p) => (
                            <span
                              key={p.id}
                              className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${
                                p.granted
                                  ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]"
                                  : "border-[#E4E4E7] bg-white text-[#71717A] line-through"
                              }`}
                            >
                              {p.code}
                            </span>
                          ))}
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E4E7] pt-2">
                          <code className="font-mono text-[10px] text-[#52525B]">
                            SHA-256: {r.receiptHash.slice(0, 22)}…
                          </code>
                          <button
                            type="button"
                            onClick={() => onOpenCertificate(r)}
                            className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[#0A0A0B] underline decoration-[#A1A1AA] underline-offset-2 hover:decoration-[#0A0A0B]"
                          >
                            <FileBadge2 className="h-3 w-3" />
                            Xem Biên bản A05
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right: SLA Legal Reference Sidebar */}
          <aside className="space-y-4">
            <div className="rounded-xl border border-[#E4E4E7] bg-white p-4">
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#0A0A0B]">
                QUY TRÌNH TỰ ĐỘNG KHI RÚT ĐỒNG Ý
              </p>
              <ol className="mt-3 space-y-2.5 text-xs text-[#3F3F46]">
                <li className="flex gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0A0A0B] font-mono text-[10px] font-bold text-white">
                    1
                  </span>
                  <span>
                    Hệ thống lập tức tạo biên lai{" "}
                    <code className="font-mono font-semibold text-[#B91C1C]">
                      REVOKED
                    </code>{" "}
                    băm SHA-256 nối vào chuỗi Sổ cái bất biến.
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0A0A0B] font-mono text-[10px] font-bold text-white">
                    2
                  </span>
                  <span>
                    Tự động mở Ticket DSR mới với đồng hồ SLA{" "}
                    <strong className="font-mono text-[#0A0A0B]">48 giờ</strong>{" "}
                    (02 ngày làm việc) theo NĐ 356/2025/NĐ-CP.
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0A0A0B] font-mono text-[10px] font-bold text-white">
                    3
                  </span>
                  <span>
                    DPO bấm phát Webhook ký số{" "}
                    <code className="font-mono font-semibold text-[#0A0A0B]">
                      HMAC-SHA256
                    </code>{" "}
                    tới Zalo ZNS OA, Meta/TikTok Audience và CRM để lưu bằng chứng ngắt kết nối.
                  </span>
                </li>
              </ol>
            </div>

            <div className="rounded-xl border border-[#27272A] bg-[#0A0A0B] p-4 text-white">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#6EE7B7]">
                SNIPPET NHÚNG CỔNG QUYỀN CHỦ THỂ
              </p>
              <pre className="mt-2 overflow-x-auto font-mono text-[10px] leading-relaxed text-[#E4E4E7]">
{`<div id="consentvault-dsr-portal"></div>
<script
  src="https://cdn.consentvault.vn/v1/dsr-portal.js"
  data-project-key="cv_live_nd356"
  data-sla-hours="48"
  defer
></script>`}
              </pre>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
