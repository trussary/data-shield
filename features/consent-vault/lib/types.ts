export type PlatformMode = "zalo-mini-app" | "web-banner";

export type ScenarioId = "zalo-fnb" | "fintech-saas" | "ecommerce-store";

export type ConsentAction = "OPT_IN_ALL" | "OPT_IN_PARTIAL" | "REJECT_ALL" | "REVOKED";

export interface ConsentPurpose {
  id: string;
  code: string;
  title: string;
  description: string;
  legalBasis: string;
  dataCategories: string[];
  retentionPeriod: string;
  isSensitiveData?: boolean;
  linkedScriptIds: string[];
}

export interface TrackedScript {
  id: string;
  name: string;
  vendor: string;
  endpoint: string;
  kind: "pixel" | "zmp-sdk" | "api" | "cookie";
  requiredPurposeId: string;
  crossBorder?: boolean;
}

export interface ProductScenario {
  id: ScenarioId;
  shortLabel: string;
  name: string;
  subtitle: string;
  badge: string;
  defaultPlatform: PlatformMode;
  merchantName: string;
  merchantDomain: string;
  zaloAppId: string;
  defaultAccent: string;
  defaultPolicyVersion: string;
  sampleSubject: {
    id: string;
    label: string;
    type: "Zalo User ID" | "SĐT (eKYC)" | "Email / SĐT";
    ip: string;
    device: string;
  };
  policyTitle: string;
  policyVerbatim: string;
  purposes: ConsentPurpose[];
  scripts: TrackedScript[];
}

export interface Nd356Guardrails {
  blockDefaultOptIn: boolean;
  requireGranularPurposes: boolean;
  blockForeignTrackersPrior: boolean;
  smartQuarantineReplay: boolean;
  googleConsentModeV2: boolean;
}

export interface QuarantinedEvent {
  id: string;
  eventName: string;
  targetScriptId: string;
  targetScriptName: string;
  requiredPurposeId: string;
  payloadPreview: string;
  capturedAt: string;
  status: "QUARANTINED" | "REPLAYED" | "PURGED" | "SENT_DIRECT";
  bytesSent: number;
  latencyMs?: number;
  droppedDirect?: boolean;
}

export interface PolicyDeltaRelease {
  fromVersion: string;
  toVersion: string;
  releasedAtIso: string;
  summary: string;
  addedPurpose: ConsentPurpose;
  addedScript?: TrackedScript;
  diffLines: Array<{ type: "context" | "removed" | "added"; text: string }>;
}

export interface ConsentStateDecision {
  decision: "ALLOW" | "BLOCKED_BY_ND356";
  httpEnforcementCode: 200 | 403;
  reason: string;
  normalizedSubject: string;
  policyVersion: string;
  receiptId: string | null;
  receiptVerified: boolean;
  requiredPurposeCode: string;
  requestedAction: string;
  channelsAffected: string[];
  evaluatedAtIso: string;
}

export interface StudioConfig {
  scenarioId: ScenarioId;
  platform: PlatformMode;
  accentColor: string;
  policyVersion: string;
  guardrails: Nd356Guardrails;
}

export interface ReceiptPurposeRecord {
  id: string;
  code: string;
  title: string;
  granted: boolean;
  isSensitiveData: boolean;
}

export interface CanonicalConsentPayload {
  schemaVersion: "nd356-v1.0";
  receiptId: string;
  previousHash: string;
  subjectId: string;
  subjectType: string;
  platform: PlatformMode;
  scenarioId: ScenarioId;
  merchantName: string;
  policyVersion: string;
  policyTextHash: string;
  action: ConsentAction;
  purposes: ReceiptPurposeRecord[];
  blockedScripts: string[];
  allowedScripts: string[];
  guardrails: Nd356Guardrails;
  ipAddress: string;
  userAgent: string;
  timestampIso: string;
}

export interface ConsentReceipt {
  id: string;
  receiptHash: string;
  policyTextHash: string;
  previousHash: string;
  timestampIso: string;
  timestampDisplay: string;
  subjectId: string;
  subjectType: string;
  platform: PlatformMode;
  scenarioId: ScenarioId;
  merchantName: string;
  policyVersion: string;
  policyTitle: string;
  policyVerbatim: string;
  action: ConsentAction;
  purposes: ReceiptPurposeRecord[];
  blockedScripts: string[];
  allowedScripts: string[];
  guardrails: Nd356Guardrails;
  ipAddress: string;
  userAgent: string;
  canonicalPayload: CanonicalConsentPayload;
  isNew?: boolean;
}

export interface HashVerificationResult {
  valid: boolean;
  recomputedHash: string;
  expectedHash: string;
  recomputedPolicyHash: string;
  expectedPolicyHash: string;
  verifiedAtIso: string;
  source: "web-crypto" | "server-node-crypto";
}

export type PlanTierId = "starter" | "growth" | "enterprise";

export interface PricingTier {
  id: PlanTierId;
  name: string;
  tagline: string;
  monthlyVnd: number;
  maxMau: number;
  mauLabel: string;
  retentionYears: number;
  recommended?: boolean;
  features: string[];
}

export interface ActiveSubscription {
  planId: PlanTierId;
  planName: string;
  billingCycle: "monthly" | "annual";
  amountVnd: number;
  orderRef: string;
  apiKey: string;
  webhookSignature: string;
  activatedAtIso: string;
}

export type ScanFindingSeverity = "CRITICAL" | "WARNING" | "PASS";

export type ScanFindingCategory =
  | "TRACKER"
  | "OPT_IN"
  | "CROSS_BORDER"
  | "POLICY"
  | "SECURITY";

export interface ScanFinding {
  id: string;
  severity: ScanFindingSeverity;
  category: ScanFindingCategory;
  title: string;
  detail: string;
  legalRef: string;
  vendor?: string;
  crossBorder?: boolean;
}

export interface ComplianceScanResult {
  url: string;
  scannedAtIso: string;
  httpStatus: number;
  score: number;
  ctiaRequired: boolean;
  detectedTrackers: string[];
  precheckedCount: number;
  findings: ScanFinding[];
  recommendedScenarioId: ScenarioId;
  source: "live-fetch" | "preset-audit";
  fetchError?: string;
}

export interface DsrDownstreamTarget {
  id: string;
  name: string;
  channel: string;
  endpoint: string;
  status: "PENDING" | "PROPAGATED";
  propagatedAtIso?: string;
  webhookSignature?: string;
}

export interface DsrTicket {
  id: string;
  receiptId: string;
  subjectId: string;
  merchantName: string;
  scenarioId: ScenarioId;
  platform: PlatformMode;
  createdAtIso: string;
  responseDueIso: string;
  executionDueIso: string;
  status: "OPEN" | "COMPLETED";
  targets: DsrDownstreamTarget[];
  completionProofHash?: string;
  completedAtIso?: string;
}

export interface ChainVerificationReport {
  valid: boolean;
  totalChecked: number;
  brokenLinks: string[];
  invalidHashes: string[];
  verifiedAtIso: string;
}
