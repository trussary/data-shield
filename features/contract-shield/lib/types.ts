export type RiskLevel = 'danger' | 'warning' | 'safe';

export type Perspective = 'sideB' | 'sideA';

export type ZaloTone = 'soft' | 'professional' | 'firm';

export type ContractType =
  | 'commercial_lease'
  | 'residential_lease'
  | 'real_estate_transfer'
  | 'future_real_estate'
  | 'labor_contract'
  | 'nda_training'
  | 'freelance_service'
  | 'b2b_goods'
  | 'franchise_agency'
  | 'bcc_shareholder'
  | 'construction_interior'
  | 'loan_mortgage'
  | 'saas_dpa'
  | 'consumer_standard';

export type ContractTypeSelection = 'auto' | ContractType;

export type ContractIconType = 'coffee' | 'home' | 'code' | 'briefcase' | 'custom';

export interface ZaloScripts {
  soft: string;
  professional: string;
  firm: string;
}

export interface PerspectiveAnalysis {
  level: RiskLevel;
  riskVnd: number;
  shortTag: string;
  lawBadge: string;
  lawQuote: string;
  oneLineRisk: string;
  fairRewrite: string;
  zaloScripts: ZaloScripts;
}

export interface ContractClause {
  id: string;
  code: string;
  title: string;
  parentArticle?: string;
  originalText: string;
  insertedFromMissing?: boolean;
  perspectives: {
    sideB: PerspectiveAnalysis;
    sideA: PerspectiveAnalysis;
  };
}

export interface FinancialSnapshot {
  estimatedTotalValueVnd: number;
  depositVnd: number;
  depositRatioPercent?: number;
  maxPenaltyPercent?: number;
  annualInterestRatePercent?: number;
  noticePeriodDays?: number;
  probationDays?: number;
  depositRefundDays?: number;
}

export interface LegalMathAlert {
  id: string;
  severity: 'danger' | 'warning';
  title: string;
  lawBadge: string;
  detail: string;
}

export interface MissingClauseAlert {
  id: string;
  title: string;
  severity: 'danger' | 'warning';
  lawBadge: string;
  whyItMatters: string;
  suggestedCode: string;
  suggestedClauseText: string;
  zaloRequest: string;
}

export interface AuthorityWarning {
  id: string;
  severity: 'danger' | 'warning';
  title: string;
  lawBadge: string;
  detail: string;
}

export interface ContradictionAlert {
  id: string;
  clauseCodeA: string;
  clauseCodeB: string;
  explanation: string;
}

export interface MarketBenchmarkItem {
  id: string;
  metric: string;
  contractValue: string;
  marketNorm: string;
  status: 'market_standard' | 'above_market' | 'unfavorable';
  verdict: string;
}

export interface LegalAuditExtras {
  financialSnapshot: FinancialSnapshot;
  mathAlerts: LegalMathAlert[];
  missingClauses: MissingClauseAlert[];
  authorityWarnings: AuthorityWarning[];
  contradictions: ContradictionAlert[];
  marketBenchmarks?: MarketBenchmarkItem[];
}

export interface ContractDocument {
  id: string;
  tabLabel: string;
  shortDesc: string;
  iconType: ContractIconType;
  source: 'sample' | 'custom';
  contractType: ContractType;
  docNumber: string;
  docTitle: string;
  parties: {
    sideA: string;
    sideB: string;
  };
  preamble: string;
  clauses: ContractClause[];
  auditExtras?: LegalAuditExtras;
  analyzedBy?: 'gemini' | 'heuristic' | 'sample';
  createdAt?: string;
  maskedMap?: Record<string, string>;
}

export interface ClauseViewItem extends ContractClause {
  p: PerspectiveAnalysis;
  isPatched: boolean;
  isCustomEdited: boolean;
  activeText: string;
  level: RiskLevel;
  riskVnd: number;
}

export interface ContractStats {
  red: number;
  yellow: number;
  green: number;
  totalRisk: number;
  originalTotalRisk: number;
  patched: number;
  score: number;
}

export type PaymentPlan = 'single' | 'pro10';

export interface OrderRecord {
  orderCode: string;
  plan: PaymentPlan;
  amountVnd: number;
  credits: number;
  status: 'pending' | 'paid' | 'expired';
  contractRef?: string;
  sepayTxId?: string;
  unlockToken?: string;
  paidAt?: string;
  createdAt: string;
}

export interface LawyerLeadRecord {
  id: string;
  fullName: string;
  zaloPhone: string;
  note: string;
  contractTitle: string;
  estimatedRiskVnd: number;
  status: 'new' | 'contacted' | 'closed';
  createdAt: string;
}

export interface ShareProposalItem {
  code: string;
  title: string;
  originalText: string;
  fairRewrite: string;
  lawBadge: string;
  reason: string;
  zaloNote: string;
}

export interface ShareSnapshot {
  slug: string;
  docTitle: string;
  docNumber: string;
  parties: {
    sideA: string;
    sideB: string;
  };
  perspective: Perspective;
  createdAt: string;
  proposals: ShareProposalItem[];
}

export interface HistoryEntry {
  id: string;
  docTitle: string;
  docNumber: string;
  contractType: ContractType;
  score: number;
  totalRiskVnd: number;
  isUnlocked: boolean;
  savedAt: string;
  contract: ContractDocument;
}

export type DiffClauseStatus =
  | 'fixed_properly'
  | 'sneaky_trap'
  | 'unfixed_trap'
  | 'modified_neutral'
  | 'unchanged';

export interface WordDiffToken {
  type: 'equal' | 'insert' | 'delete';
  value: string;
}

export interface ClauseDiffItem {
  id: string;
  code: string;
  v1Text: string;
  v2Text: string;
  status: DiffClauseStatus;
  summary: string;
  detectedTrapsV1: string[];
  detectedTrapsV2: string[];
  wordDiff: WordDiffToken[];
}

export interface DiffReport {
  items: ClauseDiffItem[];
  fixedCount: number;
  sneakyCount: number;
  unfixedCount: number;
  modifiedCount: number;
  unchangedCount: number;
}
