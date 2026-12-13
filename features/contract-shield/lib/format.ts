import type {
  ClauseViewItem,
  ContractDocument,
  ContractStats,
  ContractType,
  Perspective,
  ZaloTone,
} from './types';
import { CONTRACT_LAW_PACKS } from './vn-law-knowledge';

export const CONTRACT_TYPE_LABELS: Record<ContractType, string> = Object.fromEntries(
  (Object.keys(CONTRACT_LAW_PACKS) as ContractType[]).map((k) => [k, CONTRACT_LAW_PACKS[k].label])
) as Record<ContractType, string>;

export const ZALO_TONE_LABELS: Record<ZaloTone, { label: string; hint: string }> = {
  soft: { label: 'Mềm mỏng', hint: 'Giữ thiện chí, dễ thương lượng' },
  professional: { label: 'Chuyên nghiệp', hint: 'Rõ ràng, viện dẫn thông lệ & luật' },
  firm: { label: 'Chốt dứt khoát', hint: 'Nguyên tắc rõ ràng trước khi ký' },
};

export function formatVND(amount: number): string {
  if (!amount || amount <= 0) return '0đ';
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(amount))}đ`;
}

export function formatShortMoney(amount: number): string {
  if (!amount || amount <= 0) return '0đ';
  if (amount >= 1_000_000_000) {
    const ty = amount / 1_000_000_000;
    return `${Number.isInteger(ty) ? ty : ty.toFixed(2)} tỷ`;
  }
  if (amount >= 1_000_000) {
    const tr = amount / 1_000_000;
    return `${Number.isInteger(tr) ? tr : tr.toFixed(1)}tr`;
  }
  return formatVND(amount);
}

export function computeContractView(
  contract: ContractDocument,
  perspective: Perspective,
  patchedMap: Record<string, boolean>,
  customEditsMap: Record<string, string> = {}
): { clausesView: ClauseViewItem[]; stats: ContractStats } {
  let red = 0;
  let yellow = 0;
  let green = 0;
  let totalRisk = 0;
  let originalTotalRisk = 0;
  let patched = 0;

  const clausesView: ClauseViewItem[] = contract.clauses.map((c) => {
    const p = c.perspectives[perspective];
    const key = `${contract.id}_${perspective}_${c.id}`;
    const customText = customEditsMap[key];
    const isCustomEdited = typeof customText === 'string' && customText.trim().length > 0;
    const isPatched = Boolean(patchedMap[key]) || isCustomEdited;
    const activeText = isCustomEdited
      ? customText
      : Boolean(patchedMap[key])
      ? p.fairRewrite
      : c.originalText;
    const level = isPatched ? 'safe' : p.level;
    const riskVnd = isPatched ? 0 : p.riskVnd;

    originalTotalRisk += p.riskVnd;
    if (isPatched) patched++;
    if (level === 'danger') red++;
    else if (level === 'warning') yellow++;
    else green++;
    totalRisk += riskVnd;

    return { ...c, p, isPatched, isCustomEdited, activeText, level, riskVnd };
  });

  const mathDangerPenalty = (contract.auditExtras?.mathAlerts || []).filter(
    (a) => a.severity === 'danger'
  ).length;
  const missingDangerPenalty = (contract.auditExtras?.missingClauses || []).filter(
    (m) => m.severity === 'danger'
  ).length;

  const score = Math.max(
    10,
    Math.min(
      98,
      98 - red * 15 - yellow * 7 - mathDangerPenalty * 6 - missingDangerPenalty * 4
    )
  );

  return {
    clausesView,
    stats: {
      red,
      yellow,
      green,
      totalRisk,
      originalTotalRisk,
      patched,
      score,
    },
  };
}

export function buildBulkZaloMessage(
  contract: ContractDocument,
  clausesView: ClauseViewItem[],
  tone: ZaloTone
): string {
  const actionable = clausesView.filter((c) => c.p.level !== 'safe');
  if (actionable.length === 0) {
    return `Chào anh/chị, em đã xem kỹ dự thảo "${contract.docTitle}" và thấy các điều khoản đã cân bằng, rõ ràng. Mình chốt lịch ký nhé ạ!`;
  }

  const greetingByTone: Record<ZaloTone, string> = {
    soft: `Chào anh/chị, em đã đọc kỹ dự thảo "${contract.docTitle}" và rất thiện chí hợp tác ạ. Để hai bên làm việc lâu dài yên tâm hơn, em xin phép tổng hợp ${actionable.length} điểm nhỏ nhờ anh/chị cân nhắc điều chỉnh gọn trước khi ký nhé:`,
    professional: `Chào anh/chị, sau khi rà soát dự thảo "${contract.docTitle}", em gửi tổng hợp ${actionable.length} điều khoản cần làm rõ theo thông lệ và quy định pháp luật hiện hành để bảo đảm hài hòa quyền lợi hai bên:`,
    firm: `Chào anh/chị, để đủ điều kiện ký kết "${contract.docTitle}", bên em cần thống nhất điều chỉnh dứt điểm ${actionable.length} điểm trọng yếu dưới đây trước khi chuyển cọc/ký tên:`,
  };

  const closingByTone: Record<ZaloTone, string> = {
    soft: 'Anh/chị xem qua giúp em, nếu chốt được mấy điểm này thì mình tiến hành ký ngay nhé ạ. Cảm ơn anh/chị nhiều!',
    professional: 'Rất mong nhận được phản hồi của anh/chị để hai bên hoàn thiện bản cuối và ký kết đúng tiến độ.',
    firm: 'Sau khi cập nhật đủ các nội dung trên vào bản V2, bên em sẵn sàng ký kết ngay trong ngày. Cảm ơn anh/chị!',
  };

  const bullets = actionable.map((c, i) => {
    const proposed = c.isCustomEdited ? c.activeText : c.p.fairRewrite;
    return `${i + 1}. ${c.code} (${c.p.shortTag}):\n   • Đề xuất: ${c.p.zaloScripts[tone]}\n   • Câu chữ sửa lại (${c.p.lawBadge}): "${proposed}"`;
  });

  return `${greetingByTone[tone]}\n\n${bullets.join('\n\n')}\n\n${closingByTone[tone]}`;
}

/**
 * Reliable clipboard copy that works on both HTTPS (navigator.clipboard)
 * and non-HTTPS local LAN IPs (e.g., http://192.168.x.x:3000 on mobile).
 */
export function copyTextToClipboard(text: string): boolean {
  if (typeof window === 'undefined') return false;
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).catch(() => {
      legacyCopy(text);
    });
    return true;
  }
  return legacyCopy(text);
}

function legacyCopy(text: string): boolean {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
