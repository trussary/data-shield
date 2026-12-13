export type PiiEntityType =
  | "VN_CCCD"
  | "VN_PASSPORT"
  | "VN_PLATE"
  | "VN_PHONE"
  | "BANK_ACC"
  | "VN_MST"
  | "EMAIL"
  | "PER_NAME"
  | "VN_ADDRESS"
  | "SALARY_FIN"
  | "MEDICAL"
  | "DEV_SECRET"
  | "CUSTOM_SECRET";

export const PII_TOKEN_PATTERN =
  "\\[(?:VN_CCCD|VN_PP|VN_PLATE|BANK_ACC|MEDICAL|FIN_VAL|VN_MST|VN_PHONE|VN_ADDR|PER|EMAIL|DEV_SECRET|SECRET)_\\d{2,}\\]";

export type LegalClassification = "SENSITIVE" | "BASIC";

export interface PiiEntityMeta {
  type: PiiEntityType;
  labelVi: string;
  tokenPrefix: string;
  classification: LegalClassification;
  legalBasis: string;
  riskLevel: "CRITICAL" | "HIGH" | "MEDIUM";
}

export const PII_ENTITY_META: Record<PiiEntityType, PiiEntityMeta> = {
  VN_CCCD: {
    type: "VN_CCCD",
    labelVi: "CCCD / CMND",
    tokenPrefix: "VN_CCCD",
    classification: "BASIC",
    legalBasis: "Điều 2.3 NĐ 356/2025",
    riskLevel: "CRITICAL",
  },
  BANK_ACC: {
    type: "BANK_ACC",
    labelVi: "STK Ngân hàng",
    tokenPrefix: "BANK_ACC",
    classification: "SENSITIVE",
    legalBasis: "Điều 2.4 NĐ 356/2025 (Tài chính)",
    riskLevel: "CRITICAL",
  },
  MEDICAL: {
    type: "MEDICAL",
    labelVi: "Y tế / BHYT",
    tokenPrefix: "MEDICAL",
    classification: "SENSITIVE",
    legalBasis: "Điều 2.4 NĐ 356/2025 (Sức khỏe)",
    riskLevel: "CRITICAL",
  },
  SALARY_FIN: {
    type: "SALARY_FIN",
    labelVi: "Lương / Giá trị tài chính",
    tokenPrefix: "FIN_VAL",
    classification: "SENSITIVE",
    legalBasis: "Điều 2.4 NĐ 356/2025 (Thu nhập)",
    riskLevel: "HIGH",
  },
  VN_MST: {
    type: "VN_MST",
    labelVi: "Mã số thuế",
    tokenPrefix: "VN_MST",
    classification: "SENSITIVE",
    legalBasis: "Điều 2.4 NĐ 356/2025 (Thuế)",
    riskLevel: "HIGH",
  },
  VN_PHONE: {
    type: "VN_PHONE",
    labelVi: "Số điện thoại",
    tokenPrefix: "VN_PHONE",
    classification: "BASIC",
    legalBasis: "Điều 2.3 NĐ 356/2025",
    riskLevel: "HIGH",
  },
  VN_ADDRESS: {
    type: "VN_ADDRESS",
    labelVi: "Địa chỉ cư trú",
    tokenPrefix: "VN_ADDR",
    classification: "BASIC",
    legalBasis: "Điều 2.3 NĐ 356/2025",
    riskLevel: "HIGH",
  },
  PER_NAME: {
    type: "PER_NAME",
    labelVi: "Họ tên cá nhân",
    tokenPrefix: "PER",
    classification: "BASIC",
    legalBasis: "Điều 2.3 NĐ 356/2025",
    riskLevel: "HIGH",
  },
  EMAIL: {
    type: "EMAIL",
    labelVi: "Email cá nhân",
    tokenPrefix: "EMAIL",
    classification: "BASIC",
    legalBasis: "Điều 2.3 NĐ 356/2025",
    riskLevel: "MEDIUM",
  },
  VN_PASSPORT: {
    type: "VN_PASSPORT",
    labelVi: "Hộ chiếu",
    tokenPrefix: "VN_PP",
    classification: "BASIC",
    legalBasis: "Điều 2.3 NĐ 356",
    riskLevel: "HIGH",
  },
  VN_PLATE: {
    type: "VN_PLATE",
    labelVi: "Biển số xe",
    tokenPrefix: "VN_PLATE",
    classification: "BASIC",
    legalBasis: "Điều 2.3 NĐ 356",
    riskLevel: "MEDIUM",
  },
  DEV_SECRET: {
    type: "DEV_SECRET",
    labelVi: "API Key / .env Secret",
    tokenPrefix: "DEV_SECRET",
    classification: "SENSITIVE",
    legalBasis: "Bí mật kỹ thuật / Credentials",
    riskLevel: "CRITICAL",
  },
  CUSTOM_SECRET: {
    type: "CUSTOM_SECRET",
    labelVi: "Từ khóa mật",
    tokenPrefix: "SECRET",
    classification: "SENSITIVE",
    legalBasis: "Bí mật nội bộ",
    riskLevel: "CRITICAL",
  },
};

export interface DetectedEntity {
  id: string;
  type: PiiEntityType;
  value: string;
  token: string;
  start: number;
  end: number;
  classification: LegalClassification;
  legalBasis: string;
  labelVi: string;
  riskLevel: "CRITICAL" | "HIGH" | "MEDIUM";
}

export interface VaultEntry {
  token: string;
  type: PiiEntityType;
  originalValue: string;
  classification: LegalClassification;
  labelVi: string;
  occurrences: number;
}

export interface TextSegment {
  kind: "text" | "entity";
  text: string;
  entity?: DetectedEntity;
}

export interface RehydratedSegment {
  kind: "text" | "rehydrated";
  text: string;
  token?: string;
  entityType?: PiiEntityType;
  labelVi?: string;
}

export interface DeidentifyStats {
  totalDetections: number;
  uniqueEntities: number;
  sensitiveCount: number;
  basicCount: number;
  criticalCount: number;
  latencyMs: number;
  crossBorderPiiLeaked: number;
  complianceStatus: "COMPLIANT_ND356" | "CLEAN_INPUT";
}

export interface DeidentifyResult {
  original: string;
  masked: string;
  entities: DetectedEntity[];
  originalSegments: TextSegment[];
  maskedSegments: TextSegment[];
  vaultMap: VaultEntry[];
  stats: DeidentifyStats;
}

export interface RehydrateResult {
  rehydrated: string;
  segments: RehydratedSegment[];
  restoredCount: number;
}

export interface VaultContext {
  tokenByKey: Map<string, string>;
  counterByType: Map<PiiEntityType, number>;
  vaultByToken: Map<string, VaultEntry>;
}

export function createVaultContext(): VaultContext {
  return {
    tokenByKey: new Map<string, string>(),
    counterByType: new Map<PiiEntityType, number>(),
    vaultByToken: new Map<string, VaultEntry>(),
  };
}

export interface DeidentifyOptions {
  enabledTypes?: PiiEntityType[];
  customSecrets?: string[];
  allowlist?: string[];
  vaultContext?: VaultContext;
}

interface RawMatch {
  type: PiiEntityType;
  start: number;
  end: number;
  value: string;
  priority: number;
}

const ALL_TYPES: PiiEntityType[] = [
  "VN_CCCD",
  "VN_PASSPORT",
  "VN_PLATE",
  "BANK_ACC",
  "MEDICAL",
  "SALARY_FIN",
  "VN_MST",
  "VN_PHONE",
  "VN_ADDRESS",
  "PER_NAME",
  "EMAIL",
  "DEV_SECRET",
  "CUSTOM_SECRET",
];

// Comprehensive Vietnamese family names (surnames) with exact diacritics
const VN_SURNAMES = [
  "Nguyễn",
  "Trần",
  "Lê",
  "Phạm",
  "Hoàng",
  "Huỳnh",
  "Phan",
  "Vũ",
  "Võ",
  "Đặng",
  "Bùi",
  "Đỗ",
  "Hồ",
  "Ngô",
  "Dương",
  "Lý",
  "Đinh",
  "Trịnh",
  "Đoàn",
  "Đào",
  "Lương",
  "Mai",
  "Tô",
  "Châu",
  "Cao",
  "Tạ",
  "Lâm",
  "Trương",
  "Lưu",
  "Kiều",
  "Quách",
  "Vương",
  "Phùng",
  "Tăng",
  "Hà",
  "Thái",
  "Nghiêm",
  "Từ",
  "Chu",
  "Khổng",
  "Mạc",
  "Thạch",
  "Hứa",
  "La",
  "Nông",
  "Triệu",
  "Bạch",
  "Lại",
  "Tống",
  "Văn",
  "Đàm",
  "Lục",
  "Quản",
  "Doãn",
  "Khương",
  "Tôn",
  "Diệp",
  "Ninh",
  "Giang",
  "Hồng",
  "Thân",
  "Tiêu",
  "Biện",
  "Đậu",
];

const NON_NAME_PHRASES = new Set([
  "Hồ Chí Minh",
  "Hà Nội",
  "Hà Nam",
  "Hà Tĩnh",
  "Hà Giang",
  "Thái Nguyên",
  "Thái Bình",
  "Lâm Đồng",
  "Lạng Sơn",
  "Cao Bằng",
  "Ninh Bình",
  "Ninh Thuận",
  "Trà Vinh",
  "Vĩnh Long",
  "Vĩnh Phúc",
  "Quảng Ninh",
  "Quảng Nam",
  "Quảng Ngãi",
  "Bình Dương",
  "Bình Định",
  "Bình Thạnh",
  "Bình Phước",
  "Bình Thuận",
  "Cầu Giấy",
  "Dịch Vọng",
  "Bến Nghé",
  "Việt Nam",
  "Ngân Hàng",
  "Công Ty",
  "Tập Đoàn",
  "Phòng Nhân",
  "Phòng Pháp",
  "Hợp Đồng",
  "Nghị Định",
  "Điều Khoản",
  "Giám Đốc",
  "Trưởng Phòng",
  "Nhân Viên",
  "Khách Hàng",
  "Bệnh Nhân",
  "Bệnh Viện",
  "Bạch Mai",
  "Chợ Rẫy",
  "Việt Đức",
  "Phụ Lục",
  "Công Nợ",
  "Lương Gross",
  "Lương Net",
  "Thưởng KPI",
  "Họ Tên",
  "Mã Số",
  "Tài Khoản",
  "Địa Chỉ",
  "Bên Bán",
  "Bên Mua",
  "Bên Giao",
  "Bên Nhận",
  "Cổ Đông",
  "Tài Chính",
  "Kế Toán",
]);

const NON_NAME_SECOND_WORDS = new Set([
  "Nội",
  "Nam",
  "Tĩnh",
  "Giang",
  "Bình",
  "Nguyên",
  "Đồng",
  "Chí",
  "Bằng",
  "Mai",
  "Huệ",
  "Trãi",
  "Lợi",
  "Duẩn",
  "Đạo",
  "Hưng", // Only block if preceded by street word — handled by prefix check below
]);

const PLACE_PREFIX_RE =
  /(?:đường|phố|phường|p\.|quận|q\.|huyện|xã|tỉnh|tp\.?|thành phố|bệnh viện|bv\.?|trường|đại học|công ty|tập đoàn|ngân hàng|cầu|chợ|khu đô thị|tòa nhà|chung cư|vinhomes)\s+$/i;

// Single Vietnamese Title-Case syllable (e.g. "Văn", "Thị", "Hưng", "Khánh", "Ánh", "Đức")
const VN_CAP_WORD =
  "[A-ZĐÁÀẢÃẠĂẮẰẲẴẶÂẤẦẨẪẬÉÈẺẼẸÊẾỀỂỄỆÍÌỈĨỊÓÒỎÕỌÔỐỒỔỖỘƠỚỜỞỠỢÚÙỦŨỤƯỨỪỬỮỰÝỲỶỸỴ][a-zđáàảãạăắằẳẵặâấầẩẫậéèẻẽẹêếềểễệíìỉĩịóòỏõọôốồổỖộơớờởỡợúùủũụưứừửữựýỳỷỹỵ]{1,7}";

const SURNAME_PATTERN = new RegExp(
  `(?<![\\p{L}\\d])(?:${VN_SURNAMES.join("|")})(?:\\s+${VN_CAP_WORD}){1,3}(?![\\p{L}])`,
  "gu"
);

const CONTEXT_NAME_PATTERN = new RegExp(
  `(?:Họ và tên|Họ tên|Ứng viên|Người lao động|Khách hàng|Bệnh nhân|Đại diện(?:\\s+[Bb]ên\\s+(?:[Mm]ua|[Bb]án|A|B))?|Giám đốc(?:\\s+tài chính)?|Ông|Bà)\\s*[:\\-]\\s*(${VN_CAP_WORD}(?:\\s+${VN_CAP_WORD}){1,3})`,
  "gu"
);

function nowMs(): number {
  if (typeof performance !== "undefined" && typeof performance.now === "function") {
    return performance.now();
  }
  return Date.now();
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function collectMatches(
  text: string,
  enabledSet: Set<PiiEntityType>,
  customSecrets: string[],
  normalizedAllowlist: string[]
): RawMatch[] {
  const matches: RawMatch[] = [];

  const isAllowlisted = (val: string): boolean => {
    if (normalizedAllowlist.length === 0) return false;
    const lower = val.trim().toLowerCase();
    if (!lower) return false;
    return normalizedAllowlist.some(
      (allowed) => lower === allowed || allowed.includes(lower)
    );
  };

  const pushMatch = (
    type: PiiEntityType,
    start: number,
    end: number,
    priority: number
  ) => {
    if (!enabledSet.has(type)) return;
    const value = text.slice(start, end).trim();
    if (!value) return;
    if (isAllowlisted(value)) return;
    // Adjust start/end to trimmed boundaries
    const leadTrim = text.slice(start, end).length - text.slice(start, end).trimStart().length;
    const adjStart = start + leadTrim;
    const adjEnd = adjStart + value.length;
    matches.push({ type, start: adjStart, end: adjEnd, value, priority });
  };

  // 0. CUSTOM_SECRET (priority 99 — enterprise-defined confidential terms, case-insensitive exact match)
  if (enabledSet.has("CUSTOM_SECRET") && customSecrets.length > 0) {
    const cleanedSecrets = Array.from(
      new Set(customSecrets.map((s) => s.trim()).filter(Boolean))
    ).sort((a, b) => b.length - a.length);

    for (const secret of cleanedSecrets) {
      const startsAlphaNum = /^[\p{L}\d]/u.test(secret);
      const endsAlphaNum = /[\p{L}\d]$/u.test(secret);
      const pattern = `${startsAlphaNum ? "(?<![\\p{L}\\d])" : ""}${escapeRegex(secret)}${
        endsAlphaNum ? "(?![\\p{L}\\d])" : ""
      }`;
      const re = new RegExp(pattern, "giu");
      let m: RegExpExecArray | null;
      while ((m = re.exec(text)) !== null) {
        pushMatch("CUSTOM_SECRET", m.index, m.index + m[0].length, 99);
      }
    }
  }

  // 0b. DEV_SECRET (priority 98 — API keys, JWTs, DB URIs, VNPay/MoMo .env secrets; runs before EMAIL so DB URIs stay intact)
  if (enabledSet.has("DEV_SECRET")) {
    // Database connection URIs with embedded credentials
    const dbUriRe =
      /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis|amqp):\/\/[^\s"'`<>]+@[^\s"'`<>]+/gi;
    let m: RegExpExecArray | null;
    while ((m = dbUriRe.exec(text)) !== null) {
      pushMatch("DEV_SECRET", m.index, m.index + m[0].length, 98);
    }

    // Known vendor API keys & tokens (OpenAI, Anthropic, GitHub, AWS, Slack, Stripe, Google)
    const tokenKeyRe =
      /\b(?:sk-(?:proj-|ant-api\d+-|live-|test-)?[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|xox[baprs]-[A-Za-z0-9-]{16,}|AIza[0-9A-Za-z_-]{30,})\b/g;
    while ((m = tokenKeyRe.exec(text)) !== null) {
      pushMatch("DEV_SECRET", m.index, m.index + m[0].length, 98);
    }

    // JWT tokens
    const jwtRe = /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g;
    while ((m = jwtRe.exec(text)) !== null) {
      pushMatch("DEV_SECRET", m.index, m.index + m[0].length, 98);
    }

    // .env style secret assignments (VNPay, MoMo, ZaloPay, DB_PASSWORD, SECRET_KEY, PRIVATE_KEY, etc.)
    const envSecretRe =
      /\b(?:VNPAY_HASH_SECRET|MOMO_SECRET_KEY|ZALOPAY_KEY\d?|OPENAI_API_KEY|ANTHROPIC_API_KEY|GEMINI_API_KEY|AWS_SECRET_ACCESS_KEY|JWT_SECRET|DB_PASSWORD|PRIVATE_KEY|API_SECRET|SECRET_KEY|WEBHOOK_SECRET)\s*=\s*["']?([^\s"'`\n;]{8,})["']?/gi;
    while ((m = envSecretRe.exec(text)) !== null) {
      const valStart = m.index + m[0].lastIndexOf(m[1]);
      pushMatch("DEV_SECRET", valStart, valStart + m[1].length, 97);
    }
  }

  // 1. EMAIL (priority 95)
  if (enabledSet.has("EMAIL")) {
    const emailRe = /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g;
    let m: RegExpExecArray | null;
    while ((m = emailRe.exec(text)) !== null) {
      pushMatch("EMAIL", m.index, m.index + m[0].length, 95);
    }
  }

  // 2. VN_ADDRESS (priority 92 — runs before names so street names like "Đường Nguyễn Huệ" stay inside address)
  if (enabledSet.has("VN_ADDRESS")) {
    const addrRe =
      /(?:(?:Số nhà|Số|Căn hộ|Phòng|Tầng|Lô|Ngõ|Hẻm|Khu đô thị|KĐT)\s+[A-Za-z0-9/.-]+(?:[^,\n.;]{0,42})?,\s*(?:(?:Ngõ|Hẻm|Đường|Phố|Tổ|Khu phố|Phường|P\.|Xã|Quận|Q\.|Huyện|Thị xã|TP\.?|Thành phố|Tỉnh)\s*[^,\n.;]{2,36}(?:,\s*)?){1,5})/giu;
    let m: RegExpExecArray | null;
    while ((m = addrRe.exec(text)) !== null) {
      const cleaned = m[0].replace(/[.,;:\s]+$/, "");
      if (cleaned.length >= 14) {
        pushMatch("VN_ADDRESS", m.index, m.index + cleaned.length, 92);
      }
    }

    // Fallback explicit label "Địa chỉ:"
    const labelAddrRe =
      /(?:Địa chỉ(?:\s+(?:thường trú|nhà riêng|liên hệ|cư trú|trụ sở))?|Nơi cư trú)\s*[:\-]\s*([^\n;]{12,130})/giu;
    while ((m = labelAddrRe.exec(text)) !== null) {
      const val = m[1].replace(/[.\s]+$/, "");
      const valStart = m.index + m[0].indexOf(m[1]);
      if (val.length >= 10) {
        pushMatch("VN_ADDRESS", valStart, valStart + val.length, 91);
      }
    }
  }

  // 3. BANK_ACC (priority 96 — context-aware so 12-14 digit bank accounts aren't misclassified as CCCD)
  if (enabledSet.has("BANK_ACC")) {
    const bankRe =
      /(?:(?:STK|Số TK|Số tài khoản|Tài khoản(?:\s+nhận)?|Tài khoản ngân hàng)(?:\s+(?:Techcombank|TCB|Vietcombank|VCB|BIDV|VietinBank|MBBank|MB|ACB|VPBank|TPBank|Sacombank|HDBank|VIB|MSB|OCB|SHB|Agribank|Eximbank))?|(?:Techcombank|Vietcombank|VCB|BIDV|VietinBank|MBBank|ACB|VPBank|TPBank|Sacombank|Agribank))\s*(?:[:\-]|số)?\s*(\d{8,16}(?:[\s.-]\d{3,4}){0,2})/giu;
    let m: RegExpExecArray | null;
    while ((m = bankRe.exec(text)) !== null) {
      const digitsOnly = m[1].replace(/\D/g, "");
      if (digitsOnly.length >= 8 && digitsOnly.length <= 16) {
        const valStart = m.index + m[0].lastIndexOf(m[1]);
        pushMatch("BANK_ACC", valStart, valStart + m[1].length, 96);
      }
    }
  }

  // 4. VN_MST (priority 95 — Tax ID: 10 digits or 10-3 digits with MST context)
  if (enabledSet.has("VN_MST")) {
    const mstRe =
      /(?:MST|Mã số thuế(?:\s+(?:DN|doanh nghiệp|cá nhân))?)\s*[:\-]?\s*(\d{10}(?:-\d{3})?)\b/giu;
    let m: RegExpExecArray | null;
    while ((m = mstRe.exec(text)) !== null) {
      const valStart = m.index + m[0].lastIndexOf(m[1]);
      pushMatch("VN_MST", valStart, valStart + m[1].length, 95);
    }
  }

  // 5. MEDICAL (priority 94 — BHYT code + diagnoses + sensitive medical records)
  if (enabledSet.has("MEDICAL")) {
    // Vietnamese 15-character BHYT card code (e.g. DN4792108492103)
    const bhytRe =
      /\b(?:DN|HS|SV|GD|TE|CN|HT|HN|XK|CH|HC|TQ|TA|TY|HG|LS|PV|BT|DT|DK|XD|TS|TC|KC|HD|QN|CY|CA)[1-5]\d{12}\b/g;
    let m: RegExpExecArray | null;
    while ((m = bhytRe.exec(text)) !== null) {
      pushMatch("MEDICAL", m.index, m.index + m[0].length, 94);
    }

    // Specific clinical diagnoses / medical conditions
    const medConditionRe =
      /(?:tiểu đường tuýp\s*[12](?:\s+và\s+tăng huyết áp(?:\s+độ\s*[123])?)?|đái tháo đường(?:\s+tuýp\s*[12])?|tăng huyết áp(?:\s+độ\s*[123])?|viêm gan\s*[ABC](?:\s+mạn tính)?|trầm cảm(?:\s+(?:nặng|sau sinh))?|rối loạn lo âu|ung thư\s+[a-zđáàảãạăắằẳẵặâấầẩẫậéèẻẽẹêếềểễệíìỉĩịóòỏõọôốồổỗộơớờởỡợúùủũụưứừửữựýỳỷỹỵ\s]{2,20}|suy thận(?:\s+mạn)?(?:\s+độ\s*[1-5])?|nhiễm HIV|bệnh mạch vành|rối loạn nhịp tim|viêm phổi cấp|nhóm máu\s*(?:AB|A|B|O)[+-]?|HbA1c\s*[\d.,]+%)/giu;
    while ((m = medConditionRe.exec(text)) !== null) {
      pushMatch("MEDICAL", m.index, m.index + m[0].length, 93);
    }

    // Context-labelled diagnosis
    const diagLabelRe =
      /(?:Chẩn đoán(?:\s+y khoa)?|Bệnh án|Tiền sử bệnh|Kết quả xét nghiệm)\s*[:\-]\s*([^.\n;]{4,80})/giu;
    while ((m = diagLabelRe.exec(text)) !== null) {
      const valStart = m.index + m[0].indexOf(m[1]);
      pushMatch("MEDICAL", valStart, valStart + m[1].trim().length, 92);
    }
  }

  // 5b. VN_PASSPORT (priority 95 context / 94 standalone)
  if (enabledSet.has("VN_PASSPORT")) {
    const ppContextRe =
      /(?:Hộ chiếu|Passport|Số hộ chiếu)\s*(?:số)?\s*[:\-]?\s*([A-Z]\d{7,8})(?![\p{L}\d])/giu;
    let m: RegExpExecArray | null;
    while ((m = ppContextRe.exec(text)) !== null) {
      const valStart = m.index + m[0].lastIndexOf(m[1]);
      pushMatch("VN_PASSPORT", valStart, valStart + m[1].length, 95);
    }

    const ppStandaloneRe = /(?<![\p{L}\d])[CEPKB]\d{7,8}(?![\p{L}\d])/gu;
    while ((m = ppStandaloneRe.exec(text)) !== null) {
      pushMatch("VN_PASSPORT", m.index, m.index + m[0].length, 94);
    }
  }

  // 5c. VN_PLATE (priority 94 — Vietnamese vehicle license plates)
  if (enabledSet.has("VN_PLATE")) {
    const plateContextRe =
      /(?:Biển số(?:\s+xe)?|BKS)\s*[:\-]?\s*((?:1[1-9]|[2-9]\d)[A-Z](?:[A-Z]|\d)?[-\s]\d{3}(?:\.\d{2}|\d{1,2}))(?![\p{L}\d])/giu;
    let m: RegExpExecArray | null;
    while ((m = plateContextRe.exec(text)) !== null) {
      const valStart = m.index + m[0].lastIndexOf(m[1]);
      pushMatch("VN_PLATE", valStart, valStart + m[1].length, 95);
    }

    const plateStandaloneRe =
      /(?<![\p{L}\d])(?:1[1-9]|[2-9]\d)[A-Z](?:[A-Z]|\d)?[-\s]\d{3}(?:\.\d{2}|\d{1,2})(?![\p{L}\d])/gu;
    while ((m = plateStandaloneRe.exec(text)) !== null) {
      pushMatch("VN_PLATE", m.index, m.index + m[0].length, 94);
    }
  }

  // 6. VN_CCCD (priority 90 — 12-digit CCCD or context-labelled 9-digit CMND)
  if (enabledSet.has("VN_CCCD")) {
    const cccdContextRe =
      /(?:CCCD|CMND|Căn cước(?:\s+công dân)?|Số định danh)\s*(?:số)?\s*[:\-]?\s*(\d{12}|\d{9})\b/giu;
    let m: RegExpExecArray | null;
    while ((m = cccdContextRe.exec(text)) !== null) {
      const valStart = m.index + m[0].lastIndexOf(m[1]);
      pushMatch("VN_CCCD", valStart, valStart + m[1].length, 93);
    }

    // Standalone 12-digit Vietnamese CCCD (province codes 001..096)
    const cccdBareRe = /(?<!\d)0(?:0[1-9]|[1-8]\d|9[0-6])\d{9}(?!\d)/g;
    while ((m = cccdBareRe.exec(text)) !== null) {
      pushMatch("VN_CCCD", m.index, m.index + m[0].length, 88);
    }
  }

  // 7. VN_PHONE (priority 89)
  if (enabledSet.has("VN_PHONE")) {
    const phoneRe =
      /(?<!\d)(?:\+84[\s.-]?|84[\s.-]?|0)(?:3[2-9]|5[2689]|7[06-9]|8[1-9]|9[0-9])(?:[\s.-]?\d){7}(?!\d)/g;
    let m: RegExpExecArray | null;
    while ((m = phoneRe.exec(text)) !== null) {
      const digits = m[0].replace(/\D/g, "");
      if ((digits.startsWith("0") && digits.length === 10) || (digits.startsWith("84") && digits.length === 11)) {
        pushMatch("VN_PHONE", m.index, m.index + m[0].length, 89);
      }
    }
  }

  // 8. SALARY_FIN (priority 86 — sensitive salary, M&A valuations, debt, refunds)
  if (enabledSet.has("SALARY_FIN")) {
    const finRe =
      /(?<!\d)\d{1,3}(?:[.,]\d{3})+(?:\s*(?:VNĐ|VND|đồng|đ)(?:\/(?:tháng|năm|quý))?|\s*USD)|\b\d{1,4}(?:[.,]\d{1,2})?\s*(?:tỷ|triệu)(?:\s*(?:VNĐ|VND|đồng))?(?:\/(?:tháng|năm))?/giu;
    let m: RegExpExecArray | null;
    while ((m = finRe.exec(text)) !== null) {
      pushMatch("SALARY_FIN", m.index, m.index + m[0].length, 86);
    }
  }

  // 9. PER_NAME (priority 80 — Vietnamese full names via context & surname dictionary)
  if (enabledSet.has("PER_NAME")) {
    let m: RegExpExecArray | null;

    // Context-labelled names
    CONTEXT_NAME_PATTERN.lastIndex = 0;
    while ((m = CONTEXT_NAME_PATTERN.exec(text)) !== null) {
      const candidate = m[1].trim();
      if (!NON_NAME_PHRASES.has(candidate)) {
        const valStart = m.index + m[0].lastIndexOf(m[1]);
        pushMatch("PER_NAME", valStart, valStart + candidate.length, 84);
      }
    }

    // Vietnamese surname-anchored names
    SURNAME_PATTERN.lastIndex = 0;
    while ((m = SURNAME_PATTERN.exec(text)) !== null) {
      const candidate = m[0].trim();
      if (NON_NAME_PHRASES.has(candidate)) continue;

      const preceding = text.slice(Math.max(0, m.index - 24), m.index);
      if (PLACE_PREFIX_RE.test(preceding)) continue;

      const words = candidate.split(/\s+/);
      if (words.length === 2 && NON_NAME_SECOND_WORDS.has(words[1])) continue;
      // Avoid matching single common words followed by capitalized sentence headers
      if (words.some((w) => w.length < 2)) continue;

      pushMatch("PER_NAME", m.index, m.index + candidate.length, 80);
    }
  }

  return matches;
}

function resolveOverlaps(rawMatches: RawMatch[]): RawMatch[] {
  // Sort by priority desc, then span length desc, then earliest start
  const sorted = [...rawMatches].sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    const lenDiff = b.end - b.start - (a.end - a.start);
    if (lenDiff !== 0) return lenDiff;
    return a.start - b.start;
  });

  const accepted: RawMatch[] = [];
  for (const candidate of sorted) {
    const overlaps = accepted.some(
      (existing) => candidate.start < existing.end && candidate.end > existing.start
    );
    if (!overlaps) {
      accepted.push(candidate);
    }
  }

  return accepted.sort((a, b) => a.start - b.start);
}

export function deidentifyText(
  input: string,
  options?: DeidentifyOptions
): DeidentifyResult {
  const startTime = nowMs();
  const enabledSet = new Set<PiiEntityType>(
    options?.enabledTypes && options.enabledTypes.length > 0
      ? options.enabledTypes
      : ALL_TYPES
  );

  if (!input.trim()) {
    return {
      original: input,
      masked: input,
      entities: [],
      originalSegments: input ? [{ kind: "text", text: input }] : [],
      maskedSegments: input ? [{ kind: "text", text: input }] : [],
      vaultMap: [],
      stats: {
        totalDetections: 0,
        uniqueEntities: 0,
        sensitiveCount: 0,
        basicCount: 0,
        criticalCount: 0,
        latencyMs: Number((nowMs() - startTime).toFixed(2)),
        crossBorderPiiLeaked: 0,
        complianceStatus: "CLEAN_INPUT",
      },
    };
  }

  const customSecrets = options?.customSecrets ?? [];
  const normalizedAllowlist = (options?.allowlist ?? [])
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);

  const rawMatches = collectMatches(
    input,
    enabledSet,
    customSecrets,
    normalizedAllowlist
  );
  const resolved = resolveOverlaps(rawMatches);

  // Deterministic token map keyed by `${type}::${normalizedValue}`
  const tokenByKey = options?.vaultContext?.tokenByKey ?? new Map<string, string>();
  const counterByType =
    options?.vaultContext?.counterByType ?? new Map<PiiEntityType, number>();
  const vaultByToken =
    options?.vaultContext?.vaultByToken ?? new Map<string, VaultEntry>();

  const entities: DetectedEntity[] = resolved.map((m, idx) => {
    const meta = PII_ENTITY_META[m.type];
    const normalized = m.value.toLowerCase().replace(/\s+/g, " ").trim();
    const key = `${m.type}::${normalized}`;

    let token = tokenByKey.get(key);
    if (!token) {
      const nextNum = (counterByType.get(m.type) ?? 0) + 1;
      counterByType.set(m.type, nextNum);
      token = `[${meta.tokenPrefix}_${String(nextNum).padStart(2, "0")}]`;
      tokenByKey.set(key, token);
      vaultByToken.set(token, {
        token,
        type: m.type,
        originalValue: m.value,
        classification: meta.classification,
        labelVi: meta.labelVi,
        occurrences: 1,
      });
    } else {
      const entry = vaultByToken.get(token);
      if (entry) entry.occurrences += 1;
    }

    return {
      id: `ent_${idx}_${m.start}`,
      type: m.type,
      value: m.value,
      token,
      start: m.start,
      end: m.end,
      classification: meta.classification,
      legalBasis: meta.legalBasis,
      labelVi: meta.labelVi,
      riskLevel: meta.riskLevel,
    };
  });

  // Build segments & masked string
  const originalSegments: TextSegment[] = [];
  const maskedSegments: TextSegment[] = [];
  let masked = "";
  let cursor = 0;

  for (const entity of entities) {
    if (entity.start > cursor) {
      const plain = input.slice(cursor, entity.start);
      originalSegments.push({ kind: "text", text: plain });
      maskedSegments.push({ kind: "text", text: plain });
      masked += plain;
    }
    originalSegments.push({ kind: "entity", text: entity.value, entity });
    maskedSegments.push({ kind: "entity", text: entity.token, entity });
    masked += entity.token;
    cursor = entity.end;
  }

  if (cursor < input.length) {
    const tail = input.slice(cursor);
    originalSegments.push({ kind: "text", text: tail });
    maskedSegments.push({ kind: "text", text: tail });
    masked += tail;
  }

  const vaultMap = Array.from(vaultByToken.values());
  const sensitiveCount = entities.filter((e) => e.classification === "SENSITIVE").length;
  const basicCount = entities.filter((e) => e.classification === "BASIC").length;
  const criticalCount = entities.filter((e) => e.riskLevel === "CRITICAL").length;
  const latencyMs = Math.max(0.08, Number((nowMs() - startTime).toFixed(2)));

  return {
    original: input,
    masked,
    entities,
    originalSegments,
    maskedSegments,
    vaultMap,
    stats: {
      totalDetections: entities.length,
      uniqueEntities: vaultMap.length,
      sensitiveCount,
      basicCount,
      criticalCount,
      latencyMs,
      crossBorderPiiLeaked: 0,
      complianceStatus: entities.length > 0 ? "COMPLIANT_ND356" : "CLEAN_INPUT",
    },
  };
}

export function rehydrateText(
  maskedResponse: string,
  vaultMap: VaultEntry[]
): RehydrateResult {
  if (!maskedResponse || vaultMap.length === 0) {
    return {
      rehydrated: maskedResponse,
      segments: maskedResponse ? [{ kind: "text", text: maskedResponse }] : [],
      restoredCount: 0,
    };
  }

  const lookup = new Map<string, VaultEntry>();
  for (const entry of vaultMap) {
    lookup.set(entry.token, entry);
  }

  // Match any token pattern like [PER_01], [VN_CCCD_01], [VN_PP_01], [VN_PLATE_01], [SECRET_01], etc.
  const tokenRegex = new RegExp(PII_TOKEN_PATTERN, "g");

  const segments: RehydratedSegment[] = [];
  let rehydrated = "";
  let cursor = 0;
  let restoredCount = 0;

  let match: RegExpExecArray | null;
  while ((match = tokenRegex.exec(maskedResponse)) !== null) {
    const token = match[0];
    const entry = lookup.get(token);
    if (!entry) continue;

    if (match.index > cursor) {
      const plain = maskedResponse.slice(cursor, match.index);
      segments.push({ kind: "text", text: plain });
      rehydrated += plain;
    }

    segments.push({
      kind: "rehydrated",
      text: entry.originalValue,
      token: entry.token,
      entityType: entry.type,
      labelVi: entry.labelVi,
    });
    rehydrated += entry.originalValue;
    restoredCount += 1;
    cursor = match.index + token.length;
  }

  if (cursor < maskedResponse.length) {
    const tail = maskedResponse.slice(cursor);
    segments.push({ kind: "text", text: tail });
    rehydrated += tail;
  }

  return {
    rehydrated,
    segments,
    restoredCount,
  };
}
