import {
  addWorkingDaysVN,
  addWorkingHoursVN,
  computeVerificationHash,
} from "./sla";
import {
  getRequestTypeMeta,
  type ConsentRecord,
  type DataMapSource,
  type DsarTicket,
  type ScenarioDefinition,
  type ScenarioId,
  type SystemChecklistItem,
  type VnConnector,
} from "./types";

export const SCENARIOS: Record<ScenarioId, ScenarioDefinition> = {
  dental: {
    id: "dental",
    shortLabel: "Nha khoa (18 CN)",
    fullTitle: "Chuỗi Nha Khoa & Thẩm Mỹ Viện (18 chi nhánh)",
    industrySubtitle: "Y tế & Thẩm mỹ • Hồ sơ ảnh trước/sau điều trị",
    defaultBrand: {
      brandName: "Nha Khoa & Thẩm Mỹ Sài Gòn Smile",
      subdomain: "privacy.saigonsmile.vn",
    },
    dpoName: "LS. Nguyễn Minh Khôi",
    dpoQualification: "Cử nhân Luật • 5 năm DPO & Compliance Y tế",
    defaultDemoPhone: "0908 412 889",
    defaultDemoName: "Chị Nguyễn Minh Thư",
    defaultNotesByType: {
      withdraw_marketing:
        "Ngắt toàn bộ cuộc gọi Telesales mời gói bọc sứ & tin nhắn ZNS khuyến mãi từ 18 chi nhánh.",
      delete_data:
        "Yêu cầu xóa toàn bộ ảnh chụp trước/sau niềng răng & tiểu phẫu thẩm mỹ khỏi hồ sơ lưu trữ và thư viện tư vấn.",
      export_copy:
        "Yêu cầu trích xuất bản sao phim chụp X-quang, phác đồ điều trị và lịch sử thu thập dữ liệu.",
      rectify_data:
        "Cập nhật lại số điện thoại Zalo mới và đính chính số CCCD trên hồ sơ khách hàng.",
    },
    systemTemplates: [
      {
        id: "crm",
        systemName: "CRM / HubSpot",
        detail: "Hồ sơ bệnh nhân & album ảnh trước/sau điều trị (18 chi nhánh)",
      },
      {
        id: "zalo",
        systemName: "Zalo OA / ZNS List",
        detail: "Danh sách nhận tin ZNS khuyến mãi & kịch bản CSKH tự động",
        isMarketingChannel: true,
      },
      {
        id: "telesales",
        systemName: "Telesales Call Center",
        detail: "Tổng đài Stringee / OMICall & danh sách gọi nhắc tái khám",
        isMarketingChannel: true,
      },
      {
        id: "backup",
        systemName: "Cloud Backup",
        detail: "Kho ảnh lâm sàng & bản sao lưu định kỳ (AWS S3)",
      },
    ],
    sensitiveDefaultTag: "Ảnh trước/sau điều trị",
    highlightLawNote:
      "Ảnh trước/sau điều trị & hồ sơ y tế là dữ liệu cá nhân nhạy cảm theo NĐ 356/2025/NĐ-CP.",
  },
  fintech: {
    id: "fintech",
    shortLabel: "Tài chính / Fintech",
    fullTitle: "Nền Tảng Tài Chính Tiêu Dùng / Fintech",
    industrySubtitle: "Tài chính tiêu dùng • eKYC & chia sẻ dữ liệu đối tác",
    defaultBrand: {
      brandName: "VinaCred Financial",
      subdomain: "privacy.vinacred.vn",
    },
    dpoName: "ThS. Trần Gia Bảo",
    dpoQualification: "Thạc sĩ An toàn Thông tin • 6 năm Compliance Tài chính",
    defaultDemoPhone: "0918 773 204",
    defaultDemoName: "Anh Võ Thành Đạt",
    defaultNotesByType: {
      withdraw_marketing:
        "Rút lại đồng ý chia sẻ dữ liệu cá nhân cho đối tác bảo hiểm liên kết, thẻ tín dụng & dừng Telesales mời vay lại.",
      delete_data:
        "Yêu cầu xóa hồ sơ eKYC và ảnh CCCD đối với đơn đăng ký vay đã hủy (không phát sinh dư nợ).",
      export_copy:
        "Trích xuất toàn bộ bản sao dữ liệu cá nhân, lịch sử đồng ý chia sẻ bên thứ 3 và điểm tín dụng nội bộ.",
      rectify_data:
        "Đính chính thông tin địa chỉ cư trú và thu nhập kê khai trên hồ sơ tài chính.",
    },
    systemTemplates: [
      {
        id: "crm",
        systemName: "CRM / HubSpot & eKYC Vault",
        detail: "Hồ sơ định danh eKYC, CCCD & lịch sử đồng ý của khách hàng",
      },
      {
        id: "zalo",
        systemName: "Zalo OA / ZNS List",
        detail: "Kênh gửi ZNS ưu đãi hạn mức & SMS Brandname tiếp thị",
        isMarketingChannel: true,
      },
      {
        id: "telesales",
        systemName: "Telesales & Đối tác liên kết",
        detail: "Call Center nội bộ & webhook chia sẻ lead cho đối tác bảo hiểm",
        isMarketingChannel: true,
      },
      {
        id: "backup",
        systemName: "Cloud Backup & Data Lake",
        detail: "Kho dữ liệu phân tích & phân tách dữ liệu bắt buộc lưu theo Luật TCTD",
      },
    ],
    sensitiveDefaultTag: "Dữ liệu tài chính / eKYC",
    highlightLawNote:
      "Tài chính tiêu dùng xử lý dữ liệu nhạy cảm quy mô lớn: bắt buộc DPO & phản hồi trong 02 ngày làm việc.",
  },
  edtech: {
    id: "edtech",
    shortLabel: "EdTech (Trẻ em)",
    fullTitle: "Hệ Thống Trung Tâm Tiếng Anh / EdTech",
    industrySubtitle: "Giáo dục & EdTech • Bảo vệ đặc biệt dữ liệu trẻ em",
    defaultBrand: {
      brandName: "Apex English Academy",
      subdomain: "privacy.apexenglish.edu.vn",
    },
    dpoName: "LS. Phạm Thảo Vy",
    dpoQualification: "Cử nhân Luật • 4 năm Chuyên gia DPO Giáo dục",
    defaultDemoPhone: "0932 619 540",
    defaultDemoName: "Chị Lê Thảo Nguyên (Phụ huynh bé Minh Khang)",
    defaultNotesByType: {
      withdraw_marketing:
        "Rút lại đồng ý sử dụng hình ảnh học viên trên fanpage/Zalo OA và ngắt cuộc gọi tư vấn khóa hè.",
      delete_data:
        "Phụ huynh yêu cầu xóa toàn bộ dữ liệu giọng nói luyện phát âm & ảnh lớp học của trẻ em (nhóm yếu thế bảo vệ đặc biệt theo Luật 91).",
      export_copy:
        "Phụ huynh đề nghị nhận bản sao danh mục dữ liệu thu thập từ ứng dụng học tiếng Anh của trẻ.",
      rectify_data:
        "Cập nhật thông tin người giám hộ hợp pháp và số điện thoại liên hệ của phụ huynh.",
    },
    systemTemplates: [
      {
        id: "crm",
        systemName: "CRM / LMS Học viên",
        detail: "Hồ sơ học viên, file thu âm giọng nói luyện nói & video lớp học",
      },
      {
        id: "zalo",
        systemName: "Zalo OA / ZNS Phụ huynh",
        detail: "Nhóm gửi tin quảng bá khóa mới & bản tin tuyển sinh",
        isMarketingChannel: true,
      },
      {
        id: "telesales",
        systemName: "Telesales Tư vấn Tuyển sinh",
        detail: "Danh sách gọi tư vấn gia hạn học phí & trại hè",
        isMarketingChannel: true,
      },
      {
        id: "backup",
        systemName: "Cloud Backup Media",
        detail: "Kho lưu trữ ảnh sự kiện, video học viên & sao lưu máy chủ",
      },
    ],
    sensitiveDefaultTag: "Trẻ em • Luật 91",
    highlightLawNote:
      "Dữ liệu giọng nói/hình ảnh trẻ em thuộc nhóm yếu thế được bảo vệ đặc biệt theo Luật 91/2025/QH15.",
  },
};

export const SCENARIO_LIST: ScenarioDefinition[] = [
  SCENARIOS.dental,
  SCENARIOS.fintech,
  SCENARIOS.edtech,
];

export function createSeedConnectors(scenarioId: ScenarioId): VnConnector[] {
  const base: VnConnector[] = [
    {
      id: "zalo_zns",
      name: "Zalo OA / ZNS",
      category: "Messaging",
      actionLabel: "Tự động ngắt ZNS tiếp thị",
      connected: true,
      autoOptOut: true,
      syncedCount: scenarioId === "dental" ? 142 : scenarioId === "fintech" ? 318 : 94,
      lastLatencyMs: 38,
    },
    {
      id: "stringee",
      name: "Tổng đài Stringee / OMICall",
      category: "Call Center",
      actionLabel: "Đưa SĐT vào danh sách DNC cấm gọi",
      connected: true,
      autoOptOut: true,
      syncedCount: scenarioId === "dental" ? 128 : scenarioId === "fintech" ? 295 : 81,
      lastLatencyMs: 44,
    },
    {
      id: "hubspot_pancake",
      name:
        scenarioId === "fintech"
          ? "Core Lending CRM & eKYC"
          : scenarioId === "edtech"
          ? "LMS & Pancake CRM"
          : "HubSpot / Pancake CRM",
      category: "CRM / POS",
      actionLabel: "Gắn cờ DSAR & xóa hồ sơ khách",
      connected: true,
      autoOptOut: false,
      syncedCount: scenarioId === "dental" ? 64 : scenarioId === "fintech" ? 112 : 47,
      lastLatencyMs: 52,
    },
    {
      id: "kiotviet_sapo",
      name:
        scenarioId === "fintech"
          ? "Webhook Đối tác Bảo hiểm"
          : scenarioId === "edtech"
          ? "Cổng thu học phí / Hóa đơn"
          : "KiotViet / Phần mềm phòng khám",
      category: "CRM / POS",
      actionLabel: "Tách ngoại lệ VAT & ẩn danh hồ sơ",
      connected: scenarioId !== "edtech",
      autoOptOut: scenarioId === "fintech",
      syncedCount: scenarioId === "fintech" ? 89 : 23,
      lastLatencyMs: 61,
    },
    {
      id: "cloud_s3",
      name: "Cloud Media (AWS S3 / Drive)",
      category: "Storage",
      actionLabel:
        scenarioId === "edtech"
          ? "Xóa file giọng nói & ảnh học viên"
          : "Xóa ảnh lâm sàng / bản sao lưu",
      connected: true,
      autoOptOut: false,
      syncedCount: scenarioId === "edtech" ? 53 : 39,
      lastLatencyMs: 74,
    },
  ];
  return base;
}

export function createSeedConsents(
  scenarioId: ScenarioId,
  anchorMs = Date.now()
): ConsentRecord[] {
  const daysAgo = (d: number) => new Date(anchorMs - d * 86400_000).toISOString();

  if (scenarioId === "dental") {
    return [
      {
        id: "cs-dn-1",
        receiptCode: "CR-2612-801",
        customerName: "Chị Nguyễn Minh Thư",
        zaloPhone: "0908 412 889",
        channel: "QR Quầy lễ tân",
        purposes: ["Hồ sơ điều trị", "Ảnh trước/sau", "Tin ZNS ưu đãi"],
        status: "granted",
        grantedAt: daysAgo(12),
        proofHash: computeVerificationHash("CR-2612-801|0908412889"),
      },
      {
        id: "cs-dn-2",
        receiptCode: "CR-2612-784",
        customerName: "Anh Lê Hoàng Nam",
        zaloPhone: "0913 841 705",
        channel: "Zalo Mini App",
        purposes: ["Chăm sóc tái khám", "Telesales ưu đãi"],
        status: "revoked",
        grantedAt: daysAgo(45),
        revokedAt: daysAgo(1),
        linkedTicketCode: "DSAR-2612-102",
        proofHash: computeVerificationHash("CR-2612-784|0913841705"),
      },
      {
        id: "cs-dn-3",
        receiptCode: "CR-2612-752",
        customerName: "Chị Phạm Thu Trang",
        zaloPhone: "0982 309 194",
        channel: "QR Quầy lễ tân",
        purposes: ["Phim X-quang", "Hồ sơ khám bệnh"],
        status: "granted",
        grantedAt: daysAgo(28),
        proofHash: computeVerificationHash("CR-2612-752|0982309194"),
      },
    ];
  }

  if (scenarioId === "fintech") {
    return [
      {
        id: "cs-ft-1",
        receiptCode: "CR-2612-901",
        customerName: "Anh Võ Thành Đạt",
        zaloPhone: "0918 773 204",
        channel: "eKYC App",
        purposes: ["Định danh eKYC", "Chia sẻ đối tác bảo hiểm"],
        status: "revoked",
        grantedAt: daysAgo(60),
        revokedAt: daysAgo(1),
        linkedTicketCode: "DSAR-2612-201",
        proofHash: computeVerificationHash("CR-2612-901|0918773204"),
      },
      {
        id: "cs-ft-2",
        receiptCode: "CR-2612-887",
        customerName: "Chị Nguyễn Thị Mai Anh",
        zaloPhone: "0975 401 882",
        channel: "eKYC App",
        purposes: ["Thẩm định tín dụng", "ZNS nhắc hạn mức"],
        status: "granted",
        grantedAt: daysAgo(20),
        proofHash: computeVerificationHash("CR-2612-887|0975401882"),
      },
      {
        id: "cs-ft-3",
        receiptCode: "CR-2612-842",
        customerName: "Anh Bùi Xuân Trường",
        zaloPhone: "0909 112 317",
        channel: "Website Form",
        purposes: ["Hồ sơ đăng ký vay"],
        status: "granted",
        grantedAt: daysAgo(9),
        proofHash: computeVerificationHash("CR-2612-842|0909112317"),
      },
    ];
  }

  return [
    {
      id: "cs-ed-1",
      receiptCode: "CR-2612-601",
      customerName: "Chị Lê Thảo Nguyên (Phụ huynh)",
      zaloPhone: "0932 619 540",
      channel: "QR Quầy lễ tân",
      purposes: ["Giọng nói luyện phát âm", "Ảnh lớp học trẻ em"],
      status: "granted",
      grantedAt: daysAgo(15),
      proofHash: computeVerificationHash("CR-2612-601|0932619540"),
    },
    {
      id: "cs-ed-2",
      receiptCode: "CR-2612-589",
      customerName: "Phụ huynh bé Trần Minh Anh",
      zaloPhone: "0904 920 811",
      channel: "Zalo Mini App",
      purposes: ["Ảnh truyền thông Fanpage", "ZNS khóa hè"],
      status: "revoked",
      grantedAt: daysAgo(50),
      revokedAt: daysAgo(1),
      linkedTicketCode: "DSAR-2612-302",
      proofHash: computeVerificationHash("CR-2612-589|0904920811"),
    },
    {
      id: "cs-ed-3",
      receiptCode: "CR-2612-564",
      customerName: "Phụ huynh bé Lê Hoàng Phúc",
      zaloPhone: "0988 514 229",
      channel: "Website Form",
      purposes: ["Tài khoản app học tập", "Báo cáo tiến độ"],
      status: "granted",
      grantedAt: daysAgo(22),
      proofHash: computeVerificationHash("CR-2612-564|0988514229"),
    },
  ];
}

export function createSeedDataMap(scenarioId: ScenarioId): DataMapSource[] {
  if (scenarioId === "dental") {
    return [
      { id: "dm-1", name: "QR Lễ tân & Form đặt lịch", category: "Thu thập", dataType: "Cơ bản", crossBorder: false, enabled: true },
      { id: "dm-2", name: "Phần mềm Nha khoa & Phim X-Quang", category: "Lưu trữ", dataType: "Nhạy cảm", crossBorder: false, enabled: true },
      { id: "dm-3", name: "HubSpot CRM (Cloud Singapore/US)", category: "Lưu trữ", dataType: "Nhạy cảm", crossBorder: true, enabled: true },
      { id: "dm-4", name: "Zalo OA / ZNS & Tổng đài Stringee", category: "Bên thứ 3", dataType: "Cơ bản", crossBorder: false, enabled: true },
      { id: "dm-5", name: "AWS S3 lưu ảnh trước/sau điều trị", category: "Lưu trữ", dataType: "Nhạy cảm", crossBorder: true, enabled: true },
      { id: "dm-6", name: "Google Sheets nội bộ chi nhánh", category: "Lưu trữ", dataType: "Nhạy cảm", crossBorder: true, enabled: false },
    ];
  }
  if (scenarioId === "fintech") {
    return [
      { id: "dm-1", name: "Ứng dụng định danh eKYC / CCCD", category: "Thu thập", dataType: "Nhạy cảm", crossBorder: false, enabled: true },
      { id: "dm-2", name: "Core Lending & Lịch sử giao dịch", category: "Lưu trữ", dataType: "Nhạy cảm", crossBorder: false, enabled: true },
      { id: "dm-3", name: "Đối tác bảo hiểm & thẻ liên kết", category: "Bên thứ 3", dataType: "Nhạy cảm", crossBorder: false, enabled: true },
      { id: "dm-4", name: "Data Lake phân tích (Cloud nước ngoài)", category: "Lưu trữ", dataType: "Nhạy cảm", crossBorder: true, enabled: true },
      { id: "dm-5", name: "Zalo ZNS & Call Center Telesales", category: "Bên thứ 3", dataType: "Cơ bản", crossBorder: false, enabled: true },
      { id: "dm-6", name: "Đơn vị chấm điểm tín dụng đối tác", category: "Bên thứ 3", dataType: "Nhạy cảm", crossBorder: true, enabled: false },
    ];
  }
  return [
    { id: "dm-1", name: "App học tiếng Anh (File giọng nói trẻ em)", category: "Thu thập", dataType: "Trẻ em (Luật 91)", crossBorder: false, enabled: true },
    { id: "dm-2", name: "LMS & Kho ảnh lớp học", category: "Lưu trữ", dataType: "Trẻ em (Luật 91)", crossBorder: true, enabled: true },
    { id: "dm-3", name: "Zalo OA Phụ huynh & Tuyển sinh", category: "Bên thứ 3", dataType: "Cơ bản", crossBorder: false, enabled: true },
    { id: "dm-4", name: "Camera lớp học & Điểm danh khuôn mặt", category: "Thu thập", dataType: "Trẻ em (Luật 91)", crossBorder: false, enabled: true },
    { id: "dm-5", name: "Cloud Media lưu video sự kiện", category: "Lưu trữ", dataType: "Trẻ em (Luật 91)", crossBorder: true, enabled: true },
    { id: "dm-6", name: "Đối tác chấm phát âm AI nước ngoài", category: "Bên thứ 3", dataType: "Trẻ em (Luật 91)", crossBorder: true, enabled: false },
  ];
}

export function buildChecklistForScenario(
  scenarioId: ScenarioId,
  autoStopMarketing: boolean,
  completedAll = false,
  timestampIso?: string
): SystemChecklistItem[] {
  const templates = SCENARIOS[scenarioId].systemTemplates;
  return templates.map((tpl) => {
    const isAuto = Boolean(autoStopMarketing && tpl.isMarketingChannel);
    return {
      id: tpl.id,
      systemName: tpl.systemName,
      detail: tpl.detail,
      checked: completedAll || isAuto,
      autoStopped: isAuto,
      completedAt: completedAll || isAuto ? timestampIso : undefined,
    };
  });
}

export function createSeedTicketsForScenario(
  scenarioId: ScenarioId,
  anchorMs = Date.now()
): DsarTicket[] {
  const scenario = SCENARIOS[scenarioId];

  const makeTicket = (params: {
    id: string;
    code: string;
    requestType: DsarTicket["requestType"];
    customerName: string;
    zaloPhone: string;
    note: string;
    remainingSeconds: number;
    status: DsarTicket["status"];
    sensitiveTag?: string;
    autoStoppedMarketing: boolean;
    preCheckedCount?: number;
    verificationMethod?: DsarTicket["verificationMethod"];
    guardianName?: string;
  }): DsarTicket => {
    const reqMeta = getRequestTypeMeta(params.requestType);
    const elapsedWorkingHours = Math.max(
      0.2,
      48 - params.remainingSeconds / 3600
    );
    const createdMs = anchorMs - elapsedWorkingHours * 3600 * 1000;
    const { deadlineMs, skippedWeekendHours } = addWorkingHoursVN(
      createdMs,
      48
    );
    const { deadlineMs: fulfillmentMs } = addWorkingDaysVN(
      createdMs,
      reqMeta.fulfillmentWorkingDays
    );
    const createdAt = new Date(createdMs).toISOString();
    const deadlineAt = new Date(deadlineMs).toISOString();
    const fulfillmentDeadlineAt = new Date(fulfillmentMs).toISOString();

    const isCompleted = params.status === "completed";
    const baseChecklist = buildChecklistForScenario(
      scenarioId,
      params.autoStoppedMarketing,
      isCompleted,
      createdAt
    );

    if (!isCompleted && typeof params.preCheckedCount === "number") {
      let checkedSoFar = baseChecklist.filter((c) => c.checked).length;
      for (const item of baseChecklist) {
        if (!item.checked && checkedSoFar < params.preCheckedCount) {
          item.checked = true;
          item.completedAt = new Date(anchorMs - 15 * 60 * 1000).toISOString();
          checkedSoFar++;
        }
      }
    }

    const signedAt = new Date(anchorMs - 2 * 3600 * 1000).toISOString();

    return {
      id: params.id,
      code: params.code,
      scenarioId,
      requestType: params.requestType,
      customerName: params.customerName,
      zaloPhone: params.zaloPhone,
      note: params.note,
      status: params.status,
      createdAt,
      deadlineAt,
      fulfillmentDeadlineAt,
      fulfillmentWorkingDays: reqMeta.fulfillmentWorkingDays,
      verificationMethod:
        params.verificationMethod ??
        (scenarioId === "edtech"
          ? "guardian_vneid"
          : scenarioId === "fintech"
          ? "zalo_otp_cccd"
          : "zalo_otp"),
      guardianName: params.guardianName,
      skippedWeekendHours,
      clockAnchorMs: anchorMs,
      initialRemainingSeconds: isCompleted ? 0 : params.remainingSeconds,
      autoReceiptSeconds: 3,
      autoStoppedMarketing: params.autoStoppedMarketing,
      sensitiveTag: params.sensitiveTag,
      checklist: baseChecklist,
      certificate: isCompleted
        ? {
            certificateCode: `BBX-${params.code}`,
            signedAt,
            signedByDpo: scenario.dpoName,
            dpoQualification: scenario.dpoQualification,
            brandName: scenario.defaultBrand.brandName,
            legalBasis: "Nghị định 356/2025/NĐ-CP & Luật 91/2025/QH15",
            verificationHash: computeVerificationHash(
              `${params.code}|${signedAt}|${scenario.defaultBrand.brandName}`
            ),
            systemsPurged: baseChecklist.map((c) => c.systemName),
            zaloDeliveredAt: signedAt,
            a05ArchiveStatus: "archived",
          }
        : undefined,
    };
  };

  if (scenarioId === "dental") {
    return [
      makeTicket({
        id: "dn-101",
        code: "DSAR-2612-101",
        requestType: "delete_data",
        customerName: "Chị Trần Ngọc Hân",
        zaloPhone: "0908 552 412",
        note: "Yêu cầu xóa toàn bộ ảnh chụp trước/sau điều trị tại CN Quận 3 & ngắt cuộc gọi Telesales.",
        remainingSeconds: 1 * 3600 + 28 * 60 + 42,
        status: "in_progress",
        sensitiveTag: "Ảnh trước/sau điều trị",
        autoStoppedMarketing: true,
        preCheckedCount: 2,
        verificationMethod: "zalo_otp_cccd",
      }),
      makeTicket({
        id: "dn-102",
        code: "DSAR-2612-102",
        requestType: "withdraw_marketing",
        customerName: "Anh Lê Hoàng Nam",
        zaloPhone: "0913 841 705",
        note: "Rút lại đồng ý nhận tin Zalo ZNS khuyến mãi & cuộc gọi mời làm răng sứ.",
        remainingSeconds: 4 * 3600 + 52 * 60 + 18,
        status: "open",
        autoStoppedMarketing: true,
        preCheckedCount: 2,
      }),
      makeTicket({
        id: "dn-103",
        code: "DSAR-2612-103",
        requestType: "export_copy",
        customerName: "Chị Phạm Thu Trang",
        zaloPhone: "0982 309 194",
        note: "Trích xuất bản sao phim chụp X-quang & lịch sử thu thập dữ liệu tại 18 chi nhánh.",
        remainingSeconds: 33 * 3600 + 14 * 60 + 55,
        status: "open",
        sensitiveTag: "Hồ sơ sức khỏe",
        autoStoppedMarketing: false,
        preCheckedCount: 1,
        verificationMethod: "zalo_otp_cccd",
      }),
      makeTicket({
        id: "dn-104",
        code: "DSAR-2612-104",
        requestType: "rectify_data",
        customerName: "Anh Đỗ Quang Huy",
        zaloPhone: "0903 771 661",
        note: "Đính chính số CCCD và thông tin xuất hóa đơn dịch vụ cấy ghép Implant.",
        remainingSeconds: 0,
        status: "completed",
        autoStoppedMarketing: false,
      }),
    ];
  }

  if (scenarioId === "fintech") {
    return [
      makeTicket({
        id: "ft-201",
        code: "DSAR-2612-201",
        requestType: "withdraw_marketing",
        customerName: "Anh Võ Thành Đạt",
        zaloPhone: "0918 773 204",
        note: "Rút lại đồng ý chia sẻ dữ liệu cho đối tác bảo hiểm & thẻ tín dụng liên kết.",
        remainingSeconds: 1 * 3600 + 41 * 60 + 15,
        status: "in_progress",
        sensitiveTag: "Chia sẻ bên thứ 3",
        autoStoppedMarketing: true,
        preCheckedCount: 2,
        verificationMethod: "zalo_otp_cccd",
      }),
      makeTicket({
        id: "ft-202",
        code: "DSAR-2612-202",
        requestType: "export_copy",
        customerName: "Chị Nguyễn Thị Mai Anh",
        zaloPhone: "0975 401 882",
        note: "Yêu cầu trích xuất bản sao dữ liệu cá nhân, hồ sơ eKYC & danh sách đối tác đã nhận dữ liệu.",
        remainingSeconds: 5 * 3600 + 19 * 60 + 33,
        status: "open",
        sensitiveTag: "Dữ liệu eKYC / Tín dụng",
        autoStoppedMarketing: false,
        preCheckedCount: 1,
        verificationMethod: "zalo_otp_cccd",
      }),
      makeTicket({
        id: "ft-203",
        code: "DSAR-2612-203",
        requestType: "delete_data",
        customerName: "Anh Bùi Xuân Trường",
        zaloPhone: "0909 112 317",
        note: "Xóa hồ sơ đăng ký vay không giải ngân (không phát sinh hợp đồng tín dụng).",
        remainingSeconds: 38 * 3600 + 45 * 60 + 10,
        status: "open",
        sensitiveTag: "Dữ liệu tài chính",
        autoStoppedMarketing: true,
        preCheckedCount: 2,
        verificationMethod: "zalo_otp_cccd",
      }),
      makeTicket({
        id: "ft-204",
        code: "DSAR-2612-204",
        requestType: "withdraw_marketing",
        customerName: "Chị Hoàng Lan Phương",
        zaloPhone: "0934 608 550",
        note: "Ngắt cuộc gọi Telesales mời tăng hạn mức & xóa khỏi danh sách ZNS tiếp thị.",
        remainingSeconds: 0,
        status: "completed",
        autoStoppedMarketing: true,
      }),
    ];
  }

  return [
    makeTicket({
      id: "ed-301",
      code: "DSAR-2612-301",
      requestType: "delete_data",
      customerName: "Phụ huynh bé Nguyễn Gia Bảo (9 tuổi)",
      zaloPhone: "0932 619 540",
      note: "Phụ huynh yêu cầu xóa dữ liệu giọng nói luyện phát âm & ảnh lớp học trẻ em (nhóm yếu thế Luật 91).",
      remainingSeconds: 0 * 3600 + 54 * 60 + 27,
      status: "in_progress",
      sensitiveTag: "Trẻ em • Luật 91",
      autoStoppedMarketing: true,
      preCheckedCount: 2,
      verificationMethod: "guardian_vneid",
      guardianName: "Anh Nguyễn Minh Quân (Cha ruột • Đã khớp VNeID)",
    }),
    makeTicket({
      id: "ed-302",
      code: "DSAR-2612-302",
      requestType: "withdraw_marketing",
      customerName: "Phụ huynh bé Trần Minh Anh (12 tuổi)",
      zaloPhone: "0904 920 811",
      note: "Rút lại đồng ý đăng ảnh con trên bài truyền thông & dừng gọi tư vấn khóa hè.",
      remainingSeconds: 3 * 3600 + 44 * 60 + 50,
      status: "open",
      sensitiveTag: "Trẻ em • Luật 91",
      autoStoppedMarketing: true,
      preCheckedCount: 2,
      verificationMethod: "guardian_vneid",
      guardianName: "Chị Trần Bích Ngọc (Mẹ ruột • Đã khớp VNeID)",
    }),
    makeTicket({
      id: "ed-303",
      code: "DSAR-2612-303",
      requestType: "export_copy",
      customerName: "Phụ huynh bé Lê Hoàng Phúc (7 tuổi)",
      zaloPhone: "0988 514 229",
      note: "Yêu cầu cung cấp bản sao danh mục dữ liệu thu thập từ ứng dụng học tiếng Anh.",
      remainingSeconds: 29 * 3600 + 18 * 60 + 9,
      status: "open",
      sensitiveTag: "Trẻ em • Luật 91",
      autoStoppedMarketing: false,
      preCheckedCount: 1,
      verificationMethod: "guardian_vneid",
    }),
    makeTicket({
      id: "ed-304",
      code: "DSAR-2612-304",
      requestType: "rectify_data",
      customerName: "Chị Vũ Hải Yến (Phụ huynh)",
      zaloPhone: "0912 440 903",
      note: "Đính chính thông tin người giám hộ hợp pháp và thu hồi quyền gửi ZNS tiếp thị.",
      remainingSeconds: 0,
      status: "completed",
      sensitiveTag: "Trẻ em • Luật 91",
      autoStoppedMarketing: true,
      verificationMethod: "guardian_vneid",
    }),
  ];
}
