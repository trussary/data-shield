import type { PolicyConfig } from "@/features/webscan/types/scanner";
import { escapeHtml } from "@/features/webscan/lib/formatters";
import { generateDocxBytes, type DocxSection } from "@/features/webscan/lib/docx-builder";

export const BASIC_DATA_OPTIONS = [
  "Họ và tên, ngày tháng năm sinh",
  "Số điện thoại và địa chỉ Email",
  "Địa chỉ giao hàng / nơi cư trú",
  "Lịch sử đơn hàng, hành vi duyệt web & Cookie",
  "Địa chỉ IP, thiết bị truy cập & mã định danh quảng cáo",
];

export const SENSITIVE_DATA_OPTIONS = [
  "Tình trạng sức khỏe, hồ sơ bệnh án / nha khoa",
  "Hình ảnh khuôn mặt, sinh trắc học hoặc X-quang",
  "Thông tin tài khoản ngân hàng, lịch sử thanh toán",
  "Dữ liệu vị trí địa lý chính xác (GPS)",
  "Dữ liệu học tập của trẻ em / học viên dưới 16 tuổi",
];

export const THIRD_PARTY_CLOUD_OPTIONS = [
  "Meta Platforms (Meta Pixel / Conversions API - Hoa Kỳ)",
  "Google LLC (Google Analytics 4 / Tag Manager / Google Sheets - Singapore & Hoa Kỳ)",
  "TikTok Pte. Ltd. (TikTok Pixel - Singapore)",
  "OpenAI / Anthropic API (Xử lý ngôn ngữ AI đã ẩn danh - Hoa Kỳ)",
  "Amazon Web Services / Cloudflare (Hạ tầng lưu trữ & CDN - Singapore)",
  "Đơn vị vận chuyển & cổng thanh toán nội địa (VNPay, MoMo, GHN, GHTK)",
];

export interface GeneratedPolicyDocument {
  title: string;
  subtitle: string;
  effectiveDate: string;
  sections: DocxSection[];
}

function formatCurrentDateVi(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, "0");
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const yyyy = now.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function buildPolicyDocument(config: PolicyConfig): GeneratedPolicyDocument {
  const effectiveDate = formatCurrentDateVi();
  const company = config.companyName.trim() || "Doanh nghiệp Chủ quản";
  const domain = config.domain.trim() || "website.vn";
  const dpoEmail = config.dpoEmail.trim() || `dpo@${domain}`;
  const dpoPhone = config.dpoPhone.trim() || "1900-xxxx";
  const hq = config.headquarters.trim() || "TP. Hồ Chí Minh, Việt Nam";

  const sections: DocxSection[] = [
    {
      heading: "1. Thông tin Bên Kiểm soát & Xử lý Dữ liệu Cá nhân",
      paragraphs: [
        `Đơn vị chủ quản: ${company} (MST: ${config.taxCode || "Đang cập nhật"}).`,
        `Nền tảng áp dụng: https://${domain} và các ứng dụng, biểu mẫu trực tuyến liên quan.`,
        `Trụ sở: ${hq}. Bộ phận Bảo vệ Dữ liệu Cá nhân (DPO): ${dpoEmail} | Hotline: ${dpoPhone}.`,
        "Thông báo này được ban hành nhằm tuân thủ Luật Bảo vệ Dữ liệu Cá nhân số 91/2025/QH15 và Nghị định 356/2025/NĐ-CP.",
      ],
    },
    {
      heading: "2. Loại Dữ liệu Cá nhân được thu thập",
      paragraphs: [
        "Dữ liệu cá nhân cơ bản (Điều 2 Luật 91/2025):",
      ],
      bullets:
        config.basicDataFields.length > 0
          ? config.basicDataFields
          : ["Họ và tên, số điện thoại, địa chỉ email phục vụ liên hệ giao dịch."],
    },
    {
      heading: "3. Dữ liệu Cá nhân Nhạy cảm & Cơ chế đồng ý riêng",
      paragraphs:
        config.sensitiveDataFields.length > 0
          ? [
              "Chúng tôi chỉ thu thập các nhóm Dữ liệu cá nhân nhạy cảm dưới đây khi có sự đồng ý riêng biệt, rõ ràng của Chủ thể dữ liệu (Điều 11 Luật 91/2025 & Điều 8 NĐ 356):",
            ]
          : [
              "Website hiện không chủ động thu thập Dữ liệu cá nhân nhạy cảm. Trường hợp phát sinh, chúng tôi sẽ thông báo và xin đồng ý tách biệt trước khi xử lý.",
            ],
      bullets: config.sensitiveDataFields,
    },
    {
      heading: "4. Mục đích xử lý & Nguyên tắc không gộp đồng ý",
      paragraphs: [
        "Mọi mục đích xử lý đều được liệt kê tách biệt tại biểu mẫu và không sử dụng ô đánh dấu sẵn (Pre-ticked checkbox) theo Điều 6 Nghị định 356/2025/NĐ-CP:",
      ],
      bullets: [
        "Thực hiện giao dịch, giao hàng, chăm sóc khách hàng và xuất hóa đơn theo yêu cầu.",
        "Gửi thông báo khuyến mãi, tiếp thị qua Zalo/Email (chỉ thực hiện khi khách hàng chủ động tích chọn mục đích riêng).",
        "Đo lường hiệu năng và tối ưu trải nghiệm (chỉ nạp Cookie/Pixel bên thứ ba sau khi người dùng xác nhận trên Cookie Banner).",
      ],
    },
    {
      heading: "5. Chuyển dữ liệu ra nước ngoài & Bên thứ ba liên quan (Điều 25 Luật 91/2025)",
      paragraphs: [
        config.crossBorderTransfer
          ? "Một phần dữ liệu có thể được xử lý qua hạ tầng đám mây hoặc công cụ phân tích của đối tác đặt máy chủ ngoài lãnh thổ Việt Nam. Đơn vị cam kết lập Hồ sơ Đánh giá tác động chuyển dữ liệu cá nhân ra nước ngoài (TIA) gửi Cục A05 theo Điều 19–20 Nghị định 356/2025/NĐ-CP:"
          : "Toàn bộ dữ liệu khách hàng được ưu tiên lưu trữ tại trung tâm dữ liệu đặt trong lãnh thổ Việt Nam. Danh sách đối tác xử lý liên quan:",
      ],
      bullets:
        config.thirdPartyClouds.length > 0
          ? config.thirdPartyClouds
          : ["Hạ tầng máy chủ và đối tác vận hành nội địa tại Việt Nam."],
    },
    {
      heading: "6. Thời gian lưu trữ & Biện pháp bảo vệ kỹ thuật",
      paragraphs: [
        `Thời gian lưu trữ dữ liệu: ${config.retentionPeriod}. Hết thời hạn này hoặc khi nhận yêu cầu xóa hợp lệ, dữ liệu sẽ được xóa vĩnh viễn hoặc khử định danh không thể khôi phục.`,
        "Biện pháp bảo vệ: Mã hóa truyền tải TLS/HTTPS kèm HSTS, phân quyền truy cập tối thiểu, ghi nhật ký đồng ý (Consent Log) và ẩn danh dữ liệu định danh (PII Redaction) trước khi đưa vào công cụ AI.",
      ],
    },
    {
      heading: "7. Quyền của Chủ thể dữ liệu & Cơ chế Rút đồng ý trong 48 giờ",
      paragraphs: [
        "Chủ thể dữ liệu có đầy đủ quyền được biết, đồng ý, truy cập, chỉnh sửa, yêu cầu cung cấp, hạn chế xử lý, phản đối và yêu cầu xóa dữ liệu theo Điều 4 & Điều 10 Luật 91/2025/QH15.",
        `Kênh tiếp nhận yêu cầu rút đồng ý / xóa dữ liệu: ${config.withdrawalChannel || dpoEmail}.`,
        "Cam kết thời gian phản hồi và chấm dứt xử lý: Trong vòng 48 giờ làm việc kể từ khi tiếp nhận yêu cầu hợp lệ (Điều 12 Nghị định 356/2025/NĐ-CP).",
      ],
    },
    {
      heading: "8. Thông báo & Ứng phó sự cố vi phạm Dữ liệu Cá nhân trong 72 giờ",
      paragraphs: [
        "Khi phát hiện dấu hiệu truy cập trái phép, rò rỉ hoặc mất an toàn dữ liệu cá nhân, Đơn vị sẽ ngay lập tức kích hoạt quy trình cô lập hệ thống, đánh giá phạm vi ảnh hưởng và khắc phục sự cố.",
        "Theo Điều 27 Luật 91/2025/QH15 và Nghị định 356/2025/NĐ-CP, Đơn vị cam kết lập biên bản và gửi thông báo vi phạm tới Cục An ninh mạng và phòng, chống tội phạm sử dụng công nghệ cao (Cục A05 — Bộ Công an) chậm nhất 72 giờ sau khi xảy ra sự cố, đồng thời thông báo kịp thời cho các Chủ thể dữ liệu bị ảnh hưởng.",
      ],
      bullets: [
        "Bước 1 (0–4h): Cô lập nguồn rò rỉ, thu hồi phiên/token bị ảnh hưởng và lưu giữ nhật ký truy vết.",
        "Bước 2 (4–48h): Đánh giá loại DLCN bị tác động, số lượng chủ thể và triển khai biện pháp giảm thiểu thiệt hại.",
        "Bước 3 (Trước 72h): Gửi thông báo chính thức tới Cục A05 và hướng dẫn bảo vệ tài khoản cho khách hàng.",
      ],
    },
    {
      heading: "9. Bảo vệ dữ liệu trẻ em dưới 16 tuổi & Xử lý tự động bằng AI",
      paragraphs: [
        "Đối với trẻ em / học viên dưới 16 tuổi (Điều 20 Luật 91/2025/QH15 & Điều 11 NĐ 356): Hệ thống chỉ xử lý dữ liệu khi đã xác minh độ tuổi và có sự đồng ý xác thực của cha, mẹ hoặc người giám hộ hợp pháp (cùng sự đồng ý của trẻ từ đủ 7 tuổi trở lên).",
        "Đối với hoạt động phân tích, gợi ý hoặc chấm điểm tự động bằng trí tuệ nhân tạo (AI — Điều 21 Luật 91/2025 & Điều 10 NĐ 356): Dữ liệu định danh (họ tên, SĐT, email, CCCD) được khử định danh (PII Redaction) trước khi truyền tới mô hình AI. Chủ thể dữ liệu có quyền từ chối xử lý tự động và yêu cầu rà soát thủ công bất kỳ lúc nào.",
      ],
    },
    {
      heading: "10. Hiệu lực thi hành, Sửa đổi & Giải quyết khiếu nại",
      paragraphs: [
        `Thông báo này có hiệu lực kể từ ngày ${effectiveDate} và thay thế các phiên bản chính sách bảo mật trước đây công bố trên https://${domain}.`,
        "Khi có thay đổi về mục đích xử lý, danh mục bên thứ ba hoặc quy định pháp luật, Đơn vị sẽ công bố bản cập nhật trên website và thông báo trước tới Chủ thể dữ liệu để xác nhận lại sự đồng ý đối với các nội dung mới.",
        `Mọi thắc mắc, khiếu nại liên quan đến bảo vệ dữ liệu cá nhân xin gửi về Bộ phận DPO qua email ${dpoEmail} hoặc hotline ${dpoPhone}. Trường hợp chưa thống nhất, Chủ thể dữ liệu có quyền khiếu nại tới cơ quan quản lý nhà nước có thẩm quyền theo quy định pháp luật Việt Nam.`,
      ],
    },
  ];

  return {
    title: "THÔNG BÁO XỬ LÝ & BẢO VỆ DỮ LIỆU CÁ NHÂN",
    subtitle: `Áp dụng cho ${company} (${domain}) — Hiệu lực từ ${effectiveDate} · Chuẩn Luật 91/2025/QH15 & NĐ 356/2025/NĐ-CP`,
    effectiveDate,
    sections,
  };
}

export function renderPolicyHtml(config: PolicyConfig): string {
  const doc = buildPolicyDocument(config);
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
  <title>${escapeHtml(doc.title)} — ${escapeHtml(config.domain)}</title>
  <style>
    body { font-family: "Be Vietnam Pro", system-ui, -apple-system, sans-serif; color: #121316; background: #F6F6F4; margin: 0; padding: 32px 16px; line-height: 1.65; }
    article { max-width: 820px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E5E5E2; border-radius: 10px; padding: 40px; }
    h1 { font-size: 22px; margin: 0 0 8px; letter-spacing: -0.02em; }
    .subtitle { font-size: 13px; color: #4B5059; margin-bottom: 28px; padding-bottom: 16px; border-bottom: 1px solid #E5E5E2; }
    h2 { font-size: 15px; margin: 24px 0 8px; color: #121316; }
    p, li { font-size: 14px; color: #2C3038; }
    ul { padding-left: 20px; margin: 8px 0 12px; }
    li { margin-bottom: 4px; }
    footer { margin-top: 32px; padding-top: 16px; border-top: 1px solid #E5E5E2; font-size: 12px; color: #737882; }
  </style>
</head>
<body>
  <article>
    <h1>${escapeHtml(doc.title)}</h1>
    <div class="subtitle">${escapeHtml(doc.subtitle)}</div>
    ${bodyHtml}
    <footer>Tài liệu được khởi tạo chuẩn hóa cấu trúc Luật 91/2025/QH15 &amp; NĐ 356/2025/NĐ-CP bởi WebScan 330.</footer>
  </article>
</body>
</html>`;
}

export function generatePolicyDocx(config: PolicyConfig): Uint8Array {
  const doc = buildPolicyDocument(config);
  return generateDocxBytes(doc.title, doc.subtitle, doc.sections);
}
