export type Severity = "critical" | "high" | "medium";

export type PresetId = "ecommerce" | "dental" | "edtech";

export type WorkspaceTab = "cockpit" | "fixkit" | "policy" | "pitch" | "report";

export type PaywallPlanId = "audit-fix" | "dpia-full";

export type ScanMode = "preset" | "live" | "heuristic-fallback";

export interface TrackerHop {
  id: string;
  vendor: string;
  endpoint: string;
  region: string;
  countryCode: string;
  category: "Quảng cáo" | "Phân tích" | "Hỗ trợ / CRM" | "AI / LLM" | "Lưu trữ Đám mây";
  firedBeforeOptIn: boolean;
  requiresTia: boolean;
  detectedScript: string;
}

export interface SecurityHeadersSummary {
  hsts: boolean;
  csp: boolean;
  xFrameOptions: boolean;
  referrerPolicy: boolean;
  secureCookies: boolean;
}

export interface PolicyAuditCheckpoint {
  id: string;
  label: string;
  passed: boolean;
}

export interface PolicyAuditResult {
  checkedUrl: string | null;
  reachable: boolean;
  score: number;
  checkpoints: PolicyAuditCheckpoint[];
}

export interface Violation {
  id: string;
  ruleCode: string;
  severity: Severity;
  title: string;
  shortTag: string;
  legalClause: string;
  penaltyClause: string;
  fineMinVnd: number;
  fineMaxVnd: number;
  evidenceType: "DOM" | "Network" | "HTTP Header" | "Form & Flow";
  evidenceSummary: string;
  evidenceSnippet: string;
  legalExplanation: string;
  devFixCode: string;
  devFixLanguage: "html" | "typescript" | "http";
  formCopyFix: string;
}

export type ScannedPageType =
  | "Trang chủ"
  | "Thanh toán"
  | "Đăng ký"
  | "Đặt lịch"
  | "Liên hệ"
  | "Chính sách";

export interface ScannedPageSummary {
  url: string;
  path: string;
  pageType: ScannedPageType;
  status: number | null;
  formCount: number;
  piiInputCount: number;
  preTickedCount: number;
  trackersFound: number;
  issuesCount: number;
}

export interface ScanTelemetry {
  httpStatus: number | null;
  httpsEnforced: boolean;
  hstsPresent: boolean;
  privacyLinkFound: boolean;
  preTickedCheckboxCount: number;
  formCount: number;
  thirdPartyScriptCount: number;
  cookieBannerDetected: boolean;
  responseTimeMs: number;
  fallbackReason?: string;
  securityHeaders?: SecurityHeadersSummary;
  policyAudit?: PolicyAuditResult;
  piiInputCount?: number;
  scannedPages?: ScannedPageSummary[];
  deepScanEnabled?: boolean;
}

export interface ScanReport {
  id: string;
  domain: string;
  url: string;
  industryLabel: string;
  presetId?: PresetId;
  scanMode: ScanMode;
  scannedAtIso: string;
  score: number;
  fineMinVnd: number;
  fineMaxVnd: number;
  riskTier: "Rủi ro nghiêm trọng" | "Cảnh báo cao" | "Cần bổ sung" | "Đạt chuẩn cơ bản";
  violations: Violation[];
  trackers: TrackerHop[];
  telemetry: ScanTelemetry;
}

export interface ProspectBranding {
  companyName: string;
  ceoName: string;
  ceoTitle: string;
  senderName: string;
  senderRole: string;
  active: boolean;
}

export interface PolicyConfig {
  companyName: string;
  taxCode: string;
  domain: string;
  dpoEmail: string;
  dpoPhone: string;
  headquarters: string;
  basicDataFields: string[];
  sensitiveDataFields: string[];
  thirdPartyClouds: string[];
  retentionPeriod: string;
  withdrawalChannel: string;
  crossBorderTransfer: boolean;
}
