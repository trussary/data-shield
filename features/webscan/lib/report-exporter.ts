import type { ProspectBranding, ScanReport } from "@/features/webscan/types/scanner";
import { escapeHtml, formatDateTimeVi, formatVnd, formatVndRange } from "@/features/webscan/lib/formatters";

export function buildOutreachMessages(report: ScanReport, prospect: ProspectBranding) {
  const ceoLabel = prospect.ceoName.trim()
    ? `${prospect.ceoTitle || "Anh/Chị"} ${prospect.ceoName.trim()}`
    : "Anh/Chị";
  const companyLabel = prospect.companyName.trim() || report.domain;
  const senderLabel = prospect.senderName.trim() || "Đội ngũ Tư vấn Tuân thủ WebScan 330";
  const topFindings = report.violations
    .slice(0, 2)
    .map((v) => v.shortTag)
    .join(" và ");
  const penaltyRange = formatVndRange(report.fineMinVnd, report.fineMaxVnd);

  const zaloMessage = [
    `Chào ${ceoLabel}, em vừa chạy rà soát nhanh website ${report.domain} của ${companyLabel} theo Luật BVDLCN 91/2025 và NĐ 330/2026.`,
    `Hệ thống ghi nhận ${report.violations.length} điểm rủi ro kỹ thuật (nổi bật: ${topFindings}), khung phạt hành chính ước tính ${penaltyRange}.`,
    `Em đã đóng gói sẵn ảnh bằng chứng DOM/Network cùng đoạn code vá lỗi cho đội Dev trong báo cáo 1 trang (điểm hiện tại: ${report.score}/100).`,
    `${ceoLabel} cho em xin phép gửi file báo cáo ngắn này để team kỹ thuật đối chiếu xử lý trước đợt rà soát năm nay nhé. — ${senderLabel}`,
  ].join("\n");

  const emailSubject = `[Rà soát NĐ 330/2026] ${report.violations.length} rủi ro dữ liệu cá nhân tại ${report.domain} (${report.score}/100)`;

  const emailBody = [
    `Kính gửi ${ceoLabel} — Đại diện ${companyLabel},`,
    "",
    `Chúng tôi vừa thực hiện kiểm tra kỹ thuật sơ bộ đối với tên miền ${report.domain} theo khung Luật số 91/2025/QH15, Nghị định 356/2025/NĐ-CP và mức xử phạt tại Nghị định 330/2026/NĐ-CP.`,
    `Kết quả rà soát tự động ghi nhận điểm tuân thủ ${report.score}/100 với ${report.violations.length} lỗi trọng yếu (${topFindings}), tương ứng khung rủi ro phạt hành chính ước tính ${penaltyRange}.`,
    `Toàn bộ bằng chứng kỹ thuật (script/DOM thực tế), câu sửa form và mã nguồn vá lỗi cho lập trình viên đã được tổng hợp gọn trong Báo cáo Tuân thủ đính kèm.`,
    `${ceoLabel} vui lòng phản hồi tin nhắn này nếu muốn nhận bản PDF chi tiết hoặc đặt lịch trao đổi kỹ thuật 15 phút cùng đội ngũ phụ trách.`,
    "",
    `Trân trọng,`,
    `${senderLabel}${prospect.senderRole ? ` — ${prospect.senderRole}` : ""}`,
  ].join("\n");

  return { zaloMessage, emailSubject, emailBody };
}

export function renderExecutiveAuditReportHtml(
  report: ScanReport,
  prospect: ProspectBranding
): string {
  const company = prospect.companyName.trim() || report.domain;
  const ceo = prospect.ceoName.trim()
    ? `${prospect.ceoTitle || "Ông/Bà"} ${prospect.ceoName.trim()}`
    : "Ban Giám đốc & Bộ phận Pháp chế / CNTT";
  const scannedAt = formatDateTimeVi(report.scannedAtIso);

  const severityLabel = (s: string) =>
    s === "critical" ? "NGHIÊM TRỌNG" : s === "high" ? "CẢNH BÁO CAO" : "TRUNG BÌNH";

  const severityColor = (s: string) =>
    s === "critical" ? "#DC2626" : s === "high" ? "#D97706" : "#4B5059";

  const violationRows = report.violations
    .map(
      (v, idx) => `
      <div class="violation">
        <div class="v-head">
          <span class="pill" style="color:${severityColor(v.severity)};border-color:${severityColor(
        v.severity
      )}">#${idx + 1} · ${severityLabel(v.severity)}</span>
          <span class="v-title">${escapeHtml(v.title)}</span>
          <span class="v-fine">${escapeHtml(formatVnd(v.fineMinVnd))} – ${escapeHtml(
        formatVnd(v.fineMaxVnd)
      )}</span>
        </div>
        <div class="v-meta">Căn cứ pháp lý: ${escapeHtml(v.legalClause)} | Chế tài: ${escapeHtml(
        v.penaltyClause
      )}</div>
        <div class="v-grid">
          <div>
            <div class="label">Bằng chứng ${escapeHtml(v.evidenceType)}</div>
            <pre>${escapeHtml(v.evidenceSnippet)}</pre>
          </div>
          <div>
            <div class="label">Hướng dẫn vá lỗi &amp; Sửa Form</div>
            <p class="copy-fix">${escapeHtml(v.formCopyFix)}</p>
            <pre>${escapeHtml(v.devFixCode)}</pre>
          </div>
        </div>
      </div>`
    )
    .join("\n");

  const trackerRows =
    report.trackers.length > 0
      ? report.trackers
          .map(
            (t) =>
              `<tr><td>${escapeHtml(t.vendor)}</td><td class="mono">${escapeHtml(
                t.endpoint
              )}</td><td>${escapeHtml(t.region)}</td><td>${
                t.firedBeforeOptIn ? "Bắn trước opt-in" : "Sau opt-in"
              }</td><td>${t.requiresTia ? "Bắt buộc lập TIA" : "Nội địa"}</td></tr>`
          )
          .join("")
      : `<tr><td colspan="5">Không ghi nhận tracker gửi dữ liệu ra nước ngoài khi tải trang ban đầu.</td></tr>`;

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <title>Báo cáo Tuân thủ BVDLCN — ${escapeHtml(company)} (${escapeHtml(report.domain)})</title>
  <style>
    @page { size: A4; margin: 16mm; }
    * { box-sizing: border-box; }
    body { font-family: "Be Vietnam Pro", -apple-system, BlinkMacSystemFont, sans-serif; color: #121316; background: #F6F6F4; margin: 0; padding: 28px; }
    .sheet { max-width: 960px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E5E5E2; border-radius: 10px; padding: 36px; }
    .topbar { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1px solid #E5E5E2; padding-bottom: 20px; margin-bottom: 24px; }
    .brand { font-weight: 700; font-size: 16px; letter-spacing: -0.02em; }
    .sub { font-size: 12px; color: #737882; margin-top: 4px; }
    .meta-box { text-align: right; font-size: 12px; color: #4B5059; }
    .kpi-grid { display: grid; grid-template-columns: 1fr 1.6fr 1fr; gap: 14px; margin-bottom: 24px; }
    .kpi { border: 1px solid #E5E5E2; border-radius: 8px; padding: 16px; background: #FAFAF9; }
    .kpi-label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; color: #737882; }
    .kpi-val { font-size: 24px; font-weight: 700; margin-top: 6px; font-variant-numeric: tabular-nums; }
    .crimson { color: #DC2626; }
    .mono { font-family: "JetBrains Mono", ui-monospace, monospace; font-size: 11px; }
    h2 { font-size: 14px; text-transform: uppercase; letter-spacing: 0.04em; color: #4B5059; margin: 24px 0 12px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 20px; }
    th, td { border: 1px solid #E5E5E2; padding: 8px 10px; text-align: left; }
    th { background: #F6F6F4; font-weight: 600; }
    .violation { border: 1px solid #E5E5E2; border-radius: 8px; padding: 14px; margin-bottom: 12px; page-break-inside: avoid; }
    .v-head { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .pill { font-size: 10px; font-weight: 700; border: 1px solid; border-radius: 99px; padding: 2px 8px; }
    .v-title { font-weight: 600; font-size: 14px; flex: 1; }
    .v-fine { font-family: "JetBrains Mono", monospace; font-size: 12px; font-weight: 600; color: #DC2626; font-variant-numeric: tabular-nums; }
    .v-meta { font-size: 11px; color: #4B5059; margin: 8px 0 10px; }
    .v-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .label { font-size: 11px; font-weight: 600; color: #4B5059; margin-bottom: 4px; }
    .copy-fix { font-size: 12px; margin: 0 0 6px; color: #121316; }
    pre { margin: 0; background: #F6F6F4; border: 1px solid #E5E5E2; border-radius: 6px; padding: 8px; font-family: "JetBrains Mono", monospace; font-size: 10.5px; white-space: pre-wrap; word-break: break-word; }
    .footer { margin-top: 24px; padding-top: 14px; border-top: 1px solid #E5E5E2; display: flex; justify-content: space-between; font-size: 11px; color: #737882; }
    @media print { body { background: #FFF; padding: 0; } .sheet { border: none; padding: 0; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="topbar">
      <div>
        <div class="brand">WebScan 330 — Báo Cáo Đánh Giá Tuân Thủ BVDLCN</div>
        <div class="sub">Luật số 91/2025/QH15 · Nghị định 356/2025/NĐ-CP · Nghị định 330/2026/NĐ-CP</div>
      </div>
      <div class="meta-box">
        <div><strong>Khách hàng:</strong> ${escapeHtml(company)}</div>
        <div><strong>Kính gửi:</strong> ${escapeHtml(ceo)}</div>
        <div><strong>Tên miền:</strong> <span class="mono">${escapeHtml(report.domain)}</span></div>
        <div><strong>Thời điểm quét:</strong> ${escapeHtml(scannedAt)}</div>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi">
        <div class="kpi-label">Điểm Tuân Thủ</div>
        <div class="kpi-val crimson">${report.score}/100</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Khung Rủi Ro Phạt (NĐ 330/2026)</div>
        <div class="kpi-val crimson">${escapeHtml(formatVndRange(report.fineMinVnd, report.fineMaxVnd))}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Tổng Lỗi Phát Hiện</div>
        <div class="kpi-val">${report.violations.length} lỗi</div>
      </div>
    </div>

    <h2>1. Bản đồ Luồng Dữ liệu Xuyên Biên Giới</h2>
    <table>
      <thead>
        <tr>
          <th>Nhà cung cấp</th>
          <th>Endpoint</th>
          <th>Quốc gia máy chủ</th>
          <th>Trạng thái kích hoạt</th>
          <th>Nghĩa vụ TIA</th>
        </tr>
      </thead>
      <tbody>${trackerRows}</tbody>
    </table>

    <h2>2. Chi tiết Vi phạm, Bằng chứng &amp; Mã Vá Lỗi</h2>
    ${violationRows}

    <div class="footer">
      <span>Khởi tạo bởi WebScan 330 · Tài liệu rà soát kỹ thuật &amp; đối chiếu pháp lý nội bộ.</span>
      <span>Mã báo cáo: ${escapeHtml(report.id)}</span>
    </div>
  </div>
</body>
</html>`;
}
