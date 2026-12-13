export type VendorCategory =
  | "cloud"
  | "database"
  | "ai"
  | "analytics"
  | "payment"
  | "messaging"
  | "crm"
  | "logistics";

export interface VendorLegalRecord {
  id: string;
  name: string;
  shortName: string;
  category: VendorCategory;
  legalEntity: string;
  entityAddress: string;
  country: string;
  countryCode: string;
  dataCenterRegion: string;
  isCrossBorder: boolean;
  receivingCountryLaw: string;
  transferMechanism: string;
  certifications: string[];
  safeguards: string;
  defaultDataFlow: string;
  riskLevel: "low" | "medium" | "high";
  a05Note: string;
  dpaUrl?: string;
  isCustom?: boolean;
}

export type DataClassification = "basic" | "sensitive";

export interface DataCategoryItem {
  id: string;
  label: string;
  shortLabel: string;
  examples: string;
  classification: DataClassification;
  legalBasisRef: string;
  description: string;
}

export type DpoQualificationMode =
  | "internal_qualified"
  | "sme_exempt"
  | "outsourced_vdpo"
  | "unassigned";

export interface DpoProfile {
  mode: DpoQualificationMode;
  fullName: string;
  title: string;
  email: string;
  phone: string;
  hasCollegeDegreeOrHigher: boolean;
  yearsOfExperience: number;
  isSmeOrStartup: boolean;
  processesLargeScaleSensitive: boolean;
  decisionNumber: string;
}

export interface CompanyInfo {
  companyName: string;
  taxCode: string;
  businessAddress: string;
  legalRepName: string;
  legalRepTitle: string;
  contactEmail: string;
  contactPhone: string;
  industry: string;
  processingPurpose: string;
  processingStartDate: string; // YYYY-MM-DD
  estimatedDataSubjects: number;
  retentionPeriod: string;
  processingRole: "controller" | "controller_processor" | "processor";
}

export interface DossierState {
  presetId: string;
  company: CompanyInfo;
  selectedDataCategoryIds: string[];
  selectedVendorIds: string[];
  customVendors?: VendorLegalRecord[];
  dpo: DpoProfile;
  securityMeasures: string[];
}

export interface RiskAuditItem {
  id: string;
  title: string;
  detail: string;
  severity: "high" | "medium" | "ok";
  legalRef: string;
  recommendedMeasure?: string;
}

export interface MissingFieldItem {
  id: string;
  section: "company" | "data" | "vendors" | "dpo";
  label: string;
  severity: "critical" | "warning";
  a05Ref: string;
}

export interface ComplianceEvaluation {
  score: number; // 0-100
  daysElapsed: number;
  daysRemaining: number;
  isOverdue: boolean;
  deadlineDateFormatted: string;
  basicDataCount: number;
  sensitiveDataCount: number;
  hasSensitiveData: boolean;
  crossBorderVendors: VendorLegalRecord[];
  domesticVendors: VendorLegalRecord[];
  requiresTia: boolean;
  dpoStatus: "compliant" | "exempt" | "non_compliant";
  dpoStatusMessage: string;
  missingFields: MissingFieldItem[];
  riskLevel: "low" | "elevated" | "high";
  fineExposureNote: string;
}

export type ExpertFlagSeverity = "high" | "medium" | "ok";

export interface ExpertPreCheckFlag {
  id: string;
  title: string;
  detail: string;
  articleRef: string;
  severity: ExpertFlagSeverity;
}

export interface ExpertClauseItem {
  id: string;
  docCode: "MẪU 01" | "MẪU 02" | "MẪU 03" | "MẪU 04";
  title: string;
  status: "pending" | "approved" | "redline";
  comment: string;
}

export interface ExpertQueueItem {
  id: string;
  companyName: string;
  taxCode: string;
  industry: string;
  tier: "review_4990" | "vdpo_2500";
  submittedAt: string;
  slaSecondsRemaining: number;
  slaDeadlineMs?: number;
  completenessScore: number;
  crossBorderCount: number;
  hasSensitiveData: boolean;
  assignedExpert: string;
  status: "in_review" | "signed_off" | "needs_revision";
  flags: ExpertPreCheckFlag[];
  clauses: ExpertClauseItem[];
  isFromCurrentSession?: boolean;
}

export type PricingTierId = "self_serve" | "expert_review" | "vdpo_monthly";
