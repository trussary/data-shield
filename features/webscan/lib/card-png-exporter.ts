import type { ProspectBranding, ScanReport } from "@/features/webscan/types/scanner";
import { formatDateTimeVi, formatVnd, formatVndRange } from "@/features/webscan/lib/formatters";

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let clipped = text;
  while (clipped.length > 3 && ctx.measureText(`${clipped}…`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped}…`;
}

export function downloadAuditCardPng(
  report: ScanReport,
  prospect: ProspectBranding
): void {
  if (typeof document === "undefined") return;

  const WIDTH = 1200;
  const HEIGHT = 760;
  const SCALE = 2;

  const canvas = document.createElement("canvas");
  canvas.width = WIDTH * SCALE;
  canvas.height = HEIGHT * SCALE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.scale(SCALE, SCALE);

  const fontSans =
    '"Be Vietnam Pro", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  const fontMono = '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace';

  // Canvas outer frame
  ctx.fillStyle = "#F6F6F4";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Main Card Container
  const pad = 28;
  const cardX = pad;
  const cardY = pad;
  const cardW = WIDTH - pad * 2;
  const cardH = HEIGHT - pad * 2;

  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 16);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "#E5E5E2";
  ctx.stroke();
  ctx.clip();

  // 1. Obsidian Top Header Strip
  const headerH = 196;
  ctx.fillStyle = "#121316";
  ctx.fillRect(cardX, cardY, cardW, headerH);

  // Top meta label
  ctx.fillStyle = "rgba(255,255,255,0.72)";
  ctx.font = `600 13px ${fontMono}`;
  ctx.fillText("WEBSCAN 330 · AUDIT SUMMARY CARD", cardX + 36, cardY + 42);

  // Timestamp badge
  const timeText = formatDateTimeVi(report.scannedAtIso);
  ctx.font = `500 12px ${fontMono}`;
  const timeW = ctx.measureText(timeText).width + 24;
  drawRoundedRect(ctx, cardX + cardW - 36 - timeW, cardY + 24, timeW, 28, 6);
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.fillText(timeText, cardX + cardW - 36 - timeW + 12, cardY + 42);

  // Company & CEO
  const companyDisplay = prospect.companyName.trim() || report.domain;
  const ceoDisplay = prospect.ceoName.trim()
    ? `${prospect.ceoTitle || "Anh/Chị"} ${prospect.ceoName.trim()}`
    : "Ban Giám Đốc / CEO";

  ctx.fillStyle = "#FFFFFF";
  ctx.font = `700 30px ${fontSans}`;
  ctx.fillText(truncateText(ctx, companyDisplay, 760), cardX + 36, cardY + 104);

  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.font = `500 16px ${fontSans}`;
  ctx.fillText(
    truncateText(
      ctx,
      `Kính gửi: ${ceoDisplay}  ·  ${report.domain}  ·  ${report.industryLabel}`,
      780
    ),
    cardX + 36,
    cardY + 138
  );

  // Risk tier badge in header
  const tierText = report.riskTier.toUpperCase();
  ctx.font = `700 12px ${fontMono}`;
  const tierW = ctx.measureText(tierText).width + 22;
  drawRoundedRect(ctx, cardX + 36, cardY + 154, tierW, 24, 12);
  ctx.fillStyle =
    report.score < 45
      ? "rgba(220,38,38,0.28)"
      : report.score < 68
      ? "rgba(217,119,6,0.28)"
      : "rgba(5,150,105,0.28)";
  ctx.fill();
  ctx.fillStyle =
    report.score < 45 ? "#FCA5A5" : report.score < 68 ? "#FCD34D" : "#6EE7B7";
  ctx.fillText(tierText, cardX + 47, cardY + 170);

  // Score Radial Ring on top-right
  const cx = cardX + cardW - 104;
  const cy = cardY + 114;
  const radius = 50;

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.lineWidth = 8;
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.stroke();

  const scoreRatio = Math.max(0, Math.min(100, report.score)) / 100;
  ctx.beginPath();
  ctx.arc(
    cx,
    cy,
    radius,
    -Math.PI / 2,
    -Math.PI / 2 + Math.PI * 2 * scoreRatio
  );
  ctx.lineWidth = 8;
  ctx.lineCap = "round";
  ctx.strokeStyle =
    report.score < 45 ? "#EF4444" : report.score < 70 ? "#F59E0B" : "#10B981";
  ctx.stroke();

  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.font = `700 32px ${fontMono}`;
  ctx.fillText(String(report.score), cx, cy + 8);
  ctx.fillStyle = "rgba(255,255,255,0.68)";
  ctx.font = `500 12px ${fontMono}`;
  ctx.fillText("/100 ĐIỂM", cx, cy + 28);
  ctx.textAlign = "left";

  // 2. KPI Strip (2 Columns)
  const kpiY = cardY + headerH;
  const kpiH = 104;
  ctx.fillStyle = "#F6F6F4";
  ctx.fillRect(cardX, kpiY, cardW, kpiH);

  // Bottom border + center divider
  ctx.strokeStyle = "#E5E5E2";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cardX, kpiY + kpiH);
  ctx.lineTo(cardX + cardW, kpiY + kpiH);
  ctx.moveTo(cardX + cardW / 2, kpiY);
  ctx.lineTo(cardX + cardW / 2, kpiY + kpiH);
  ctx.stroke();

  // Left KPI: Penalty range
  ctx.fillStyle = "#737882";
  ctx.font = `600 12px ${fontSans}`;
  ctx.fillText("KHUNG RỦI RO XỬ PHẠT HÀNH CHÍNH (NĐ 330/2026)", cardX + 36, kpiY + 34);

  ctx.fillStyle = "#DC2626";
  ctx.font = `700 26px ${fontMono}`;
  ctx.fillText(
    formatVndRange(report.fineMinVnd, report.fineMaxVnd),
    cardX + 36,
    kpiY + 74
  );

  // Right KPI: Violations & Trackers
  const rightX = cardX + cardW / 2 + 36;
  ctx.fillStyle = "#737882";
  ctx.font = `600 12px ${fontSans}`;
  ctx.fillText("VI PHẠM & TRACKER BÊN THỨ BA PHÁT HIỆN", rightX, kpiY + 34);

  const crossBorderCount = report.trackers.filter((t) => t.requiresTia).length;
  ctx.fillStyle = "#121316";
  ctx.font = `700 24px ${fontMono}`;
  ctx.fillText(
    `${report.violations.length} lỗi trọng yếu · ${crossBorderCount} luồng xuyên biên giới`,
    rightX,
    kpiY + 74
  );

  // 3. Top 3 Findings List
  const listY = kpiY + kpiH + 22;
  ctx.fillStyle = "#4B5059";
  ctx.font = `700 12px ${fontSans}`;
  ctx.fillText("TOP RỦI RO TRỌNG YẾU CẦN XỬ LÝ NGAY", cardX + 36, listY + 12);

  const topViolations = report.violations.slice(0, 3);
  const rowH = 98;
  topViolations.forEach((v, idx) => {
    const ry = listY + 28 + idx * rowH;

    // Row divider
    if (idx > 0) {
      ctx.strokeStyle = "#E5E5E2";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cardX + 36, ry - 8);
      ctx.lineTo(cardX + cardW - 36, ry - 8);
      ctx.stroke();
    }

    // Severity Pill
    const sevColor =
      v.severity === "critical"
        ? "#DC2626"
        : v.severity === "high"
        ? "#D97706"
        : "#4B5059";
    const sevBg =
      v.severity === "critical"
        ? "#FEF2F2"
        : v.severity === "high"
        ? "#FFFBEB"
        : "#F6F6F4";
    const sevLabel =
      v.severity === "critical"
        ? "NGHIÊM TRỌNG"
        : v.severity === "high"
        ? "CẢNH BÁO CAO"
        : "CẦN BỔ SUNG";

    drawRoundedRect(ctx, cardX + 36, ry + 6, 118, 24, 12);
    ctx.fillStyle = sevBg;
    ctx.fill();
    ctx.strokeStyle = sevColor;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = sevColor;
    ctx.font = `700 10.5px ${fontMono}`;
    ctx.textAlign = "center";
    ctx.fillText(sevLabel, cardX + 36 + 59, ry + 22);
    ctx.textAlign = "left";

    // Violation title
    ctx.fillStyle = "#121316";
    ctx.font = `700 17px ${fontSans}`;
    ctx.fillText(
      truncateText(ctx, `#${idx + 1}. ${v.title}`, 640),
      cardX + 170,
      ry + 24
    );

    // Legal clauses
    ctx.fillStyle = "#4B5059";
    ctx.font = `500 13px ${fontMono}`;
    ctx.fillText(
      truncateText(
        ctx,
        `${v.ruleCode} · ${v.legalClause} · ${v.penaltyClause}`,
        700
      ),
      cardX + 170,
      ry + 50
    );

    // Short form copy fix hint
    ctx.fillStyle = "#737882";
    ctx.font = `400 12.5px ${fontSans}`;
    ctx.fillText(
      truncateText(ctx, `Khuyến nghị: ${v.formCopyFix}`, 740),
      cardX + 170,
      ry + 73
    );

    // Fine range right aligned
    ctx.textAlign = "right";
    ctx.fillStyle = "#DC2626";
    ctx.font = `700 15px ${fontMono}`;
    ctx.fillText(
      `${formatVnd(v.fineMinVnd)} – ${formatVnd(v.fineMaxVnd)}`,
      cardX + cardW - 36,
      ry + 24
    );
    ctx.textAlign = "left";
  });

  // 4. Footer Bar
  const footH = 54;
  const footY = cardY + cardH - footH;
  ctx.fillStyle = "#F6F6F4";
  ctx.fillRect(cardX, footY, cardW, footH);
  ctx.strokeStyle = "#E5E5E2";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cardX, footY);
  ctx.lineTo(cardX + cardW, footY);
  ctx.stroke();

  ctx.fillStyle = "#4B5059";
  ctx.font = `500 12.5px ${fontSans}`;
  ctx.fillText(
    "Khung đối chiếu: Luật 91/2025/QH15 · Nghị định 356/2025/NĐ-CP · Nghị định 330/2026/NĐ-CP",
    cardX + 36,
    footY + 32
  );

  ctx.textAlign = "right";
  ctx.fillStyle = "#121316";
  ctx.font = `700 12.5px ${fontMono}`;
  ctx.fillText("WEBSCAN 330 · EXECUTIVE AUDIT CARD", cardX + cardW - 36, footY + 32);
  ctx.textAlign = "left";

  ctx.restore();

  // Trigger download
  const safeDomain = report.domain.replace(/[^a-zA-Z0-9.-]/g, "-");
  const dataUrl = canvas.toDataURL("image/png");
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = `webscan330-audit-card-${safeDomain}.png`;
  link.click();
}
