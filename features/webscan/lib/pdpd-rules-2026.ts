import type { PresetId, ScanReport, Severity, Violation } from "@/features/webscan/types/scanner";

export interface PdpdRuleDefinition {
  ruleCode: string;
  severity: Severity;
  title: string;
  shortTag: string;
  legalClause: string;
  penaltyClause: string;
  fineMinVnd: number;
  fineMaxVnd: number;
  scoreDeduction: number;
  legalExplanation: string;
  defaultFormCopyFix: string;
}

/**
 * Vietnamese Personal Data Protection Legal Framework (2025-2026)
 * - Luật Bảo vệ Dữ liệu Cá nhân số 91/2025/QH15
 * - Nghị định 356/2025/NĐ-CP quy định chi tiết thi hành Luật BVDLCN
 * - Nghị định 330/2026/NĐ-CP quy định xử phạt vi phạm hành chính về BVDLCN
 */
export const PDPD_RULES_2026: Record<string, PdpdRuleDefinition> = {
  PRE_TICKED_CONSENT: {
    ruleCode: "PDPD-01",
    severity: "critical",
    title: "Checkbox đồng ý bị tích sẵn (Pre-ticked)",
    shortTag: "Đồng ý không hợp lệ",
    legalClause: "Điều 9 Luật 91/2025 & Điều 6 NĐ 356",
    penaltyClause: "Điều 14.2 NĐ 330/2026/NĐ-CP",
    fineMinVnd: 40_000_000,
    fineMaxVnd: 80_000_000,
    scoreDeduction: 22,
    legalExplanation:
      "Sự đồng ý của chủ thể dữ liệu phải được thể hiện rõ ràng, cụ thể bằng hành động chủ động. Sự im lặng hoặc ô đánh dấu sẵn không được coi là đồng ý hợp lệ.",
    defaultFormCopyFix:
      "[ ] Tôi đã đọc và đồng ý để [Tên Công Ty] xử lý họ tên, số điện thoại nhằm xác nhận đơn hàng theo Thông báo BVDLCN.",
  },
  PRE_OPTIN_CROSS_BORDER_TRACKER: {
    ruleCode: "PDPD-02",
    severity: "critical",
    title: "Tracker bắn dữ liệu ra nước ngoài trước opt-in",
    shortTag: "Chuyển dữ liệu xuyên biên giới",
    legalClause: "Điều 25 Luật 91/2025 & Điều 19 NĐ 356",
    penaltyClause: "Điều 22.3 NĐ 330/2026/NĐ-CP",
    fineMinVnd: 50_000_000,
    fineMaxVnd: 100_000_000,
    scoreDeduction: 24,
    legalExplanation:
      "Kịch bản theo dõi bên thứ ba (Meta, TikTok, Google) tự động gửi IP, cookie định danh và hành vi duyệt web tới máy chủ ngoài Việt Nam trước khi xin phép và chưa lập Hồ sơ đánh giá tác động chuyển dữ liệu ra nước ngoài (TIA).",
    defaultFormCopyFix:
      "Banner Cookie: [Chỉ giữ Cookie thiết yếu] | [Tùy chỉnh] | [Đồng ý đo lường & quảng cáo] — Mặc định chặn hoàn toàn script marketing cho tới khi người dùng bấm Đồng ý.",
  },
  BUNDLED_MARKETING_PURPOSE: {
    ruleCode: "PDPD-03",
    severity: "high",
    title: "Gộp mục đích giao dịch với quảng cáo tiếp thị",
    shortTag: "Gộp mục đích xử lý",
    legalClause: "Điều 9.4 Luật 91/2025 & Điều 6.3 NĐ 356",
    penaltyClause: "Điều 14.1 NĐ 330/2026/NĐ-CP",
    fineMinVnd: 20_000_000,
    fineMaxVnd: 40_000_000,
    scoreDeduction: 14,
    legalExplanation:
      "Khi xử lý cho nhiều mục đích khác nhau, bên kiểm soát dữ liệu phải liệt kê và cho phép chủ thể dữ liệu đồng ý độc lập từng mục đích, không ép buộc nhận tin quảng cáo kèm điều khoản mua hàng.",
    defaultFormCopyFix:
      "Tách 2 ô độc lập: (1) [ ] Đồng ý xử lý thông tin để giao hàng (Bắt buộc) — (2) [ ] Nhận ưu đãi, bản tin qua Zalo/Email (Tùy chọn).",
  },
  SENSITIVE_HEALTH_NO_SEPARATE_CONSENT: {
    ruleCode: "PDPD-04",
    severity: "critical",
    title: "Thu thập dữ liệu sức khỏe không tách đồng ý riêng",
    shortTag: "Dữ liệu cá nhân nhạy cảm",
    legalClause: "Điều 11 Luật 91/2025 & Điều 8 NĐ 356",
    penaltyClause: "Điều 17.2 NĐ 330/2026/NĐ-CP",
    fineMinVnd: 60_000_000,
    fineMaxVnd: 120_000_000,
    scoreDeduction: 26,
    legalExplanation:
      "Tình trạng sức khỏe, phim X-quang, hình ảnh khuôn mặt/răng hàm mặt là Dữ liệu cá nhân nhạy cảm. Website phải thông báo rõ đây là dữ liệu nhạy cảm và thu thập đồng ý riêng biệt kèm biện pháp bảo vệ tăng cường.",
    defaultFormCopyFix:
      "[ ] Tôi hiểu thông tin bệnh lý và hình ảnh khám là Dữ liệu cá nhân nhạy cảm và đồng ý riêng để phòng khám sử dụng cho mục đích tư vấn chuyên môn.",
  },
  FOREIGN_CLOUD_NO_TIA: {
    ruleCode: "PDPD-05",
    severity: "high",
    title: "Lưu dữ liệu khách lên Cloud nước ngoài thiếu TIA",
    shortTag: "Thiếu hồ sơ TIA 60 ngày",
    legalClause: "Điều 25 Luật 91/2025 & Điều 20 NĐ 356",
    penaltyClause: "Điều 22.2 NĐ 330/2026/NĐ-CP",
    fineMinVnd: 40_000_000,
    fineMaxVnd: 80_000_000,
    scoreDeduction: 18,
    legalExplanation:
      "Đẩy trực tiếp dữ liệu form sang Google Sheets, Airtable hoặc máy chủ đặt tại Mỹ/Singapore mà không công bố chuyển dữ liệu ra nước ngoài và không gửi Hồ sơ đánh giá tác động (TIA) tới Cục A05 trong 60 ngày.",
    defaultFormCopyFix:
      "Thông báo ngay dưới nút Gửi: Dữ liệu đăng ký có thể được đồng bộ sang hạ tầng đám mây tại Singapore/Hoa Kỳ theo Hồ sơ TIA đã đăng ký.",
  },
  AI_UNANONYMIZED_PROMPT_LEAK: {
    ruleCode: "PDPD-06",
    severity: "critical",
    title: "Đẩy dữ liệu học viên qua OpenAI API chưa ẩn danh",
    shortTag: "Xử lý AI chưa ẩn danh",
    legalClause: "Điều 21 Luật 91/2025 & Điều 10 NĐ 356",
    penaltyClause: "Điều 19.3 NĐ 330/2026/NĐ-CP",
    fineMinVnd: 60_000_000,
    fineMaxVnd: 120_000_000,
    scoreDeduction: 25,
    legalExplanation:
      "Truyền họ tên, email, điểm số hoặc bài làm định danh trực tiếp tới API mô hình AI đặt tại Hoa Kỳ mà không khử định danh (PII redaction) và không thông báo quyền từ chối xử lý tự động.",
    defaultFormCopyFix:
      "[ ] Tôi đồng ý cho phép hệ thống AI phân tích nội dung bài học đã được ẩn danh (loại bỏ họ tên, SĐT, email) để gợi ý lộ trình học tập.",
  },
  MISSING_48H_WITHDRAWAL: {
    ruleCode: "PDPD-07",
    severity: "high",
    title: "Thiếu cơ chế rút lại đồng ý & xóa dữ liệu 48h",
    shortTag: "Quyền rút đồng ý 48h",
    legalClause: "Điều 10 Luật 91/2025 & Điều 12 NĐ 356",
    penaltyClause: "Điều 15.2 NĐ 330/2026/NĐ-CP",
    fineMinVnd: 20_000_000,
    fineMaxVnd: 40_000_000,
    scoreDeduction: 14,
    legalExplanation:
      "Không cung cấp biểu mẫu điện tử, nút hủy đăng ký hoặc đầu mối tiếp nhận yêu cầu rút lại sự đồng ý, chỉnh sửa và xóa dữ liệu cá nhân trong thời hạn luật định (48 giờ - 72 giờ).",
    defaultFormCopyFix:
      "Thêm liên kết cố định tại Footer: 'Yêu cầu rút đồng ý / Xóa dữ liệu cá nhân (Xử lý trong 48h)' trỏ tới form hoặc email dpo@domain.vn.",
  },
  MISSING_PRIVACY_NOTICE: {
    ruleCode: "PDPD-08",
    severity: "high",
    title: "Thiếu Thông báo Xử lý Dữ liệu chuẩn NĐ 356",
    shortTag: "Thiếu thông báo BVDLCN",
    legalClause: "Điều 13 Luật 91/2025 & Điều 7 NĐ 356",
    penaltyClause: "Điều 13.1 NĐ 330/2026/NĐ-CP",
    fineMinVnd: 15_000_000,
    fineMaxVnd: 30_000_000,
    scoreDeduction: 16,
    legalExplanation:
      "Website không hiển thị công khai hoặc thiếu nội dung bắt buộc trong Thông báo xử lý dữ liệu cá nhân (loại dữ liệu, mục đích, thời gian lưu trữ, tổ chức liên quan, quyền chủ thể dữ liệu).",
    defaultFormCopyFix:
      "Gắn liên kết 'Chính sách Bảo vệ Dữ liệu Cá nhân (Chuẩn NĐ 356)' ở footer và ngay cạnh tất cả biểu mẫu thu thập thông tin.",
  },
  INSECURE_FORM_TRANSPORT: {
    ruleCode: "PDPD-09",
    severity: "high",
    title: "Biểu mẫu hoặc Cookie thiếu bảo vệ HTTPS/Secure",
    shortTag: "Biện pháp kỹ thuật yếu",
    legalClause: "Điều 26 Luật 91/2025 & Điều 16 NĐ 356",
    penaltyClause: "Điều 21.1 NĐ 330/2026/NĐ-CP",
    fineMinVnd: 30_000_000,
    fineMaxVnd: 60_000_000,
    scoreDeduction: 15,
    legalExplanation:
      "Biểu mẫu thu thập thông tin không ép buộc HTTPS/HSTS hoặc thiết lập Cookie phiên không có cờ Secure / SameSite, làm tăng nguy cơ rò rỉ dữ liệu cá nhân trên đường truyền.",
    defaultFormCopyFix:
      "Bật Strict-Transport-Security (HSTS), chuyển toàn bộ form action sang HTTPS và đặt cờ Secure; HttpOnly; SameSite=Lax cho cookie phiên.",
  },
  MINOR_DATA_UNVERIFIED: {
    ruleCode: "PDPD-10",
    severity: "high",
    title: "Thu thập dữ liệu học viên <16 tuổi thiếu xác minh",
    shortTag: "Dữ liệu trẻ em",
    legalClause: "Điều 20 Luật 91/2025 & Điều 11 NĐ 356",
    penaltyClause: "Điều 18.2 NĐ 330/2026/NĐ-CP",
    fineMinVnd: 40_000_000,
    fineMaxVnd: 80_000_000,
    scoreDeduction: 16,
    legalExplanation:
      "Nền tảng giáo dục thu thập thông tin người học dưới 16 tuổi nhưng không có bước xác minh độ tuổi và xác nhận đồng ý của cha, mẹ hoặc người giám hộ hợp pháp.",
    defaultFormCopyFix:
      "Thêm trường Năm sinh và quy trình xác thực OTP/Email phụ huynh bắt buộc đối với tài khoản dưới 16 tuổi trước khi kích hoạt.",
  },
};

export interface PresetMetadata {
  id: PresetId;
  shortLabel: string;
  industry: string;
  domain: string;
  defaultCompany: string;
  defaultCeo: string;
}

export const PRESET_LIST: PresetMetadata[] = [
  {
    id: "ecommerce",
    shortLabel: "TMĐT & Thời Trang",
    industry: "Sàn TMĐT & Thời Trang",
    domain: "levents-demo.vn",
    defaultCompany: "Công ty TNHH Thời Trang Levents Demo",
    defaultCeo: "Nguyễn Minh Khoa",
  },
  {
    id: "dental",
    shortLabel: "Nha Khoa & Thẩm Mỹ",
    industry: "Hệ Thống Nha Khoa & Thẩm Mỹ",
    domain: "nhakhoatamduc-demo.vn",
    defaultCompany: "Hệ thống Nha khoa Tâm Đức Demo",
    defaultCeo: "BS. Trần Quốc Bảo",
  },
  {
    id: "edtech",
    shortLabel: "SaaS / EdTech AI",
    industry: "Nền Tảng SaaS / EdTech AI",
    domain: "edupath-ai.vn",
    defaultCompany: "Công ty CP Công nghệ Giáo dục EduPath AI",
    defaultCeo: "Lê Hoàng Nam",
  },
];

const ECOMMERCE_VIOLATIONS: Violation[] = [
  {
    id: "eco-v1",
    ruleCode: "PDPD-01",
    severity: "critical",
    title: "Checkbox đồng ý bị tích sẵn tại trang thanh toán",
    shortTag: "Pre-ticked checkbox",
    legalClause: "Điều 9 Luật 91/2025 · Điều 6 NĐ 356",
    penaltyClause: "Điều 14.2 NĐ 330/2026/NĐ-CP",
    fineMinVnd: 40_000_000,
    fineMaxVnd: 70_000_000,
    evidenceType: "DOM",
    evidenceSummary: "Phát hiện thuộc tính checked mặc định trên ô đồng ý xử lý dữ liệu trong #checkout-form.",
    evidenceSnippet: `<form id="checkout-form" action="/api/order" method="POST">
  <label class="consent-row">
    <input type="checkbox" name="accept_privacy_and_ads" checked required />
    Tôi đồng ý Điều khoản & nhận tin khuyến mãi từ Levents và đối tác
  </label>
</form>`,
    legalExplanation: PDPD_RULES_2026.PRE_TICKED_CONSENT.legalExplanation,
    devFixLanguage: "html",
    devFixCode: `<!-- Xóa thuộc tính 'checked' và tách riêng mục đích giao hàng vs. marketing -->
<fieldset class="space-y-2">
  <label class="flex items-start gap-2">
    <input type="checkbox" name="consent_order" required />
    <span>Tôi đồng ý cung cấp họ tên, SĐT, địa chỉ để xử lý giao hàng theo Thông báo BVDLCN.</span>
  </label>
  <label class="flex items-start gap-2">
    <input type="checkbox" name="consent_marketing" />
    <span>(Tùy chọn) Tôi đồng ý nhận ưu đãi qua Zalo/Email và có thể hủy bất cứ lúc nào.</span>
  </label>
</fieldset>`,
    formCopyFix:
      "Bỏ tích sẵn mặc định. Tách thành 2 checkbox độc lập: (1) Xử lý đơn hàng (bắt buộc) và (2) Nhận tin khuyến mãi (tùy chọn, mặc định bỏ chọn).",
  },
  {
    id: "eco-v2",
    ruleCode: "PDPD-02",
    severity: "critical",
    title: "Meta Pixel & TikTok Pixel bắn dữ liệu trước khi xin phép",
    shortTag: "Tracker xuyên biên giới",
    legalClause: "Điều 25 Luật 91/2025 · Điều 19 NĐ 356",
    penaltyClause: "Điều 22.3 NĐ 330/2026/NĐ-CP",
    fineMinVnd: 50_000_000,
    fineMaxVnd: 90_000_000,
    evidenceType: "Network",
    evidenceSummary: "fbevents.js và analytics.tiktok.com khởi chạy ngay sự kiện PageView ở 180ms khi chưa có Cookie Consent.",
    evidenceSnippet: `<!-- Phát hiện trong <head> không có Consent Gate -->
<script src="https://connect.facebook.net/en_US/fbevents.js" async></script>
<script>fbq('init', '918472615243'); fbq('track', 'PageView');</script>
<script src="https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=C9Q8L2"></script>
// Network POST -> graph.facebook.com (US) | Set-Cookie: _fbp=fb.1.17655...`,
    legalExplanation: PDPD_RULES_2026.PRE_OPTIN_CROSS_BORDER_TRACKER.legalExplanation,
    devFixLanguage: "typescript",
    devFixCode: `// Chỉ nạp Meta & TikTok Pixel sau khi người dùng bấm Đồng ý trên Consent Banner
export function loadMarketingTrackers(consent: { ads: boolean; analytics: boolean }) {
  if (!consent.ads) return;
  window.fbq?.("consent", "grant");
  const fb = document.createElement("script");
  fb.src = "https://connect.facebook.net/en_US/fbevents.js";
  fb.async = true;
  document.head.appendChild(fb);
}`,
    formCopyFix:
      "Hiển thị thanh Cookie Consent tại lần truy cập đầu tiên với 2 nút ngang hàng: 'Từ chối Cookie quảng cáo' và 'Đồng ý tất cả'.",
  },
  {
    id: "eco-v3",
    ruleCode: "PDPD-03",
    severity: "high",
    title: "Gộp mục đích giao hàng với tiếp thị & chia sẻ đối tác",
    shortTag: "Gộp mục đích xử lý",
    legalClause: "Điều 9.4 Luật 91/2025 · Điều 6.3 NĐ 356",
    penaltyClause: "Điều 14.1 NĐ 330/2026/NĐ-CP",
    fineMinVnd: 20_000_000,
    fineMaxVnd: 40_000_000,
    evidenceType: "Form & Flow",
    evidenceSummary: "Một điều khoản gộp chung tạo tài khoản, giao vận, telesale và remarketing mà không cho chọn tách biệt.",
    evidenceSnippet: `<p class="text-xs text-gray-400">
  Bằng việc nhấn "Đặt hàng ngay", quý khách mặc nhiên đồng ý cho phép chúng tôi
  và toàn bộ đối tác quảng cáo sử dụng SĐT/Email cho mọi hoạt động tiếp thị.
</p>`,
    legalExplanation: PDPD_RULES_2026.BUNDLED_MARKETING_PURPOSE.legalExplanation,
    devFixLanguage: "typescript",
    devFixCode: `// Lưu log đồng ý tách bạch từng mục đích làm bằng chứng khi thanh tra A05
interface ConsentRecord {
  userId: string;
  purpose: "order_fulfillment" | "zalo_marketing" | "ads_retargeting";
  granted: boolean;
  policyVersion: "2026.1";
  capturedAt: string;
}`,
    formCopyFix:
      "Thay dòng 'mặc nhiên đồng ý' bằng xác nhận chủ động cho từng mục đích và ghi nhật ký thời điểm đồng ý (Consent Log).",
  },
  {
    id: "eco-v4",
    ruleCode: "PDPD-07",
    severity: "high",
    title: "Thiếu cổng rút lại đồng ý & yêu cầu xóa dữ liệu 48h",
    shortTag: "Thiếu cơ chế rút đồng ý",
    legalClause: "Điều 10 Luật 91/2025 · Điều 12 NĐ 356",
    penaltyClause: "Điều 15.2 NĐ 330/2026/NĐ-CP",
    fineMinVnd: 15_000_000,
    fineMaxVnd: 30_000_000,
    evidenceType: "DOM",
    evidenceSummary: "Không tìm thấy liên kết hủy đồng ý, xóa tài khoản hoặc email đầu mối DPO tại trang tài khoản và footer.",
    evidenceSnippet: `<!-- Footer hiện tại chỉ có 3 mục, thiếu DSAR / DPO -->
<footer>
  <a href="/chinh-sach-doi-tra">Chính sách đổi trả</a>
  <a href="/van-chuyen">Vận chuyển</a>
  <a href="/lien-he">Liên hệ mua sỉ</a>
</footer>`,
    legalExplanation: PDPD_RULES_2026.MISSING_48H_WITHDRAWAL.legalExplanation,
    devFixLanguage: "html",
    devFixCode: `<!-- Bổ sung liên kết DSAR & đầu mối BVDLCN cố định tại Footer -->
<nav aria-label="Quyền dữ liệu cá nhân">
  <a href="/bao-ve-du-lieu-ca-nhan">Thông báo Bảo vệ Dữ liệu Cá nhân (NĐ 356)</a>
  <a href="/yeu-cau-du-lieu-ca-nhan">Rút đồng ý / Xóa dữ liệu (Xử lý trong 48h)</a>
</nav>`,
    formCopyFix:
      "Bổ sung mục 'Quản lý quyền dữ liệu cá nhân' trong trang Tài khoản kèm địa chỉ dpo@levents-demo.vn.",
  },
  {
    id: "eco-v5",
    ruleCode: "PDPD-08",
    severity: "medium",
    title: "Chính sách bảo mật cũ (chưa cập nhật Luật 91/2025 & NĐ 356)",
    shortTag: "Chính sách lỗi thời",
    legalClause: "Điều 13 Luật 91/2025 · Điều 7 NĐ 356",
    penaltyClause: "Điều 13.1 NĐ 330/2026/NĐ-CP",
    fineMinVnd: 15_000_000,
    fineMaxVnd: 30_000_000,
    evidenceType: "DOM",
    evidenceSummary: "Trang /privacy chỉ có 1 đoạn ngắn chung chung, thiếu danh mục bên thứ ba và thông tin chuyển dữ liệu nước ngoài.",
    evidenceSnippet: `<!-- /chinh-sach-bao-mat -->
<p>Chúng tôi cam kết bảo mật thông tin khách hàng và không bán cho bên thứ ba.</p>
<!-- Thiếu: Phân loại DLCN cơ bản/nhạy cảm, Thời hạn lưu trữ, Đầu mối DPO, Danh sách TIA -->`,
    legalExplanation: PDPD_RULES_2026.MISSING_PRIVACY_NOTICE.legalExplanation,
    devFixLanguage: "html",
    devFixCode: `<!-- Sử dụng Tab 2 (Tạo Chính Sách NĐ 356) để xuất bản Thông báo chuẩn 10 mục -->
<a href="/thong-bao-bao-ve-du-lieu" rel="noopener">
  Thông báo Xử lý & Bảo vệ Dữ liệu Cá nhân (Hiệu lực 2026)
</a>`,
    formCopyFix:
      "Thay thế trang Chính sách bảo mật cũ bằng Thông báo Xử lý Dữ liệu Cá nhân 10 mục tạo tự động ở Tab 2.",
  },
];

const DENTAL_VIOLATIONS: Violation[] = [
  {
    id: "den-v1",
    ruleCode: "PDPD-04",
    severity: "critical",
    title: "Thu thập hồ sơ sức khỏe & ảnh răng miệng không tách đồng ý",
    shortTag: "Dữ liệu nhạy cảm",
    legalClause: "Điều 11 Luật 91/2025 · Điều 8 NĐ 356",
    penaltyClause: "Điều 17.2 NĐ 330/2026/NĐ-CP",
    fineMinVnd: 60_000_000,
    fineMaxVnd: 120_000_000,
    evidenceType: "DOM",
    evidenceSummary: "Biểu mẫu đặt lịch tải ảnh X-quang và khai báo bệnh lý nền nhưng không có checkbox đồng ý riêng cho DLCN nhạy cảm.",
    evidenceSnippet: `<form id="booking-dental" enctype="multipart/form-data">
  <input type="text" name="medical_history" placeholder="Tiền sử bệnh lý, dị ứng thuốc" />
  <input type="file" name="xray_face_photo" accept="image/*" />
  <button type="submit">Đặt lịch khám ngay</button>
</form>`,
    legalExplanation: PDPD_RULES_2026.SENSITIVE_HEALTH_NO_SEPARATE_CONSENT.legalExplanation,
    devFixLanguage: "html",
    devFixCode: `<div class="rounded border border-amber-300 bg-amber-50 p-3 text-sm">
  <label class="flex items-start gap-2">
    <input type="checkbox" name="sensitive_health_consent" required />
    <span>
      <strong>Xác nhận Dữ liệu cá nhân nhạy cảm:</strong> Tôi đồng ý cung cấp tình trạng
      sức khỏe răng miệng và hình ảnh chụp chiếu để bác sĩ tư vấn chẩn đoán.
    </span>
  </label>
</div>`,
    formCopyFix:
      "Gắn nhãn nổi bật 'Dữ liệu cá nhân nhạy cảm (Sức khỏe)' ngay trên ô tải ảnh X-quang và yêu cầu tích đồng ý riêng trước khi gửi.",
  },
  {
    id: "den-v2",
    ruleCode: "PDPD-05",
    severity: "critical",
    title: "Đẩy thẳng danh sách bệnh nhân sang Google Sheets Mỹ thiếu TIA",
    shortTag: "Cloud nước ngoài thiếu TIA",
    legalClause: "Điều 25 Luật 91/2025 · Điều 20 NĐ 356",
    penaltyClause: "Điều 22.2 NĐ 330/2026/NĐ-CP",
    fineMinVnd: 50_000_000,
    fineMaxVnd: 90_000_000,
    evidenceType: "Network",
    evidenceSummary: "Phát hiện fetch() trực tiếp từ trình duyệt sang script.google.com/macros/s/... ghi dữ liệu bệnh nhân ra Google Drive/Sheets.",
    evidenceSnippet: `<script>
  fetch("https://script.google.com/macros/s/AKfycbx91T.../exec", {
    method: "POST",
    body: JSON.stringify({ name, phone, symptom, xrayUrl })
  });
</script>`,
    legalExplanation: PDPD_RULES_2026.FOREIGN_CLOUD_NO_TIA.legalExplanation,
    devFixLanguage: "typescript",
    devFixCode: `// Chuyển về API nội bộ đặt máy chủ tại Việt Nam và mã hóa ảnh y tế (AES-256)
await fetch("/api/v1/patient-intake", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    consentVersion: "ND356-2026",
    sensitiveConsentGranted: true,
    payload: encryptedIntakeData,
  }),
});`,
    formCopyFix:
      "Ngừng đẩy dữ liệu sức khỏe trực tiếp qua Google Apps Script công khai; lưu trên máy chủ VN hoặc hoàn thiện Hồ sơ TIA gửi A05.",
  },
  {
    id: "den-v3",
    ruleCode: "PDPD-02",
    severity: "high",
    title: "Meta Pixel theo dõi trang dịch vụ thẩm mỹ trước khi xin phép",
    shortTag: "Pixel ngành y tế",
    legalClause: "Điều 25 Luật 91/2025 · Điều 19 NĐ 356",
    penaltyClause: "Điều 22.3 NĐ 330/2026/NĐ-CP",
    fineMinVnd: 40_000_000,
    fineMaxVnd: 70_000_000,
    evidenceType: "Network",
    evidenceSummary: "fbq('track', 'Lead') bắn tham số dịch vụ chỉnh nha/niềng răng và SĐT hash về máy chủ Meta US mà chưa có opt-in.",
    evidenceSnippet: `<script src="https://connect.facebook.net/en_US/fbevents.js"></script>
<script>
  fbq('init', '44192837461');
  fbq('track', 'Lead', { content_name: 'Cay_Ghep_Implant_Toan_Ham' });
</script>`,
    legalExplanation: PDPD_RULES_2026.PRE_OPTIN_CROSS_BORDER_TRACKER.legalExplanation,
    devFixLanguage: "typescript",
    devFixCode: `// Không truyền tên bệnh lý/dịch vụ y tế nhạy cảm vào sự kiện quảng cáo bên thứ ba
if (cookieConsent.marketingGranted) {
  window.fbq?.("track", "Contact", { content_category: "general_inquiry" });
}`,
    formCopyFix:
      "Loại bỏ tham số tên bệnh lý/dịch vụ y tế khỏi Meta Pixel và chỉ kích hoạt sau khi khách bấm Đồng ý trên Cookie Banner.",
  },
  {
    id: "den-v4",
    ruleCode: "PDPD-09",
    severity: "high",
    title: "Thiếu chỉ định đầu mối BVDLCN nhạy cảm & HSTS bảo mật",
    shortTag: "Thiếu bảo vệ tăng cường",
    legalClause: "Điều 26 Luật 91/2025 · Điều 16 NĐ 356",
    penaltyClause: "Điều 21.1 NĐ 330/2026/NĐ-CP",
    fineMinVnd: 20_000_000,
    fineMaxVnd: 40_000_000,
    evidenceType: "HTTP Header",
    evidenceSummary: "Response Header thiếu Strict-Transport-Security; trang chính sách không công bố bộ phận/nhân sự bảo vệ DLCN nhạy cảm.",
    evidenceSnippet: `HTTP/2 200 OK
content-type: text/html; charset=utf-8
set-cookie: booking_sid=a8f91c22; Path=/  # Thiếu Secure, HttpOnly, SameSite
# Missing: Strict-Transport-Security: max-age=31536000; includeSubDomains`,
    legalExplanation: PDPD_RULES_2026.INSECURE_FORM_TRANSPORT.legalExplanation,
    devFixLanguage: "http",
    devFixCode: `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload
Set-Cookie: booking_sid=a8f91c22; Path=/; Secure; HttpOnly; SameSite=Lax
Content-Security-Policy: upgrade-insecure-requests`,
    formCopyFix:
      "Công bố rõ tên Bộ phận/Nhân sự phụ trách Bảo vệ Dữ liệu Cá nhân (DPO) và kênh tiếp nhận phản hồi 24/7 trong Thông báo BVDLCN.",
  },
];

const EDTECH_VIOLATIONS: Violation[] = [
  {
    id: "edu-v1",
    ruleCode: "PDPD-06",
    severity: "critical",
    title: "Đẩy dữ liệu học viên qua OpenAI API chưa ẩn danh (Điều 10 NĐ 356)",
    shortTag: "PII rò rỉ sang AI US",
    legalClause: "Điều 21 Luật 91/2025 · Điều 10 NĐ 356",
    penaltyClause: "Điều 19.3 NĐ 330/2026/NĐ-CP",
    fineMinVnd: 60_000_000,
    fineMaxVnd: 120_000_000,
    evidenceType: "Network",
    evidenceSummary: "Payload gửi tới api.openai.com chứa nguyên văn họ tên, email, lớp học và nhật ký học tập của học viên.",
    evidenceSnippet: `POST https://api.openai.com/v1/responses HTTP/2
{
  "model": "gpt-4o-mini",
  "input": "Chấm bài cho học viên Nguyễn Gia Huy (huy.ng2011@gmail.com, lớp 9A2): ..."
}`,
    legalExplanation: PDPD_RULES_2026.AI_UNANONYMIZED_PROMPT_LEAK.legalExplanation,
    devFixLanguage: "typescript",
    devFixCode: `// Bắt buộc chạy lớp PII Redaction trước khi gửi prompt ra API AI nước ngoài
export function redactStudentPii(text: string): string {
  return text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}/gi, "[EMAIL_REDACTED]")
    .replace(/(0|\\+84)\\d{9,10}/g, "[PHONE_REDACTED]")
    .replace(/học viên\\s+[A-ZÀ-Ỹ][a-zà-ỹ]+(\\s+[A-ZÀ-Ỹ][a-zà-ỹ]+){1,3}/gi, "học viên [STUDENT_ID]");
}`,
    formCopyFix:
      "Bổ sung thông báo xử lý bằng AI đã ẩn danh và cho phép người học tắt tính năng chấm bài AI bất cứ lúc nào.",
  },
  {
    id: "edu-v2",
    ruleCode: "PDPD-07",
    severity: "critical",
    title: "Thiếu cơ chế rút lại sự đồng ý & xóa dữ liệu trong 48h",
    shortTag: "Thiếu rút đồng ý 48h",
    legalClause: "Điều 10 Luật 91/2025 · Điều 12 NĐ 356",
    penaltyClause: "Điều 15.2 NĐ 330/2026/NĐ-CP",
    fineMinVnd: 30_000_000,
    fineMaxVnd: 60_000_000,
    evidenceType: "Form & Flow",
    evidenceSummary: "Trang Cài đặt tài khoản không có nút Xóa dữ liệu / Rút đồng ý huấn luyện AI; chỉ yêu cầu gửi ticket hỗ trợ thủ công.",
    evidenceSnippet: `<!-- /settings/account -->
<div class="account-actions">
  <button>Đổi mật khẩu</button>
  <button>Nâng cấp gói Pro</button>
  <!-- Không có nút: Rút đồng ý xử lý AI / Xóa dữ liệu học viên (SLA 48h) -->
</div>`,
    legalExplanation: PDPD_RULES_2026.MISSING_48H_WITHDRAWAL.legalExplanation,
    devFixLanguage: "typescript",
    devFixCode: `// Endpoint tự động tiếp nhận yêu cầu rút đồng ý & đặt lịch xóa dữ liệu <= 48h
export async function requestDataErasure(studentId: string) {
  await db.erasureQueue.create({
    data: { studentId, status: "PENDING", slaDeadlineHours: 48, requestedAt: new Date() },
  });
  await revokeAiProcessingFlag(studentId);
}`,
    formCopyFix:
      "Thêm nút 'Rút đồng ý xử lý dữ liệu & Xóa tài khoản (Hoàn tất trong 48 giờ)' ngay trong trang Cài đặt quyền riêng tư.",
  },
  {
    id: "edu-v3",
    ruleCode: "PDPD-10",
    severity: "high",
    title: "Thu thập dữ liệu học sinh dưới 16 tuổi chưa xác minh phụ huynh",
    shortTag: "Dữ liệu dưới 16 tuổi",
    legalClause: "Điều 20 Luật 91/2025 · Điều 11 NĐ 356",
    penaltyClause: "Điều 18.2 NĐ 330/2026/NĐ-CP",
    fineMinVnd: 40_000_000,
    fineMaxVnd: 80_000_000,
    evidenceType: "DOM",
    evidenceSummary: "Form đăng ký khóa luyện thi THCS/THPT cho phép tạo tài khoản trực tiếp bằng email cá nhân không kiểm tra tuổi.",
    evidenceSnippet: `<form id="signup-edtech">
  <input type="text" name="fullname" placeholder="Họ tên học sinh" />
  <select name="grade"><option>Lớp 6 - 9</option><option>Lớp 10 - 12</option></select>
  <button type="submit">Học thử AI miễn phí</button>
</form>`,
    legalExplanation: PDPD_RULES_2026.MINOR_DATA_UNVERIFIED.legalExplanation,
    devFixLanguage: "html",
    devFixCode: `<div id="guardian-gate">
  <label for="guardian-phone">SĐT Phụ huynh xác nhận OTP (bắt buộc với học viên dưới 16 tuổi)</label>
  <input id="guardian-phone" name="guardianPhone" type="tel" autocomplete="tel" required />
  <label class="flex items-start gap-2 mt-2">
    <input type="checkbox" name="guardian_consent" required />
    <span>Tôi là cha/mẹ hoặc người giám hộ hợp pháp, đồng ý cho phép xử lý dữ liệu học tập của con.</span>
  </label>
</div>`,
    formCopyFix:
      "Bắt buộc xác nhận độ tuổi khi đăng ký và gửi mã OTP xác thực đồng ý tới số điện thoại phụ huynh nếu người học dưới 16 tuổi.",
  },
  {
    id: "edu-v4",
    ruleCode: "PDPD-02",
    severity: "high",
    title: "Bắn hành vi học tập về Google Analytics & Hotjar trước opt-in",
    shortTag: "Ghi màn hình trước opt-in",
    legalClause: "Điều 25 Luật 91/2025 · Điều 19 NĐ 356",
    penaltyClause: "Điều 22.3 NĐ 330/2026/NĐ-CP",
    fineMinVnd: 30_000_000,
    fineMaxVnd: 60_000_000,
    evidenceType: "Network",
    evidenceSummary: "static.hotjar.com ghi phiên thao tác (session replay) ngay cả trên màn hình nhập thông tin hồ sơ học viên.",
    evidenceSnippet: `<script src="https://static.hotjar.com/c/hotjar-3918274.js?sv=6" async></script>
<script src="https://www.googletagmanager.com/gtag/js?id=G-EDUPATH99" async></script>
// Session replay hoạt động khi chưa che (mask) trường dữ liệu cá nhân`,
    legalExplanation: PDPD_RULES_2026.PRE_OPTIN_CROSS_BORDER_TRACKER.legalExplanation,
    devFixLanguage: "html",
    devFixCode: `<!-- Che toàn bộ vùng nhập liệu PII khỏi công cụ ghi phiên và chỉ bật sau opt-in -->
<div data-hj-suppress class="student-profile-form">
  <input type="text" name="student_name" autocomplete="name" />
</div>`,
    formCopyFix:
      "Tắt Hotjar trên mọi trang nhập thông tin học sinh/phụ huynh và chỉ kích hoạt Google Analytics sau khi có sự đồng ý.",
  },
];

export function getPresetReport(presetId: PresetId): ScanReport {
  const nowIso = new Date().toISOString();

  if (presetId === "dental") {
    return {
      id: "scan-preset-dental",
      domain: "nhakhoatamduc-demo.vn",
      url: "https://nhakhoatamduc-demo.vn",
      industryLabel: "Hệ Thống Nha Khoa & Thẩm Mỹ",
      presetId: "dental",
      scanMode: "preset",
      scannedAtIso: nowIso,
      score: 28,
      fineMinVnd: 170_000_000,
      fineMaxVnd: 320_000_000,
      riskTier: "Rủi ro nghiêm trọng",
      violations: DENTAL_VIOLATIONS,
      trackers: [
        {
          id: "den-t1",
          vendor: "Google Sheets / Apps Script",
          endpoint: "script.google.com",
          region: "Hoa Kỳ (US)",
          countryCode: "US",
          category: "Lưu trữ Đám mây",
          firedBeforeOptIn: true,
          requiresTia: true,
          detectedScript: "fetch('https://script.google.com/macros/s/...')",
        },
        {
          id: "den-t2",
          vendor: "Meta Pixel",
          endpoint: "connect.facebook.net",
          region: "Hoa Kỳ (US)",
          countryCode: "US",
          category: "Quảng cáo",
          firedBeforeOptIn: true,
          requiresTia: true,
          detectedScript: "fbevents.js · Lead event",
        },
        {
          id: "den-t3",
          vendor: "Google Analytics 4",
          endpoint: "googletagmanager.com",
          region: "Singapore (SG)",
          countryCode: "SG",
          category: "Phân tích",
          firedBeforeOptIn: true,
          requiresTia: true,
          detectedScript: "gtag/js?id=G-TD8821",
        },
      ],
      telemetry: {
        httpStatus: 200,
        httpsEnforced: true,
        hstsPresent: false,
        privacyLinkFound: true,
        preTickedCheckboxCount: 0,
        formCount: 3,
        thirdPartyScriptCount: 4,
        cookieBannerDetected: false,
        responseTimeMs: 412,
        piiInputCount: 9,
        securityHeaders: {
          hsts: false,
          csp: false,
          xFrameOptions: true,
          referrerPolicy: false,
          secureCookies: false,
        },
        policyAudit: {
          checkedUrl: "https://nhakhoatamduc-demo.vn/chinh-sach-bao-mat",
          reachable: true,
          score: 33,
          checkpoints: [
            { id: "data-classification", label: "Phân loại DLCN cơ bản & nhạy cảm", passed: false },
            { id: "purpose-separation", label: "Mục đích xử lý cụ thể & tách bạch", passed: true },
            { id: "retention-period", label: "Thời hạn lưu trữ & tiêu hủy dữ liệu", passed: false },
            { id: "cross-border", label: "Khai báo chuyển dữ liệu ra nước ngoài / bên thứ ba", passed: false },
            { id: "dpo-contact", label: "Đầu mối bảo vệ DLCN (DPO) / Email liên hệ", passed: true },
            { id: "withdrawal-48h", label: "Cơ chế rút đồng ý & xóa dữ liệu (48h/72h)", passed: false },
          ],
        },
        deepScanEnabled: true,
        scannedPages: [
          {
            url: "https://nhakhoatamduc-demo.vn/",
            path: "/",
            pageType: "Trang chủ",
            status: 200,
            formCount: 1,
            piiInputCount: 2,
            preTickedCount: 0,
            trackersFound: 2,
            issuesCount: 2,
          },
          {
            url: "https://nhakhoatamduc-demo.vn/dat-lich-kham",
            path: "/dat-lich-kham",
            pageType: "Đặt lịch",
            status: 200,
            formCount: 1,
            piiInputCount: 5,
            preTickedCount: 0,
            trackersFound: 3,
            issuesCount: 3,
          },
          {
            url: "https://nhakhoatamduc-demo.vn/lien-he",
            path: "/lien-he",
            pageType: "Liên hệ",
            status: 200,
            formCount: 1,
            piiInputCount: 2,
            preTickedCount: 0,
            trackersFound: 2,
            issuesCount: 1,
          },
          {
            url: "https://nhakhoatamduc-demo.vn/chinh-sach-bao-mat",
            path: "/chinh-sach-bao-mat",
            pageType: "Chính sách",
            status: 200,
            formCount: 0,
            piiInputCount: 0,
            preTickedCount: 0,
            trackersFound: 1,
            issuesCount: 4,
          },
        ],
      },
    };
  }

  if (presetId === "edtech") {
    return {
      id: "scan-preset-edtech",
      domain: "edupath-ai.vn",
      url: "https://edupath-ai.vn",
      industryLabel: "Nền Tảng SaaS / EdTech AI",
      presetId: "edtech",
      scanMode: "preset",
      scannedAtIso: nowIso,
      score: 31,
      fineMinVnd: 160_000_000,
      fineMaxVnd: 320_000_000,
      riskTier: "Rủi ro nghiêm trọng",
      violations: EDTECH_VIOLATIONS,
      trackers: [
        {
          id: "edu-t1",
          vendor: "OpenAI API",
          endpoint: "api.openai.com",
          region: "Hoa Kỳ (US)",
          countryCode: "US",
          category: "AI / LLM",
          firedBeforeOptIn: true,
          requiresTia: true,
          detectedScript: "POST /v1/responses (Raw Student PII)",
        },
        {
          id: "edu-t2",
          vendor: "Hotjar Replay",
          endpoint: "static.hotjar.com",
          region: "EU / US",
          countryCode: "EU",
          category: "Phân tích",
          firedBeforeOptIn: true,
          requiresTia: true,
          detectedScript: "hotjar-3918274.js",
        },
        {
          id: "edu-t3",
          vendor: "Google Tag Manager",
          endpoint: "googletagmanager.com",
          region: "Singapore (SG)",
          countryCode: "SG",
          category: "Phân tích",
          firedBeforeOptIn: true,
          requiresTia: true,
          detectedScript: "gtag/js?id=G-EDUPATH99",
        },
      ],
      telemetry: {
        httpStatus: 200,
        httpsEnforced: true,
        hstsPresent: true,
        privacyLinkFound: true,
        preTickedCheckboxCount: 0,
        formCount: 2,
        thirdPartyScriptCount: 5,
        cookieBannerDetected: false,
        responseTimeMs: 368,
        piiInputCount: 7,
        securityHeaders: {
          hsts: true,
          csp: true,
          xFrameOptions: true,
          referrerPolicy: true,
          secureCookies: true,
        },
        policyAudit: {
          checkedUrl: "https://edupath-ai.vn/privacy-policy",
          reachable: true,
          score: 50,
          checkpoints: [
            { id: "data-classification", label: "Phân loại DLCN cơ bản & nhạy cảm", passed: true },
            { id: "purpose-separation", label: "Mục đích xử lý cụ thể & tách bạch", passed: true },
            { id: "retention-period", label: "Thời hạn lưu trữ & tiêu hủy dữ liệu", passed: true },
            { id: "cross-border", label: "Khai báo chuyển dữ liệu ra nước ngoài / bên thứ ba", passed: false },
            { id: "dpo-contact", label: "Đầu mối bảo vệ DLCN (DPO) / Email liên hệ", passed: false },
            { id: "withdrawal-48h", label: "Cơ chế rút đồng ý & xóa dữ liệu (48h/72h)", passed: false },
          ],
        },
        deepScanEnabled: true,
        scannedPages: [
          {
            url: "https://edupath-ai.vn/",
            path: "/",
            pageType: "Trang chủ",
            status: 200,
            formCount: 1,
            piiInputCount: 2,
            preTickedCount: 0,
            trackersFound: 2,
            issuesCount: 2,
          },
          {
            url: "https://edupath-ai.vn/dang-ky-hoc-thu",
            path: "/dang-ky-hoc-thu",
            pageType: "Đăng ký",
            status: 200,
            formCount: 1,
            piiInputCount: 4,
            preTickedCount: 0,
            trackersFound: 3,
            issuesCount: 3,
          },
          {
            url: "https://edupath-ai.vn/cai-dat",
            path: "/cai-dat",
            pageType: "Liên hệ",
            status: 200,
            formCount: 0,
            piiInputCount: 1,
            preTickedCount: 0,
            trackersFound: 1,
            issuesCount: 1,
          },
          {
            url: "https://edupath-ai.vn/privacy-policy",
            path: "/privacy-policy",
            pageType: "Chính sách",
            status: 200,
            formCount: 0,
            piiInputCount: 0,
            preTickedCount: 0,
            trackersFound: 0,
            issuesCount: 3,
          },
        ],
      },
    };
  }

  // Default: ecommerce (levents-demo.vn) — exact penalty range 140.000.000đ – 260.000.000đ
  return {
    id: "scan-preset-ecommerce",
    domain: "levents-demo.vn",
    url: "https://levents-demo.vn",
    industryLabel: "Sàn TMĐT & Thời Trang",
    presetId: "ecommerce",
    scanMode: "preset",
    scannedAtIso: nowIso,
    score: 26,
    fineMinVnd: 140_000_000,
    fineMaxVnd: 260_000_000,
    riskTier: "Rủi ro nghiêm trọng",
    violations: ECOMMERCE_VIOLATIONS,
    trackers: [
      {
        id: "eco-t1",
        vendor: "Meta Pixel",
        endpoint: "connect.facebook.net",
        region: "Hoa Kỳ (US)",
        countryCode: "US",
        category: "Quảng cáo",
        firedBeforeOptIn: true,
        requiresTia: true,
        detectedScript: "fbevents.js (_fbp)",
      },
      {
        id: "eco-t2",
        vendor: "Google Tag Manager",
        endpoint: "googletagmanager.com",
        region: "Singapore (SG)",
        countryCode: "SG",
        category: "Phân tích",
        firedBeforeOptIn: true,
        requiresTia: true,
        detectedScript: "gtm.js (_ga)",
      },
      {
        id: "eco-t3",
        vendor: "TikTok Pixel",
        endpoint: "analytics.tiktok.com",
        region: "Singapore (SG)",
        countryCode: "SG",
        category: "Quảng cáo",
        firedBeforeOptIn: true,
        requiresTia: true,
        detectedScript: "events.js (_ttp)",
      },
    ],
    telemetry: {
      httpStatus: 200,
      httpsEnforced: true,
      hstsPresent: true,
      privacyLinkFound: false,
      preTickedCheckboxCount: 2,
      formCount: 4,
      thirdPartyScriptCount: 7,
      cookieBannerDetected: false,
      responseTimeMs: 325,
      piiInputCount: 11,
      securityHeaders: {
        hsts: true,
        csp: false,
        xFrameOptions: true,
        referrerPolicy: false,
        secureCookies: true,
      },
      policyAudit: {
        checkedUrl: "https://levents-demo.vn/chinh-sach-bao-mat",
        reachable: true,
        score: 17,
        checkpoints: [
          { id: "data-classification", label: "Phân loại DLCN cơ bản & nhạy cảm", passed: false },
          { id: "purpose-separation", label: "Mục đích xử lý cụ thể & tách bạch", passed: true },
          { id: "retention-period", label: "Thời hạn lưu trữ & tiêu hủy dữ liệu", passed: false },
          { id: "cross-border", label: "Khai báo chuyển dữ liệu ra nước ngoài / bên thứ ba", passed: false },
          { id: "dpo-contact", label: "Đầu mối bảo vệ DLCN (DPO) / Email liên hệ", passed: false },
          { id: "withdrawal-48h", label: "Cơ chế rút đồng ý & xóa dữ liệu (48h/72h)", passed: false },
        ],
      },
      deepScanEnabled: true,
      scannedPages: [
        {
          url: "https://levents-demo.vn/",
          path: "/",
          pageType: "Trang chủ",
          status: 200,
          formCount: 1,
          piiInputCount: 2,
          preTickedCount: 0,
          trackersFound: 3,
          issuesCount: 2,
        },
        {
          url: "https://levents-demo.vn/thanh-toan",
          path: "/thanh-toan",
          pageType: "Thanh toán",
          status: 200,
          formCount: 2,
          piiInputCount: 6,
          preTickedCount: 2,
          trackersFound: 3,
          issuesCount: 3,
        },
        {
          url: "https://levents-demo.vn/dang-ky",
          path: "/dang-ky",
          pageType: "Đăng ký",
          status: 200,
          formCount: 1,
          piiInputCount: 3,
          preTickedCount: 0,
          trackersFound: 2,
          issuesCount: 1,
        },
        {
          url: "https://levents-demo.vn/chinh-sach-bao-mat",
          path: "/chinh-sach-bao-mat",
          pageType: "Chính sách",
          status: 200,
          formCount: 0,
          piiInputCount: 0,
          preTickedCount: 0,
          trackersFound: 1,
          issuesCount: 5,
        },
      ],
    },
  };
}
