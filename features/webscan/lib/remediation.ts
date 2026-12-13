import type { ScanReport } from "@/features/webscan/types/scanner";
import { formatDateTimeVi, formatVndRange } from "@/features/webscan/lib/formatters";
import { PDPD_RULES_2026 } from "@/features/webscan/lib/pdpd-rules-2026";

export type OwnerRole =
  | "Frontend Dev"
  | "Backend / Infra"
  | "Pháp chế & DPO"
  | "Full-stack";

export type RemediationPhase =
  | "Nhanh (< 1 giờ)"
  | "Trung hạn (1-2 ngày)"
  | "Hồ sơ pháp lý";

export interface RemediationMeta {
  ownerRole: OwnerRole;
  effortLabel: string;
  estimatedMinutes: number;
  phase: RemediationPhase;
}

const REMEDIATION_BY_RULE: Record<string, RemediationMeta> = {
  "PDPD-01": {
    ownerRole: "Frontend Dev",
    effortLabel: "15 phút",
    estimatedMinutes: 15,
    phase: "Nhanh (< 1 giờ)",
  },
  "PDPD-02": {
    ownerRole: "Frontend Dev",
    effortLabel: "45 phút",
    estimatedMinutes: 45,
    phase: "Nhanh (< 1 giờ)",
  },
  "PDPD-03": {
    ownerRole: "Full-stack",
    effortLabel: "1 giờ",
    estimatedMinutes: 60,
    phase: "Nhanh (< 1 giờ)",
  },
  "PDPD-04": {
    ownerRole: "Full-stack",
    effortLabel: "2 giờ",
    estimatedMinutes: 120,
    phase: "Trung hạn (1-2 ngày)",
  },
  "PDPD-05": {
    ownerRole: "Backend / Infra",
    effortLabel: "1 ngày",
    estimatedMinutes: 480,
    phase: "Trung hạn (1-2 ngày)",
  },
  "PDPD-06": {
    ownerRole: "Backend / Infra",
    effortLabel: "4 giờ",
    estimatedMinutes: 240,
    phase: "Trung hạn (1-2 ngày)",
  },
  "PDPD-07": {
    ownerRole: "Full-stack",
    effortLabel: "30 phút",
    estimatedMinutes: 30,
    phase: "Nhanh (< 1 giờ)",
  },
  "PDPD-08": {
    ownerRole: "Pháp chế & DPO",
    effortLabel: "20 phút",
    estimatedMinutes: 20,
    phase: "Hồ sơ pháp lý",
  },
  "PDPD-09": {
    ownerRole: "Backend / Infra",
    effortLabel: "30 phút",
    estimatedMinutes: 30,
    phase: "Nhanh (< 1 giờ)",
  },
  "PDPD-10": {
    ownerRole: "Full-stack",
    effortLabel: "1 ngày",
    estimatedMinutes: 480,
    phase: "Trung hạn (1-2 ngày)",
  },
};

const DEFAULT_REMEDIATION_META: RemediationMeta = {
  ownerRole: "Full-stack",
  effortLabel: "45 phút",
  estimatedMinutes: 45,
  phase: "Nhanh (< 1 giờ)",
};

export function getRemediationMeta(ruleCode: string): RemediationMeta {
  return REMEDIATION_BY_RULE[ruleCode] ?? DEFAULT_REMEDIATION_META;
}

const RULE_DEDUCTION_BY_CODE: Record<string, number> = Object.values(
  PDPD_RULES_2026
).reduce<Record<string, number>>((acc, rule) => {
  acc[rule.ruleCode] = rule.scoreDeduction;
  return acc;
}, {});

export interface SimulatedOutcome {
  resolvedCount: number;
  totalCount: number;
  projectedScore: number;
  scoreGain: number;
  fineMinSaved: number;
  fineMaxSaved: number;
  remainingFineMin: number;
  remainingFineMax: number;
}

export function computeSimulatedOutcome(
  report: ScanReport,
  resolvedIds: string[]
): SimulatedOutcome {
  const resolvedSet = new Set(resolvedIds);
  const totalCount = report.violations.length;

  let resolvedCount = 0;
  let totalWeight = 0;
  let resolvedWeight = 0;
  let fineMinSaved = 0;
  let fineMaxSaved = 0;

  for (const v of report.violations) {
    const weight = RULE_DEDUCTION_BY_CODE[v.ruleCode] ?? 15;
    totalWeight += weight;
    if (resolvedSet.has(v.id)) {
      resolvedCount += 1;
      resolvedWeight += weight;
      fineMinSaved += v.fineMinVnd;
      fineMaxSaved += v.fineMaxVnd;
    }
  }

  const maxScoreCap = 98;
  const maxPossibleGain = Math.max(0, maxScoreCap - report.score);
  const scoreGain =
    resolvedCount === 0 || totalWeight === 0
      ? 0
      : resolvedCount === totalCount
      ? maxPossibleGain
      : Math.min(maxPossibleGain, Math.round((resolvedWeight / totalWeight) * maxPossibleGain));

  const projectedScore = Math.min(maxScoreCap, report.score + scoreGain);
  const remainingFineMin = Math.max(0, report.fineMinVnd - fineMinSaved);
  const remainingFineMax = Math.max(0, report.fineMaxVnd - fineMaxSaved);

  return {
    resolvedCount,
    totalCount,
    projectedScore,
    scoreGain,
    fineMinSaved,
    fineMaxSaved,
    remainingFineMin,
    remainingFineMax,
  };
}

export function buildDevHandoffMarkdown(
  report: ScanReport,
  resolvedIds: string[]
): string {
  const resolvedSet = new Set(resolvedIds);
  const remaining = report.violations.filter((v) => !resolvedSet.has(v.id));
  const sim = computeSimulatedOutcome(report, resolvedIds);

  const lines: string[] = [
    `# [WebScan 330] Kế hoạch Vá lỗi Tuân thủ BVDLCN — ${report.domain}`,
    "",
    `- **Tên miền:** \`${report.domain}\` (${report.industryLabel})`,
    `- **Thời điểm quét:** ${formatDateTimeVi(report.scannedAtIso)}`,
    `- **Điểm hiện tại / Dự kiến sau vá:** ${report.score}/100 → **${sim.projectedScore}/100**`,
    `- **Rủi ro phạt NĐ 330/2026 còn lại:** ${formatVndRange(sim.remainingFineMin, sim.remainingFineMax)}`,
    `- **Hạng mục cần xử lý:** ${remaining.length}/${report.violations.length} lỗi`,
    "",
  ];

  if (remaining.length === 0) {
    lines.push(
      "> Tất cả các lỗi trong báo cáo này đã được đánh dấu hoàn tất. Hãy tiến hành quét lại (Re-scan) trên WebScan 330 để xác nhận điểm tuân thủ thực tế."
    );
    return lines.join("\n");
  }

  lines.push("## Danh sách Task cho Kỹ thuật & Pháp chế", "");

  remaining.forEach((v, idx) => {
    const meta = getRemediationMeta(v.ruleCode);
    const sevLabel =
      v.severity === "critical"
        ? "NGHIÊM TRỌNG"
        : v.severity === "high"
        ? "CẢNH BÁO CAO"
        : "CẦN BỔ SUNG";

    lines.push(
      `### ${idx + 1}. [ ] [${v.ruleCode}] ${v.title}`,
      `- **Mức độ:** ${sevLabel} | **Phụ trách:** ${meta.ownerRole} | **Ước tính:** ${meta.effortLabel} (${meta.phase})`,
      `- **Căn cứ pháp lý:** ${v.legalClause} | **Chế tài:** ${v.penaltyClause}`,
      `- **Khung phạt ước tính:** ${formatVndRange(v.fineMinVnd, v.fineMaxVnd)}`,
      `- **Phát hiện (${v.evidenceType}):** ${v.evidenceSummary}`,
      "",
      "**Bằng chứng ghi nhận:**",
      "```",
      v.evidenceSnippet,
      "```",
      "",
      `**Câu sửa Form / Thông báo gợi ý:** ${v.formCopyFix}`,
      "",
      `**Mã nguồn vá lỗi (${v.devFixLanguage.toUpperCase()}):**`,
      `\`\`\`${v.devFixLanguage}`,
      v.devFixCode,
      "```",
      ""
    );
  });

  lines.push(
    "---",
    "_Khởi tạo từ WebScan 330 — Đối chiếu Luật 91/2025/QH15, NĐ 356/2025/NĐ-CP & NĐ 330/2026/NĐ-CP._"
  );

  return lines.join("\n");
}
