import type { ScanReport } from "@/features/webscan/types/scanner";
import { formatDateTimeVi } from "@/features/webscan/lib/formatters";

const HISTORY_STORAGE_KEY = "webscan330_history_v1";
const MAX_HISTORY_ITEMS = 20;

export function loadScanHistory(): ScanReport[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ScanReport =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof item.id === "string" &&
        typeof item.domain === "string" &&
        typeof item.score === "number" &&
        Array.isArray(item.violations)
    );
  } catch {
    return [];
  }
}

function writeHistory(items: ScanReport[]): ScanReport[] {
  const trimmed = items.slice(0, MAX_HISTORY_ITEMS);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(trimmed));
    } catch {
      // Ignore quota / storage access errors
    }
  }
  return trimmed;
}

export function saveScanToHistory(report: ScanReport): ScanReport[] {
  const existing = loadScanHistory();
  const filtered = existing.filter((item) => item.id !== report.id);
  return writeHistory([report, ...filtered]);
}

export function deleteScanFromHistory(id: string): ScanReport[] {
  const existing = loadScanHistory();
  const next = existing.filter((item) => item.id !== id);
  return writeHistory(next);
}

export function clearScanHistory(): ScanReport[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(HISTORY_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  return [];
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportHistoryToCsv(reports: ScanReport[]): string {
  const header = [
    "Thời điểm quét",
    "Tên miền",
    "Ngành nghề",
    "Chế độ quét",
    "Điểm tuân thủ (/100)",
    "Phân hạng rủi ro",
    "Số lỗi vi phạm",
    "Số Tracker phát hiện",
    "Khung phạt tối thiểu (VNĐ)",
    "Khung phạt tối đa (VNĐ)",
  ];

  const rows = reports.map((r) => [
    formatDateTimeVi(r.scannedAtIso),
    r.domain,
    r.industryLabel,
    r.scanMode,
    r.score,
    r.riskTier,
    r.violations.length,
    r.trackers.length,
    r.fineMinVnd,
    r.fineMaxVnd,
  ]);

  const csvBody = [header, ...rows]
    .map((row) => row.map(escapeCsvCell).join(","))
    .join("\r\n");

  // UTF-8 BOM for native Vietnamese display in Microsoft Excel
  return `\uFEFF${csvBody}`;
}
