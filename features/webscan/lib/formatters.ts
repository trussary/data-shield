export function formatVnd(amount: number): string {
  const safe = Math.max(0, Math.round(amount));
  return `${safe.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")}đ`;
}

export function formatVndCompact(amount: number): string {
  if (amount >= 1_000_000_000) {
    const billions = amount / 1_000_000_000;
    return `${billions % 1 === 0 ? billions.toFixed(0) : billions.toFixed(1)} tỷ đ`;
  }
  if (amount >= 1_000_000) {
    const millions = amount / 1_000_000;
    return `${millions % 1 === 0 ? millions.toFixed(0) : millions.toFixed(0)} tr đ`;
  }
  return formatVnd(amount);
}

export function formatVndRange(minVnd: number, maxVnd: number): string {
  return `${formatVnd(minVnd)} – ${formatVnd(maxVnd)}`;
}

export function formatDateTimeVi(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "12/12/2026 23:30";
  }
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yyyy = date.getFullYear();
  const hh = String(date.getHours()).padStart(2, "0");
  const min = String(date.getMinutes()).padStart(2, "0");
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

export function normalizeUrlInput(raw: string): { url: string; domain: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { url: "https://levents-demo.vn", domain: "levents-demo.vn" };
  }

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    const hostname = parsed.hostname.toLowerCase().replace(/^www\./, "");
    return {
      url: parsed.toString(),
      domain: hostname,
    };
  } catch {
    const cleanDomain = trimmed
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/^www\./, "")
      .split("/")[0]
      .replace(/[^a-z0-9.-]/g, "");
    const finalDomain = cleanDomain || "example.vn";
    return {
      url: `https://${finalDomain}`,
      domain: finalDomain,
    };
  }
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function sanitizeTransferCode(domain: string): string {
  const cleaned = domain
    .replace(/^www\./, "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase()
    .slice(0, 12);
  return `WS330 ${cleaned || "AUDIT"}`;
}
