export const GENESIS_HASH =
  "0000000000000000000000000000000000000000000000000000000000000000";

export interface ConsentLedgerRecord {
  id: string;
  timestamp: string;
  subjectRef: string;
  action: "OPT_IN" | "CUSTOM" | "ESSENTIAL_ONLY" | "REVOKED";
  purposes: { id: string; label: string; granted: boolean }[];
  policyVersion: string;
  previousHash: string;
  recordHash: string;
}

export async function sha256Hex(input: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function createConsentRecord(params: {
  subjectRef: string;
  action: ConsentLedgerRecord["action"];
  purposes: { id: string; label: string; granted: boolean }[];
  policyVersion: string;
  previousHash: string;
}): Promise<ConsentLedgerRecord> {
  const now = new Date();
  const id = `CVR-${now.getFullYear()}-${now.getTime().toString(36).toUpperCase().slice(-5)}`;
  const timestamp = now.toLocaleString("vi-VN", { hour12: false });

  const canonical = JSON.stringify({
    id,
    timestamp,
    subjectRef: params.subjectRef,
    action: params.action,
    purposes: params.purposes,
    policyVersion: params.policyVersion,
    previousHash: params.previousHash,
  });

  const recordHash = await sha256Hex(canonical);

  return {
    id,
    timestamp,
    subjectRef: params.subjectRef,
    action: params.action,
    purposes: params.purposes,
    policyVersion: params.policyVersion,
    previousHash: params.previousHash,
    recordHash,
  };
}

export async function verifyConsentChain(records: ConsentLedgerRecord[]): Promise<boolean> {
  let prev = GENESIS_HASH;
  for (const r of records) {
    if (r.previousHash !== prev) return false;
    const canonical = JSON.stringify({
      id: r.id,
      timestamp: r.timestamp,
      subjectRef: r.subjectRef,
      action: r.action,
      purposes: r.purposes,
      policyVersion: r.policyVersion,
      previousHash: r.previousHash,
    });
    const expected = await sha256Hex(canonical);
    if (expected !== r.recordHash) return false;
    prev = r.recordHash;
  }
  return true;
}
