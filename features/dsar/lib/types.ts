export type ScenarioId = "dental" | "fintech" | "edtech";

export type RequestTypeId =
  | "withdraw_marketing"
  | "delete_data"
  | "export_copy"
  | "rectify_data";

export type TicketStatus = "open" | "in_progress" | "completed";

export type SlaSeverity = "safe" | "urgent" | "critical" | "completed";

export type IdentityVerificationMethod =
  | "zalo_otp"
  | "zalo_otp_cccd"
  | "guardian_vneid";

export interface SystemChecklistItem {
  id: string;
  systemName: string;
  detail: string;
  checked: boolean;
  autoStopped?: boolean;
  completedAt?: string;
}

export interface SlaExtensionRecord {
  extendedAt: string;
  addedWorkingDays: number;
  reason: string;
  previousFulfillmentDeadlineAt: string;
  newFulfillmentDeadlineAt: string;
  zaloNotifiedAt: string;
}

export interface DeletionCertificate {
  certificateCode: string;
  signedAt: string;
  signedByDpo: string;
  dpoQualification: string;
  brandName: string;
  legalBasis: string;
  verificationHash: string;
  systemsPurged: string[];
  zaloDeliveredAt: string;
  a05ArchiveStatus: "archived";
  legalRetentionNote?: string;
}

export interface DsarTicket {
  id: string;
  code: string;
  scenarioId: ScenarioId;
  requestType: RequestTypeId;
  customerName: string;
  zaloPhone: string;
  note: string;
  status: TicketStatus;
  createdAt: string;
  /** Tier 1: Statutory 02-working-day (48 working hours) acknowledgment & response deadline */
  deadlineAt: string;
  /** Tier 2: Statutory 10 or 15 working-day fulfillment deadline per Nghị định 356/2025/NĐ-CP */
  fulfillmentDeadlineAt: string;
  /** Base Tier 2 statutory working days (10 for view/edit, 15 for withdraw/delete) */
  fulfillmentWorkingDays: number;
  /** Optional 1-time statutory extension (+10 or +15 working days) with formal Zalo notice */
  extension?: SlaExtensionRecord;
  /** Identity verification level (Zalo OTP, CCCD match, or Legal Guardian VNeID for minors) */
  verificationMethod: IdentityVerificationMethod;
  guardianName?: string;
  /** Number of weekend hours skipped when computing statutory deadline */
  skippedWeekendHours: number;
  /** Reference timestamp for live ticking on weekend pitch demos */
  clockAnchorMs: number;
  /** Initial working seconds remaining at clockAnchorMs (ensures smooth live demo ticking) */
  initialRemainingSeconds?: number;
  /** Auto-acknowledged receipt latency in seconds (default 3s) */
  autoReceiptSeconds: number;
  autoStoppedMarketing: boolean;
  sensitiveTag?: string;
  checklist: SystemChecklistItem[];
  certificate?: DeletionCertificate;
  /** True for tickets just submitted in the current session to highlight arrival */
  isLiveArrival?: boolean;
}

export interface BrandConfig {
  brandName: string;
  subdomain: string;
}

export interface VnConnector {
  id: string;
  name: string;
  category: "Messaging" | "Call Center" | "CRM / POS" | "Storage";
  actionLabel: string;
  connected: boolean;
  autoOptOut: boolean;
  syncedCount: number;
  lastLatencyMs: number;
}

export interface ConsentRecord {
  id: string;
  receiptCode: string;
  customerName: string;
  zaloPhone: string;
  channel: "QR Quầy lễ tân" | "Zalo Mini App" | "eKYC App" | "Website Form";
  purposes: string[];
  status: "granted" | "revoked";
  grantedAt: string;
  revokedAt?: string;
  linkedTicketCode?: string;
  proofHash: string;
}

export interface DataMapSource {
  id: string;
  name: string;
  category: "Thu thập" | "Lưu trữ" | "Bên thứ 3";
  dataType: "Cơ bản" | "Nhạy cảm" | "Trẻ em (Luật 91)";
  crossBorder: boolean;
  enabled: boolean;
}

export interface ScenarioDefinition {
  id: ScenarioId;
  shortLabel: string;
  fullTitle: string;
  industrySubtitle: string;
  defaultBrand: BrandConfig;
  dpoName: string;
  dpoQualification: string;
  defaultDemoPhone: string;
  defaultDemoName: string;
  defaultNotesByType: Record<RequestTypeId, string>;
  systemTemplates: Array<{
    id: string;
    systemName: string;
    detail: string;
    isMarketingChannel?: boolean;
  }>;
  sensitiveDefaultTag?: string;
  highlightLawNote: string;
}

export interface RequestTypeOption {
  id: RequestTypeId;
  title: string;
  shortTitle: string;
  tileLabel: string;
  subtitle: string;
  legalRef: string;
  autoStopsMarketing: boolean;
  /** Statutory Tier 2 fulfillment working days under NĐ 356/2025/NĐ-CP */
  fulfillmentWorkingDays: 10 | 15;
}

export const REQUEST_TYPES: RequestTypeOption[] = [
  {
    id: "withdraw_marketing",
    title: "Rút lại đồng ý Quảng cáo/Telesales",
    shortTitle: "Ngắt quảng cáo",
    tileLabel: "Ngắt quảng cáo",
    subtitle: "Dừng Telesales, SMS & Zalo ZNS tiếp thị",
    legalRef: "Điều 12 Luật 91/2025",
    autoStopsMarketing: true,
    fulfillmentWorkingDays: 15,
  },
  {
    id: "delete_data",
    title: "Yêu cầu Xóa dữ liệu cá nhân",
    shortTitle: "Xóa dữ liệu",
    tileLabel: "Xóa dữ liệu",
    subtitle: "Xóa hồ sơ, hình ảnh & giọng nói",
    legalRef: "Điều 14 Luật 91 & NĐ 356",
    autoStopsMarketing: true,
    fulfillmentWorkingDays: 15,
  },
  {
    id: "export_copy",
    title: "Xem / Tải bản sao dữ liệu",
    shortTitle: "Tải bản sao",
    tileLabel: "Tải bản sao",
    subtitle: "Nhận bản sao dữ liệu đang lưu trữ",
    legalRef: "Điều 13 Luật 91/2025",
    autoStopsMarketing: false,
    fulfillmentWorkingDays: 10,
  },
  {
    id: "rectify_data",
    title: "Đính chính thông tin sai",
    shortTitle: "Sửa thông tin",
    tileLabel: "Sửa thông tin",
    subtitle: "Cập nhật họ tên, SĐT hoặc CCCD",
    legalRef: "Điều 15 Luật 91/2025",
    autoStopsMarketing: false,
    fulfillmentWorkingDays: 10,
  },
];

export function getRequestTypeMeta(id: RequestTypeId): RequestTypeOption {
  return REQUEST_TYPES.find((r) => r.id === id) ?? REQUEST_TYPES[0];
}
