export interface MaskResult {
  maskedText: string;
  maskMap: Record<string, string>;
  maskedCount: number;
}

/**
 * Client & server-safe privacy auto-masker for Vietnamese contracts.
 * Replaces CCCD/CMND, phone numbers, bank accounts, emails, and specific
 * street addresses with reversible placeholders `[ĐÃ ẤN DANH #N]`.
 */
export function maskSensitiveInfo(input: string): MaskResult {
  const maskMap: Record<string, string> = {};
  let counter = 0;

  const register = (original: string, label: string): string => {
    const trimmed = original.trim();
    const existing = Object.entries(maskMap).find(([, val]) => val === trimmed);
    if (existing) return existing[0];
    counter += 1;
    const token = `[ĐÃ ẤN DANH ${label}#${counter}]`;
    maskMap[token] = trimmed;
    return token;
  };

  let text = input;

  // 1. CCCD / CMND (explicit keyword + 9 or 12 digits)
  text = text.replace(
    /((?:CCCD|CMND|Căn cước(?:\s+công dân)?|Số định danh)[^0-9\n]{0,16})(\d{9}|\d{12})\b/gi,
    (_m, prefix: string, digits: string) => `${prefix}${register(digits, 'CCCD')}`
  );

  // 2. Bank account numbers (explicit keyword + 8-19 digits)
  text = text.replace(
    /((?:STK|Số tài khoản|Tài khoản(?:\s+ngân hàng)?)[^0-9\n]{0,18})(\d[\d\s.-]{7,18}\d)/gi,
    (_m, prefix: string, digits: string) => `${prefix}${register(digits, 'STK')}`
  );

  // 3. Vietnamese mobile & landline phone numbers
  text = text.replace(
    /(?<!\d)((?:\+?84|0)(?:3|5|7|8|9|2\d)[\s.-]?\d{3}[\s.-]?\d{3,4})(?!\d)/g,
    (match: string) => register(match, 'SĐT')
  );

  // 4. Email addresses
  text = text.replace(
    /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    (match: string) => register(match, 'EMAIL')
  );

  // 5. Personal addresses following explicit cues (Địa chỉ / Thường trú / Hộ khẩu)
  text = text.replace(
    /((?:Địa chỉ(?:\s+thường trú|\s+liên hệ)?|Hộ khẩu(?:\s+thường trú)?|Nơi đăng ký HKTT)\s*:\s*)([^\n.;]{10,120})/gi,
    (_m, prefix: string, addr: string) => `${prefix}${register(addr, 'ĐỊA_CHỈ')}`
  );

  // 6. Standalone 12-digit numbers that look like unprefixed CCCD (starting with 0)
  text = text.replace(/(?<!\d)(0\d{11})(?!\d)/g, (match: string) => register(match, 'CCCD'));

  return {
    maskedText: text,
    maskMap,
    maskedCount: Object.keys(maskMap).length,
  };
}

/**
 * Restores previously masked placeholders back to original sensitive values locally on export.
 */
export function unmaskSensitiveInfo(text: string, maskMap?: Record<string, string>): string {
  if (!maskMap || Object.keys(maskMap).length === 0) return text;
  let restored = text;
  for (const [token, original] of Object.entries(maskMap)) {
    restored = restored.split(token).join(original);
  }
  return restored;
}
