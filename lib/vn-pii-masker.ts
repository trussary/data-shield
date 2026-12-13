export type VnPiiType =
  | "VN_CCCD"
  | "VN_PHONE"
  | "EMAIL"
  | "BANK_ACC"
  | "VN_MST"
  | "DEV_SECRET";

export interface MaskedEntity {
  token: string;
  type: VnPiiType;
  label: string;
  original: string;
  classification: "basic" | "sensitive";
  count: number;
}

export interface PiiMaskResult {
  maskedText: string;
  entities: MaskedEntity[];
  totalCount: number;
  sensitiveCount: number;
}

const PII_RULES: {
  type: VnPiiType;
  label: string;
  classification: "basic" | "sensitive";
  regex: RegExp;
}[] = [
  {
    type: "DEV_SECRET",
    label: "API Key / Secret",
    classification: "sensitive",
    regex: /\b(?:sk-[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_-]{20,})\b/g,
  },
  {
    type: "EMAIL",
    label: "Email cá nhân",
    classification: "basic",
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
  },
  {
    type: "VN_CCCD",
    label: "Số CCCD (12 số)",
    classification: "basic",
    regex: /\b0[0-9]{2}[0-9]{9}\b/g,
  },
  {
    type: "VN_MST",
    label: "Mã số thuế",
    classification: "basic",
    regex: /\b(?:MST|Mã số thuế)(?:[^:\n\r\d]{0,30})?[:#]?\s*(\d{10}(?:-\d{3})?)\b/gi,
  },
  {
    type: "VN_PHONE",
    label: "Số điện thoại VN",
    classification: "basic",
    regex: /(?:\+84[\s.-]?|0)(?:3|5|7|8|9)(?:[0-9][\s.-]?[0-9]{3}[\s.-]?[0-9]{4}|[0-9]{2}[\s.-]?[0-9]{3}[\s.-]?[0-9]{3})\b/g,
  },
  {
    type: "BANK_ACC",
    label: "Thẻ / STK Ngân hàng",
    classification: "sensitive",
    regex: /\b(?:(?:\d{4}[\s-]){3}\d{4}|(?:190|001|002|101|9704)\d{8,13})\b/g,
  },
];

export function maskVietnamesePii(input: string): PiiMaskResult {
  const valueToToken = new Map<string, MaskedEntity>();
  const counters: Record<VnPiiType, number> = {
    VN_CCCD: 0,
    VN_PHONE: 0,
    EMAIL: 0,
    BANK_ACC: 0,
    VN_MST: 0,
    DEV_SECRET: 0,
  };

  let output = input;
  let totalCount = 0;

  for (const rule of PII_RULES) {
    output = output.replace(rule.regex, (fullMatch, group1?: string) => {
      const targetVal = rule.type === "VN_MST" && group1 ? group1 : fullMatch;
      const key = `${rule.type}:${targetVal}`;
      let entry = valueToToken.get(key);
      if (!entry) {
        counters[rule.type] += 1;
        const token = `[${rule.type}_${String(counters[rule.type]).padStart(2, "0")}]`;
        entry = {
          token,
          type: rule.type,
          label: rule.label,
          original: targetVal,
          classification: rule.classification,
          count: 0,
        };
        valueToToken.set(key, entry);
      }
      entry.count += 1;
      totalCount += 1;

      if (rule.type === "VN_MST" && group1) {
        return fullMatch.replace(group1, entry.token);
      }
      return entry.token;
    });
  }

  const entities = Array.from(valueToToken.values());
  const sensitiveCount = entities.filter((e) => e.classification === "sensitive").length;

  return {
    maskedText: output,
    entities,
    totalCount,
    sensitiveCount,
  };
}

export function rehydrateVietnamesePii(maskedOutput: string, entities: MaskedEntity[]): string {
  let restored = maskedOutput;
  for (const entity of entities) {
    restored = restored.split(entity.token).join(entity.original);
  }
  return restored;
}

export const SAMPLE_AI_PROMPT_VN = `Hãy soạn email phản hồi khiếu nại hoàn tiền cho khách hàng Nguyễn Minh Tuấn:
- CCCD: 079092018452
- SĐT: 0908 412 890 | Email: tuan.nguyen@gmail.com
- STK Techcombank nhận hoàn tiền: 19038868912025
- Thẻ thanh toán gốc: 4532-8910-2231-9044
- MST xuất hóa đơn: 0318456291
Lưu ý: API nội bộ đang dùng khóa sk-proj-9a8b7c6d5e4f3g2h1i0j9k8l7m6n5o4p.`;
