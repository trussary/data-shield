import type { PolicyConfig, ScanReport } from "@/features/webscan/types/scanner";
import { generateDocxBytes, type DocxSection } from "@/features/webscan/lib/docx-builder";
import { escapeHtml, formatVndRange } from "@/features/webscan/lib/formatters";
import { getRemediationMeta } from "@/features/webscan/lib/remediation";

export interface DpiaConfig {
  processingStartDate: string; // YYYY-MM-DD
  userScale: string;
  legalRepresentative: string;
  dpoName: string;
  securityMeasures: string[];
  hasCrossBorder: boolean;
}

export interface A05DeadlineInfo {
  deadlineDate: string; // DD/MM/YYYY
  deadlineIso: string; // YYYY-MM-DD
  daysRemaining: number;
  status: "safe" | "urgent" | "overdue";
}

export interface GeneratedDpiaDocument {
  title: string;
  subtitle: string;
  sections: DocxSection[];
}

export const DEFAULT_SECURITY_MEASURES = [
  "Mã hóa truyền tải TLS 1.3 / HTTPS kèm chính sách HSTS trên toàn bộ tên miền",
  "Phân quyền truy cập tối thiểu (RBAC) và xác thực đa yếu tố (MFA) cho tài khoản quản trị",
  "Ghi nhật ký đồng ý của chủ thể dữ liệu (Consent Log) có dấu thời gian & phiên bản chính sách",
  "Ẩn danh hóa / che giấu dữ liệu định danh (PII Redaction) trước khi gửi tới dịch vụ AI bên thứ ba",
  "Cơ chế kiểm soát Cookie Consent Gate chặn tracker quảng cáo & phân tích trước opt-in",
];

function formatDateViFromDate(d: Date): string {
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function computeA05Deadline(startDateIso: string): A05DeadlineInfo {
  const parts = startDateIso.split("-").map(Number);
  let start: Date;
  if (parts.length === 3 && !parts.some((n) => Number.isNaN(n))) {
    start = new Date(parts[0], parts[1] - 1, parts[2]);
  } else {
    start = new Date();
  }

  const deadline = new Date(start.getTime());
  deadline.setDate(deadline.getDate() + 60);

  const today = new Date();
  const todayMidnight = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );
  const diffMs = deadline.getTime() - todayMidnight.getTime();
  const daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  const status: A05DeadlineInfo["status"] =
    daysRemaining < 0 ? "overdue" : daysRemaining <= 15 ? "urgent" : "safe";

  const isoY = deadline.getFullYear();
  const isoM = String(deadline.getMonth() + 1).padStart(2, "0");
  const isoD = String(deadline.getDate()).padStart(2, "0");

  return {
    deadlineDate: formatDateViFromDate(deadline),
    deadlineIso: `${isoY}-${isoM}-${isoD}`,
    daysRemaining,
    status,
  };
}

export function buildDpiaTiaDocument(
  report: ScanReport,
  policyConfig: PolicyConfig,
  dpiaConfig: DpiaConfig
): GeneratedDpiaDocument {
  const company = policyConfig.companyName.trim() || `Đơn vị chủ quản ${report.domain}`;
  const taxCode = policyConfig.taxCode.trim() || "Đang cập nhật";
  const dpoEmail = policyConfig.dpoEmail.trim() || `dpo@${report.domain}`;
  const dpoPhone = policyConfig.dpoPhone.trim() || "Đang cập nhật";
  const hq = policyConfig.headquarters.trim() || "Việt Nam";
  const deadline = computeA05Deadline(dpiaConfig.processingStartDate);
  const crossBorderTrackers = report.trackers.filter((t) => t.requiresTia);
  const domesticTrackers = report.trackers.filter((t) => !t.requiresTia);

  const tiaBullets =
    crossBorderTrackers.length > 0
      ? crossBorderTrackers.map(
          (t) =>
            `${t.vendor} (${t.endpoint}) — Máy chủ tại ${t.region} [${t.countryCode}] | Nhóm: ${t.category} | Trạng thái quét: ${
              t.firedBeforeOptIn ? "Kích hoạt trước opt-in (Cần gắn Cookie Gate)" : "Sau opt-in"
            } | Nghĩa vụ: Lập Hồ sơ TIA gửi Cục A05.`
        )
      : [
          "Không phát hiện kịch bản gửi dữ liệu xuyên biên giới tại thời điểm quét tự động. Đơn vị vẫn cần rà soát bổ sung các kết nối backend (Cloud/Email/CRM) nếu lưu trữ ngoài lãnh thổ Việt Nam.",
        ];

  if (domesticTrackers.length > 0) {
    domesticTrackers.forEach((t) => {
      tiaBullets.push(
        `${t.vendor} (${t.endpoint}) — Hạ tầng nội địa ${t.region} [VN] | Nhóm: ${t.category} | Không thuộc diện chuyển dữ liệu ra nước ngoài.`
      );
    });
  }

  const riskMatrixBullets =
    report.violations.length > 0
      ? report.violations.map((v, idx) => {
          const meta = getRemediationMeta(v.ruleCode);
          return `#${idx + 1} [${v.ruleCode}] ${v.title} — Khung phạt NĐ 330: ${formatVndRange(
            v.fineMinVnd,
            v.fineMaxVnd
          )} (${v.legalClause}) | Phụ trách: ${meta.ownerRole} (${meta.effortLabel}) | Hành động: ${v.formCopyFix}`;
        })
      : [
          "Không phát hiện lỗi nghiêm trọng trong lần quét hiện tại. Duy trì kiểm tra định kỳ hàng quý.",
        ];

  const sections: DocxSection[] = [
    {
      heading: "PHẦN I. THÔNG TIN BÊN KIỂM SOÁT DỮ LIỆU & ĐẦU MỐI DPO",
      paragraphs: [
        `Tên tổ chức / doanh nghiệp: ${company} (Mã số thuế: ${taxCode}).`,
        `Người đại diện theo pháp luật: ${dpiaConfig.legalRepresentative || "Giám đốc / Người đại diện pháp luật"}.`,
        `Địa chỉ trụ sở chính: ${hq}.`,
        `Nhân sự / Bộ phận Bảo vệ Dữ liệu Cá nhân (DPO): ${dpiaConfig.dpoName || "Bộ phận BVDLCN"} — Email: ${dpoEmail} | Hotline: ${dpoPhone}.`,
        `Ngày bắt đầu xử lý dữ liệu: ${dpiaConfig.processingStartDate || "Chưa khai báo"} | Hạn nộp Hồ sơ DPIA/TIA tới Cục A05 (60 ngày theo Điều 24–25 Luật 91/2025 & NĐ 356): ${deadline.deadlineDate} (${
          deadline.daysRemaining >= 0
            ? `Còn ${deadline.daysRemaining} ngày`
            : `Quá hạn ${Math.abs(deadline.daysRemaining)} ngày`
        }).`,
      ],
    },
    {
      heading: "PHẦN II. HỆ THỐNG THÔNG TIN, QUY MÔ & MỤC ĐÍCH XỬ LÝ DỮ LIỆU",
      paragraphs: [
        `Tên miền & Hệ thống đánh giá: https://${report.domain} (Lĩnh vực: ${report.industryLabel}).`,
        `Quy mô chủ thể dữ liệu ước tính: ${dpiaConfig.userScale || "10.000 – 50.000 người dùng / năm"}.`,
        `Thông số kỹ thuật ghi nhận qua WebScan 330: ${report.telemetry.formCount} biểu mẫu thu thập, ${
          report.telemetry.piiInputCount ?? 0
        } trường nhập liệu PII, ${report.trackers.length} dịch vụ bên thứ ba, điểm tuân thủ hiện tại ${report.score}/100.`,
      ],
      bullets: [
        "Thực hiện giao dịch, đặt lịch, cung cấp dịch vụ và hỗ trợ khách hàng theo hợp đồng.",
        "Gửi thông tin ưu đãi, chăm sóc khách hàng qua Zalo/Email (tách đồng ý độc lập, không gộp mục đích).",
        "Phân tích hiệu năng hệ thống và tối ưu quảng cáo (chỉ kích hoạt sau khi chủ thể xác nhận Cookie Consent).",
      ],
    },
    {
      heading: "PHẦN III. PHÂN LOẠI DỮ LIỆU CÁ NHÂN CƠ BẢN & NHẠY CẢM (ĐIỀU 2 & ĐIỀU 11 LUẬT 91/2025)",
      paragraphs: [
        `Thời hạn lưu trữ áp dụng: ${policyConfig.retentionPeriod}.`,
        policyConfig.sensitiveDataFields.length > 0
          ? "Hệ thống có xử lý Dữ liệu cá nhân nhạy cảm — Bắt buộc áp dụng cơ chế đồng ý tách biệt, mã hóa tăng cường và chỉ định bộ phận bảo vệ DLCN chuyên trách:"
          : "Hệ thống chủ yếu xử lý Dữ liệu cá nhân cơ bản; không ghi nhận nhóm dữ liệu nhạy cảm được khai báo thêm:",
      ],
      bullets: [
        ...policyConfig.basicDataFields.map((f) => `[DLCN Cơ bản] ${f}`),
        ...policyConfig.sensitiveDataFields.map((f) => `[DLCN Nhạy cảm — Điều 11] ${f}`),
      ],
    },
    {
      heading: "PHẦN IV. ĐÁNH GIÁ TÁC ĐỘNG CHUYỂN DỮ LIỆU RA NƯỚC NGOÀI (TIA — ĐIỀU 25 LUẬT 91/2025)",
      paragraphs: [
        dpiaConfig.hasCrossBorder || crossBorderTrackers.length > 0
          ? `Ghi nhận ${crossBorderTrackers.length} luồng dữ liệu kết nối tới máy chủ ngoài lãnh thổ Việt Nam. Đơn vị lập phần Đánh giá Tác động Chuyển dữ liệu ra nước ngoài (TIA) và cam kết duy trì ràng buộc hợp đồng bảo vệ dữ liệu với bên nhận tại nước ngoài:`
          : "Hiện chưa ghi nhận luồng chuyển dữ liệu ra nước ngoài ở tầng trình duyệt. Danh mục dịch vụ đã rà soát:",
      ],
      bullets: tiaBullets,
    },
    {
      heading: "PHẦN V. MA TRẬN RỦI RO KỸ THUẬT & KẾ HOẠCH KHẮC PHỤC THEO NĐ 330/2026",
      paragraphs: [
        `Tổng mức rủi ro xử phạt hành chính ước tính trước khi khắc phục: ${formatVndRange(
          report.fineMinVnd,
          report.fineMaxVnd
        )} (${report.violations.length} hạng mục vi phạm phát hiện trên ${report.domain}).`,
        "Danh mục rủi ro và kế hoạch vá lỗi phân công cho từng bộ phận:",
      ],
      bullets: riskMatrixBullets,
    },
    {
      heading: "PHẦN VI. BIỆN PHÁP BẢO VỆ, ỨNG PHÓ SỰ CỐ 72H & BẢO ĐẢM QUYỀN CHỦ THỂ 48H",
      paragraphs: [
        `Kênh tiếp nhận yêu cầu rút đồng ý / xóa dữ liệu (DSAR): ${policyConfig.withdrawalChannel || dpoEmail}. Cam kết xử lý tối đa 48 giờ theo Điều 12 NĐ 356/2025/NĐ-CP.`,
        "Quy trình ứng phó sự cố rò rỉ dữ liệu: Cô lập hệ thống trong 4 giờ, đánh giá phạm vi ảnh hưởng và gửi thông báo tới Cục An ninh mạng và phòng, chống tội phạm sử dụng công nghệ cao (Cục A05 — Bộ Công an) trong vòng 72 giờ kể từ khi xảy ra vi phạm (Điều 27 Luật 91/2025/QH15).",
      ],
      bullets:
        dpiaConfig.securityMeasures.length > 0
          ? dpiaConfig.securityMeasures
          : DEFAULT_SECURITY_MEASURES,
    },
  ];

  return {
    title: "HỒ SƠ ĐÁNH GIÁ TÁC ĐỘNG XỬ LÝ & CHUYỂN DỮ LIỆU RA NƯỚC NGOÀI (DPIA & TIA)",
    subtitle: `Đơn vị: ${company} (${report.domain}) · Căn cứ Luật 91/2025/QH15, NĐ 356/2025/NĐ-CP & NĐ 330/2026/NĐ-CP · Nộp Cục A05 trước ${deadline.deadlineDate}`,
    sections,
  };
}

export function generateDpiaTiaDocx(
  report: ScanReport,
  policyConfig: PolicyConfig,
  dpiaConfig: DpiaConfig
): Uint8Array {
  const doc = buildDpiaTiaDocument(report, policyConfig, dpiaConfig);
  return generateDocxBytes(doc.title, doc.subtitle, doc.sections);
}

export function renderDpiaTiaHtml(
  report: ScanReport,
  policyConfig: PolicyConfig,
  dpiaConfig: DpiaConfig
): string {
  const doc = buildDpiaTiaDocument(report, policyConfig, dpiaConfig);
  const bodyHtml = doc.sections
    .map((sec) => {
      const pHtml = sec.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join("\n");
      const ulHtml =
        sec.bullets && sec.bullets.length > 0
          ? `<ul>\n${sec.bullets.map((b) => `  <li>${escapeHtml(b)}</li>`).join("\n")}\n</ul>`
          : "";
      return `<section>\n  <h2>${escapeHtml(sec.heading)}</h2>\n  ${pHtml}\n  ${ulHtml}\n</section>`;
    })
    .join("\n\n");

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(doc.title)} — ${escapeHtml(report.domain)}</title>
  <style>
    @page { size: A4; margin: 18mm; }
    body { font-family: "Be Vietnam Pro", system-ui, -apple-system, sans-serif; color: #121316; background: #F6F6F4; margin: 0; padding: 32px 16px; line-height: 1.65; }
    article { max-width: 860px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E5E5E2; border-radius: 10px; padding: 40px; }
    .gov-head { text-align: center; margin-bottom: 20px; font-size: 13px; }
    .gov-head strong { display: block; text-transform: uppercase; }
    h1 { font-size: 19px; margin: 12px 0 8px; letter-spacing: -0.02em; text-align: center; }
    .subtitle { font-size: 12.5px; color: #4B5059; text-align: center; margin-bottom: 28px; padding-bottom: 16px; border-bottom: 1px solid #E5E5E2; }
    h2 { font-size: 14px; margin: 22px 0 8px; color: #121316; border-left: 3px solid #121316; padding-left: 10px; }
    p, li { font-size: 13.5px; color: #2C3038; }
    ul { padding-left: 20px; margin: 8px 0 12px; }
    li { margin-bottom: 6px; }
    .sign-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-top: 36px; text-align: center; font-size: 13px; }
    footer { margin-top: 32px; padding-top: 14px; border-top: 1px solid #E5E5E2; font-size: 11.5px; color: #737882; }
    @media print { body { background: #FFF; padding: 0; } article { border: none; padding: 0; } }
  </style>
</head>
<body>
  <article>
    <div class="gov-head">
      <strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong>
      <span>Độc lập - Tự do - Hạnh phúc</span>
    </div>
    <h1>${escapeHtml(doc.title)}</h1>
    <div class="subtitle">${escapeHtml(doc.subtitle)}</div>
    ${bodyHtml}
    <div class="sign-grid">
      <div>
        <strong>NGƯỜI LẬP HỒ SƠ (DPO)</strong>
        <p style="margin-top:48px;">${escapeHtml(dpiaConfig.dpoName || "Bộ phận BVDLCN")}</p>
      </div>
      <div>
        <strong>ĐẠI DIỆN THEO PHÁP LUẬT</strong>
        <p style="margin-top:48px;">${escapeHtml(dpiaConfig.legalRepresentative || "Giám đốc / Tổng Giám đốc")}</p>
      </div>
    </div>
    <footer>Hồ sơ mẫu chuẩn hóa cấu trúc DPIA &amp; TIA (Luật 91/2025/QH15 &amp; NĐ 356/2025/NĐ-CP) khởi tạo từ WebScan 330.</footer>
  </article>
</body>
</html>`;
}
