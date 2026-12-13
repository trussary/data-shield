import type {
  CanonicalConsentPayload,
  ChainVerificationReport,
  ConsentAction,
  ConsentReceipt,
  HashVerificationResult,
  Nd356Guardrails,
  PlatformMode,
  ProductScenario,
  ReceiptPurposeRecord,
} from "./types";

export const GENESIS_HASH =
  "0000000000000000000000000000000000000000000000000000000000000000";

/**
 * Deterministic canonical JSON serialization with lexicographically sorted object keys.
 * Ensures client Web Crypto API and Node.js server crypto compute identical SHA-256 digests.
 */
export function canonicalStringify(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalStringify(item)).join(",")}]`;
  }
  const obj = value as Record<string, unknown>;
  const sortedKeys = Object.keys(obj).sort();
  const entries = sortedKeys.map(
    (key) => `${JSON.stringify(key)}:${canonicalStringify(obj[key])}`
  );
  return `{${entries.join(",")}}`;
}

/**
 * Real SHA-256 hex digest using the browser Web Crypto API (SubtleCrypto).
 */
export async function sha256Hex(input: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Formats an ISO-8601 date with Asia/Ho_Chi_Minh (+07:00) millisecond precision.
 */
export function formatVietnamTimestamp(date: Date): {
  iso: string;
  display: string;
} {
  const vnOffsetMs = 7 * 60 * 60 * 1000;
  const vnDate = new Date(date.getTime() + vnOffsetMs);
  const yyyy = vnDate.getUTCFullYear();
  const mm = String(vnDate.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(vnDate.getUTCDate()).padStart(2, "0");
  const hh = String(vnDate.getUTCHours()).padStart(2, "0");
  const min = String(vnDate.getUTCMinutes()).padStart(2, "0");
  const ss = String(vnDate.getUTCSeconds()).padStart(2, "0");
  const ms = String(vnDate.getUTCMilliseconds()).padStart(3, "0");

  return {
    iso: `${yyyy}-${mm}-${dd}T${hh}:${min}:${ss}.${ms}+07:00`,
    display: `${dd}/${mm}/${yyyy} ${hh}:${min}:${ss}.${ms}`,
  };
}

export function generateReceiptId(date: Date): string {
  const ts = date.getTime().toString(36).toUpperCase().slice(-5);
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `CVR-${date.getFullYear()}-${ts}${rand}`;
}

export interface CreateReceiptInput {
  scenario: ProductScenario;
  platform: PlatformMode;
  policyVersion: string;
  guardrails: Nd356Guardrails;
  subjectId: string;
  subjectType: string;
  ipAddress: string;
  userAgent: string;
  selectedPurposeIds: string[];
  action: ConsentAction;
  previousHash: string;
  customDate?: Date;
  customReceiptId?: string;
  isNew?: boolean;
}

export async function createCryptographicReceipt(
  input: CreateReceiptInput
): Promise<ConsentReceipt> {
  const now = input.customDate ?? new Date();
  const { iso, display } = formatVietnamTimestamp(now);
  const receiptId = input.customReceiptId ?? generateReceiptId(now);

  const policyFullText = `${input.scenario.policyTitle}\nPhiên bản: ${input.policyVersion}\n\n${input.scenario.policyVerbatim}`;
  const policyTextHash = await sha256Hex(policyFullText);

  const purposeRecords: ReceiptPurposeRecord[] = input.scenario.purposes.map(
    (p) => ({
      id: p.id,
      code: p.code,
      title: p.title,
      granted:
        input.action === "REVOKED" || input.action === "REJECT_ALL"
          ? false
          : input.selectedPurposeIds.includes(p.id),
      isSensitiveData: Boolean(p.isSensitiveData),
    })
  );

  const allowedScripts: string[] = [];
  const blockedScripts: string[] = [];

  for (const script of input.scenario.scripts) {
    const purposeGranted = purposeRecords.some(
      (pr) => pr.id === script.requiredPurposeId && pr.granted
    );
    const shouldAllow =
      input.action === "REVOKED" || input.action === "REJECT_ALL"
        ? false
        : input.guardrails.blockForeignTrackersPrior
          ? purposeGranted
          : true;

    if (shouldAllow) {
      allowedScripts.push(script.name);
    } else {
      blockedScripts.push(script.name);
    }
  }

  const canonicalPayload: CanonicalConsentPayload = {
    schemaVersion: "nd356-v1.0",
    receiptId,
    previousHash: input.previousHash,
    subjectId: input.subjectId.trim(),
    subjectType: input.subjectType,
    platform: input.platform,
    scenarioId: input.scenario.id,
    merchantName: input.scenario.merchantName,
    policyVersion: input.policyVersion,
    policyTextHash,
    action: input.action,
    purposes: purposeRecords,
    blockedScripts,
    allowedScripts,
    guardrails: { ...input.guardrails },
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
    timestampIso: iso,
  };

  const receiptHash = await sha256Hex(canonicalStringify(canonicalPayload));

  return {
    id: receiptId,
    receiptHash,
    policyTextHash,
    previousHash: input.previousHash,
    timestampIso: iso,
    timestampDisplay: display,
    subjectId: input.subjectId.trim(),
    subjectType: input.subjectType,
    platform: input.platform,
    scenarioId: input.scenario.id,
    merchantName: input.scenario.merchantName,
    policyVersion: input.policyVersion,
    policyTitle: input.scenario.policyTitle,
    policyVerbatim: input.scenario.policyVerbatim,
    action: input.action,
    purposes: purposeRecords,
    blockedScripts,
    allowedScripts,
    guardrails: { ...input.guardrails },
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
    canonicalPayload,
    isNew: input.isNew,
  };
}

/**
 * Re-computes SHA-256 digest of a receipt locally via Web Crypto API.
 * Optionally accepts a tampered payload override to demonstrate tamper-evidence.
 */
export async function verifyReceiptLocally(
  receipt: ConsentReceipt,
  payloadOverride?: CanonicalConsentPayload
): Promise<HashVerificationResult> {
  const targetPayload = payloadOverride ?? receipt.canonicalPayload;
  const recomputedHash = await sha256Hex(canonicalStringify(targetPayload));
  const policyFullText = `${receipt.policyTitle}\nPhiên bản: ${receipt.policyVersion}\n\n${receipt.policyVerbatim}`;
  const recomputedPolicyHash = await sha256Hex(policyFullText);

  return {
    valid:
      recomputedHash === receipt.receiptHash &&
      recomputedPolicyHash === receipt.policyTextHash,
    recomputedHash,
    expectedHash: receipt.receiptHash,
    recomputedPolicyHash,
    expectedPolicyHash: receipt.policyTextHash,
    verifiedAtIso: formatVietnamTimestamp(new Date()).iso,
    source: "web-crypto",
  };
}

/**
 * Verifies the entire SHA-256 hash chain across all receipts (stored newest-first).
 * Checks every block's SHA-256 digest + policy hash and every previousHash link down to genesis.
 */
export async function verifyHashChain(
  receipts: ConsentReceipt[]
): Promise<ChainVerificationReport> {
  const brokenLinks: string[] = [];
  const invalidHashes: string[] = [];

  for (let i = 0; i < receipts.length; i++) {
    const current = receipts[i];
    const verification = await verifyReceiptLocally(current);
    if (!verification.valid) {
      invalidHashes.push(current.id);
    }

    if (i < receipts.length - 1) {
      const older = receipts[i + 1];
      if (current.previousHash !== older.receiptHash) {
        brokenLinks.push(`${current.id} -> ${older.id}`);
      }
    } else if (current.previousHash !== GENESIS_HASH) {
      brokenLinks.push(`${current.id} -> GENESIS`);
    }
  }

  return {
    valid: brokenLinks.length === 0 && invalidHashes.length === 0,
    totalChecked: receipts.length,
    brokenLinks,
    invalidHashes,
    verifiedAtIso: formatVietnamTimestamp(new Date()).iso,
  };
}

/**
 * Deterministic 25x25 QR matrix generator for crisp inline SVG VietQR rendering.
 * Draws valid QR finder patterns, alignment pattern, timing patterns, and deterministic data bits
 * seeded from the VietQR NAPAS 247 payload string.
 */
export function buildDeterministicQrMatrix(seedString: string): boolean[][] {
  const size = 25;
  const matrix: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );
  const reserved: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );

  const drawFinder = (rowOffset: number, colOffset: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = rowOffset + r;
        const cc = colOffset + c;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        reserved[rr][cc] = true;
        if (r === -1 || r === 7 || c === -1 || c === 7) {
          matrix[rr][cc] = false;
        } else if (
          r === 0 ||
          r === 6 ||
          c === 0 ||
          c === 6 ||
          (r >= 2 && r <= 4 && c >= 2 && c <= 4)
        ) {
          matrix[rr][cc] = true;
        } else {
          matrix[rr][cc] = false;
        }
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Alignment pattern at (18, 18) for 25x25 QR Version 2
  for (let r = -2; r <= 2; r++) {
    for (let c = -2; c <= 2; c++) {
      const rr = 18 + r;
      const cc = 18 + c;
      reserved[rr][cc] = true;
      matrix[rr][cc] =
        Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0);
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    reserved[6][i] = true;
    reserved[i][6] = true;
    matrix[6][i] = i % 2 === 0;
    matrix[i][6] = i % 2 === 0;
  }

  // Deterministic PRNG seeded by FNV-1a hash of VietQR payload
  let hash = 2166136261;
  for (let i = 0; i < seedString.length; i++) {
    hash ^= seedString.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (reserved[r][c]) continue;
      hash ^= (r * 31 + c * 17) & 0xff;
      hash = Math.imul(hash, 16777619);
      matrix[r][c] = ((hash >>> 13) & 1) === 1;
    }
  }

  return matrix;
}
