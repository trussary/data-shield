import {
  ComplianceEvaluation,
  DossierState,
  ExpertPreCheckFlag,
  ExpertQueueItem,
  MissingFieldItem,
  RiskAuditItem,
  VendorLegalRecord,
} from "./types";
import { DATA_CATEGORIES, VENDOR_LEGAL_DB } from "./vendor-legal-db";

export function getAllVendors(state: DossierState): VendorLegalRecord[] {
  return [...VENDOR_LEGAL_DB, ...(state.customVendors ?? [])];
}

export function getTodayVnDate(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function formatVnDate(date: Date): string {
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function formatVnDateFull(date: Date): string {
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yyyy = date.getFullYear();
  return `ngày ${dd} tháng ${mm} năm ${yyyy}`;
}

export function evaluateCompliance(state: DossierState): ComplianceEvaluation {
  const missingFields: MissingFieldItem[] = [];

  // 1. Company info validation (30 pts)
  let companyScore = 0;
  if (state.company.companyName.trim().length >= 5) {
    companyScore += 8;
  } else {
    missingFields.push({
      id: "company-name",
      section: "company",
      label: "Thiếu tên đầy đủ doanh nghiệp theo ĐKKD",
      severity: "critical",
      a05Ref: "Mẫu 01 — Mục I.1",
    });
  }

  const cleanTax = state.company.taxCode.replace(/[\s-]/g, "");
  if (/^\d{10}(\d{3})?$/.test(cleanTax)) {
    companyScore += 8;
  } else {
    missingFields.push({
      id: "company-mst",
      section: "company",
      label: "Mã số thuế (MST) phải gồm 10 hoặc 13 chữ số",
      severity: "critical",
      a05Ref: "Mẫu 01 — Mục I.2",
    });
  }

  if (state.company.businessAddress.trim().length >= 10) {
    companyScore += 5;
  } else {
    missingFields.push({
      id: "company-address",
      section: "company",
      label: "Thiếu địa chỉ trụ sở chính doanh nghiệp",
      severity: "critical",
      a05Ref: "Mẫu 01 — Mục I.3",
    });
  }

  if (state.company.legalRepName.trim().length >= 3) {
    companyScore += 5;
  } else {
    missingFields.push({
      id: "company-rep",
      section: "company",
      label: "Thiếu họ tên Người đại diện theo pháp luật",
      severity: "critical",
      a05Ref: "Mẫu 01 — Chữ ký thẩm quyền",
    });
  }

  if (state.company.contactEmail.includes("@") && state.company.contactPhone.trim().length >= 8) {
    companyScore += 4;
  } else {
    missingFields.push({
      id: "company-contact",
      section: "company",
      label: "Thiếu email hoặc số điện thoại liên hệ chính thức",
      severity: "warning",
      a05Ref: "Mẫu 01 — Mục I.4",
    });
  }

  // 2. Data categories (20 pts)
  const selectedData = DATA_CATEGORIES.filter((c) => state.selectedDataCategoryIds.includes(c.id));
  const basicDataCount = selectedData.filter((c) => c.classification === "basic").length;
  const sensitiveDataCount = selectedData.filter((c) => c.classification === "sensitive").length;
  const hasSensitiveData = sensitiveDataCount > 0;

  let dataScore = 0;
  if (selectedData.length > 0) {
    dataScore = 20;
  } else {
    missingFields.push({
      id: "data-categories",
      section: "data",
      label: "Chưa chọn danh mục dữ liệu cá nhân xử lý",
      severity: "critical",
      a05Ref: "Mẫu 02 — Mục II DPIA",
    });
  }

  // 3. Tech stack & Vendors (25 pts)
  const allVendors = getAllVendors(state);
  const selectedVendors = allVendors.filter((v) => state.selectedVendorIds.includes(v.id));
  const crossBorderVendors = selectedVendors.filter((v) => v.isCrossBorder);
  const domesticVendors = selectedVendors.filter((v) => !v.isCrossBorder);
  const requiresTia = crossBorderVendors.length > 0;

  let vendorScore = 0;
  if (selectedVendors.length > 0) {
    vendorScore = 25;
  } else {
    missingFields.push({
      id: "vendors-empty",
      section: "vendors",
      label: "Chưa khai báo hạ tầng lưu trữ / nhà cung cấp dịch vụ",
      severity: "critical",
      a05Ref: "Mẫu 02 & Mẫu 03 TIA",
    });
  }

  // 4. DPO qualification per NĐ 356/2025/NĐ-CP (25 pts)
  let dpoScore = 0;
  let dpoStatus: "compliant" | "exempt" | "non_compliant" = "non_compliant";
  let dpoStatusMessage = "";

  const isEligibleForSmeExemption =
    state.dpo.isSmeOrStartup &&
    !hasSensitiveData &&
    !state.dpo.processesLargeScaleSensitive &&
    state.company.estimatedDataSubjects < 100000;

  if (state.dpo.mode === "sme_exempt") {
    if (isEligibleForSmeExemption) {
      dpoStatus = "exempt";
      dpoScore = 25;
      dpoStatusMessage =
        "Đủ điều kiện miễn trừ tạm thời bổ nhiệm DPO (SME/Startup không xử lý dữ liệu nhạy cảm quy mô lớn theo NĐ 356/2025).";
    } else {
      dpoStatus = "non_compliant";
      dpoScore = 8;
      dpoStatusMessage =
        "KHÔNG đủ điều kiện miễn trừ SME: Doanh nghiệp có xử lý dữ liệu nhạy cảm hoặc quy mô lớn — bắt buộc bổ nhiệm DPO đạt chuẩn hoặc thuê vDPO.";
      missingFields.push({
        id: "dpo-exempt-invalid",
        section: "dpo",
        label: "Không đủ diện miễn trừ SME do có dữ liệu nhạy cảm / quy mô lớn",
        severity: "critical",
        a05Ref: "Điều 13 NĐ 356/2025/NĐ-CP",
      });
    }
  } else if (state.dpo.mode === "outsourced_vdpo") {
    dpoStatus = "compliant";
    dpoScore = 25;
    dpoStatusMessage =
      "Hợp lệ — Sử dụng dịch vụ Nhân sự Bảo vệ DLCN thuê ngoài (vDPO) đáp ứng đầy đủ tiêu chuẩn NĐ 356/2025.";
  } else if (state.dpo.mode === "internal_qualified") {
    const meetsQualifications = state.dpo.hasCollegeDegreeOrHigher && state.dpo.yearsOfExperience >= 2;
    const hasDpoContact = state.dpo.fullName.trim().length >= 3 && state.dpo.email.includes("@");

    if (meetsQualifications && hasDpoContact) {
      dpoStatus = "compliant";
      dpoScore = 25;
      dpoStatusMessage = `Đạt chuẩn NĐ 356/2025 (${state.dpo.fullName} — Cao đẳng trở lên & ${state.dpo.yearsOfExperience} năm kinh nghiệm).`;
    } else {
      dpoStatus = "non_compliant";
      dpoScore = hasDpoContact ? 12 : 6;
      if (!meetsQualifications) {
        dpoStatusMessage =
          "Nhân sự DPO nội bộ chưa đủ chuẩn NĐ 356 (yêu cầu trình độ Cao đẳng trở lên và tối thiểu 02 năm kinh nghiệm liên quan).";
        missingFields.push({
          id: "dpo-qualification",
          section: "dpo",
          label: "DPO nội bộ thiếu điều kiện bằng cấp Cao đẳng+ hoặc < 2 năm KN",
          severity: "critical",
          a05Ref: "Điều 13 NĐ 356/2025/NĐ-CP",
        });
      }
      if (!hasDpoContact) {
        dpoStatusMessage = "Thiếu họ tên hoặc email chính thức của nhân sự DPO trong Quyết định bổ nhiệm.";
        missingFields.push({
          id: "dpo-contact",
          section: "dpo",
          label: "Thiếu thông tin định danh & liên hệ nhân sự DPO",
          severity: "critical",
          a05Ref: "Mẫu 04 — Quyết định bổ nhiệm DPO",
        });
      }
    }
  } else {
    dpoStatus = "non_compliant";
    dpoScore = 0;
    dpoStatusMessage = "Chưa chỉ định Nhân sự Bảo vệ DLCN (DPO) — Cục A05 sẽ từ chối tiếp nhận hồ sơ.";
    missingFields.push({
      id: "dpo-missing",
      section: "dpo",
      label: "Chưa bổ nhiệm nhân sự DPO hoặc chọn phương án vDPO",
      severity: "critical",
      a05Ref: "Điều 13 NĐ 356/2025/NĐ-CP",
    });
  }

  // 5. 60-day deadline calculation
  const referenceToday = getTodayVnDate();
  const parsedStart = new Date(`${state.company.processingStartDate || "2026-10-25"}T00:00:00+07:00`);
  const validStart = Number.isNaN(parsedStart.getTime()) ? new Date("2026-10-25T00:00:00+07:00") : parsedStart;
  const deadline = new Date(validStart.getTime() + 60 * 24 * 60 * 60 * 1000);
  const diffMsElapsed = referenceToday.getTime() - validStart.getTime();
  const daysElapsed = Math.max(0, Math.floor(diffMsElapsed / (24 * 60 * 60 * 1000)));
  const daysRemaining = Math.ceil((deadline.getTime() - referenceToday.getTime()) / (24 * 60 * 60 * 1000));
  const isOverdue = daysRemaining < 0;

  const score = Math.min(100, companyScore + dataScore + vendorScore + dpoScore);

  const riskLevel: "low" | "elevated" | "high" =
    requiresTia && (hasSensitiveData || crossBorderVendors.some((v) => v.riskLevel === "high"))
      ? "high"
      : requiresTia || hasSensitiveData
      ? "elevated"
      : "low";

  const fineExposureNote = requiresTia
    ? `Phát hiện ${crossBorderVendors.length} luồng chuyển DLCN xuyên biên giới — Chậm nộp Hồ sơ TIA quá 60 ngày có thể bị phạt tới 5% doanh thu năm liền trước theo NĐ 330/2026/NĐ-CP.`
    : "Chưa phát sinh luồng chuyển dữ liệu xuyên biên giới — Chỉ cần nộp Hồ sơ DPIA nội địa trong 60 ngày tới Cục A05.";

  return {
    score,
    daysElapsed,
    daysRemaining,
    isOverdue,
    deadlineDateFormatted: formatVnDate(deadline),
    basicDataCount,
    sensitiveDataCount,
    hasSensitiveData,
    crossBorderVendors,
    domesticVendors,
    requiresTia,
    dpoStatus,
    dpoStatusMessage,
    missingFields,
    riskLevel,
    fineExposureNote,
  };
}

export function buildExpertQueueItemFromSession(
  state: DossierState,
  evaluation: ComplianceEvaluation,
  assignedExpert: string,
  tier: "review_4990" | "vdpo_2500"
): ExpertQueueItem {
  const flags: ExpertPreCheckFlag[] = [];

  if (evaluation.crossBorderVendors.length > 0) {
    const highRiskVendors = evaluation.crossBorderVendors
      .filter((v) => v.riskLevel === "high")
      .map((v) => v.name);
    flags.push({
      id: "live-flag-cb",
      title: `Chuyển dữ liệu xuyên biên giới tới ${evaluation.crossBorderVendors.length} pháp nhân nước ngoài`,
      detail:
        highRiskVendors.length > 0
          ? `Nhóm rủi ro cao cần rà soát kỹ DPA/SCC & cơ chế Opt-in: ${highRiskVendors.join(", ")}.`
          : `Cần đối chiếu phụ lục SCC/DPA và địa chỉ pháp nhân tại Singapore/Hoa Kỳ trong Mẫu 03 TIA.`,
      articleRef: "Điều 25 Luật 91/2025 & NĐ 330/2026",
      severity: highRiskVendors.length > 0 ? "high" : "medium",
    });
  }

  if (evaluation.hasSensitiveData) {
    flags.push({
      id: "live-flag-sens",
      title: `Phát hiện ${evaluation.sensitiveDataCount} nhóm Dữ liệu Cá nhân Nhạy cảm`,
      detail:
        "Yêu cầu thẩm định quy trình lấy sự đồng ý tường minh, biện pháp mã hóa và phân quyền truy cập tối thiểu.",
      articleRef: "Khoản 2 Điều 2 Luật 91/2025/QH15",
      severity: "high",
    });
  }

  flags.push({
    id: "live-flag-dpo",
    title:
      evaluation.dpoStatus === "non_compliant"
        ? "Cảnh báo điều kiện Nhân sự Bảo vệ DLCN (DPO)"
        : "Kiểm tra tư cách Nhân sự Bảo vệ DLCN (DPO)",
    detail: evaluation.dpoStatusMessage,
    articleRef: "Điều 13 NĐ 356/2025/NĐ-CP",
    severity: evaluation.dpoStatus === "non_compliant" ? "high" : "ok",
  });

  return {
    id: `session-${Date.now()}`,
    companyName: state.company.companyName || "DOANH NGHIỆP CHƯA ĐẶT TÊN",
    taxCode: state.company.taxCode || "Chưa nhập MST",
    industry: state.company.industry,
    tier,
    submittedAt: "Vừa gửi thẩm định",
    slaSecondsRemaining: 86390,
    completenessScore: evaluation.score,
    crossBorderCount: evaluation.crossBorderVendors.length,
    hasSensitiveData: evaluation.hasSensitiveData,
    assignedExpert,
    status: "in_review",
    flags,
    isFromCurrentSession: true,
    clauses: [
      {
        id: "sc-1",
        docCode: "MẪU 01",
        title: "Tờ khai Thông báo gửi Cục A05 — Pháp nhân & MST",
        status: evaluation.missingFields.some((m) => m.section === "company") ? "redline" : "pending",
        comment: "Chờ Luật sư đối chiếu thông tin ĐKKD và ngày bắt đầu xử lý.",
      },
      {
        id: "sc-2",
        docCode: "MẪU 02",
        title: `Báo cáo Đánh giá tác động DPIA (${evaluation.basicDataCount} cơ bản, ${evaluation.sensitiveDataCount} nhạy cảm)`,
        status: "pending",
        comment: "Kiểm tra cơ sở pháp lý, biện pháp kỹ thuật và thời hạn lưu trữ.",
      },
      {
        id: "sc-3",
        docCode: "MẪU 03",
        title: `Hồ sơ Chuyển dữ liệu xuyên biên giới TIA (${evaluation.crossBorderVendors.length} đơn vị)`,
        status: evaluation.requiresTia ? "pending" : "approved",
        comment: evaluation.requiresTia
          ? "Thẩm định pháp nhân nhận dữ liệu và điều khoản SCC/DPA."
          : "Không phát sinh chuyển dữ liệu xuyên biên giới.",
      },
      {
        id: "sc-4",
        docCode: "MẪU 04",
        title: "Quyết định Bổ nhiệm Nhân sự Bảo vệ DLCN (DPO)",
        status: evaluation.dpoStatus === "non_compliant" ? "redline" : "pending",
        comment: evaluation.dpoStatusMessage,
      },
    ],
  };
}

export function evaluateRiskAudit(
  state: DossierState,
  evaluation: ComplianceEvaluation
): RiskAuditItem[] {
  const items: RiskAuditItem[] = [];
  const measuresLower = state.securityMeasures.join(" ").toLowerCase();

  // 1. Cross-border AI/LLM check
  const aiCrossBorder = evaluation.crossBorderVendors.filter((v) => v.category === "ai");
  if (aiCrossBorder.length > 0) {
    const hasAiMasking =
      measuresLower.includes("ẩn danh") ||
      measuresLower.includes("pii") ||
      measuresLower.includes("zero data retention");
    items.push({
      id: "risk-ai-cb",
      title: hasAiMasking
        ? `Đã có biện pháp kiểm soát dữ liệu gửi AI (${aiCrossBorder.map((v) => v.shortName).join(", ")})`
        : `Rủi ro chuyển dữ liệu qua AI nước ngoài (${aiCrossBorder.map((v) => v.shortName).join(", ")})`,
      detail: hasAiMasking
        ? "Hồ sơ đã ghi nhận cơ chế ẩn danh PII / không dùng dữ liệu huấn luyện trước khi gọi API."
        : "Cục A05 thường yêu cầu thuyết minh cơ chế che mờ/ẩn danh PII trước khi gửi prompt và cam kết Zero Data Retention (không huấn luyện mô hình).",
      severity: hasAiMasking ? "ok" : "high",
      legalRef: "Điều 25 Luật 91/2025",
      recommendedMeasure: hasAiMasking
        ? undefined
        : "Ẩn danh hóa/che mờ PII (CCCD, SĐT, tài khoản ngân hàng) trước khi gửi tới AI API và bật chế độ không dùng dữ liệu huấn luyện (Zero Data Retention).",
    });
  }

  // 2. Behavioral tracking / Ads Pixel check
  const adsVendors = evaluation.crossBorderVendors.filter(
    (v) => v.id === "meta-pixel" || v.id === "tiktok-shop" || v.id === "ga4"
  );
  if (adsVendors.length > 0) {
    const hasCookieOptIn =
      measuresLower.includes("cookie") ||
      measuresLower.includes("opt-in") ||
      measuresLower.includes("đồng ý");
    items.push({
      id: "risk-ads-optin",
      title: hasCookieOptIn
        ? "Đã thiết lập cơ chế xin đồng ý Cookie / Quảng cáo"
        : `Thiếu cơ chế đồng ý Opt-in cho ${adsVendors.map((v) => v.shortName).join(", ")}`,
      detail: hasCookieOptIn
        ? "Đã nêu cơ chế thu thập đồng ý tường minh và băm dữ liệu trước khi gửi đối tác quảng cáo."
        : "Chuyển hành vi/email/SĐT cho nền tảng quảng cáo nước ngoài bắt buộc có banner Opt-in riêng biệt (không tích sẵn) và băm SHA-256.",
      severity: hasCookieOptIn ? "ok" : "high",
      legalRef: "Điều 9 & 25 Luật 91/2025",
      recommendedMeasure: hasCookieOptIn
        ? undefined
        : "Triển khai banner xin đồng ý Cookie/Tracking (Opt-in không tích sẵn) và băm SHA-256 email/SĐT trước khi truyền qua Conversions API.",
    });
  }

  // 3. Children data check
  if (state.selectedDataCategoryIds.includes("children-data")) {
    const hasGuardian =
      measuresLower.includes("giám hộ") || measuresLower.includes("trẻ em");
    items.push({
      id: "risk-children",
      title: hasGuardian
        ? "Đã có quy trình xác minh đồng ý người giám hộ"
        : "Xử lý dữ liệu trẻ em (<16 tuổi) cần quy trình giám hộ",
      detail: hasGuardian
        ? "Hồ sơ DPIA đã ghi nhận biện pháp xác minh độ tuổi và sự đồng ý của cha/mẹ."
        : "Bắt buộc xác minh độ tuổi, có sự đồng ý của cha/mẹ hoặc người giám hộ (và của chính trẻ em từ đủ 7 tuổi trở lên).",
      severity: hasGuardian ? "ok" : "high",
      legalRef: "Điều 20 Luật 91/2025",
      recommendedMeasure: hasGuardian
        ? undefined
        : "Áp dụng quy trình xác minh độ tuổi và lưu bằng chứng đồng ý của cha/mẹ hoặc người giám hộ đối với dữ liệu trẻ em dưới 16 tuổi.",
    });
  }

  // 4. Sensitive data & encryption check
  if (evaluation.hasSensitiveData) {
    const hasEncryption =
      measuresLower.includes("aes-256") || measuresLower.includes("mã hóa");
    items.push({
      id: "risk-sensitive-enc",
      title: hasEncryption
        ? `Đạt yêu cầu mã hóa cho ${evaluation.sensitiveDataCount} nhóm dữ liệu nhạy cảm`
        : "Chưa nêu rõ chuẩn mã hóa cho dữ liệu nhạy cảm",
      detail: hasEncryption
        ? "Đã áp dụng mã hóa truyền tải & lưu trữ, phù hợp yêu cầu bảo vệ tăng cường."
        : "Xử lý dữ liệu nhạy cảm bắt buộc có biện pháp mã hóa lưu trữ (AES-256) và phân quyền truy cập tối thiểu (RBAC + MFA).",
      severity: hasEncryption ? "ok" : "high",
      legalRef: "NĐ 356/2025/NĐ-CP",
      recommendedMeasure: hasEncryption
        ? undefined
        : "Mã hóa dữ liệu nhạy cảm bằng AES-256 khi lưu trữ, TLS 1.3 khi truyền tải và giới hạn quyền truy cập theo nguyên tắc tối thiểu.",
    });
  }

  // 5. 72-hour breach response check
  const has72h = measuresLower.includes("72 giờ") || measuresLower.includes("72h");
  items.push({
    id: "risk-breach-72h",
    title: has72h
      ? "Đã có quy trình báo cáo sự cố 72 giờ tới Cục A05"
      : "Thiếu quy trình thông báo vi phạm dữ liệu trong 72 giờ",
    detail: has72h
      ? "Sẵn sàng lập biên bản và gửi thông báo sự cố tới A05 đúng thời hạn luật định."
      : "Luật yêu cầu thông báo cho Cục A05 chậm nhất 72 giờ kể từ khi phát hiện hành vi vi phạm quy định bảo vệ DLCN.",
    severity: has72h ? "ok" : "medium",
    legalRef: "Điều 23 Luật 91/2025",
    recommendedMeasure: has72h
      ? undefined
      : "Quy trình ứng phó sự cố rò rỉ dữ liệu & thông báo Cục A05 trong vòng 72 giờ kể từ khi phát hiện.",
  });

  // 6. TIA / Cross-border DPA check
  if (evaluation.requiresTia) {
    const hasDpa = measuresLower.includes("dpa") || measuresLower.includes("scc");
    items.push({
      id: "risk-tia-dpa",
      title: hasDpa
        ? `Sẵn sàng phụ lục DPA/SCC cho ${evaluation.crossBorderVendors.length} đối tác quốc tế`
        : "Cần xác nhận đã ký DPA/SCC với các đối tác nước ngoài",
      detail: hasDpa
        ? "Đã đính kèm điều khoản ràng buộc trách nhiệm bồi thường và xóa dữ liệu với bên nhận nước ngoài."
        : "Hồ sơ TIA phải đính kèm bản sao/trích yếu thỏa thuận DPA hoặc SCC ràng buộc nghĩa vụ bảo vệ dữ liệu của bên nhận.",
      severity: hasDpa ? "ok" : "medium",
      legalRef: "Điều 25 Luật 91/2025",
      recommendedMeasure: hasDpa
        ? undefined
        : "Ký thỏa thuận xử lý dữ liệu (DPA) / Điều khoản hợp đồng tiêu chuẩn (SCC) với 100% đối tác nhận dữ liệu xuyên biên giới.",
    });
  }

  // 7. DPO qualification check
  items.push({
    id: "risk-dpo",
    title:
      evaluation.dpoStatus === "non_compliant"
        ? "Nhân sự DPO chưa đáp ứng điều kiện NĐ 356"
        : "Tư cách Nhân sự DPO hợp lệ",
    detail: evaluation.dpoStatusMessage,
    severity: evaluation.dpoStatus === "non_compliant" ? "high" : "ok",
    legalRef: "Điều 13 NĐ 356/2025",
  });

  return items;
}
