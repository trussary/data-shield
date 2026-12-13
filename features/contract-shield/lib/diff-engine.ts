import type { ClauseDiffItem, DiffClauseStatus, DiffReport, WordDiffToken } from './types';
import { splitIntoClauses } from './fallback-analyzer';

interface TrapSignature {
  label: string;
  regex: RegExp;
}

const TRAP_SIGNATURES: TrapSignature[] = [
  {
    label: 'Mất cọc 1 chiều / bất kỳ lý do nào',
    regex: /(mất\s*(100%|toàn bộ|hết)?\s*(tiền\s*)?cọc|không\s*hoàn\s*(trả\s*)?cọc|vì\s*bất\s*kỳ\s*lý\s*do\s*nào)/i,
  },
  {
    label: 'Tăng giá tự do không trần',
    regex: /(tăng\s*giá.*thị\s*trường|toàn\s*quyền\s*điều\s*chỉnh\s*giá|tăng\s*giá\s*không\s*giới\s*hạn)/i,
  },
  {
    label: 'Báo trước quá gấp (<30 ngày)',
    regex: /(báo\s*trước\s*(3|5|7|10|15)\s*ngày)/i,
  },
  {
    label: 'Giam cọc lâu (30–60 ngày)',
    regex: /(giữ\s*(lại\s*)?.*cọc.*(30|45|60|90)\s*ngày|hoàn\s*cọc\s*sau\s*(30|45|60)\s*ngày)/i,
  },
  {
    label: 'Phạt vi phạm vượt trần / không giới hạn',
    regex: /(phạt\s*[1-9]\d?\s*%\s*\/?\s*(ngày|tháng)|không\s*giới\s*hạn\s*(mức\s*)?(trần|phạt)|phạt\s*cọc\s*gấp\s*(đôi|2|3))/i,
  },
  {
    label: 'Tịch thu tài sản / tự mở cửa vào nhà',
    regex: /(tịch\s*thu|khóa\s*cửa.*thu\s*giữ|mở\s*cửa\s*vào\s*kiểm\s*tra\s*bất\s*kỳ)/i,
  },
  {
    label: 'Ép đền hao mòn tự nhiên / lỗi bo mạch',
    regex: /(kể\s*cả\s*(lỗi\s*bo\s*mạch|hao\s*mòn\s*tự\s*nhiên|lão\s*hóa)|100%\s*chi\s*phí\s*thay\s*mới)/i,
  },
  {
    label: 'Sửa không giới hạn / nghiệm thu treo',
    regex: /(không\s*giới\s*hạn\s*số\s*lần|đến\s*khi.*hài\s*lòng|không\s*quy\s*định\s*thời\s*hạn.*nghiệm\s*thu)/i,
  },
  {
    label: 'Phụ phí ngầm / phí sang nhượng / phí vệ sinh cao',
    regex: /(phí\s*dọn\s*dẹp\s*[3-9]\.?000\.?000|cấm\s*sang\s*nhượng|phạt\s*rời\s*đi|bồi\s*thường\s*100%\s*giá\s*trị\s*hợp\s*đồng|miễn\s*trừ\s*mọi\s*trách\s*nhiệm\s*của\s*Bên\s*A)/i,
  },
];

function detectTraps(text: string): string[] {
  const hits: string[] = [];
  for (const sig of TRAP_SIGNATURES) {
    if (sig.regex.test(text)) {
      hits.push(sig.label);
    }
  }
  return hits;
}

/**
 * Word-level LCS diff preserving Vietnamese punctuation & spacing cleanly.
 */
export function computeWordDiff(v1: string, v2: string): WordDiffToken[] {
  const tokens1 = v1.trim() ? v1.trim().split(/\s+/) : [];
  const tokens2 = v2.trim() ? v2.trim().split(/\s+/) : [];

  // Guard against overly huge single-clause paragraphs
  if (tokens1.length > 260 || tokens2.length > 260) {
    if (v1.trim() === v2.trim()) return [{ type: 'equal', value: v1 }];
    const result: WordDiffToken[] = [];
    if (v1.trim()) result.push({ type: 'delete', value: v1.trim() });
    if (v2.trim()) result.push({ type: 'insert', value: v2.trim() });
    return result;
  }

  const m = tokens1.length;
  const n = tokens2.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (tokens1[i] === tokens2[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const raw: WordDiffToken[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (tokens1[i] === tokens2[j]) {
      raw.push({ type: 'equal', value: tokens1[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      raw.push({ type: 'delete', value: tokens1[i] });
      i++;
    } else {
      raw.push({ type: 'insert', value: tokens2[j] });
      j++;
    }
  }
  while (i < m) {
    raw.push({ type: 'delete', value: tokens1[i++] });
  }
  while (j < n) {
    raw.push({ type: 'insert', value: tokens2[j++] });
  }

  // Merge adjacent tokens of the same type for clean rendering
  const merged: WordDiffToken[] = [];
  for (const tok of raw) {
    const prev = merged[merged.length - 1];
    if (prev && prev.type === tok.type) {
      prev.value = `${prev.value} ${tok.value}`;
    } else {
      merged.push({ ...tok });
    }
  }
  return merged;
}

/**
 * Compares Contract V1 (original) vs V2 (partner's revised version before signing).
 * Detects properly fixed clauses (Emerald) vs unfixed traps & sneaky newly inserted traps (Crimson).
 */
export function compareContractVersions(v1Raw: string, v2Raw: string): DiffReport {
  const clauses1 = splitIntoClauses(v1Raw);
  const clauses2 = splitIntoClauses(v2Raw);
  const maxLen = Math.max(clauses1.length, clauses2.length);

  const items: ClauseDiffItem[] = [];
  let fixedCount = 0;
  let sneakyCount = 0;
  let unfixedCount = 0;
  let modifiedCount = 0;
  let unchangedCount = 0;

  for (let i = 0; i < maxLen; i++) {
    const c1 = clauses1[i];
    const c2 = clauses2[i];
    const v1Text = c1?.text || '';
    const v2Text = c2?.text || '';
    const code = c2?.code || c1?.code || `Điều ${i + 1}`;

    const traps1 = detectTraps(v1Text);
    const traps2 = detectTraps(v2Text);
    const sameText = v1Text.replace(/\s+/g, ' ').trim() === v2Text.replace(/\s+/g, ' ').trim();
    const newTraps = traps2.filter((t) => !traps1.includes(t));

    let status: DiffClauseStatus;
    let summary: string;

    if (newTraps.length > 0) {
      status = 'sneaky_trap';
      sneakyCount++;
      summary = `CẢNH BÁO SỬA NGẦM: Bản V2 vừa chèn thêm bẫy "${newTraps[0]}"!`;
    } else if (traps1.length > 0 && traps2.length === 0 && !sameText) {
      status = 'fixed_properly';
      fixedCount++;
      summary = `Đã sửa công bằng: gỡ bỏ "${traps1[0]}" đúng như thương lượng.`;
    } else if (traps1.length > 0 && traps2.length > 0) {
      status = 'unfixed_trap';
      unfixedCount++;
      summary = sameText
        ? `Chưa sửa: đối tác vẫn giữ nguyên bẫy "${traps2[0]}" ở bản V2!`
        : `Sửa đối phó: đổi câu chữ nhưng vẫn giữ bẫy "${traps2[0]}"!`;
    } else if (!sameText) {
      status = 'modified_neutral';
      modifiedCount++;
      summary = !v1Text
        ? 'Điều khoản mới được thêm vào bản V2 — cần đọc kỹ trước khi ký.'
        : !v2Text
        ? 'Điều khoản đã bị xóa khỏi bản V2 — kiểm tra xem có bị bỏ quyền lợi không.'
        : 'Đã chỉnh sửa câu chữ so với V1 — nên rà soát lại số liệu.';
    } else {
      status = 'unchanged';
      unchangedCount++;
      summary = 'Giữ nguyên 100% so với bản V1.';
    }

    items.push({
      id: `diff-${i + 1}`,
      code,
      v1Text,
      v2Text,
      status,
      summary,
      detectedTrapsV1: traps1,
      detectedTrapsV2: traps2,
      wordDiff: computeWordDiff(v1Text, v2Text),
    });
  }

  return {
    items,
    fixedCount,
    sneakyCount,
    unfixedCount,
    modifiedCount,
    unchangedCount,
  };
}
