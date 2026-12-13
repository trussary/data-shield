import { DossierState, ExpertQueueItem } from "./types";
import { DEFAULT_SECURITY_MEASURES } from "./vendor-legal-db";

export interface CompanyPreset {
  id: string;
  badge: string;
  shortTitle: string;
  subtitle: string;
  state: DossierState;
}

export const COMPANY_PRESETS: CompanyPreset[] = [
  {
    id: "saas-ai",
    badge: "SaaS / AI",
    shortTitle: "Startup SaaS / AI Product",
    subtitle: "45.000 users · AWS SG, Vercel, Supabase, OpenAI, Stripe",
    state: {
      presetId: "saas-ai",
      company: {
        companyName: "CÔNG TY CỔ PHẦN CÔNG NGHỆ NEXFLOW AI",
        taxCode: "0318456291",
        businessAddress: "Tầng 12, Tòa nhà Viettel Complex, 285 Cách Mạng Tháng Tám, Phường 12, Quận 10, TP. Hồ Chí Minh",
        legalRepName: "Nguyễn Hoàng Minh",
        legalRepTitle: "Giám đốc Điều hành (CEO)",
        contactEmail: "compliance@nexflow.vn",
        contactPhone: "0908 412 890",
        industry: "Phần mềm SaaS & Trợ lý AI cho Doanh nghiệp",
        processingPurpose:
          "Cung cấp nền tảng quản trị quy trình làm việc ứng dụng AI, xác thực người dùng, xử lý thanh toán thuê bao định kỳ và hỗ trợ kỹ thuật.",
        processingStartDate: "2026-10-25",
        estimatedDataSubjects: 45000,
        retentionPeriod: "Trong thời gian duy trì tài khoản và tối đa 24 tháng sau khi chấm dứt hợp đồng theo Luật Kế toán",
        processingRole: "controller_processor",
      },
      selectedDataCategoryIds: [
        "full-name",
        "phone-email",
        "device-ip",
        "order-history",
        "financial-card",
      ],
      selectedVendorIds: ["aws-sg", "vercel", "supabase", "openai", "stripe", "cloudflare", "sentry"],
      dpo: {
        mode: "internal_qualified",
        fullName: "Trần Quốc Bảo",
        title: "Trưởng bộ phận An toàn Thông tin & Bảo vệ DLCN (DPO)",
        email: "dpo@nexflow.vn",
        phone: "0912 778 304",
        hasCollegeDegreeOrHigher: true,
        yearsOfExperience: 4,
        isSmeOrStartup: true,
        processesLargeScaleSensitive: false,
        decisionNumber: "18/2026/QĐ-NEXFLOW",
      },
      securityMeasures: [...DEFAULT_SECURITY_MEASURES],
    },
  },
  {
    id: "clinic-healthtech",
    badge: "Healthtech",
    shortTitle: "Chuỗi Phòng Khám / Healthtech",
    subtitle: "128.000 bệnh nhân · Dữ liệu sức khỏe, X-quang, Zalo ZNS, G-Workspace",
    state: {
      presetId: "clinic-healthtech",
      company: {
        companyName: "CÔNG TY TNHH HỆ THỐNG Y TẾ AN KHANG MEDTECH",
        taxCode: "0109283746",
        businessAddress: "Số 88 Phố Thái Hà, Phường Trung Liệt, Quận Đống Đa, Thành phố Hà Nội",
        legalRepName: "BS. CKII Lê Thị Thanh Hương",
        legalRepTitle: "Tổng Giám đốc",
        contactEmail: "phapche@ankhangmed.vn",
        contactPhone: "0983 550 119",
        industry: "Y tế số, Chuỗi Phòng khám Đa khoa & Hồ sơ Bệnh án Điện tử",
        processingPurpose:
          "Quản lý đặt lịch khám bệnh, lưu trữ hồ sơ sức khỏe điện tử, chẩn đoán hình ảnh X-quang/xét nghiệm, nhắc lịch tái khám qua Zalo ZNS và thanh toán viện phí.",
        processingStartDate: "2026-10-18",
        estimatedDataSubjects: 128000,
        retentionPeriod: "10 đến 20 năm đối với hồ sơ bệnh án theo Luật Khám bệnh, chữa bệnh",
        processingRole: "controller",
      },
      selectedDataCategoryIds: [
        "full-name",
        "phone-email",
        "address",
        "national-id",
        "health-records",
        "medical-imaging",
        "children-data",
      ],
      selectedVendorIds: ["viettel-idc", "zalo-zns", "google-workspace", "aws-sg", "vnpay"],
      dpo: {
        mode: "internal_qualified",
        fullName: "ThS. Phạm Đức Anh",
        title: "Chuyên gia Bảo vệ Dữ liệu Cá nhân & Pháp chế Y tế (DPO)",
        email: "dpo@ankhangmed.vn",
        phone: "0974 221 908",
        hasCollegeDegreeOrHigher: true,
        yearsOfExperience: 5,
        isSmeOrStartup: false,
        processesLargeScaleSensitive: true,
        decisionNumber: "42/2026/QĐ-AKM",
      },
      securityMeasures: [...DEFAULT_SECURITY_MEASURES],
    },
  },
  {
    id: "ecommerce-omnichannel",
    badge: "E-Commerce",
    shortTitle: "TMĐT / Bán Lẻ Đa Kênh",
    subtitle: "250.000 khách hàng · HubSpot, Meta Pixel, TikTok Shop, GHN/GHTK",
    state: {
      presetId: "ecommerce-omnichannel",
      company: {
        companyName: "CÔNG TY CỔ PHẦN BÁN LẺ ĐA KÊNH KIDOMART VIỆT NAM",
        taxCode: "0314908123",
        businessAddress: "Số 456 Điện Biên Phủ, Phường 25, Quận Bình Thạnh, TP. Hồ Chí Minh",
        legalRepName: "Võ Thành Trung",
        legalRepTitle: "Chủ tịch HĐQT kiêm Tổng Giám đốc",
        contactEmail: "legal@kidomart.vn",
        contactPhone: "0903 619 452",
        industry: "Thương mại điện tử & Chuỗi Bán lẻ Đa kênh (Omnichannel Retail)",
        processingPurpose:
          "Xử lý đơn đặt hàng trực tuyến, giao nhận vận chuyển toàn quốc, tích điểm thành viên CRM, đo lường hiệu quả tiếp thị số và chăm sóc khách hàng sau bán.",
        processingStartDate: "2026-10-20",
        estimatedDataSubjects: 250000,
        retentionPeriod: "05 năm đối với chứng từ giao dịch thương mại và 24 tháng đối với dữ liệu tiếp thị",
        processingRole: "controller",
      },
      selectedDataCategoryIds: [
        "full-name",
        "phone-email",
        "address",
        "device-ip",
        "order-history",
        "financial-card",
      ],
      selectedVendorIds: ["fpt-cloud", "hubspot", "meta-pixel", "tiktok-shop", "ghn", "ghtk", "vnpay", "ga4"],
      dpo: {
        mode: "outsourced_vdpo",
        fullName: "LS. Nguyễn Minh Quân (DPO Thuê ngoài — DataShield VN Legal)",
        title: "Nhân sự Bảo vệ Dữ liệu Cá nhân được ủy quyền (vDPO)",
        email: "vdpo-kidomart@datashield.vn",
        phone: "0909 881 205",
        hasCollegeDegreeOrHigher: true,
        yearsOfExperience: 8,
        isSmeOrStartup: false,
        processesLargeScaleSensitive: false,
        decisionNumber: "105/2026/QĐ-KIDOMART",
      },
      securityMeasures: [...DEFAULT_SECURITY_MEASURES],
    },
  },
];

export interface VettedExpert {
  id: string;
  name: string;
  credentials: string;
  specialty: string;
  experienceYears: number;
  dossiersApproved: number;
  avgTurnaroundHours: number;
  barOrCertId: string;
  available: boolean;
}

export const VETTED_EXPERTS: VettedExpert[] = [
  {
    id: "exp-quan",
    name: "LS. Nguyễn Minh Quân",
    credentials: "Luật sư Đoàn LS TP.HCM · CIPP/E · CIPM",
    specialty: "SaaS, AI xuyên biên giới, Fintech & Thẩm định hồ sơ A05",
    experienceYears: 11,
    dossiersApproved: 84,
    avgTurnaroundHours: 14,
    barOrCertId: "Thẻ LS số 14829/LS-HCM",
    available: true,
  },
  {
    id: "exp-ha",
    name: "ThS. Trần Thu Hà",
    credentials: "Chuyên gia DPO · ISO 27701 Lead Auditor",
    specialty: "Y tế số (Healthtech), Dữ liệu nhạy cảm & An toàn hệ thống",
    experienceYears: 9,
    dossiersApproved: 62,
    avgTurnaroundHours: 18,
    barOrCertId: "Chứng chỉ ISO-27701-VN-441",
    available: true,
  },
  {
    id: "exp-nam",
    name: "LS. Lê Hoàng Nam",
    credentials: "Luật sư Đoàn LS Hà Nội · ThS. Luật Kinh tế",
    specialty: "TMĐT, Martech (Meta/TikTok), Chuỗi bán lẻ & Đại diện làm việc A05",
    experienceYears: 13,
    dossiersApproved: 112,
    avgTurnaroundHours: 16,
    barOrCertId: "Thẻ LS số 09341/LS-HN",
    available: true,
  },
];

export const INITIAL_EXPERT_QUEUE: ExpertQueueItem[] = [
  {
    id: "case-medicare",
    companyName: "CÔNG TY TNHH PHÒNG KHÁM QUỐC TẾ SUNMED",
    taxCode: "0108914420",
    industry: "Y tế & Chẩn đoán hình ảnh",
    tier: "review_4990",
    submittedAt: "Hôm nay, 09:15",
    slaSecondsRemaining: 62450,
    completenessScore: 92,
    crossBorderCount: 3,
    hasSensitiveData: true,
    assignedExpert: "ThS. Trần Thu Hà",
    status: "in_review",
    flags: [
      {
        id: "f-1",
        title: "Chuyển dữ liệu sức khỏe qua Google Workspace (Singapore/US)",
        detail: "Cần bổ sung cam kết mã hóa tệp X-quang và cấm chia sẻ liên kết công khai trong Mục III Báo cáo TIA.",
        articleRef: "Điều 25 Luật 91/2025 & NĐ 356/2025",
        severity: "high",
      },
      {
        id: "f-2",
        title: "Hồ sơ DPO nội bộ đạt chuẩn NĐ 356",
        detail: "Nhân sự có bằng Đại học Luật & 4 năm kinh nghiệm pháp chế — đủ điều kiện không cần bổ sung chứng chỉ.",
        articleRef: "Điều 13 NĐ 356/2025/NĐ-CP",
        severity: "ok",
      },
      {
        id: "f-3",
        title: "Kiểm tra điều khoản lưu giữ 15 năm bệnh án điện tử",
        detail: "Cần viện dẫn song song Luật Khám bệnh, chữa bệnh để giải trình thời hạn lưu trữ dài với Cục A05.",
        articleRef: "Mẫu 02 — Mục IV DPIA",
        severity: "medium",
      },
    ],
    clauses: [
      {
        id: "c1",
        docCode: "MẪU 01",
        title: "Tờ khai Thông báo gửi Cục A05 — Thông tin pháp nhân & MST",
        status: "approved",
        comment: "Đã đối chiếu trùng khớp Cổng thông tin Quốc gia về ĐKDN.",
      },
      {
        id: "c2",
        docCode: "MẪU 02",
        title: "Báo cáo Đánh giá tác động DPIA — Phân loại DLCN nhạy cảm",
        status: "pending",
        comment: "Đang rà soát bổ sung căn cứ lưu trữ bệnh án 15 năm.",
      },
      {
        id: "c3",
        docCode: "MẪU 03",
        title: "Hồ sơ Chuyển dữ liệu xuyên biên giới TIA — Phụ lục SCC/DPA",
        status: "pending",
        comment: "Cần kiểm tra lại điều khoản DPA Google Workspace & AWS SG.",
      },
      {
        id: "c4",
        docCode: "MẪU 04",
        title: "Quyết định Bổ nhiệm Nhân sự Bảo vệ DLCN (DPO)",
        status: "approved",
        comment: "Hợp lệ, đã ghi rõ quyền hạn và kênh liên hệ A05.",
      },
    ],
  },
  {
    id: "case-fintech",
    companyName: "CÔNG TY CỔ PHẦN FINBRIDGE PAY",
    taxCode: "0317720918",
    industry: "Fintech / Quản lý chi tiêu doanh nghiệp",
    tier: "vdpo_2500",
    submittedAt: "Hôm nay, 07:40",
    slaSecondsRemaining: 48120,
    completenessScore: 96,
    crossBorderCount: 5,
    hasSensitiveData: true,
    assignedExpert: "LS. Nguyễn Minh Quân",
    status: "in_review",
    flags: [
      {
        id: "f-4",
        title: "Sử dụng OpenAI API xử lý trích xuất hóa đơn có thông tin cá nhân",
        detail: "Xác nhận bật Zero Data Retention và che mờ số CCCD/tài khoản ngân hàng trước khi gọi API sang Hoa Kỳ.",
        articleRef: "Điều 25 Luật 91/2025/QH15",
        severity: "high",
      },
      {
        id: "f-5",
        title: "Ủy quyền vDPO thuê ngoài hợp pháp",
        detail: "Hợp đồng dịch vụ DPO thuê ngoài đáp ứng điều kiện doanh nghiệp tài chính công nghệ.",
        articleRef: "Điều 13 NĐ 356/2025/NĐ-CP",
        severity: "ok",
      },
    ],
    clauses: [
      {
        id: "c5",
        docCode: "MẪU 01",
        title: "Tờ khai Thông báo gửi Cục A05",
        status: "approved",
        comment: "Thông tin đầy đủ, đúng thẩm quyền người đại diện pháp luật.",
      },
      {
        id: "c6",
        docCode: "MẪU 02",
        title: "Báo cáo DPIA — Đánh giá rủi ro dữ liệu tài chính",
        status: "approved",
        comment: "Biện pháp mã hóa PCI-DSS & AES-256 đạt yêu cầu.",
      },
      {
        id: "c7",
        docCode: "MẪU 03",
        title: "Hồ sơ TIA — 05 nhà cung cấp tại Singapore & Hoa Kỳ",
        status: "pending",
        comment: "Kiểm tra bổ sung địa chỉ pháp nhân Stripe Singapore & OpenAI L.L.C.",
      },
      {
        id: "c8",
        docCode: "MẪU 04",
        title: "Quyết định Bổ nhiệm DPO Thuê ngoài (vDPO)",
        status: "approved",
        comment: "Đính kèm hợp đồng ủy quyền DPO chuẩn NĐ 356.",
      },
    ],
  },
];
