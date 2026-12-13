import type { ContractDocument } from './types';

export type PlaybookCategory = 'finance' | 'termination' | 'ip_data' | 'custom';

export interface PlaybookRule {
  id: string;
  title: string;
  ruleText: string;
  category: PlaybookCategory;
  enabled: boolean;
  isPreset?: boolean;
}

export interface PlaybookCheckResult {
  ruleId: string;
  title: string;
  status: 'violated' | 'passed' | 'review';
  reason: string;
  matchedClauseCode?: string;
}

export const PLAYBOOK_STORAGE_KEY = 'hds_my_playbook_v1';

export const DEFAULT_PLAYBOOK_PRESETS: PlaybookRule[] = [
  {
    id: 'pb-penalty-cap',
    title: 'Phạt vi phạm ≤ 8%',
    ruleText:
      'Mức phạt vi phạm hợp đồng không vượt quá 8% giá trị phần nghĩa vụ bị vi phạm (không chấp nhận phạt cộng dồn không trần).',
    category: 'finance',
    enabled: true,
    isPreset: true,
  },
  {
    id: 'pb-refund-15d',
    title: 'Hoàn trả cọc ≤ 15 ngày',
    ruleText:
      'Tiền đặt cọc phải được hoàn trả trong tối đa 15 ngày (ưu tiên 5–7 ngày làm việc) ngay sau khi bàn giao/kết thúc hợp đồng.',
    category: 'finance',
    enabled: true,
    isPreset: true,
  },
  {
    id: 'pb-notice-30d',
    title: 'Báo trước chấm dứt ≥ 30 ngày',
    ruleText:
      'Mọi yêu cầu đơn phương chấm dứt hợp đồng trước hạn phải thông báo bằng văn bản trước tối thiểu 30 ngày.',
    category: 'termination',
    enabled: true,
    isPreset: true,
  },
  {
    id: 'pb-deposit-cap',
    title: 'Cọc thuê tối đa 2 tháng / 10% giá trị',
    ruleText:
      'Tiền đặt cọc không vượt quá 02 tháng tiền thuê (hoặc tối đa 10% tổng giá trị hợp đồng giao dịch).',
    category: 'finance',
    enabled: false,
    isPreset: true,
  },
  {
    id: 'pb-net-15',
    title: 'Thanh toán công nợ ≤ 15 ngày',
    ruleText:
      'Thời hạn thanh toán sau khi nghiệm thu hoặc xuất hóa đơn GTGT hợp lệ không quá 15 ngày làm việc.',
    category: 'finance',
    enabled: false,
    isPreset: true,
  },
  {
    id: 'pb-ip-100',
    title: 'Chuyển giao bản quyền sau khi nhận đủ 100% tiền',
    ruleText:
      'Chỉ bàn giao mã nguồn gốc, file thiết kế gốc hoặc chuyển giao quyền sở hữu trí tuệ sau khi đã nhận đủ 100% phí hợp đồng.',
    category: 'ip_data',
    enabled: false,
    isPreset: true,
  },
];

function findClauseByRegex(
  contract: ContractDocument,
  regex: RegExp
): { code: string; text: string } | undefined {
  const found = contract.clauses.find((c) => regex.test(`${c.title} ${c.originalText}`));
  return found ? { code: found.code, text: found.originalText } : undefined;
}

/**
 * Evaluates all enabled My Playbook rules deterministically against the open contract.
 */
export function evaluatePlaybookAgainstContract(
  contract: ContractDocument,
  rules: PlaybookRule[]
): PlaybookCheckResult[] {
  const activeRules = rules.filter((r) => r.enabled);
  if (activeRules.length === 0) return [];

  const snapshot = contract.auditExtras?.financialSnapshot;
  const fullText = [
    contract.preamble,
    ...contract.clauses.map((c) => `${c.code} ${c.title} ${c.originalText}`),
  ]
    .filter(Boolean)
    .join('\n');

  return activeRules.map((rule): PlaybookCheckResult => {
    switch (rule.id) {
      case 'pb-penalty-cap': {
        const matched = findClauseByRegex(contract, /phạt|vi\s*phạm|bồi\s*thường/i);
        if (snapshot?.maxPenaltyPercent !== undefined) {
          if (snapshot.maxPenaltyPercent > 8) {
            return {
              ruleId: rule.id,
              title: rule.title,
              status: 'violated',
              matchedClauseCode: matched?.code,
              reason: `Hợp đồng ghi mức phạt ước tính ~${snapshot.maxPenaltyPercent}% — vượt nguyên tắc ≤ 8% trong Playbook của bạn.`,
            };
          }
          return {
            ruleId: rule.id,
            title: rule.title,
            status: 'passed',
            matchedClauseCode: matched?.code,
            reason: `Mức phạt (~${snapshot.maxPenaltyPercent}%) nằm trong giới hạn ≤ 8%.`,
          };
        }
        if (/không\s*giới\s*hạn\s*(mức\s*)?phạt|phạt.*100%/i.test(fullText)) {
          return {
            ruleId: rule.id,
            title: rule.title,
            status: 'violated',
            matchedClauseCode: matched?.code,
            reason: 'Phát hiện câu chữ phạt nặng / không giới hạn trần vượt ngưỡng 8%.',
          };
        }
        return {
          ruleId: rule.id,
          title: rule.title,
          status: 'passed',
          reason: 'Chưa phát hiện mức phạt vượt ngưỡng 8% trong hợp đồng.',
        };
      }

      case 'pb-refund-15d': {
        const matched = findClauseByRegex(contract, /hoàn\s*(trả\s*)?(tiền\s*)?cọc|giữ\s*lại.*cọc/i);
        if (snapshot?.depositRefundDays !== undefined) {
          if (snapshot.depositRefundDays > 15) {
            return {
              ruleId: rule.id,
              title: rule.title,
              status: 'violated',
              matchedClauseCode: matched?.code,
              reason: `Thời gian giữ/hoàn cọc là ${snapshot.depositRefundDays} ngày — vượt nguyên tắc ≤ 15 ngày.`,
            };
          }
          return {
            ruleId: rule.id,
            title: rule.title,
            status: 'passed',
            matchedClauseCode: matched?.code,
            reason: `Thời hạn hoàn trả cọc (${snapshot.depositRefundDays} ngày) đạt chuẩn Playbook.`,
          };
        }
        if (snapshot && snapshot.depositVnd > 0) {
          return {
            ruleId: rule.id,
            title: rule.title,
            status: 'review',
            matchedClauseCode: matched?.code,
            reason: 'Hợp đồng có đặt cọc nhưng chưa thấy mốc ngày hoàn trả cụ thể ≤ 15 ngày.',
          };
        }
        return {
          ruleId: rule.id,
          title: rule.title,
          status: 'passed',
          reason: 'Không phát hiện điều khoản giam tiền cọc quá 15 ngày.',
        };
      }

      case 'pb-notice-30d': {
        const matched = findClauseByRegex(contract, /báo\s*trước|chấm\s*dứt/i);
        if (snapshot?.noticePeriodDays !== undefined) {
          if (snapshot.noticePeriodDays < 30) {
            return {
              ruleId: rule.id,
              title: rule.title,
              status: 'violated',
              matchedClauseCode: matched?.code,
              reason: `Thời gian báo trước chỉ ${snapshot.noticePeriodDays} ngày — ngắn hơn nguyên tắc ≥ 30 ngày.`,
            };
          }
          return {
            ruleId: rule.id,
            title: rule.title,
            status: 'passed',
            matchedClauseCode: matched?.code,
            reason: `Thời gian báo trước (${snapshot.noticePeriodDays} ngày) đáp ứng mốc ≥ 30 ngày.`,
          };
        }
        if (/không\s*cần\s*báo\s*trước|chấm\s*dứt\s*ngay\s*lập\s*tức/i.test(fullText)) {
          return {
            ruleId: rule.id,
            title: rule.title,
            status: 'violated',
            matchedClauseCode: matched?.code,
            reason: 'Phát hiện điều khoản cho phép chấm dứt ngay không cần báo trước 30 ngày.',
          };
        }
        return {
          ruleId: rule.id,
          title: rule.title,
          status: 'review',
          matchedClauseCode: matched?.code,
          reason: 'Chưa thấy ghi rõ số ngày báo trước khi đơn phương chấm dứt — nên kiểm tra lại.',
        };
      }

      case 'pb-deposit-cap': {
        const matched = findClauseByRegex(contract, /đặt\s*cọc|tiền\s*cọc/i);
        const monthsMatch = fullText.match(
          /(?:đặt\s*cọc|tiền\s*cọc)[^.\n]{0,70}?0?(\d{1,2})\s*tháng\s*(?:tiền\s*)?thuê/i
        );
        if (monthsMatch) {
          const months = parseInt(monthsMatch[1], 10);
          if (months > 2) {
            return {
              ruleId: rule.id,
              title: rule.title,
              status: 'violated',
              matchedClauseCode: matched?.code,
              reason: `Tiền cọc hiện tại là ${months} tháng tiền thuê — vượt trần 2 tháng trong Playbook.`,
            };
          }
          return {
            ruleId: rule.id,
            title: rule.title,
            status: 'passed',
            matchedClauseCode: matched?.code,
            reason: `Tiền cọc (${months} tháng tiền thuê) đạt nguyên tắc ≤ 2 tháng.`,
          };
        }
        if (snapshot?.depositRatioPercent !== undefined) {
          const isLease =
            contract.contractType === 'residential_lease' ||
            contract.contractType === 'commercial_lease';
          const threshold = isLease ? 17 : 10;
          if (snapshot.depositRatioPercent > threshold) {
            return {
              ruleId: rule.id,
              title: rule.title,
              status: 'violated',
              matchedClauseCode: matched?.code,
              reason: `Tỷ lệ cọc ${snapshot.depositRatioPercent}% vượt ngưỡng mục tiêu (${threshold}%) của bạn.`,
            };
          }
          return {
            ruleId: rule.id,
            title: rule.title,
            status: 'passed',
            matchedClauseCode: matched?.code,
            reason: `Tỷ lệ cọc (${snapshot.depositRatioPercent}%) đạt chuẩn Playbook.`,
          };
        }
        return {
          ruleId: rule.id,
          title: rule.title,
          status: 'passed',
          reason: 'Không phát hiện khoản đặt cọc vượt mức trần trong Playbook.',
        };
      }

      case 'pb-net-15': {
        const matched = findClauseByRegex(contract, /thanh\s*toán|công\s*nợ|hóa\s*đơn/i);
        const netMatch = fullText.match(
          /(?:thanh\s*toán|chuyển\s*khoản)[^.\n]{0,45}?(?:trong\s*(?:vòng\s*)?|sau\s*|net\s*)(\d{1,3})\s*ngày/i
        );
        if (netMatch) {
          const days = parseInt(netMatch[1], 10);
          if (days > 15) {
            return {
              ruleId: rule.id,
              title: rule.title,
              status: 'violated',
              matchedClauseCode: matched?.code,
              reason: `Kỳ hạn thanh toán là ${days} ngày — chậm hơn nguyên tắc ≤ 15 ngày trong Playbook.`,
            };
          }
          return {
            ruleId: rule.id,
            title: rule.title,
            status: 'passed',
            matchedClauseCode: matched?.code,
            reason: `Thời hạn thanh toán (${days} ngày) nằm trong chuẩn ≤ 15 ngày.`,
          };
        }
        return {
          ruleId: rule.id,
          title: rule.title,
          status: 'review',
          matchedClauseCode: matched?.code,
          reason: 'Chưa xác định rõ số ngày thanh toán công nợ — nên chốt rõ ≤ 15 ngày.',
        };
      }

      case 'pb-ip-100': {
        const matched = findClauseByRegex(
          contract,
          /bản\s*quyền|sở\s*hữu\s*trí\s*tuệ|mã\s*nguồn|source\s*code|file\s*gốc/i
        );
        if (
          /(sau\s*khi\s*(nhận\s*đủ|thanh\s*toán\s*đủ)\s*100%|thanh\s*toán\s*đủ.*chuyển\s*giao\s*(mã\s*nguồn|bản\s*quyền|quyền\s*sở\s*hữu))/i.test(
            fullText
          )
        ) {
          return {
            ruleId: rule.id,
            title: rule.title,
            status: 'passed',
            matchedClauseCode: matched?.code,
            reason: 'Hợp đồng đã gắn bàn giao mã nguồn/bản quyền với điều kiện thanh toán đủ 100%.',
          };
        }
        if (
          /(toàn\s*bộ\s*quyền\s*sở\s*hữu.*ngay\s*khi\s*tạo\s*ra|bàn\s*giao\s*(toàn\s*bộ\s*)?(source|mã\s*nguồn|file\s*gốc)\s*trước\s*khi\s*thanh\s*toán)/i.test(
            fullText
          )
        ) {
          return {
            ruleId: rule.id,
            title: rule.title,
            status: 'violated',
            matchedClauseCode: matched?.code,
            reason: 'Yêu cầu giao quyền SHTT / mã nguồn gốc trước khi nhận đủ 100% thanh toán.',
          };
        }
        if (matched) {
          return {
            ruleId: rule.id,
            title: rule.title,
            status: 'review',
            matchedClauseCode: matched.code,
            reason: `Có đề cập SHTT/mã nguồn tại ${matched.code} nhưng chưa khóa rõ điều kiện nhận đủ 100% tiền trước khi giao.`,
          };
        }
        return {
          ruleId: rule.id,
          title: rule.title,
          status: 'passed',
          reason: 'Không phát hiện rủi ro mất bản quyền trước thanh toán trong hợp đồng này.',
        };
      }

      default: {
        // Custom user-defined rule: keyword overlap + gentle review prompt
        const stopWords = new Set([
          'không',
          'được',
          'phải',
          'trong',
          'ngoài',
          'hoặc',
          'của',
          'cho',
          'với',
          'khi',
          'các',
          'hợp',
          'đồng',
          'bên',
          'này',
          'quá',
          'trên',
          'dưới',
          'tối',
          'thiểu',
          'nguyên',
          'tắc',
        ]);
        const tokens = `${rule.title} ${rule.ruleText}`
          .toLowerCase()
          .replace(/[^\p{L}\p{N}\s]/gu, ' ')
          .split(/\s+/)
          .filter((w) => w.length >= 3 && !stopWords.has(w));
        const uniqueKeywords = Array.from(new Set(tokens)).slice(0, 6);

        let bestClause: { code: string; hits: number } | undefined;
        for (const c of contract.clauses) {
          const hay = `${c.title} ${c.originalText}`.toLowerCase();
          const hits = uniqueKeywords.filter((k) => hay.includes(k)).length;
          if (hits > 0 && (!bestClause || hits > bestClause.hits)) {
            bestClause = { code: c.code, hits };
          }
        }

        return {
          ruleId: rule.id,
          title: rule.title,
          status: 'review',
          matchedClauseCode: bestClause?.code,
          reason: bestClause
            ? `Tìm thấy nội dung liên quan tại ${bestClause.code} — đối chiếu nhanh hoặc quét lại AI để kiểm tra chặt nguyên tắc tùy chỉnh này.`
            : 'Nguyên tắc tùy chỉnh — sẽ tự động gửi kèm khi quét mới bằng AI hoặc bạn rà nhanh lại văn bản.',
        };
      }
    }
  });
}

/**
 * Extracts concise active rule lines for sending to API routes.
 */
export function getActivePlaybookRuleStrings(rules: PlaybookRule[]): string[] {
  return rules
    .filter((r) => r.enabled)
    .map((r) => `${r.title}: ${r.ruleText.trim()}`)
    .slice(0, 12);
}

/**
 * Formats active Playbook rules into a compact prompt section for Gemini.
 */
export function formatPlaybookForPrompt(rules: PlaybookRule[] | string[]): string {
  const lines =
    rules.length === 0
      ? []
      : typeof rules[0] === 'string'
      ? (rules as string[]).map((s) => s.trim()).filter(Boolean)
      : getActivePlaybookRuleStrings(rules as PlaybookRule[]);

  if (lines.length === 0) return '';

  return `\nNGUYÊN TẮC BẮT BUỘC CỦA NGƯỜI DÙNG (MY PLAYBOOK — ƯU TIÊN KIỂM TRA & CẢNH BÁO NẾU HỢP ĐỒNG VI PHẠM):\n${lines
    .slice(0, 12)
    .map((line, i) => `${i + 1}. ${line}`)
    .join('\n')}`;
}
