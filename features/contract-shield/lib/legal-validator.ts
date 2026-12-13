import type {
  AuthorityWarning,
  ContractClause,
  ContractDocument,
  ContractType,
  ContradictionAlert,
  FinancialSnapshot,
  LegalAuditExtras,
  LegalMathAlert,
  MarketBenchmarkItem,
} from './types';
import { buildMissingClausesForText, CONTRACT_LAW_PACKS } from './vn-law-knowledge';

/**
 * Extracts a single monetary value from a Vietnamese snippet (e.g. "1,5 tỷ", "90 triệu", "90.000.000đ").
 */
export function parseMoneyMention(snippet: string): number | null {
  const s = snippet.replace(/\u00a0/g, ' ');

  const billion = s.match(/(\d+(?:[.,]\d+)?)\s*(?:tỷ|tỉ)\b/i);
  if (billion) {
    const n = parseFloat(billion[1].replace(',', '.'));
    if (Number.isFinite(n) && n > 0) return Math.round(n * 1_000_000_000);
  }

  const million = s.match(/(\d+(?:[.,]\d+)?)\s*(?:triệu|tr\b)/i);
  if (million) {
    const n = parseFloat(million[1].replace(',', '.'));
    if (Number.isFinite(n) && n > 0) return Math.round(n * 1_000_000);
  }

  const full = s.match(/(\d{1,3}(?:[.,]\d{3}){2,})\s*(?:vnđ|vnd|đồng|đ\b)?/i);
  if (full) {
    const n = parseInt(full[1].replace(/[.,]/g, ''), 10);
    if (Number.isFinite(n) && n >= 500_000) return n;
  }

  return null;
}

/**
 * Extracts Financial & Timeline Snapshot deterministically from Vietnamese contract text.
 */
export function extractFinancialSnapshot(rawText: string): FinancialSnapshot {
  const normalized = rawText.replace(/\u00a0/g, ' ');

  // 1. Total contract value
  let estimatedTotalValueVnd = 0;
  const totalCtx = normalized.match(
    /(?:tổng\s*giá\s*trị(?:\s*hợp\s*đồng)?|giá\s*bán|giá\s*chuyển\s*nhượng|trọn\s*gói|số\s*tiền\s*vay)[^.\n]{0,60}/i
  );
  if (totalCtx) {
    estimatedTotalValueVnd = parseMoneyMention(totalCtx[0]) || 0;
  }

  // Monthly rent × duration fallback for lease contracts
  if (estimatedTotalValueVnd === 0) {
    const monthlyCtx = normalized.match(/giá\s*thuê[^.\n]{0,50}/i);
    const monthsMatch = normalized.match(/(?:thời\s*hạn(?:\s*thuê)?|trong\s*vòng)\s*[:.]?\s*(\d{1,3})\s*(tháng|năm)/i);
    const monthly = monthlyCtx ? parseMoneyMention(monthlyCtx[0]) : null;
    if (monthly && monthsMatch) {
      const qty = parseInt(monthsMatch[1], 10);
      const totalMonths = monthsMatch[2].toLowerCase().includes('năm') ? qty * 12 : qty;
      estimatedTotalValueVnd = monthly * totalMonths;
    } else if (monthly) {
      estimatedTotalValueVnd = monthly * 12;
    }
  }

  // 2. Deposit amount & ratio
  let depositVnd = 0;
  const depositCtx = normalized.match(/(?:đặt\s*cọc|tiền\s*cọc)[^.\n]{0,70}/i);
  if (depositCtx) {
    depositVnd = parseMoneyMention(depositCtx[0]) || 0;
  }

  let depositRatioPercent: number | undefined;
  const explicitDepositPct = normalized.match(/(?:đặt\s*cọc|tiền\s*cọc)[^.\n]{0,40}?(\d+(?:[.,]\d+)?)\s*%/i);
  if (explicitDepositPct) {
    depositRatioPercent = parseFloat(explicitDepositPct[1].replace(',', '.'));
  } else if (estimatedTotalValueVnd > 0 && depositVnd > 0) {
    depositRatioPercent = Math.round((depositVnd / estimatedTotalValueVnd) * 1000) / 10;
  }

  if (estimatedTotalValueVnd === 0 && depositVnd > 0) {
    estimatedTotalValueVnd = depositVnd;
  }

  // 3. Penalty percentage (either direct % or daily % × 30 days)
  let maxPenaltyPercent: number | undefined;
  const directPenalty = normalized.match(
    /(?:phạt\s*(?:vi\s*phạm|hợp\s*đồng|chậm\s*(?:tiến\s*độ|thanh\s*toán))[^.\n]{0,40}?)(\d+(?:[.,]\d+)?)\s*%(?!\s*\/\s*ngày)/i
  );
  if (directPenalty) {
    maxPenaltyPercent = parseFloat(directPenalty[1].replace(',', '.'));
  }
  const dailyPenalty = normalized.match(
    /(?:phạt[^.\n]{0,35}?)(\d+(?:[.,]\d+)?)\s*%\s*\/\s*ngày/i
  );
  if (dailyPenalty) {
    const daily = parseFloat(dailyPenalty[1].replace(',', '.'));
    const hasCap = normalized.match(/tối\s*đa\s*(?:không\s*(?:vượt\s*)?quá\s*)?(\d+(?:[.,]\d+)?)\s*%/i);
    if (hasCap) {
      maxPenaltyPercent = parseFloat(hasCap[1].replace(',', '.'));
    } else if (Number.isFinite(daily)) {
      // Uncapped daily penalty projected over 30 days
      maxPenaltyPercent = Math.round(daily * 30 * 10) / 10;
    }
  }

  // 4. Annual interest rate (% / năm or % / tháng × 12)
  let annualInterestRatePercent: number | undefined;
  const yearRate = normalized.match(
    /(?:lãi\s*suất|lãi\s*chậm\s*trả|lãi\s*vay)[^.\n]{0,35}?(\d+(?:[.,]\d+)?)\s*%\s*\/\s*năm/i
  );
  const monthRate = normalized.match(
    /(?:lãi\s*suất|lãi\s*chậm\s*trả|lãi\s*vay|phí\s*quản\s*lý)[^.\n]{0,35}?(\d+(?:[.,]\d+)?)\s*%\s*\/\s*tháng/i
  );
  if (yearRate) {
    annualInterestRatePercent = parseFloat(yearRate[1].replace(',', '.'));
  } else if (monthRate) {
    annualInterestRatePercent = Math.round(parseFloat(monthRate[1].replace(',', '.')) * 12 * 10) / 10;
  }

  // 5. Notice period days
  let noticePeriodDays: number | undefined;
  const noticeMatch = normalized.match(/(?:báo\s*trước|thông\s*báo\s*trước)[^0-9\n]{0,20}(\d{1,3})\s*ngày/i);
  if (noticeMatch) {
    noticePeriodDays = parseInt(noticeMatch[1], 10);
  }

  // 6. Probation days
  let probationDays: number | undefined;
  const probMatch = normalized.match(/thử\s*việc[^0-9\n]{0,25}(\d{1,3})\s*(ngày|tháng)/i);
  if (probMatch) {
    const q = parseInt(probMatch[1], 10);
    probationDays = probMatch[2].toLowerCase().includes('tháng') ? q * 30 : q;
  }

  // 7. Deposit refund days
  let depositRefundDays: number | undefined;
  const refundMatch = normalized.match(
    /(?:giữ\s*(?:lại\s*)?(?:toàn\s*bộ\s*)?(?:tiền\s*)?cọc|hoàn\s*(?:trả\s*)?(?:tiền\s*)?cọc)[^0-9\n]{0,35}(\d{1,3})\s*ngày/i
  );
  if (refundMatch) {
    depositRefundDays = parseInt(refundMatch[1], 10);
  }

  return {
    estimatedTotalValueVnd,
    depositVnd,
    depositRatioPercent,
    maxPenaltyPercent,
    annualInterestRatePercent,
    noticePeriodDays,
    probationDays,
    depositRefundDays,
  };
}

/**
 * Runs Deterministic Legal Math Cap validations against current Vietnamese statutes (2024–2026).
 */
export function runLegalMathChecks(
  snapshot: FinancialSnapshot,
  contractType: ContractType,
  rawText: string
): LegalMathAlert[] {
  const alerts: LegalMathAlert[] = [];
  const pack = CONTRACT_LAW_PACKS[contractType];

  // 1. Future real estate deposit > 5% (K5 Đ23 Luật KDBĐS 2023)
  if (
    contractType === 'future_real_estate' &&
    snapshot.depositRatioPercent !== undefined &&
    snapshot.depositRatioPercent > 5
  ) {
    alerts.push({
      id: 'math-bds-5pct',
      severity: 'danger',
      title: `Tiền cọc ${snapshot.depositRatioPercent}% vượt trần luật định 5%`,
      lawBadge: 'Khoản 5 Điều 23 Luật KDBĐS 2023',
      detail:
        'Chủ đầu tư chỉ được thu tiền đặt cọc tối đa 5% giá bán nhà ở hình thành trong tương lai và chỉ sau khi dự án đã đủ điều kiện mở bán.',
    });
  }

  // 2. Commercial penalty cap > 8% (Đ301 Luật Thương mại 2005)
  if (
    pack?.isCommercialCap8 &&
    snapshot.maxPenaltyPercent !== undefined &&
    snapshot.maxPenaltyPercent > 8
  ) {
    alerts.push({
      id: 'math-comm-8pct',
      severity: 'danger',
      title: `Mức phạt ước tính ${snapshot.maxPenaltyPercent}% vượt trần 8% thương mại`,
      lawBadge: 'Điều 301 Luật Thương mại 2005',
      detail:
        'Phạt vi phạm hợp đồng thương mại không được vượt quá 8% giá trị phần nghĩa vụ bị vi phạm. Phần vượt quá trần luật định sẽ không có hiệu lực khi tranh chấp.',
    });
  }

  // 3. Construction penalty cap > 12% (Đ146 Luật Xây dựng)
  if (
    pack?.isConstructionCap12 &&
    snapshot.maxPenaltyPercent !== undefined &&
    snapshot.maxPenaltyPercent > 12
  ) {
    alerts.push({
      id: 'math-const-12pct',
      severity: 'warning',
      title: `Mức phạt ${snapshot.maxPenaltyPercent}% vượt ngưỡng 12% xây dựng`,
      lawBadge: 'Điều 146 Luật Xây dựng',
      detail:
        'Công trình vốn nhà nước bị giới hạn trần phạt 12%; với công trình tư nhân cần đối chiếu thêm trần 8% nếu là quan hệ thương mại B2B.',
    });
  }

  // 4. Interest rate > 20%/year (Đ468 BLDS 2015 & Đ201 BLHS)
  if (
    snapshot.annualInterestRatePercent !== undefined &&
    snapshot.annualInterestRatePercent > 20
  ) {
    const isCriminal = snapshot.annualInterestRatePercent >= 100;
    alerts.push({
      id: 'math-interest-20pct',
      severity: 'danger',
      title: isCriminal
        ? `Lãi suất ~${snapshot.annualInterestRatePercent}%/năm — Dấu hiệu cho vay lãi nặng hình sự`
        : `Lãi suất ~${snapshot.annualInterestRatePercent}%/năm vượt trần 20%/năm`,
      lawBadge: isCriminal ? 'Điều 468 BLDS & Điều 201 BLHS' : 'Điều 468 BLDS 2015',
      detail: isCriminal
        ? 'Lãi suất vượt quá 100%/năm (gấp 5 lần mức trần 20% BLDS) có dấu hiệu Tội cho vay lãi nặng trong giao dịch dân sự.'
        : 'Phần lãi suất vượt quá 20%/năm không có hiệu lực pháp lý theo Điều 468 BLDS 2015.',
    });
  }

  // 5. Labor probation > 60 days for non-executive roles (Đ25 BLLĐ 2019)
  if (
    contractType === 'labor_contract' &&
    snapshot.probationDays !== undefined &&
    snapshot.probationDays > 60 &&
    !/giám\s*đốc|quản\s*lý\s*doanh\s*nghiệp|c-level|head\s*of/i.test(rawText)
  ) {
    alerts.push({
      id: 'math-probation-60d',
      severity: 'danger',
      title: `Thời gian thử việc ${snapshot.probationDays} ngày vượt trần 60 ngày`,
      lawBadge: 'Điều 25 Bộ luật Lao động 2019',
      detail:
        'Chức danh yêu cầu trình độ Cao đẳng/Đại học trở lên chỉ được thử việc tối đa 60 ngày và chỉ thử việc 01 lần cho một công việc.',
    });
  }

  // 6. Lease notice period < 30 days (K4 Đ172 Luật Nhà ở 2023)
  if (
    (contractType === 'residential_lease' || contractType === 'commercial_lease') &&
    snapshot.noticePeriodDays !== undefined &&
    snapshot.noticePeriodDays > 0 &&
    snapshot.noticePeriodDays < 30
  ) {
    alerts.push({
      id: 'math-notice-30d',
      severity: 'danger',
      title: `Báo trước ${snapshot.noticePeriodDays} ngày ngắn hơn chuẩn 30 ngày`,
      lawBadge: 'Khoản 4 Điều 172 Luật Nhà ở 2023',
      detail:
        'Đơn phương chấm dứt hợp đồng thuê nhà ở phải báo trước tối thiểu 30 ngày bằng văn bản (nên yêu cầu 60–90 ngày với mặt bằng kinh doanh có đầu tư decor).',
    });
  }

  // 7. Deposit refund held > 15 days
  if (snapshot.depositRefundDays !== undefined && snapshot.depositRefundDays > 15) {
    alerts.push({
      id: 'math-refund-days',
      severity: 'warning',
      title: `Giam tiền cọc ${snapshot.depositRefundDays} ngày sau khi trả nhà`,
      lawBadge: 'Điều 328 & 482 BLDS 2015',
      detail:
        'Nghĩa vụ hoàn cọc phát sinh ngay khi bàn giao chìa khóa; chỉ nên giữ lại 2–5 triệu chờ hóa đơn điện nước kỳ cuối trong 5–7 ngày.',
    });
  }

  return alerts;
}

/**
 * Checks signing authority, marital co-ownership, power of attorney, and mandatory notarization.
 */
export function runAuthorityAndFormalityChecks(
  rawText: string,
  contractType: ContractType
): AuthorityWarning[] {
  const warnings: AuthorityWarning[] = [];

  // 1. Mandatory Notarization for Land Use Rights Transfer (K3 Đ27 Luật Đất đai 2024)
  if (
    contractType === 'real_estate_transfer' &&
    !/công\s*chứng|chứng\s*thực/i.test(rawText)
  ) {
    warnings.push({
      id: 'auth-notarization',
      severity: 'danger',
      title: 'Bắt buộc Công chứng / Chứng thực hợp đồng chuyển nhượng QSDĐ',
      lawBadge: 'Khoản 3 Điều 27 Luật Đất đai 2024',
      detail:
        'Hợp đồng chuyển nhượng nhà đất giữa cá nhân viết tay không công chứng sẽ bị vô hiệu về hình thức (trừ trường hợp bên bán là tổ chức kinh doanh BĐS).',
    });
  }

  // 2. Spouse co-ownership check on high-value real estate or mortgage
  if (
    (contractType === 'real_estate_transfer' || contractType === 'loan_mortgage') &&
    !/(vợ\s*(và\s*)?chồng|đồng\s*sở\s*hữu|xác\s*nhận\s*tình\s*trạng\s*hôn\s*nhân|tài\s*sản\s*riêng)/i.test(
      rawText
    )
  ) {
    warnings.push({
      id: 'auth-spouse',
      severity: 'warning',
      title: 'Kiểm tra chữ ký cả Vợ & Chồng hoặc Giấy xác nhận độc thân',
      lawBadge: 'Điều 33 & 35 Luật HNGĐ 2014',
      detail:
        'Nếu BĐS hoặc tài sản bảo đảm là tài sản chung trong thời kỳ hôn nhân mà chỉ 1 người ký bán/nhận cọc, giao dịch có nguy cơ bị tuyên vô hiệu.',
    });
  }

  // 3. Deputy Director / Manager signing without Power of Attorney
  if (
    /(phó\s*giám\s*đốc|trưởng\s*phòng|quản\s*lý\s*(cửa\s*hàng|chi\s*nhánh)|đại\s*diện\s*kinh\s*doanh)/i.test(
      rawText
    ) &&
    !/giấy\s*ủy\s*quyền|văn\s*bản\s*ủy\s*quyền/i.test(rawText)
  ) {
    warnings.push({
      id: 'auth-poa',
      severity: 'danger',
      title: 'Người ký không phải Đại diện pháp luật — Cần đính kèm Giấy ủy quyền',
      lawBadge: 'Điều 142 BLDS 2015 & Luật DN 2020',
      detail:
        'Phó Giám đốc, Trưởng phòng hoặc Quản lý ký hợp đồng mà không kèm Giấy ủy quyền hợp lệ của Người đại diện theo pháp luật có thể khiến hợp đồng không ràng buộc công ty.',
    });
  }

  // 4. Electronic contract / Zalo agreement validity reminder
  if (
    contractType === 'saas_dpa' &&
    !/(chữ\s*ký\s*số|chữ\s*ký\s*điện\s*tử|email\s*chính\s*thức)/i.test(rawText)
  ) {
    warnings.push({
      id: 'auth-esign',
      severity: 'warning',
      title: 'Nên ghi rõ hình thức giao kết điện tử & Email thông báo chính thức',
      lawBadge: 'Điều 22–25 & 34–42 Luật GDĐT 2023',
      detail:
        'Xác định rõ địa chỉ email/tài khoản có giá trị thông báo pháp lý giúp tránh tranh cãi khi hủy gia hạn tự động hoặc báo sự cố.',
    });
  }

  return warnings;
}

/**
 * Detects classic cross-clause contradictions across extracted clauses.
 */
export function detectCrossClauseContradictions(
  clauses: ContractClause[]
): ContradictionAlert[] {
  const contradictions: ContradictionAlert[] = [];
  if (clauses.length < 2) return contradictions;

  // Contradiction 1: Fixed price clause vs. unilateral price adjustment clause
  const fixedPrice = clauses.find((c) =>
    /(giá\s*(thuê|trọn\s*gói)\s*(cố\s*định|không\s*đổi)|trọn\s*gói\s*không\s*phát\s*sinh)/i.test(
      c.originalText
    )
  );
  const variablePrice = clauses.find(
    (c) =>
      c.id !== fixedPrice?.id &&
      /(toàn\s*quyền\s*điều\s*chỉnh\s*giá|tăng\s*giá\s*theo\s*thị\s*trường|điều\s*chỉnh\s*theo\s*(cpi|tỷ\s*giá))/i.test(
        c.originalText
      )
  );
  if (fixedPrice && variablePrice) {
    contradictions.push({
      id: 'contra-price',
      clauseCodeA: fixedPrice.code,
      clauseCodeB: variablePrice.code,
      explanation: `${fixedPrice.code} cam kết giá cố định/trọn gói nhưng ${variablePrice.code} lại mở quyền điều chỉnh tăng giá đơn phương.`,
    });
  }

  // Contradiction 2: Refundable deposit vs. forfeit deposit for any reason
  const refundClause = clauses.find((c) =>
    /hoàn\s*trả\s*(100%|toàn\s*bộ)\s*(tiền\s*)?cọc/i.test(c.originalText)
  );
  const forfeitClause = clauses.find(
    (c) =>
      c.id !== refundClause?.id &&
      /mất\s*(100%|toàn\s*bộ)?\s*(tiền\s*)?cọc.*bất\s*kỳ\s*lý\s*do/i.test(c.originalText)
  );
  if (refundClause && forfeitClause) {
    contradictions.push({
      id: 'contra-deposit',
      clauseCodeA: refundClause.code,
      clauseCodeB: forfeitClause.code,
      explanation: `${refundClause.code} ghi hoàn cọc nhưng ${forfeitClause.code} lại áp dụng mất 100% cọc "vì bất kỳ lý do nào" — dễ bị đối tác vịn vào điều khoản bất lợi hơn.`,
    });
  }

  return contradictions;
}

/**
 * Hierarchical Clause Tree splitter supporting Vietnamese legal numbering:
 * `Chương I`, `Điều 1`, `Điều 2.1`, `Khoản 1`, `Phụ lục 01`.
 */
export function parseHierarchicalClauses(
  rawText: string
): Array<{ code: string; title: string; parentArticle?: string; text: string }> {
  const cleaned = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (!cleaned) return [];

  const splitRegex =
    /(?=(?:^|\n)\s*(?:Điều\s+\d+(?:\.\d+)?|ĐIỀU\s+[IVX\d]+|Khoản\s+\d+(?:\.\d+)?|Phụ\s+lục\s+\d+|\d+\.\d+\.?\s))/g;

  const rawBlocks = cleaned
    .split(splitRegex)
    .map((p) => p.trim())
    .filter((p) => p.length > 14);

  const blocks =
    rawBlocks.length >= 2
      ? rawBlocks
      : cleaned
          .split(/\n+/)
          .map((l) => l.trim())
          .filter((l) => l.length > 14);

  const usable = (blocks.length > 0 ? blocks : [cleaned]).slice(0, 14);

  let currentParentArticle: string | undefined;

  return usable.map((block, idx) => {
    const articleMatch = block.match(
      /^(Điều\s+\d+(?:\.\d+)?|ĐIỀU\s+[IVX\d]+|Khoản\s+\d+(?:\.\d+)?|Phụ\s+lục\s+\d+|\d+\.\d+)\s*[:.\-–]?\s*([^\n]{0,70})?/i
    );

    if (articleMatch) {
      const code = articleMatch[1].trim();
      const firstSentence = (articleMatch[2] || '').split(/[.!?]/)[0].trim();
      const title =
        firstSentence.length >= 4 && firstSentence.length <= 58
          ? firstSentence
          : `Nội dung ${code}`;

      if (/^Điều\s+\d+$/i.test(code) || /^ĐIỀU\s+[IVX]+$/i.test(code)) {
        currentParentArticle = `${code}: ${title}`;
      }

      return {
        code,
        title,
        parentArticle: /^\d+\.\d+/.test(code) || /^Khoản/i.test(code) ? currentParentArticle : undefined,
        text: block,
      };
    }

    return {
      code: `Điều ${idx + 1}`,
      title: `Điều khoản #${idx + 1}`,
      parentArticle: currentParentArticle,
      text: block,
    };
  });
}

/**
 * Computes real-world Vietnamese Market Benchmarks comparing concrete contract figures
 * against prevailing market norms and statutory caps.
 */
export function computeMarketBenchmarks(
  snapshot: FinancialSnapshot,
  contractType: ContractType,
  rawText: string
): MarketBenchmarkItem[] {
  const items: MarketBenchmarkItem[] = [];
  const normalized = rawText.replace(/\u00a0/g, ' ');

  // 1. Đặt cọc (Deposit ratio / months)
  const depositMonthsMatch = normalized.match(
    /(?:đặt\s*cọc|tiền\s*cọc)[^.\n]{0,70}?(?:tương\s*đương\s*)?0?(\d{1,2})\s*tháng\s*(?:tiền\s*)?thuê/i
  );
  const depositMonths = depositMonthsMatch ? parseInt(depositMonthsMatch[1], 10) : undefined;

  if (contractType === 'future_real_estate' && snapshot.depositRatioPercent !== undefined) {
    const pct = snapshot.depositRatioPercent;
    items.push({
      id: 'bm-deposit',
      metric: 'Tiền đặt cọc mua nhà dự án',
      contractValue: `${pct}% giá trị`,
      marketNorm: '≤ 5% (Trần Luật KDBĐS 2023)',
      status: pct > 5 ? 'unfavorable' : 'market_standard',
      verdict:
        pct > 5
          ? `Vượt trần luật định 5% (${pct}%), nên yêu cầu giảm về tối đa 5% trước khi ký.`
          : 'Đúng chuẩn trần 5% theo Khoản 5 Điều 23 Luật KDBĐS 2023.',
    });
  } else if (
    (contractType === 'residential_lease' || contractType === 'commercial_lease') &&
    (depositMonths !== undefined || snapshot.depositRatioPercent !== undefined)
  ) {
    if (depositMonths !== undefined) {
      const status =
        depositMonths > 3 ? 'unfavorable' : depositMonths === 3 ? 'above_market' : 'market_standard';
      items.push({
        id: 'bm-deposit',
        metric: 'Tiền đặt cọc thuê nhà / mặt bằng',
        contractValue: `${depositMonths} tháng tiền thuê`,
        marketNorm: '1 – 2 tháng tiền thuê',
        status,
        verdict:
          status === 'unfavorable'
            ? 'Mức cọc quá cao so với mặt bằng thị trường VN, chôn nhiều vốn lưu động.'
            : status === 'above_market'
            ? 'Cao hơn thông lệ phổ biến (1–2 tháng), có thể thương lượng giảm xuống 2 tháng.'
            : 'Nằm trong mức chuẩn thị trường thuê nhà/mặt bằng tại Việt Nam.',
      });
    } else if (snapshot.depositRatioPercent !== undefined) {
      const pct = snapshot.depositRatioPercent;
      const status = pct > 25 ? 'unfavorable' : pct > 17 ? 'above_market' : 'market_standard';
      items.push({
        id: 'bm-deposit',
        metric: 'Tỷ lệ đặt cọc thuê',
        contractValue: `${pct}% giá trị HĐ`,
        marketNorm: '8% – 17% (tương đương 1–2 tháng/năm)',
        status,
        verdict:
          status === 'unfavorable'
            ? 'Tỷ lệ đặt cọc vượt 25% — bất lợi, nên đàm phán đưa về mức 1–2 tháng tiền thuê.'
            : status === 'above_market'
            ? 'Hơi cao hơn thông lệ thị trường thuê phổ biến tại VN.'
            : 'Tỷ lệ đặt cọc hợp lý theo thông lệ thị trường.',
      });
    }
  } else if (snapshot.depositRatioPercent !== undefined) {
    const pct = snapshot.depositRatioPercent;
    const status = pct > 25 ? 'unfavorable' : pct > 15 ? 'above_market' : 'market_standard';
    items.push({
      id: 'bm-deposit',
      metric: 'Tỷ lệ tiền đặt cọc',
      contractValue: `${pct}% giá trị HĐ`,
      marketNorm: '5% – 15% giá trị giao dịch',
      status,
      verdict:
        status === 'unfavorable'
          ? 'Tỷ lệ cọc trên 25% tạo rủi ro đọng vốn lớn nếu đối tác chậm thực hiện nghĩa vụ.'
          : status === 'above_market'
          ? 'Cao hơn mức cọc phổ biến (5–15%), cần gắn chặt điều kiện hoàn cọc rõ ràng.'
          : 'Tỷ lệ cọc phù hợp mặt bằng giao dịch phổ biến tại Việt Nam.',
    });
  }

  // 2. Mức phạt vi phạm (Penalty cap)
  if (snapshot.maxPenaltyPercent !== undefined) {
    const pct = snapshot.maxPenaltyPercent;
    const status = pct > 8 ? 'unfavorable' : pct > 5 ? 'above_market' : 'market_standard';
    items.push({
      id: 'bm-penalty',
      metric: 'Mức phạt vi phạm hợp đồng',
      contractValue: `~${pct}%`,
      marketNorm: '2% – 5% (Trần TM 8%)',
      status,
      verdict:
        status === 'unfavorable'
          ? 'Vượt trần phạt 8% của Luật Thương mại 2005 — cần chốt trần rõ ≤ 8%.'
          : status === 'above_market'
          ? 'Trong khung luật nhưng cao hơn thông lệ B2B VN (2–5%), nên thương lượng giảm nhẹ.'
          : 'Mức phạt hợp lý, đúng mặt bằng giao dịch B2B/dịch vụ tại Việt Nam.',
    });
  }

  // 3. Lãi suất / Lãi chậm trả (Interest rate)
  if (snapshot.annualInterestRatePercent !== undefined) {
    const rate = snapshot.annualInterestRatePercent;
    const status = rate > 20 ? 'unfavorable' : rate > 12 ? 'above_market' : 'market_standard';
    items.push({
      id: 'bm-interest',
      metric: 'Lãi suất / Lãi chậm thanh toán',
      contractValue: `~${rate}%/năm`,
      marketNorm: '≤ 12%/năm (Trần BLDS 20%/năm)',
      status,
      verdict:
        status === 'unfavorable'
          ? 'Vượt trần 20%/năm theo Điều 468 BLDS 2015 — phần vượt quá không có hiệu lực pháp lý.'
          : status === 'above_market'
          ? 'Cao hơn mặt bằng lãi chậm trả phổ biến (~9–12%/năm) dù chưa vượt trần BLDS.'
          : 'Phù hợp mặt bằng lãi suất ngân hàng & thông lệ giao dịch VN.',
    });
  }

  // 4. Thời gian báo trước chấm dứt (Notice period)
  if (snapshot.noticePeriodDays !== undefined && snapshot.noticePeriodDays > 0) {
    const days = snapshot.noticePeriodDays;
    const isCommercial = contractType === 'commercial_lease';
    const status =
      days < 30 ? 'unfavorable' : isCommercial && days < 60 ? 'above_market' : 'market_standard';
    items.push({
      id: 'bm-notice',
      metric: 'Thời gian báo trước chấm dứt',
      contractValue: `${days} ngày`,
      marketNorm: isCommercial ? '≥ 60 ngày (Mặt bằng KD)' : '≥ 30 ngày (Luật Nhà ở 2023)',
      status,
      verdict:
        status === 'unfavorable'
          ? 'Ngắn hơn mốc tối thiểu 30 ngày, dễ bị đẩy vào thế bị động tìm chỗ/nhân sự thay thế.'
          : status === 'above_market'
          ? 'Đạt mốc luật tối thiểu 30 ngày nhưng mặt bằng kinh doanh có đầu tư decor nên chốt ≥ 60 ngày.'
          : 'Đạt chuẩn thông lệ & quy định báo trước của pháp luật Việt Nam.',
    });
  }

  // 5. Thời gian hoàn trả cọc (Deposit refund days)
  if (snapshot.depositRefundDays !== undefined && snapshot.depositRefundDays > 0) {
    const days = snapshot.depositRefundDays;
    const status = days > 15 ? 'unfavorable' : days > 7 ? 'above_market' : 'market_standard';
    items.push({
      id: 'bm-refund-days',
      metric: 'Thời gian hoàn trả tiền cọc',
      contractValue: `${days} ngày`,
      marketNorm: '5 – 7 ngày làm việc',
      status,
      verdict:
        status === 'unfavorable'
          ? `Giam cọc ${days} ngày quá lâu so với mặt bằng 5–7 ngày, rủi ro khó đòi lại sau khi bàn giao.`
          : status === 'above_market'
          ? 'Hơi chậm hơn thông lệ (5–7 ngày làm việc), nên đề xuất hoàn 85–90% ngay khi bàn giao.'
          : 'Nhanh gọn, đúng chuẩn thị trường thiện chí tại Việt Nam.',
    });
  }

  // 6. Thời gian thử việc (Probation days for labor contracts)
  if (contractType === 'labor_contract' && snapshot.probationDays !== undefined) {
    const days = snapshot.probationDays;
    const status = days > 60 ? 'unfavorable' : 'market_standard';
    items.push({
      id: 'bm-probation',
      metric: 'Thời gian thử việc',
      contractValue: `${days} ngày`,
      marketNorm: '30 – 60 ngày (Điều 25 BLLĐ 2019)',
      status,
      verdict:
        status === 'unfavorable'
          ? 'Vượt trần 60 ngày của BLLĐ 2019 đối với vị trí chuyên môn trình độ CĐ/ĐH.'
          : 'Đúng chuẩn khung thử việc theo Điều 25 Bộ luật Lao động 2019.',
    });
  }

  return items;
}

/**
 * Post-processes ANY analyzed contract (Gemini OR Heuristic) with deterministic
 * math checks, missing-clause detection, authority checks, market benchmarks, and cross-clause audits.
 */
export function buildLegalAuditExtras(
  rawText: string,
  contract: ContractDocument
): LegalAuditExtras {
  const combinedText = [
    rawText,
    contract.preamble,
    contract.parties.sideA,
    contract.parties.sideB,
    ...contract.clauses.map((c) => `${c.code} ${c.title} ${c.originalText}`),
  ]
    .filter(Boolean)
    .join('\n');

  const financialSnapshot = extractFinancialSnapshot(combinedText);
  const mathAlerts = runLegalMathChecks(financialSnapshot, contract.contractType, combinedText);
  const missingClauses = buildMissingClausesForText(combinedText, contract.contractType);
  const authorityWarnings = runAuthorityAndFormalityChecks(combinedText, contract.contractType);
  const contradictions = detectCrossClauseContradictions(contract.clauses);
  const marketBenchmarks = computeMarketBenchmarks(
    financialSnapshot,
    contract.contractType,
    combinedText
  );

  return {
    financialSnapshot,
    mathAlerts,
    missingClauses,
    authorityWarnings,
    contradictions,
    marketBenchmarks,
  };
}
