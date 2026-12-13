import { createCryptographicReceipt } from "./crypto";
import type {
  ConsentAction,
  ConsentReceipt,
  PolicyDeltaRelease,
  PricingTier,
  ProductScenario,
  ScenarioId,
  StudioConfig,
} from "./types";

export const PRODUCT_SCENARIOS: Record<ScenarioId, ProductScenario> = {
  "zalo-fnb": {
    id: "zalo-fnb",
    shortLabel: "Zalo Mini App — F&B",
    name: "Zalo Mini App — Chuỗi F&B & Đặt Lịch",
    subtitle: "Tích điểm SĐT Zalo, ZNS Khuyến mãi & Vị trí GPS cửa hàng",
    badge: "LOCAL MOAT · ZMP SDK",
    defaultPlatform: "zalo-mini-app",
    merchantName: "Katinat Brew & Table (Zalo Mini App)",
    merchantDomain: "zalo.me/s/392847102948102",
    zaloAppId: "392847102948102",
    defaultAccent: "#0A0A0B",
    defaultPolicyVersion: "v2.4 - 12/2026",
    sampleSubject: {
      id: "zalo_uid_8942019482 · 0908312412",
      label: "Nguyễn Minh Khôi (Zalo Verified)",
      type: "Zalo User ID",
      ip: "113.161.78.204",
      device: "Zalo iOS 24.11.01 · zmp-sdk/2.42.0",
    },
    policyTitle:
      "Thông báo & Xin sự đồng ý xử lý dữ liệu cá nhân trên Zalo Mini App",
    policyVerbatim: `Căn cứ Điều 6 Nghị định 356/2025/NĐ-CP về Bảo vệ dữ liệu cá nhân, Công ty Cổ phần Katinat Brew & Table thông báo rõ từng mục đích xử lý dữ liệu trước khi gọi API hệ thống Zalo Mini App (zmp-sdk).
1. Quyền lựa chọn độc lập: Mọi ô xác nhận đều ở trạng thái chưa chọn mặc định (No Pre-ticked Box). Việc không đồng ý mục đích tiếp thị hoặc định vị GPS không làm gián đoạn quyền đặt món cơ bản tại quầy.
2. Dữ liệu định vị GPS được xếp loại Dữ liệu cá nhân nhạy cảm và chỉ kích hoạt API zmp.getLocation() khi Chủ thể dữ liệu chủ động đánh dấu xác nhận.
3. Quyền rút lại sự đồng ý: Chủ thể dữ liệu có thể thu hồi sự đồng ý bất kỳ lúc nào ngay trong Zalo Mini App; hệ thống sẽ lập tức ngừng gửi ZNS quảng cáo và lưu biên lai băm SHA-256 làm bằng chứng đối chứng pháp lý.`,
    purposes: [
      {
        id: "zalo_phone_loyalty",
        code: "ZMP_PHONE_LOYALTY",
        title: "Tích điểm thành viên bằng SĐT Zalo",
        description:
          "Cho phép gọi zmp.getPhoneNumber() để định danh tài khoản tích điểm, lưu lịch sử đơn hàng và đổi hạng thành viên.",
        legalBasis: "Điều 6.2 NĐ 356/2025/NĐ-CP · Đồng ý riêng biệt",
        dataCategories: ["Số điện thoại Zalo", "Zalo User ID", "Lịch sử đơn hàng"],
        retentionPeriod: "24 tháng kể từ giao dịch gần nhất",
        linkedScriptIds: ["zmp-get-phone"],
      },
      {
        id: "zns_promo",
        code: "ZALO_ZNS_MARKETING",
        title: "Nhận tin nhắn ZNS Khuyến mãi & Voucher sinh nhật",
        description:
          "Gửi thông báo Zalo Notification Service (ZNS) ưu đãi mua 1 tặng 1, mã giảm giá và nhắc lịch đặt bàn qua Zalo OA.",
        legalBasis: "Điều 6.3 NĐ 356/2025/NĐ-CP · Tiếp thị tách biệt",
        dataCategories: ["Zalo OA Follower ID", "SĐT nhận ZNS", "Tần suất mua"],
        retentionPeriod: "Đến khi rút lại sự đồng ý",
        linkedScriptIds: ["zalo-zns-webhook"],
      },
      {
        id: "zmp_gps_location",
        code: "ZMP_GPS_SENSITIVE",
        title: "Truy cập vị trí GPS tìm chi nhánh gần nhất",
        description:
          "Cho phép gọi zmp.getLocation() lấy tọa độ thời gian thực để đề xuất cửa hàng trong bán kính 3km và ước tính thời gian giao.",
        legalBasis: "Điều 6.4 NĐ 356/2025/NĐ-CP · Dữ liệu cá nhân nhạy cảm",
        dataCategories: ["Tọa độ GPS (Lat/Lng)", "Quận/Huyện hiện tại"],
        retentionPeriod: "Chỉ xử lý theo phiên (không lưu lịch sử di chuyển)",
        isSensitiveData: true,
        linkedScriptIds: ["zmp-get-location", "meta-capi-bridge"],
      },
    ],
    scripts: [
      {
        id: "zmp-get-phone",
        name: "zmp.getPhoneNumber()",
        vendor: "Zalo Mini App SDK",
        endpoint: "zmp-sdk://api/user/phone",
        kind: "zmp-sdk",
        requiredPurposeId: "zalo_phone_loyalty",
      },
      {
        id: "zalo-zns-webhook",
        name: "Zalo ZNS Promo Trigger",
        vendor: "Zalo Business OA",
        endpoint: "business.openapi.zalo.me/message/template",
        kind: "api",
        requiredPurposeId: "zns_promo",
      },
      {
        id: "zmp-get-location",
        name: "zmp.getLocation() GPS",
        vendor: "Zalo Mini App SDK",
        endpoint: "zmp-sdk://api/device/location",
        kind: "zmp-sdk",
        requiredPurposeId: "zmp_gps_location",
      },
      {
        id: "meta-capi-bridge",
        name: "Meta Conversions API Bridge",
        vendor: "Meta Platforms (Cross-Border)",
        endpoint: "graph.facebook.com/v21.0/events",
        kind: "pixel",
        requiredPurposeId: "zmp_gps_location",
        crossBorder: true,
      },
    ],
  },

  "fintech-saas": {
    id: "fintech-saas",
    shortLabel: "Fintech / SaaS Web",
    name: "Fintech / SaaS Web App (eKYC & Tín dụng AI)",
    subtitle: "eKYC CCCD gắn chip, Chấm điểm tín dụng AI & Chia sẻ đối tác",
    badge: "SENSITIVE DATA · KYC",
    defaultPlatform: "web-banner",
    merchantName: "FinPulse VN — Nền tảng Ví & Tín dụng Số",
    merchantDomain: "app.finpulse.vn/onboarding/kyc",
    zaloAppId: "847192038471920",
    defaultAccent: "#0A0A0B",
    defaultPolicyVersion: "v2.4 - 12/2026",
    sampleSubject: {
      id: "0912884710 · cccd_***9412",
      label: "Trần Thảo Linh (Khách hàng eKYC)",
      type: "SĐT (eKYC)",
      ip: "14.161.42.118",
      device: "Chrome 132 · macOS 15.2 · Desktop Web",
    },
    policyTitle:
      "Thỏa thuận đồng ý xử lý Dữ liệu Sinh trắc học eKYC & Chấm điểm AI",
    policyVerbatim: `Căn cứ Điều 6 và quy định bảo vệ Dữ liệu cá nhân nhạy cảm tại Nghị định 356/2025/NĐ-CP, FinPulse VN tách riêng từng mục đích xử lý dữ liệu tài chính và sinh trắc học trước khi kích hoạt luồng eKYC.
1. Không gộp điều khoản: Khách hàng có quyền chỉ chọn xác thực eKYC CCCD mà không cần đồng ý chấm điểm tín dụng tự động AI hay chia sẻ hồ sơ cho đối tác bảo hiểm/ngân hàng.
2. Lưu vết đối chứng A05: Mọi thao tác tick chọn hoặc rút lại sự đồng ý đều được ký băm mật mã SHA-256 gắn chặt với phiên bản điều khoản v2.4, địa chỉ IP và dấu thời gian chính xác tới mili-giây.
3. Chuyển dữ liệu ra nước ngoài: Các SDK phân tích hành vi xuyên biên giới bị ConsentVault Gate khóa cứng ở tầng trình duyệt cho đến khi nhận được tín hiệu Opt-in hợp lệ.`,
    purposes: [
      {
        id: "ekyc_cccd",
        code: "FIN_EKYC_BIOMETRIC",
        title: "Xác thực định danh eKYC (CCCD gắn chip & Khuôn mặt)",
        description:
          "Đọc chip NFC CCCD, đối chiếu sinh trắc học khuôn mặt liveness với CSDL dân cư để mở tài khoản định danh.",
        legalBasis: "Điều 6.4 NĐ 356/2025/NĐ-CP · Dữ liệu sinh trắc học nhạy cảm",
        dataCategories: ["Ảnh CCCD 2 mặt", "Dữ liệu chip NFC", "Video Liveness 3D"],
        retentionPeriod: "10 năm theo Luật Phòng chống rửa tiền",
        isSensitiveData: true,
        linkedScriptIds: ["ekyc-liveness-sdk"],
      },
      {
        id: "ai_credit_scoring",
        code: "FIN_AI_SCORING",
        title: "Chấm điểm tín dụng tự động bằng mô hình AI",
        description:
          "Phân tích lịch sử dòng tiền, hành vi thiết bị và điểm tín dụng thay thế nhằm tự động đề xuất hạn mức vay.",
        legalBasis: "Điều 6.2 NĐ 356/2025/NĐ-CP · Xử lý tự động tách biệt",
        dataCategories: ["Lịch sử giao dịch", "Telemetry thiết bị", "Điểm tín nhiệm AI"],
        retentionPeriod: "36 tháng hoặc đến khi rút lại sự đồng ý",
        isSensitiveData: true,
        linkedScriptIds: ["ai-scoring-engine", "amplitude-eu-sdk"],
      },
      {
        id: "partner_sharing",
        code: "FIN_PARTNER_SHARE",
        title: "Chia sẻ hồ sơ với Ngân hàng & Đối tác bảo hiểm liên kết",
        description:
          "Chuyển tiếp thông tin liên hệ và hạn mức phê duyệt sơ bộ sang đối tác giải ngân (VPBank, MB, Bảo Việt).",
        legalBasis: "Điều 6.5 NĐ 356/2025/NĐ-CP · Chia sẻ bên thứ ba",
        dataCategories: ["Họ tên", "SĐT", "Khoảng thu nhập", "Hạn mức đề xuất"],
        retentionPeriod: "12 tháng cho mỗi đợt thẩm định",
        linkedScriptIds: ["partner-lead-sync"],
      },
    ],
    scripts: [
      {
        id: "ekyc-liveness-sdk",
        name: "VNPT eKYC Liveness SDK",
        vendor: "VNPT AI (Vietnam)",
        endpoint: "api.idg.vnpt.vn/face-service/v2/liveness",
        kind: "api",
        requiredPurposeId: "ekyc_cccd",
      },
      {
        id: "ai-scoring-engine",
        name: "FinPulse Credit AI Telemetry",
        vendor: "FinPulse ML Engine",
        endpoint: "ml.finpulse.vn/v3/score-telemetry",
        kind: "api",
        requiredPurposeId: "ai_credit_scoring",
      },
      {
        id: "amplitude-eu-sdk",
        name: "Amplitude Analytics SDK",
        vendor: "Amplitude Inc. (US Cross-Border)",
        endpoint: "api2.amplitude.com/2/httpapi",
        kind: "pixel",
        requiredPurposeId: "ai_credit_scoring",
        crossBorder: true,
      },
      {
        id: "partner-lead-sync",
        name: "Partner Bank Webhook Sync",
        vendor: "3rd-Party Financial Partners",
        endpoint: "partners.finpulse.vn/v1/dispatch",
        kind: "api",
        requiredPurposeId: "partner_sharing",
      },
    ],
  },

  "ecommerce-store": {
    id: "ecommerce-store",
    shortLabel: "E-Commerce Storefront",
    name: "E-Commerce Storefront (Pixel & Remarketing)",
    subtitle: "Cookie giao hàng, Facebook/TikTok Retargeting Pixel & Zalo Remarketing",
    badge: "PIXEL BLOCKER · WEB",
    defaultPlatform: "web-banner",
    merchantName: "Coolmate Studio — Cửa hàng Trực tuyến",
    merchantDomain: "store.coolmate-demo.vn/checkout",
    zaloAppId: "510293847561029",
    defaultAccent: "#0A0A0B",
    defaultPolicyVersion: "v2.4 - 12/2026",
    sampleSubject: {
      id: "hoang.nam.dev@gmail.com · 0987651209",
      label: "Lê Hoàng Nam (Khách mua hàng)",
      type: "Email / SĐT",
      ip: "42.114.91.53",
      device: "Safari 18.2 · iPhone 16 Pro · Mobile Web",
    },
    policyTitle:
      "Cấu hình Quyền riêng tư Cookie & Mã theo dõi Quảng cáo (NĐ 356)",
    policyVerbatim: `Căn cứ Điều 6 Nghị định 356/2025/NĐ-CP, hệ thống ConsentVault Gate mặc định chặn toàn bộ mã theo dõi xuyên biên giới (Meta Pixel, TikTok Pixel, Google Ads) trước khi bạn đưa ra lựa chọn chủ động.
1. Im lặng không phải là đồng ý: Việc tiếp tục cuộn trang hoặc đóng hộp thoại sẽ giữ nguyên trạng thái CHẶN đối với toàn bộ cookie quảng cáo và tiếp thị lại.
2. Tách bạch vận hành & quảng cáo: Cookie vận hành giao hàng (GHN/GHTK) được tách độc lập khỏi mã theo dõi hành vi Meta/TikTok và kênh Email/Zalo Remarketing.
3. Chứng từ kiểm toán: Lựa chọn của bạn tạo ngay một biên lai mã hóa SHA-256 lưu tại Sổ cái bất biến phục vụ quyền khiếu nại và thanh tra Cục A05.`,
    purposes: [
      {
        id: "ecom_shipping_cookie",
        code: "ECOM_FULFILLMENT",
        title: "Cookie giỏ hàng & đồng bộ đơn vị vận chuyển (GHN / GHTK)",
        description:
          "Lưu phiên giỏ hàng, tính phí vận chuyển theo địa chỉ và truyền mã vận đơn sang đối tác giao nhận nội địa.",
        legalBasis: "Điều 6.2 NĐ 356/2025/NĐ-CP · Thực hiện đơn hàng",
        dataCategories: ["Session ID", "Địa chỉ nhận hàng", "SĐT người nhận"],
        retentionPeriod: "90 ngày kể từ ngày giao thành công",
        linkedScriptIds: ["shipping-rate-cookie"],
      },
      {
        id: "ecom_social_pixel",
        code: "ECOM_META_TIKTOK_PIXEL",
        title: "Facebook Meta Pixel & TikTok Retargeting Pixel",
        description:
          "Đo lường chuyển đổi quảng cáo (AddToCart, Purchase) và hiển thị lại sản phẩm bạn đã xem trên Facebook/TikTok.",
        legalBasis: "Điều 6.3 NĐ 356/2025/NĐ-CP · Quảng cáo hành vi xuyên biên giới",
        dataCategories: ["Cookie _fbp/_ttp", "SKU đã xem", "IP & User-Agent"],
        retentionPeriod: "180 ngày hoặc đến khi rút lại sự đồng ý",
        linkedScriptIds: ["meta-pixel", "tiktok-pixel"],
      },
      {
        id: "ecom_remarketing",
        code: "ECOM_EMAIL_ZALO_RMK",
        title: "Email & Zalo OA Remarketing giỏ hàng bỏ quên",
        description:
          "Gửi nhắc nhở hoàn tất đơn hàng, mã freeship và thông báo mở bán bộ sưu tập mới qua Email và Zalo OA.",
        legalBasis: "Điều 6.3 NĐ 356/2025/NĐ-CP · Tiếp thị trực tiếp",
        dataCategories: ["Địa chỉ Email", "SĐT liên kết Zalo", "Sản phẩm trong giỏ"],
        retentionPeriod: "Đến khi bấm Hủy đăng ký / Rút đồng ý",
        linkedScriptIds: ["klaviyo-zalo-crm"],
      },
    ],
    scripts: [
      {
        id: "shipping-rate-cookie",
        name: "GHN Express Rate Cookie",
        vendor: "Giao Hàng Nhanh (VN)",
        endpoint: "online-gateway.ghn.vn/shiip/public-api",
        kind: "cookie",
        requiredPurposeId: "ecom_shipping_cookie",
      },
      {
        id: "meta-pixel",
        name: "Meta Pixel (fbevents.js)",
        vendor: "Meta Platforms (US Cross-Border)",
        endpoint: "connect.facebook.net/en_US/fbevents.js",
        kind: "pixel",
        requiredPurposeId: "ecom_social_pixel",
        crossBorder: true,
      },
      {
        id: "tiktok-pixel",
        name: "TikTok Pixel (events.js)",
        vendor: "ByteDance / TikTok (Cross-Border)",
        endpoint: "analytics.tiktok.com/i18n/pixel/events.js",
        kind: "pixel",
        requiredPurposeId: "ecom_social_pixel",
        crossBorder: true,
      },
      {
        id: "klaviyo-zalo-crm",
        name: "Email & Zalo Remarketing Sync",
        vendor: "Omnichannel CRM",
        endpoint: "crm.coolmate-demo.vn/v2/abandoned-cart",
        kind: "api",
        requiredPurposeId: "ecom_remarketing",
      },
    ],
  },
};

export const SCENARIO_LIST: ProductScenario[] = [
  PRODUCT_SCENARIOS["zalo-fnb"],
  PRODUCT_SCENARIOS["fintech-saas"],
  PRODUCT_SCENARIOS["ecommerce-store"],
];

export const POLICY_DELTA_RELEASES: Record<ScenarioId, PolicyDeltaRelease> = {
  "zalo-fnb": {
    fromVersion: "v2.4 - 12/2026",
    toVersion: "v2.5 - 01/2027",
    releasedAtIso: "2027-01-05T09:00:00.000+07:00",
    summary:
      "Bổ sung mục đích riêng biệt AI_PERSONALIZATION (Cá nhân hóa gợi ý ưu đãi & thực đơn bằng AI) theo Điều 6.2 NĐ 356/2025/NĐ-CP; giữ nguyên hiệu lực các mục đích v2.4 đã ký.",
    addedPurpose: {
      id: "ai_personalization",
      code: "AI_PERSONALIZATION",
      title: "Cá nhân hóa gợi ý ưu đãi & nội dung bằng AI",
      description:
        "Phân tích khung giờ đặt món, khẩu vị đồ uống và nhóm voucher hay dùng để tự động gợi ý combo phù hợp trên Zalo Mini App.",
      legalBasis: "Điều 6.2 NĐ 356/2025/NĐ-CP · Xử lý tự động bổ sung (v2.5)",
      dataCategories: [
        "Lịch sử món đã đặt",
        "Khung giờ truy cập",
        "Hồ sơ sở thích AI",
      ],
      retentionPeriod: "18 tháng hoặc đến khi rút lại sự đồng ý",
      linkedScriptIds: ["ai-reco-engine"],
    },
    addedScript: {
      id: "ai-reco-engine",
      name: "Katinat AI Taste Recommender",
      vendor: "ConsentVault AI Edge (VN)",
      endpoint: "ai.katinat-demo.vn/v2/personalize-menu",
      kind: "api",
      requiredPurposeId: "ai_personalization",
    },
    diffLines: [
      {
        type: "context",
        text: "## Điều khoản xử lý dữ liệu cá nhân — Katinat Brew & Table",
      },
      {
        type: "removed",
        text: "Phiên bản hiệu lực: v2.4 - 12/2026 (3 mục đích độc lập)",
      },
      {
        type: "added",
        text: "Phiên bản hiệu lực: v2.5 - 01/2027 (4 mục đích độc lập — Delta Re-Consent)",
      },
      {
        type: "context",
        text: "1. ZMP_PHONE_LOYALTY — Tích điểm thành viên bằng SĐT Zalo [Giữ nguyên]",
      },
      {
        type: "context",
        text: "2. ZALO_ZNS_MARKETING — Nhận tin nhắn ZNS Khuyến mãi & Voucher [Giữ nguyên]",
      },
      {
        type: "context",
        text: "3. ZMP_GPS_SENSITIVE — Truy cập vị trí GPS tìm chi nhánh gần nhất [Giữ nguyên]",
      },
      {
        type: "added",
        text: "4. AI_PERSONALIZATION — Cá nhân hóa gợi ý ưu đãi & nội dung bằng AI (Ô chọn mặc định TRỐNG)",
      },
      {
        type: "added",
        text: "   Lưu vết Delta: Chủ thể đã đồng ý v2.4 chỉ cần xác nhận bổ sung mục 4, không bắt chọn lại từ đầu.",
      },
    ],
  },
  "fintech-saas": {
    fromVersion: "v2.4 - 12/2026",
    toVersion: "v2.5 - 01/2027",
    releasedAtIso: "2027-01-05T09:00:00.000+07:00",
    summary:
      "Bổ sung mục đích AI_PERSONALIZATION (Cá nhân hóa gợi ý ưu đãi & gói tài chính bằng AI) tách bạch với chấm điểm tín dụng eKYC v2.4.",
    addedPurpose: {
      id: "ai_personalization",
      code: "AI_PERSONALIZATION",
      title: "Cá nhân hóa gợi ý ưu đãi & nội dung bằng AI",
      description:
        "Sử dụng mô hình gợi ý AI phân tích danh mục chi tiêu để đề xuất gói hoàn tiền, lãi suất tiết kiệm và sản phẩm tài chính cá nhân hóa.",
      legalBasis: "Điều 6.2 NĐ 356/2025/NĐ-CP · Cá nhân hóa AI bổ sung (v2.5)",
      dataCategories: [
        "Nhóm danh mục chi tiêu",
        "Tương tác trong ứng dụng",
        "Gợi ý sản phẩm AI",
      ],
      retentionPeriod: "24 tháng hoặc đến khi rút lại sự đồng ý",
      linkedScriptIds: ["ai-reco-engine"],
    },
    addedScript: {
      id: "ai-reco-engine",
      name: "FinPulse AI Offer Personalizer",
      vendor: "FinPulse AI Studio (VN)",
      endpoint: "ai.finpulse.vn/v2/personalized-offers",
      kind: "api",
      requiredPurposeId: "ai_personalization",
    },
    diffLines: [
      {
        type: "context",
        text: "## Thỏa thuận đồng ý eKYC & AI — FinPulse VN",
      },
      {
        type: "removed",
        text: "Phiên bản hiệu lực: v2.4 - 12/2026 (eKYC + AI Scoring + Partner Share)",
      },
      {
        type: "added",
        text: "Phiên bản hiệu lực: v2.5 - 01/2027 (+ AI_PERSONALIZATION tách riêng)",
      },
      {
        type: "context",
        text: "1. FIN_EKYC_BIOMETRIC — Xác thực CCCD gắn chip & Khuôn mặt [Giữ nguyên]",
      },
      {
        type: "context",
        text: "2. FIN_AI_SCORING — Chấm điểm tín dụng tự động bằng AI [Giữ nguyên]",
      },
      {
        type: "context",
        text: "3. FIN_PARTNER_SHARE — Chia sẻ hồ sơ Ngân hàng & Bảo hiểm [Giữ nguyên]",
      },
      {
        type: "added",
        text: "4. AI_PERSONALIZATION — Cá nhân hóa gợi ý ưu đãi & nội dung bằng AI (Delta Opt-in)",
      },
      {
        type: "added",
        text: "   Không ảnh hưởng hạn mức vay nếu khách hàng từ chối mục đích mới v2.5.",
      },
    ],
  },
  "ecommerce-store": {
    fromVersion: "v2.4 - 12/2026",
    toVersion: "v2.5 - 01/2027",
    releasedAtIso: "2027-01-05T09:00:00.000+07:00",
    summary:
      "Bổ sung mục đích AI_PERSONALIZATION (Cá nhân hóa gợi ý ưu đãi & size sản phẩm bằng AI) độc lập với Meta/TikTok Retargeting Pixel.",
    addedPurpose: {
      id: "ai_personalization",
      code: "AI_PERSONALIZATION",
      title: "Cá nhân hóa gợi ý ưu đãi & nội dung bằng AI",
      description:
        "Tự động đề xuất kích cỡ, phối đồ và mã ưu đãi cá nhân hóa theo lịch sử xem sản phẩm ngay trên trang thanh toán mà không chia sẻ bên thứ ba.",
      legalBasis: "Điều 6.2 NĐ 356/2025/NĐ-CP · Cá nhân hóa nội bộ (v2.5)",
      dataCategories: [
        "Lịch sử SKU đã xem",
        "Kích cỡ thường mua",
        "Hồ sơ gợi ý AI nội bộ",
      ],
      retentionPeriod: "12 tháng hoặc đến khi rút lại sự đồng ý",
      linkedScriptIds: ["ai-reco-engine"],
    },
    addedScript: {
      id: "ai-reco-engine",
      name: "Coolmate AI Size & Outfit Engine",
      vendor: "Coolmate First-Party AI (VN)",
      endpoint: "ai.coolmate-demo.vn/v2/recommend-size",
      kind: "api",
      requiredPurposeId: "ai_personalization",
    },
    diffLines: [
      {
        type: "context",
        text: "## Cấu hình Quyền riêng tư Cookie & AI — Coolmate Studio",
      },
      {
        type: "removed",
        text: "Phiên bản hiệu lực: v2.4 - 12/2026 (Fulfillment + Social Pixel + Remarketing)",
      },
      {
        type: "added",
        text: "Phiên bản hiệu lực: v2.5 - 01/2027 (+ AI_PERSONALIZATION nội bộ)",
      },
      {
        type: "context",
        text: "1. ECOM_FULFILLMENT — Cookie giỏ hàng & vận chuyển GHN/GHTK [Giữ nguyên]",
      },
      {
        type: "context",
        text: "2. ECOM_META_TIKTOK_PIXEL — Meta & TikTok Retargeting Pixel [Giữ nguyên]",
      },
      {
        type: "context",
        text: "3. ECOM_EMAIL_ZALO_RMK — Email & Zalo OA Remarketing [Giữ nguyên]",
      },
      {
        type: "added",
        text: "4. AI_PERSONALIZATION — Cá nhân hóa gợi ý ưu đãi & nội dung bằng AI (No Pre-tick)",
      },
      {
        type: "added",
        text: "   Dữ liệu gợi ý AI lưu trữ 100% tại Việt Nam, không chuyển xuyên biên giới.",
      },
    ],
  },
};

export function getScenarioWithDelta(
  scenarioId: ScenarioId,
  deltaReleaseActive: boolean
): ProductScenario {
  const base = PRODUCT_SCENARIOS[scenarioId];
  if (!deltaReleaseActive) {
    return base;
  }
  const delta = POLICY_DELTA_RELEASES[scenarioId];
  return {
    ...base,
    defaultPolicyVersion: delta.toVersion,
    policyVerbatim: `${base.policyVerbatim}\n4. [Cập nhật ${delta.toVersion}] ${delta.summary}`,
    purposes: [...base.purposes, delta.addedPurpose],
    scripts: delta.addedScript ? [...base.scripts, delta.addedScript] : base.scripts,
  };
}

export interface ScenarioEventTrigger {
  id: string;
  label: string;
  eventName: string;
  targetScriptId: string;
  payloadPreview: string;
}

export const SCENARIO_EVENT_TRIGGERS: Record<ScenarioId, ScenarioEventTrigger[]> = {
  "zalo-fnb": [
    {
      id: "ev-zmp-open",
      label: "Bắn sự kiện: Mở Mini App",
      eventName: "MiniApp_PageView",
      targetScriptId: "meta-capi-bridge",
      payloadPreview: '{"event":"PageView","channel":"zmp","store":"HCM-Q1"}',
    },
    {
      id: "ev-zmp-phone",
      label: "Gọi zmp.getPhoneNumber()",
      eventName: "zmp.getPhoneNumber()",
      targetScriptId: "zmp-get-phone",
      payloadPreview: '{"scope":"user.phone","appId":"392847102948102"}',
    },
    {
      id: "ev-zmp-location",
      label: "Gọi zmp.getLocation()",
      eventName: "zmp.getLocation()",
      targetScriptId: "zmp-get-location",
      payloadPreview: '{"precision":"high","radiusKm":3}',
    },
    {
      id: "ev-zns-voucher",
      label: "Trigger ZNS Voucher",
      eventName: "ZNS_Trigger",
      targetScriptId: "zalo-zns-webhook",
      payloadPreview: '{"templateId":"ZNS-BDAY-50K","oaId":"katinat_vn"}',
    },
  ],
  "fintech-saas": [
    {
      id: "ev-ekyc-liveness",
      label: "eKYC Liveness",
      eventName: "eKYC_Liveness",
      targetScriptId: "ekyc-liveness-sdk",
      payloadPreview: '{"docType":"CCCD_NFC","liveness":"3D_FACE"}',
    },
    {
      id: "ev-ai-telemetry",
      label: "AI Credit Telemetry",
      eventName: "AI_Credit_Telemetry",
      targetScriptId: "ai-scoring-engine",
      payloadPreview: '{"model":"credit-v3","signals":18,"riskScore":"pending"}',
    },
    {
      id: "ev-amplitude",
      label: "Amplitude Event",
      eventName: "Amplitude_Track",
      targetScriptId: "amplitude-eu-sdk",
      payloadPreview: '{"event":"KYC_Step_2","region":"US-CROSSBORDER"}',
    },
    {
      id: "ev-partner-sync",
      label: "Partner Lead Sync",
      eventName: "Partner_Lead_Sync",
      targetScriptId: "partner-lead-sync",
      payloadPreview: '{"partners":["VPBank","MB"],"limitTier":"A"}',
    },
  ],
  "ecommerce-store": [
    {
      id: "ev-meta-pv",
      label: "Meta PageView",
      eventName: "PageView",
      targetScriptId: "meta-pixel",
      payloadPreview: '{"pixel":"fbevents.js","currency":"VND"}',
    },
    {
      id: "ev-tiktok-atc",
      label: "AddToCart SKU-882",
      eventName: "AddToCart",
      targetScriptId: "tiktok-pixel",
      payloadPreview: '{"sku":"CM-TEE-882","value":299000,"qty":1}',
    },
    {
      id: "ev-ghn-cookie",
      label: "GHN Shipping Rate",
      eventName: "ShippingRate_Sync",
      targetScriptId: "shipping-rate-cookie",
      payloadPreview: '{"carrier":"GHN","district":"Q1-HCM"}',
    },
    {
      id: "ev-email-cart",
      label: "Email Cart Sync",
      eventName: "AbandonedCart_Sync",
      targetScriptId: "klaviyo-zalo-crm",
      payloadPreview: '{"items":2,"channel":"email+zalo_oa"}',
    },
  ],
};

export const PRICING_TIERS: PricingTier[] = [
  {
    id: "starter",
    name: "Starter",
    tagline: "Dành cho SME, cửa hàng online & Zalo Mini App mới triển khai.",
    monthlyVnd: 199_000,
    maxMau: 10_000,
    mauLabel: "Đến 10.000 MAU / tháng",
    retentionYears: 2,
    features: [
      "1 Website hoặc 1 Zalo Mini App",
      "Chặn sẵn Default Opt-in & Pixel Gate (NĐ 356)",
      "Biên lai băm SHA-256 bất biến lưu 2 năm",
      "Xuất tối đa 20 Biên bản đối chứng A05 / tháng",
      "Hỗ trợ tích hợp qua 1 dòng <script> / zmp-sdk",
    ],
  },
  {
    id: "growth",
    name: "Growth",
    tagline: "Dành cho chuỗi F&B, E-Commerce & Fintech tăng trưởng mạnh.",
    monthlyVnd: 599_000,
    maxMau: 100_000,
    mauLabel: "Đến 100.000 MAU / tháng",
    retentionYears: 5,
    recommended: true,
    features: [
      "Không giới hạn Domain Web & Zalo Mini App",
      "Tự động chặn Meta / TikTok Pixel & zmp.getLocation()",
      "Xuất không giới hạn Biên bản Thanh tra Cục A05 (PDF/HTML)",
      "Webhook đồng bộ trạng thái Rút đồng ý theo thời gian thực",
      "Sổ cái bằng chứng hash-chain lưu trữ 5 năm tại VN",
    ],
  },
  {
    id: "enterprise",
    name: "Enterprise",
    tagline: "Dành cho Ngân hàng, Tập đoàn bán lẻ & Hệ sinh thái đa ứng dụng.",
    monthlyVnd: 2_490_000,
    maxMau: 500_000,
    mauLabel: "500.000+ MAU · Tùy chỉnh",
    retentionYears: 10,
    features: [
      "Triển khai Private Cloud VN hoặc On-Premise",
      "Ký số HSM / USB Token chuẩn Bộ TT&TT trên từng Biên bản",
      "SLA 99.99% + API kiểm chứng Hash độc lập tốc độ cao",
      "Quản trị đa chi nhánh (RBAC) & SSO (Azure AD / Okta)",
      "Đồng hành rà soát hồ sơ đánh giá tác động DPIA cùng luật sư",
    ],
  },
];

export function generateSdkSnippet(
  config: StudioConfig,
  scenario: ProductScenario,
  tab: "web-script" | "zalo-sdk" | "verify-api"
): string {
  const purposeCodes = scenario.purposes.map((p) => `'${p.code}'`).join(", ");

  if (tab === "web-script") {
    return `<!-- ConsentVault VN v3 · Điều 6 NĐ 356/2025/NĐ-CP Auto-Blocker & Airgap -->
<script
  src="https://cdn.consentvault.vn/v3/gate.min.js"
  data-project-key="cv_live_${scenario.id.replace("-", "_")}_98a2f"
  data-policy-version="${config.policyVersion}"
  data-accent="${config.accentColor}"
  data-block-default-optin="${config.guardrails.blockDefaultOptIn}"
  data-granular-purposes="${config.guardrails.requireGranularPurposes}"
  data-block-foreign-pixels="${config.guardrails.blockForeignTrackersPrior}"
  data-quarantine-replay="${config.guardrails.smartQuarantineReplay}"
  data-gcm-v2="${config.guardrails.googleConsentModeV2}"
  data-purposes="${scenario.purposes.map((p) => p.code).join(",")}"
  defer
></script>`;
  }

  if (tab === "zalo-sdk") {
    return `import { ZaloConsentSheet, useConsentGate } from '@consentvault-vn/zmp-sdk';
import { getPhoneNumber, getLocation } from 'zmp-sdk/apis';

export function AppConsentLayer() {
  const { isGranted, latestReceipt } = useConsentGate('${scenario.zaloAppId}');

  const handleRequestLocation = async () => {
    if (!isGranted('${scenario.purposes[scenario.purposes.length - 1]?.code ?? "ZMP_GPS"}')) return;
    await getLocation(); // Chỉ kích hoạt sau khi có biên lai SHA-256
  };

  return (
    <ZaloConsentSheet
      appId="${scenario.zaloAppId}"
      policyVersion="${config.policyVersion}"
      accentColor="${config.accentColor}"
      defaultChecked={${!config.guardrails.blockDefaultOptIn}} // Cấm pre-tick theo Điều 6 NĐ 356
      granularMode={${config.guardrails.requireGranularPurposes}}
      quarantineReplay={${config.guardrails.smartQuarantineReplay}}
      crossChannelSync={true}
      purposes={[${purposeCodes}]}
      onReceiptIssued={(receipt) => {
        console.log('SHA-256 Verified Receipt:', receipt.receiptHash);
      }}
    />
  );
}`;
  }

  return `// Server-Side Consent Guard — Kiểm tra quyền xử lý trước khi gửi ZNS / Bắn Ads
const guardRes = await fetch('/api/consent/state', {
  method: 'POST',
  headers: {
    'Authorization': 'Bearer cv_live_sk_9f20a81c...',
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    subjectId: '${scenario.sampleSubject.id.split(" · ")[0]}',
    requestedAction: 'Gửi ZNS Khuyến mãi / Đồng bộ Ads',
    requiredPurposeCode: '${scenario.purposes[1]?.code ?? scenario.purposes[0]?.code ?? "ZALO_ZNS_MARKETING"}',
    latestReceipt, // Bản ghi biên lai SHA-256 mới nhất từ Audit Vault
  }),
});

const { decision, httpEnforcementCode, receiptVerified } = await guardRes.json();
if (decision !== 'ALLOW' || !receiptVerified) {
  return new Response('BLOCKED_BY_ND356', { status: httpEnforcementCode }); // 403
}`;
}

export async function generateInitialAuditReceipts(): Promise<ConsentReceipt[]> {
  const seedConfigs: Array<{
    scenarioId: ScenarioId;
    platform: "zalo-mini-app" | "web-banner";
    subjectId: string;
    subjectType: string;
    ipAddress: string;
    userAgent: string;
    selectedPurposeIds: string[];
    action: ConsentAction;
    minutesAgo: number;
    receiptId: string;
  }> = [
    {
      scenarioId: "zalo-fnb",
      platform: "zalo-mini-app",
      subjectId: "zalo_uid_7401928311 · 0903419822",
      subjectType: "Zalo User ID",
      ipAddress: "113.161.78.14",
      userAgent: "Zalo iOS 24.11.01 · zmp-sdk/2.42.0",
      selectedPurposeIds: ["zalo_phone_loyalty", "zns_promo", "zmp_gps_location"],
      action: "OPT_IN_ALL",
      minutesAgo: 185,
      receiptId: "CVR-2026-A1042",
    },
    {
      scenarioId: "fintech-saas",
      platform: "web-banner",
      subjectId: "0918220941 · cccd_***3810",
      subjectType: "SĐT (eKYC)",
      ipAddress: "14.161.42.91",
      userAgent: "Chrome 132.0 · macOS 15.2",
      selectedPurposeIds: ["ekyc_cccd"],
      action: "OPT_IN_PARTIAL",
      minutesAgo: 142,
      receiptId: "CVR-2026-A1043",
    },
    {
      scenarioId: "ecommerce-store",
      platform: "web-banner",
      subjectId: "minh.anh.tran@fpt.vn · 0977102938",
      subjectType: "Email / SĐT",
      ipAddress: "42.114.91.17",
      userAgent: "Safari 18.2 · iPhone 16 Pro",
      selectedPurposeIds: ["ecom_shipping_cookie"],
      action: "OPT_IN_PARTIAL",
      minutesAgo: 98,
      receiptId: "CVR-2026-A1044",
    },
    {
      scenarioId: "zalo-fnb",
      platform: "zalo-mini-app",
      subjectId: "zalo_uid_9182736455 · 0938771204",
      subjectType: "Zalo User ID",
      ipAddress: "171.244.19.88",
      userAgent: "Zalo Android 24.10.04 · zmp-sdk/2.42.0",
      selectedPurposeIds: [],
      action: "REVOKED",
      minutesAgo: 64,
      receiptId: "CVR-2026-A1045",
    },
    {
      scenarioId: "ecommerce-store",
      platform: "web-banner",
      subjectId: "duy.khang.nguyen@gmail.com · 0909887123",
      subjectType: "Email / SĐT",
      ipAddress: "118.69.182.45",
      userAgent: "Chrome 132.0 · Windows 11",
      selectedPurposeIds: [
        "ecom_shipping_cookie",
        "ecom_social_pixel",
        "ecom_remarketing",
      ],
      action: "OPT_IN_ALL",
      minutesAgo: 42,
      receiptId: "CVR-2026-A1046",
    },
    {
      scenarioId: "ecommerce-store",
      platform: "web-banner",
      subjectId: "khoi.nguyen@katinat-guest.vn · 0903419822",
      subjectType: "Email / SĐT",
      ipAddress: "113.161.78.14",
      userAgent: "Safari 18.2 · iPhone 16 Pro · Cross-Channel Web",
      selectedPurposeIds: ["ecom_shipping_cookie", "ecom_remarketing"],
      action: "OPT_IN_PARTIAL",
      minutesAgo: 26,
      receiptId: "CVR-2026-A1047",
    },
    {
      scenarioId: "fintech-saas",
      platform: "web-banner",
      subjectId: "0965119042 · cccd_***7721",
      subjectType: "SĐT (eKYC)",
      ipAddress: "27.72.104.63",
      userAgent: "Edge 132.0 · Windows 11",
      selectedPurposeIds: ["ekyc_cccd", "ai_credit_scoring"],
      action: "OPT_IN_PARTIAL",
      minutesAgo: 14,
      receiptId: "CVR-2026-A1048",
    },
  ];

  const baseNow = Date.now();
  const receipts: ConsentReceipt[] = [];
  let prevHash =
    "0000000000000000000000000000000000000000000000000000000000000000";

  for (const seed of seedConfigs) {
    const scenario = PRODUCT_SCENARIOS[seed.scenarioId];
    const receipt = await createCryptographicReceipt({
      scenario,
      platform: seed.platform,
      policyVersion: scenario.defaultPolicyVersion,
      guardrails: {
        blockDefaultOptIn: true,
        requireGranularPurposes: true,
        blockForeignTrackersPrior: true,
        smartQuarantineReplay: true,
        googleConsentModeV2: true,
      },
      subjectId: seed.subjectId,
      subjectType: seed.subjectType,
      ipAddress: seed.ipAddress,
      userAgent: seed.userAgent,
      selectedPurposeIds: seed.selectedPurposeIds,
      action: seed.action,
      previousHash: prevHash,
      customDate: new Date(baseNow - seed.minutesAgo * 60 * 1000),
      customReceiptId: seed.receiptId,
    });
    prevHash = receipt.receiptHash;
    receipts.push(receipt);
  }

  // Return newest first for the ledger view
  return receipts.reverse();
}
