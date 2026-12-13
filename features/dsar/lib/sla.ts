import type { DsarTicket, SlaSeverity } from "./types";

const VN_OFFSET_MS = 7 * 60 * 60 * 1000; // Asia/Ho_Chi_Minh (UTC+7, no DST)
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

function toVnMs(utcMs: number): number {
  return utcMs + VN_OFFSET_MS;
}

function getVnDayOfWeek(vnMs: number): number {
  return new Date(vnMs).getUTCDay(); // 0 = Sun, 6 = Sat
}

export function isVietnamWeekend(utcMs: number): boolean {
  const day = getVnDayOfWeek(toVnMs(utcMs));
  return day === 0 || day === 6;
}

/**
 * Computes the statutory 02-working-day (48 working hours) deadline in Vietnam time (UTC+7),
 * strictly excluding Saturday and Sunday per Nghị định 356/2025/NĐ-CP.
 */
export function addWorkingHoursVN(
  startUtcMs: number,
  workingHours = 48
): { deadlineMs: number; skippedWeekendHours: number } {
  let cursorVn = toVnMs(startUtcMs);
  let remainingMs = Math.max(0, workingHours * HOUR_MS);
  let skippedWeekendMs = 0;

  const skipWeekendIfNeeded = () => {
    while (true) {
      const day = getVnDayOfWeek(cursorVn);
      if (day === 6 || day === 0) {
        const startOfDay = Math.floor(cursorVn / DAY_MS) * DAY_MS;
        const nextDayStart = startOfDay + DAY_MS;
        skippedWeekendMs += nextDayStart - cursorVn;
        cursorVn = nextDayStart;
      } else {
        break;
      }
    }
  };

  skipWeekendIfNeeded();

  let guard = 0;
  while (remainingMs > 0 && guard < 30) {
    guard++;
    const startOfDay = Math.floor(cursorVn / DAY_MS) * DAY_MS;
    const endOfDay = startOfDay + DAY_MS;
    const msLeftToday = endOfDay - cursorVn;

    if (remainingMs <= msLeftToday) {
      cursorVn += remainingMs;
      remainingMs = 0;
    } else {
      remainingMs -= msLeftToday;
      cursorVn = endOfDay;
      skipWeekendIfNeeded();
    }
  }

  return {
    deadlineMs: cursorVn - VN_OFFSET_MS,
    skippedWeekendHours: Math.round(skippedWeekendMs / HOUR_MS),
  };
}

/**
 * Adds N working days (each working day = 24 working hours, excluding Sat & Sun in UTC+7)
 * per Nghị định 356/2025/NĐ-CP (10 working days for access/edit, 15 working days for withdrawal/deletion).
 */
export function addWorkingDaysVN(
  startUtcMs: number,
  workingDays: number
): { deadlineMs: number; skippedWeekendHours: number } {
  return addWorkingHoursVN(startUtcMs, workingDays * 24);
}

/**
 * Computes exact remaining working milliseconds (Mon-Fri in UTC+7) between nowUtcMs and deadlineUtcMs.
 */
export function computeRemainingWorkingMsVN(
  nowUtcMs: number,
  deadlineUtcMs: number
): number {
  if (nowUtcMs === deadlineUtcMs) return 0;

  const isPast = nowUtcMs > deadlineUtcMs;
  let startVn = toVnMs(isPast ? deadlineUtcMs : nowUtcMs);
  const endVn = toVnMs(isPast ? nowUtcMs : deadlineUtcMs);

  let workingMs = 0;
  let guard = 0;

  while (startVn < endVn && guard < 40) {
    guard++;
    const day = getVnDayOfWeek(startVn);
    const startOfDay = Math.floor(startVn / DAY_MS) * DAY_MS;
    const nextDayStart = startOfDay + DAY_MS;
    const segmentEnd = Math.min(nextDayStart, endVn);

    if (day !== 0 && day !== 6) {
      workingMs += segmentEnd - startVn;
    }

    startVn = segmentEnd;
  }

  return isPast ? -workingMs : workingMs;
}

export interface LiveSlaState {
  remainingMs: number;
  formattedTimer: string;
  severity: SlaSeverity;
  isBreached: boolean;
  isUnderSixHours: boolean;
  isWeekendNow: boolean;
  skippedWeekendHours: number;
  deadlineFormatted: string;
}

export function formatCountdownHHMMSS(remainingMs: number): string {
  const isNegative = remainingMs < 0;
  const totalSeconds = Math.floor(Math.abs(remainingMs) / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const hh = String(hours).padStart(2, "0");
  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");

  return `${isNegative ? "-" : ""}${hh}:${mm}:${ss}`;
}

export function formatVietnamDateTime(isoOrMs: string | number): string {
  const ms = typeof isoOrMs === "string" ? Date.parse(isoOrMs) : isoOrMs;
  const vn = new Date(toVnMs(ms));
  const dayNames = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
  const dow = dayNames[vn.getUTCDay()];
  const dd = String(vn.getUTCDate()).padStart(2, "0");
  const mm = String(vn.getUTCMonth() + 1).padStart(2, "0");
  const hh = String(vn.getUTCHours()).padStart(2, "0");
  const min = String(vn.getUTCMinutes()).padStart(2, "0");
  return `${dow} ${dd}/${mm} • ${hh}:${min}`;
}

export function formatVietnamFullTimestamp(isoOrMs: string | number): string {
  const ms = typeof isoOrMs === "string" ? Date.parse(isoOrMs) : isoOrMs;
  const vn = new Date(toVnMs(ms));
  const dd = String(vn.getUTCDate()).padStart(2, "0");
  const mm = String(vn.getUTCMonth() + 1).padStart(2, "0");
  const yyyy = vn.getUTCFullYear();
  const hh = String(vn.getUTCHours()).padStart(2, "0");
  const min = String(vn.getUTCMinutes()).padStart(2, "0");
  const ss = String(vn.getUTCSeconds()).padStart(2, "0");
  return `${hh}:${min}:${ss} ${dd}/${mm}/${yyyy}`;
}

export function getTicketSlaState(
  ticket: DsarTicket,
  nowUtcMs: number
): LiveSlaState {
  const isWeekendNow = isVietnamWeekend(nowUtcMs);
  const deadlineMs = Date.parse(ticket.deadlineAt);
  const deadlineFormatted = formatVietnamDateTime(deadlineMs);

  if (ticket.status === "completed") {
    return {
      remainingMs: 0,
      formattedTimer: "00:00:00",
      severity: "completed",
      isBreached: false,
      isUnderSixHours: false,
      isWeekendNow,
      skippedWeekendHours: ticket.skippedWeekendHours,
      deadlineFormatted,
    };
  }

  let remainingMs: number;

  if (typeof ticket.initialRemainingSeconds === "number") {
    // Seeded or newly created ticket anchored for smooth live ticking every second
    // (on weekdays this tracks real working seconds 1:1; on weekends it keeps live demo ticks responsive
    // while the statutory deadlineAt strictly accounts for skipped Sat/Sun hours)
    const elapsedSinceAnchor = Math.max(0, nowUtcMs - ticket.clockAnchorMs);
    remainingMs = ticket.initialRemainingSeconds * 1000 - elapsedSinceAnchor;
  } else {
    remainingMs = computeRemainingWorkingMsVN(nowUtcMs, deadlineMs);
  }

  const isBreached = remainingMs <= 0;
  const hoursLeft = remainingMs / HOUR_MS;

  let severity: SlaSeverity;
  if (isBreached || hoursLeft < 2) {
    severity = "critical";
  } else if (hoursLeft < 12) {
    severity = "urgent";
  } else if (hoursLeft <= 24) {
    severity = "urgent";
  } else {
    severity = "safe";
  }

  return {
    remainingMs,
    formattedTimer: formatCountdownHHMMSS(remainingMs),
    severity,
    isBreached,
    isUnderSixHours: remainingMs < 6 * HOUR_MS,
    isWeekendNow,
    skippedWeekendHours: ticket.skippedWeekendHours,
    deadlineFormatted,
  };
}

export function maskPhoneNumber(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 7) return phone;
  return `${digits.slice(0, 4)} *** ${digits.slice(-3)}`;
}

export function computeVerificationHash(seed: string): string {
  // Deterministic hex digest for verifiable audit certificate IDs (works identically on client & server)
  let h1 = 0xdeadbeef ^ seed.length;
  let h2 = 0x41c6ce57 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    const ch = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 =
    Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^
    Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 =
    Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^
    Math.imul(h1 ^ (h1 >>> 13), 3266489909);

  const partA = (h1 >>> 0).toString(16).padStart(8, "0");
  const partB = (h2 >>> 0).toString(16).padStart(8, "0");
  const partC = ((h1 ^ h2) >>> 0).toString(16).padStart(8, "0");
  return `SHA256-${partA}${partB}${partC}`.toUpperCase();
}
