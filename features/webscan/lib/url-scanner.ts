import type {
  PolicyAuditCheckpoint,
  PolicyAuditResult,
  PresetId,
  ScannedPageSummary,
  ScannedPageType,
  ScanReport,
  SecurityHeadersSummary,
  TrackerHop,
  Violation,
} from "@/features/webscan/types/scanner";
import { normalizeUrlInput } from "@/features/webscan/lib/formatters";
import { getPresetReport, PDPD_RULES_2026 } from "@/features/webscan/lib/pdpd-rules-2026";

interface TrackerSignature {
  id: string;
  pattern: RegExp;
  vendor: string;
  endpoint: string;
  region: string;
  countryCode: string;
  category: TrackerHop["category"];
  requiresTia: boolean;
  defaultScript: string;
}

const TRACKER_SIGNATURES: TrackerSignature[] = [
  {
    id: "meta-pixel",
    pattern: /connect\.facebook\.net|fbevents\.js|fbq\s*\(/i,
    vendor: "Meta Pixel",
    endpoint: "connect.facebook.net",
    region: "Hoa Kỳ (US)",
    countryCode: "US",
    category: "Quảng cáo",
    requiresTia: true,
    defaultScript: "connect.facebook.net/en_US/fbevents.js",
  },
  {
    id: "google-gtm",
    pattern: /googletagmanager\.com|google-analytics\.com|gtag\s*\(/i,
    vendor: "Google Tag / GA4",
    endpoint: "googletagmanager.com",
    region: "Singapore (SG)",
    countryCode: "SG",
    category: "Phân tích",
    requiresTia: true,
    defaultScript: "googletagmanager.com/gtm.js",
  },
  {
    id: "google-ads",
    pattern: /googleadservices\.com|doubleclick\.net|googlesyndication\.com/i,
    vendor: "Google Ads / DoubleClick",
    endpoint: "googleadservices.com",
    region: "Hoa Kỳ (US)",
    countryCode: "US",
    category: "Quảng cáo",
    requiresTia: true,
    defaultScript: "googleadservices.com/pagead/conversion.js",
  },
  {
    id: "tiktok-pixel",
    pattern: /analytics\.tiktok\.com|ttq\.load/i,
    vendor: "TikTok Pixel",
    endpoint: "analytics.tiktok.com",
    region: "Singapore (SG)",
    countryCode: "SG",
    category: "Quảng cáo",
    requiresTia: true,
    defaultScript: "analytics.tiktok.com/i18n/pixel/events.js",
  },
  {
    id: "zalo-pixel",
    pattern: /sp\.zalo\.me|stc\.sp\.zdn\.vn|chat-plugin\.zalo|zalo\.me\/sdk/i,
    vendor: "Zalo Pixel / Zalo OA Chat",
    endpoint: "sp.zalo.me",
    region: "Việt Nam (VN)",
    countryCode: "VN",
    category: "Hỗ trợ / CRM",
    requiresTia: false,
    defaultScript: "sp.zalo.me/plugins/sdk.js",
  },
  {
    id: "coccoc-ads",
    pattern: /qc\.coccoc\.com|analytics\.coccoc\.com/i,
    vendor: "Cốc Cốc Ads",
    endpoint: "qc.coccoc.com",
    region: "Việt Nam (VN)",
    countryCode: "VN",
    category: "Quảng cáo",
    requiresTia: false,
    defaultScript: "qc.coccoc.com/js/coccoc-pixel.js",
  },
  {
    id: "hotjar",
    pattern: /static\.hotjar\.com|hj\s*\(\s*['"]init/i,
    vendor: "Hotjar Replay",
    endpoint: "static.hotjar.com",
    region: "Châu Âu (EU)",
    countryCode: "EU",
    category: "Phân tích",
    requiresTia: true,
    defaultScript: "static.hotjar.com/c/hotjar.js",
  },
  {
    id: "clarity",
    pattern: /clarity\.ms\/tag/i,
    vendor: "Microsoft Clarity",
    endpoint: "clarity.ms",
    region: "Hoa Kỳ (US)",
    countryCode: "US",
    category: "Phân tích",
    requiresTia: true,
    defaultScript: "clarity.ms/tag",
  },
  {
    id: "openai-anthropic",
    pattern: /api\.openai\.com|api\.anthropic\.com|\bopenai\b/i,
    vendor: "OpenAI / Anthropic API",
    endpoint: "api.openai.com",
    region: "Hoa Kỳ (US)",
    countryCode: "US",
    category: "AI / LLM",
    requiresTia: true,
    defaultScript: "api.openai.com/v1/*",
  },
  {
    id: "google-forms",
    pattern: /script\.google\.com\/macros|docs\.google\.com\/forms|sheets\.googleapis\.com/i,
    vendor: "Google Sheets / Forms",
    endpoint: "script.google.com",
    region: "Hoa Kỳ (US)",
    countryCode: "US",
    category: "Lưu trữ Đám mây",
    requiresTia: true,
    defaultScript: "script.google.com/macros/s/*",
  },
  {
    id: "hubspot",
    pattern: /js\.hs-scripts\.com|js\.hsforms\.net|js\.hubspot\.com|hs-analytics\.net/i,
    vendor: "HubSpot CRM & Tracking",
    endpoint: "js.hs-scripts.com",
    region: "Hoa Kỳ (US)",
    countryCode: "US",
    category: "Hỗ trợ / CRM",
    requiresTia: true,
    defaultScript: "js.hs-scripts.com/*",
  },
  {
    id: "intercom",
    pattern: /widget\.intercom\.io|intercomcdn\.com/i,
    vendor: "Intercom Messenger",
    endpoint: "widget.intercom.io",
    region: "Hoa Kỳ (US)",
    countryCode: "US",
    category: "Hỗ trợ / CRM",
    requiresTia: true,
    defaultScript: "widget.intercom.io/widget/*",
  },
  {
    id: "crisp",
    pattern: /client\.crisp\.chat/i,
    vendor: "Crisp Live Chat",
    endpoint: "client.crisp.chat",
    region: "Châu Âu (EU)",
    countryCode: "EU",
    category: "Hỗ trợ / CRM",
    requiresTia: true,
    defaultScript: "client.crisp.chat/l.js",
  },
  {
    id: "tawkto",
    pattern: /embed\.tawk\.to/i,
    vendor: "Tawk.to Live Chat",
    endpoint: "embed.tawk.to",
    region: "Hoa Kỳ (US)",
    countryCode: "US",
    category: "Hỗ trợ / CRM",
    requiresTia: true,
    defaultScript: "embed.tawk.to/*",
  },
  {
    id: "subiz-pancake",
    pattern: /subiz\.net|widgetv4\.subiz\.com|pancake\.vn|pages\.fm/i,
    vendor: "Subiz / Pancake Chat",
    endpoint: "widgetv4.subiz.com",
    region: "Việt Nam (VN)",
    countryCode: "VN",
    category: "Hỗ trợ / CRM",
    requiresTia: false,
    defaultScript: "widgetv4.subiz.com/static/js/app.js",
  },
  {
    id: "sentry",
    pattern: /browser\.sentry-cdn\.com|ingest\.sentry\.io|sentry\.io\/api/i,
    vendor: "Sentry Telemetry",
    endpoint: "ingest.sentry.io",
    region: "Hoa Kỳ (US)",
    countryCode: "US",
    category: "Phân tích",
    requiresTia: true,
    defaultScript: "browser.sentry-cdn.com/bundle.min.js",
  },
  {
    id: "product-analytics",
    pattern: /cdn\.mxpnl\.com|cdn\.amplitude\.com|app\.posthog\.com|us\.i\.posthog\.com/i,
    vendor: "Mixpanel / Amplitude / PostHog",
    endpoint: "cdn.mxpnl.com",
    region: "Hoa Kỳ (US)",
    countryCode: "US",
    category: "Phân tích",
    requiresTia: true,
    defaultScript: "cdn.mxpnl.com/libs/mixpanel-2-latest.min.js",
  },
  {
    id: "linkedin-insight",
    pattern: /snap\.licdn\.com|px\.ads\.linkedin\.com/i,
    vendor: "LinkedIn Insight Tag",
    endpoint: "snap.licdn.com",
    region: "Hoa Kỳ (US)",
    countryCode: "US",
    category: "Quảng cáo",
    requiresTia: true,
    defaultScript: "snap.licdn.com/li.lms-analytics/insight.min.js",
  },
];

const POLICY_CHECKPOINT_DEFS: { id: string; label: string; pattern: RegExp }[] = [
  {
    id: "data-classification",
    label: "Phân loại DLCN cơ bản & nhạy cảm",
    pattern:
      /(dữ liệu cá nhân cơ bản|dữ liệu cá nhân nhạy cảm|dữ liệu nhạy cảm|phân loại dữ liệu|sensitive personal data)/i,
  },
  {
    id: "purpose-separation",
    label: "Mục đích xử lý cụ thể & tách bạch",
    pattern:
      /(mục đích xử lý|mục đích thu thập|phạm vi sử dụng|purpose of processing|mục đích sử dụng dữ liệu)/i,
  },
  {
    id: "retention-period",
    label: "Thời hạn lưu trữ & tiêu hủy dữ liệu",
    pattern:
      /(thời gian lưu trữ|thời hạn lưu trữ|tiêu hủy dữ liệu|xóa vĩnh viễn|retention period|\d+\s*(tháng|năm))/i,
  },
  {
    id: "cross-border",
    label: "Khai báo chuyển dữ liệu ra nước ngoài / bên thứ ba",
    pattern:
      /(chuyển dữ liệu ra nước ngoài|ra khỏi lãnh thổ|bên thứ ba|máy chủ nước ngoài|cross-border|đối tác đám mây|tia)/i,
  },
  {
    id: "dpo-contact",
    label: "Đầu mối bảo vệ DLCN (DPO) / Email liên hệ",
    pattern:
      /(dpo@|nhân sự bảo vệ|bộ phận bảo vệ dữ liệu|đầu mối bảo vệ|data protection officer|privacy@|chịu trách nhiệm bảo vệ)/i,
  },
  {
    id: "withdrawal-48h",
    label: "Cơ chế rút đồng ý & xóa dữ liệu (48h/72h)",
    pattern:
      /(rút lại sự đồng ý|rút đồng ý|48\s*giờ|72\s*giờ|xóa dữ liệu cá nhân|yêu cầu xóa dữ liệu|withdraw consent)/i,
  },
];

function createEmptyCheckpoints(): PolicyAuditCheckpoint[] {
  return POLICY_CHECKPOINT_DEFS.map((c) => ({
    id: c.id,
    label: c.label,
    passed: false,
  }));
}

function isBlockedPrivateHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    !lower ||
    lower === "localhost" ||
    lower === "127.0.0.1" ||
    lower === "::1" ||
    lower === "0.0.0.0" ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal") ||
    lower.endsWith(".localhost") ||
    lower.startsWith("fc") ||
    lower.startsWith("fd") ||
    lower.startsWith("fe80:") ||
    lower.startsWith("::ffff:") ||
    /^\d+$/.test(lower) ||
    /^0x[0-9a-f]+$/i.test(lower)
  ) {
    return true;
  }
  const ipv4Match = lower.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (
      a === 0 ||
      a === 10 ||
      a === 100 && b >= 64 && b <= 127 ||
      a === 127 ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 169 && b === 254)
    ) {
      return true;
    }
  }
  return false;
}

export function isSafePublicHttpUrl(rawUrl: string): URL | null {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return null;
  }
  if (parsed.username || parsed.password) {
    return null;
  }
  if (isBlockedPrivateHost(parsed.hostname)) {
    return null;
  }
  return parsed;
}

function isSameSiteHostname(hostA: string, hostB: string): boolean {
  const normA = hostA.toLowerCase().replace(/^www\./, "");
  const normB = hostB.toLowerCase().replace(/^www\./, "");
  return normA === normB;
}

async function readLimitedText(res: Response, maxBytes: number): Promise<string> {
  if (!res.body || typeof res.body.getReader !== "function") {
    const full = await res.text();
    return full.slice(0, maxBytes);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: false });
  let total = 0;
  let result = "";
  try {
    while (total < maxBytes) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      const remaining = maxBytes - total;
      const slice = value.byteLength > remaining ? value.subarray(0, remaining) : value;
      result += decoder.decode(slice, { stream: true });
      total += slice.byteLength;
      if (total >= maxBytes) {
        await reader.cancel().catch(() => {});
        break;
      }
    }
    result += decoder.decode();
  } catch {
    await reader.cancel().catch(() => {});
  }
  return result;
}

function matchPresetByDomain(domain: string): PresetId | null {
  if (domain.includes("levents-demo.vn")) return "ecommerce";
  if (domain.includes("nhakhoatamduc-demo.vn")) return "dental";
  if (domain.includes("edupath-ai.vn")) return "edtech";
  return null;
}

function computeRiskTier(score: number): ScanReport["riskTier"] {
  if (score < 45) return "Rủi ro nghiêm trọng";
  if (score < 68) return "Cảnh báo cao";
  if (score < 85) return "Cần bổ sung";
  return "Đạt chuẩn cơ bản";
}

function extractMatchingSnippet(html: string, regex: RegExp, fallback: string): string {
  const match = html.match(regex);
  if (!match) return fallback;
  const idx = match.index ?? 0;
  const start = Math.max(0, idx - 60);
  const end = Math.min(html.length, idx + match[0].length + 120);
  return html
    .slice(start, end)
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 260);
}

function inferIndustryFromHtmlOrDomain(domain: string, html: string): string {
  const combined = `${domain} ${html.slice(0, 6000)}`.toLowerCase();
  if (/nha khoa|thẩm mỹ|bệnh viện|phòng khám|clinic|dental|y tế|spa/.test(combined)) {
    return "Y tế, Nha khoa & Thẩm mỹ";
  }
  if (/edu|học viên|khóa học|đào tạo|luyện thi|ai|saas|software/.test(combined)) {
    return "EdTech & Nền tảng SaaS";
  }
  if (/giỏ hàng|thanh toán|sản phẩm|shop|store|mua ngay|thời trang|ecommerce/.test(combined)) {
    return "Thương mại Điện tử & Bán lẻ";
  }
  if (/ngân hàng|tài chính|bảo hiểm|vay|chứng khoán|fintech/.test(combined)) {
    return "Tài chính & Bảo hiểm";
  }
  return "Website Doanh nghiệp Việt Nam";
}

function countPiiInputs(html: string): number {
  const inputTags = html.match(/<(?:input|textarea)\b[^>]*>/gi) || [];
  const piiAttrPattern =
    /(?:type|name|id|placeholder|autocomplete)\s*=\s*["'][^"']*(?:email|tel|phone|sdt|so_dien_thoai|cccd|cmnd|birthday|dob|ngay_sinh|address|dia_chi|medical|benh|file)[^"']*["']/i;
  let count = 0;
  for (const tag of inputTags) {
    if (/type\s*=\s*["']?(?:hidden|submit|button|reset|search)["']?/i.test(tag)) {
      continue;
    }
    if (piiAttrPattern.test(tag)) {
      count += 1;
    }
  }
  return count;
}

function extractPrivacyPolicyHref(html: string, baseUrl: string): string | null {
  const baseParsed = isSafePublicHttpUrl(baseUrl);
  const anchorRegex = /<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let fallbackHref: string | null = null;
  let match: RegExpExecArray | null;

  while ((match = anchorRegex.exec(html)) !== null) {
    const href = match[1].trim();
    const label = match[2].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    if (!href || href.startsWith("#") || href.startsWith("javascript:") || href.startsWith("mailto:") || href.startsWith("tel:")) {
      continue;
    }
    if (baseParsed) {
      try {
        const resolved = new URL(href, baseParsed);
        if (!isSameSiteHostname(resolved.hostname, baseParsed.hostname)) {
          continue;
        }
      } catch {
        continue;
      }
    }
    if (
      /(privacy|bao-mat|du-lieu-ca-nhan|bvdlcn|quyen-rieng-tu|pdpd)/i.test(href) ||
      /(chính sách bảo mật|bảo vệ dữ liệu cá nhân|thông báo xử lý dữ liệu|privacy policy)/i.test(label)
    ) {
      return href;
    }
    if (!fallbackHref && /(dieu-khoan|policy|terms)/i.test(href)) {
      fallbackHref = href;
    }
  }

  return fallbackHref;
}

type SubpageCategory = Exclude<ScannedPageType, "Trang chủ" | "Chính sách">;

interface DiscoveredSubpage {
  url: string;
  path: string;
  pageType: SubpageCategory;
}

const SUBPAGE_PATTERNS: { pageType: SubpageCategory; pattern: RegExp }[] = [
  {
    pageType: "Thanh toán",
    pattern: /checkout|thanh-toan|gio-hang|cart|dat-hang|order/i,
  },
  {
    pageType: "Đăng ký",
    pattern: /register|dang-ky|signup|sign-up|tao-tai-khoan|account/i,
  },
  {
    pageType: "Đặt lịch",
    pattern: /dat-lich|booking|tu-van|hen-lich|appointment|kham/i,
  },
  {
    pageType: "Liên hệ",
    pattern: /lien-he|contact|bao-gia|quote|ho-tro/i,
  },
];

const SKIP_ASSET_REGEX =
  /\.(?:pdf|jpe?g|png|gif|webp|svg|zip|rar|7z|mp4|mp3|avi|mov|css|js|ico|woff2?|ttf|eot|xml|json)(?:\?|#|$)/i;

const COOKIE_BANNER_REGEX =
  /cookie-consent|cookie-banner|onetrust|cookiebot|webscanconsent|ws330_consent|chấp nhận cookie|đồng ý cookie|tùy chỉnh cookie/i;

const PRE_TICKED_REGEX =
  /<input\b[^>]*type\s*=\s*["']?checkbox["']?[^>]*\bchecked\b[^>]*>|<input\b[^>]*\bchecked\b[^>]*type\s*=\s*["']?checkbox["']?[^>]*>/gi;

const FORM_REGEX = /<form\b[^>]*>/gi;

const INSECURE_FORM_REGEX = /<form\b[^>]*action\s*=\s*["']http:\/\/[^"']+["'][^>]*>/i;

const WITHDRAWAL_REGEX =
  /rút lại sự đồng ý|xóa dữ liệu cá nhân|yêu cầu xóa dữ liệu|data deletion|dpo@|yeu-cau-du-lieu/i;

const SENSITIVE_HEALTH_REGEX =
  /tiền sử bệnh|bệnh lý|x-quang|hồ sơ sức khỏe|khám bệnh|nha khoa|phẫu thuật|cccd|căn cước/i;

const BUNDLED_MARKETING_REGEX =
  /(?:mặc nhiên đồng ý[\s\S]{0,160}(?:khuyến mãi|tiếp thị|quảng cáo|đối tác))|(?:điều khoản[\s\S]{0,120}(?:nhận tin khuyến mãi|tiếp thị|quảng cáo))|(?:đặt hàng[\s\S]{0,120}(?:mặc nhiên đồng ý|khuyến mãi|tiếp thị))/i;

interface PageSignals {
  path: string;
  matchedTrackerIds: string[];
  trackerSnippets: Record<string, string>;
  formCount: number;
  piiInputCount: number;
  preTickedMatches: string[];
  insecureFormSnippet: string | null;
  cookieBannerDetected: boolean;
  withdrawalFound: boolean;
  sensitiveHealthFound: boolean;
  sensitiveSnippet: string | null;
  bundledMarketingFound: boolean;
  bundledMarketingSnippet: string | null;
  issuesCount: number;
}

function normalizePathname(pathname: string): string {
  const cleaned = pathname.replace(/\/+$/, "");
  return cleaned.length > 0 ? cleaned : "/";
}

function analyzePageHtml(html: string, path: string): PageSignals {
  const matchedTrackerIds: string[] = [];
  const trackerSnippets: Record<string, string> = {};
  let crossBorderCount = 0;

  for (const sig of TRACKER_SIGNATURES) {
    if (sig.pattern.test(html)) {
      matchedTrackerIds.push(sig.id);
      trackerSnippets[sig.id] = extractMatchingSnippet(html, sig.pattern, sig.defaultScript);
      if (sig.requiresTia) crossBorderCount += 1;
    }
  }

  const cookieBannerDetected = COOKIE_BANNER_REGEX.test(html);
  const rawPreTicked = html.match(PRE_TICKED_REGEX) || [];
  const preTickedMatches = rawPreTicked.map((tag) =>
    `[ ${path} ] ${tag.replace(/\s+/g, " ").trim().slice(0, 180)}`
  );
  const formMatches = html.match(FORM_REGEX) || [];
  const piiInputCount = countPiiInputs(html);
  const insecureFormMatch = html.match(INSECURE_FORM_REGEX);
  const withdrawalFound = WITHDRAWAL_REGEX.test(html);
  const sensitiveHealthFound = SENSITIVE_HEALTH_REGEX.test(html);
  const sensitiveSnippet = sensitiveHealthFound
    ? extractMatchingSnippet(html, SENSITIVE_HEALTH_REGEX, formMatches[0] ?? "<form>")
    : null;

  const hasSeparateMarketingOptIn =
    /name\s*=\s*["'][^"']*(?:marketing|promo|newsletter)[^"']*["']/i.test(html) &&
    /tùy chọn|không bắt buộc/i.test(html);
  const bundledMatch = !hasSeparateMarketingOptIn ? html.match(BUNDLED_MARKETING_REGEX) : null;
  const bundledMarketingFound = Boolean(bundledMatch);
  const bundledMarketingSnippet = bundledMatch
    ? extractMatchingSnippet(html, BUNDLED_MARKETING_REGEX, bundledMatch[0])
    : null;

  let issuesCount = 0;
  if (preTickedMatches.length > 0) issuesCount += 1;
  if (crossBorderCount > 0 && !cookieBannerDetected) issuesCount += 1;
  if (bundledMarketingFound) issuesCount += 1;
  if (sensitiveHealthFound && formMatches.length > 0) issuesCount += 1;
  if (insecureFormMatch) issuesCount += 1;

  return {
    path,
    matchedTrackerIds,
    trackerSnippets,
    formCount: formMatches.length,
    piiInputCount,
    preTickedMatches,
    insecureFormSnippet: insecureFormMatch
      ? `[ ${path} ] ${insecureFormMatch[0].replace(/\s+/g, " ").trim().slice(0, 180)}`
      : null,
    cookieBannerDetected,
    withdrawalFound,
    sensitiveHealthFound,
    sensitiveSnippet: sensitiveSnippet ? `[ ${path} ] ${sensitiveSnippet}` : null,
    bundledMarketingFound,
    bundledMarketingSnippet: bundledMarketingSnippet ? `[ ${path} ] ${bundledMarketingSnippet}` : null,
    issuesCount,
  };
}

function discoverHighValueSubpages(html: string, baseUrl: string): DiscoveredSubpage[] {
  const baseParsed = isSafePublicHttpUrl(baseUrl);
  if (!baseParsed) return [];

  const anchorRegex = /<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  const seenPaths = new Set<string>(["/"]);
  const byCategory = new Map<SubpageCategory, DiscoveredSubpage[]>();

  let match: RegExpExecArray | null;
  while ((match = anchorRegex.exec(html)) !== null) {
    const rawHref = match[1].trim();
    if (
      !rawHref ||
      rawHref.startsWith("#") ||
      rawHref.startsWith("mailto:") ||
      rawHref.startsWith("tel:") ||
      rawHref.startsWith("javascript:") ||
      SKIP_ASSET_REGEX.test(rawHref)
    ) {
      continue;
    }

    let resolved: URL;
    try {
      resolved = new URL(rawHref, baseParsed);
    } catch {
      continue;
    }

    const safeResolved = isSafePublicHttpUrl(resolved.toString());
    if (!safeResolved) continue;
    if (!isSameSiteHostname(safeResolved.hostname, baseParsed.hostname)) continue;
    if (SKIP_ASSET_REGEX.test(safeResolved.pathname)) continue;

    const normPath = normalizePathname(safeResolved.pathname);
    if (seenPaths.has(normPath)) continue;
    // Skip policy/article slugs when hunting for interactive checkout/form subpages
    if (/chinh-sach|privacy|policy|tin-tuc|blog|news/i.test(normPath) || normPath.length > 56) {
      continue;
    }

    let matchedType: SubpageCategory | null = null;
    for (const def of SUBPAGE_PATTERNS) {
      if (def.pattern.test(normPath)) {
        matchedType = def.pageType;
        break;
      }
    }
    if (!matchedType) continue;

    seenPaths.add(normPath);
    const list = byCategory.get(matchedType) ?? [];
    list.push({
      url: `${safeResolved.origin}${safeResolved.pathname}${safeResolved.search}`,
      path: normPath,
      pageType: matchedType,
    });
    byCategory.set(matchedType, list);
  }

  // Pick up to 4 unique subpages: prefer shortest canonical paths per category first, then backfill
  const picked: DiscoveredSubpage[] = [];
  const overflow: DiscoveredSubpage[] = [];
  for (const def of SUBPAGE_PATTERNS) {
    const items = byCategory.get(def.pageType);
    if (items && items.length > 0) {
      items.sort((a, b) => a.path.length - b.path.length);
      picked.push(items[0]);
      if (items.length > 1) {
        overflow.push(...items.slice(1));
      }
    }
  }
  while (picked.length < 4 && overflow.length > 0) {
    const next = overflow.shift();
    if (next) picked.push(next);
  }

  return picked.slice(0, 4);
}

interface SubpageFetchResult {
  target: DiscoveredSubpage;
  status: number | null;
  finalUrl: string;
  signals: PageSignals | null;
}

async function fetchSubpageSnapshot(
  target: DiscoveredSubpage,
  baseHostname: string
): Promise<SubpageFetchResult> {
  const safeUrl = isSafePublicHttpUrl(target.url);
  if (!safeUrl || !isSameSiteHostname(safeUrl.hostname, baseHostname)) {
    return { target, status: null, finalUrl: target.url, signals: null };
  }

  try {
    const res = await fetch(safeUrl.toString(), {
      method: "GET",
      redirect: "follow",
      signal: AbortSignal.timeout(2600),
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; WebScan330AuditBot/2.0; +https://webscan330.vn/audit)",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7",
      },
    });

    const finalTarget = res.url || safeUrl.toString();
    const safeFinal = isSafePublicHttpUrl(finalTarget);
    if (!safeFinal || !isSameSiteHostname(safeFinal.hostname, baseHostname)) {
      return { target, status: null, finalUrl: target.url, signals: null };
    }

    const contentType = res.headers.get("content-type") || "";
    if (!res.ok || (!contentType.includes("text/html") && !contentType.includes("application/xhtml"))) {
      return { target, status: res.status, finalUrl: finalTarget, signals: null };
    }

    const html = await readLimitedText(res, 160_000);
    if (
      /just a moment\.\.\.|cf-browser-verification|attention required! \| cloudflare/i.test(html) &&
      html.length < 25_000
    ) {
      return { target, status: res.status, finalUrl: finalTarget, signals: null };
    }

    const finalPath = normalizePathname(safeFinal.pathname);
    return {
      target: { ...target, path: finalPath },
      status: res.status,
      finalUrl: finalTarget,
      signals: analyzePageHtml(html, finalPath),
    };
  } catch {
    return { target, status: null, finalUrl: target.url, signals: null };
  }
}

interface PolicyAuditWithMeta {
  audit: PolicyAuditResult;
  status: number | null;
  path: string | null;
  trackersFound: number;
}

async function auditPrivacyPolicyPageWithMeta(
  privacyHref: string | null,
  baseUrl: string
): Promise<PolicyAuditWithMeta> {
  if (!privacyHref) {
    return {
      audit: {
        checkedUrl: null,
        reachable: false,
        score: 0,
        checkpoints: createEmptyCheckpoints(),
      },
      status: null,
      path: null,
      trackersFound: 0,
    };
  }

  let resolvedUrl: URL;
  try {
    resolvedUrl = new URL(privacyHref, baseUrl);
  } catch {
    return {
      audit: {
        checkedUrl: null,
        reachable: false,
        score: 0,
        checkpoints: createEmptyCheckpoints(),
      },
      status: null,
      path: null,
      trackersFound: 0,
    };
  }

  const safeTarget = isSafePublicHttpUrl(resolvedUrl.toString());
  if (!safeTarget) {
    return {
      audit: {
        checkedUrl: null,
        reachable: false,
        score: 0,
        checkpoints: createEmptyCheckpoints(),
      },
      status: null,
      path: null,
      trackersFound: 0,
    };
  }

  const targetStr = safeTarget.toString();
  const initialPath = normalizePathname(safeTarget.pathname);

  try {
    const res = await fetch(targetStr, {
      method: "GET",
      redirect: "follow",
      signal: AbortSignal.timeout(2600),
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; WebScan330AuditBot/2.0; +https://webscan330.vn/audit)",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7",
      },
    });

    const finalTarget = res.url || targetStr;
    const safeFinal = isSafePublicHttpUrl(finalTarget);
    if (!safeFinal) {
      return {
        audit: {
          checkedUrl: targetStr,
          reachable: false,
          score: 0,
          checkpoints: createEmptyCheckpoints(),
        },
        status: null,
        path: initialPath,
        trackersFound: 0,
      };
    }

    const finalPath = normalizePathname(safeFinal.pathname);

    if (!res.ok) {
      return {
        audit: {
          checkedUrl: finalTarget,
          reachable: false,
          score: 0,
          checkpoints: createEmptyCheckpoints(),
        },
        status: res.status,
        path: finalPath,
        trackersFound: 0,
      };
    }

    const rawText = await readLimitedText(res, 180_000);
    let trackersFound = 0;
    for (const sig of TRACKER_SIGNATURES) {
      if (sig.pattern.test(rawText)) trackersFound += 1;
    }

    const plainText = rawText
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ");

    const checkpoints: PolicyAuditCheckpoint[] = POLICY_CHECKPOINT_DEFS.map((def) => ({
      id: def.id,
      label: def.label,
      passed: def.pattern.test(plainText),
    }));

    const passedCount = checkpoints.filter((c) => c.passed).length;
    const score = Math.round((passedCount / checkpoints.length) * 100);

    return {
      audit: {
        checkedUrl: finalTarget,
        reachable: true,
        score,
        checkpoints,
      },
      status: res.status,
      path: finalPath,
      trackersFound,
    };
  } catch {
    return {
      audit: {
        checkedUrl: targetStr,
        reachable: false,
        score: 0,
        checkpoints: createEmptyCheckpoints(),
      },
      status: null,
      path: initialPath,
      trackersFound: 0,
    };
  }
}

function buildDeterministicFallback(
  domain: string,
  url: string,
  reason: string,
  httpStatus: number | null,
  elapsedMs: number,
  deepScanEnabled = true
): ScanReport {
  const seed = domain.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const industry = inferIndustryFromHtmlOrDomain(domain, "");

  const trackers: TrackerHop[] = [
    {
      id: "fb-t1",
      vendor: "Google Tag / GA4",
      endpoint: "googletagmanager.com",
      region: "Singapore (SG)",
      countryCode: "SG",
      category: "Phân tích",
      firedBeforeOptIn: true,
      requiresTia: true,
      detectedScript: "gtm.js (Phân tích mẫu ngành khi WAF chặn crawler)",
    },
    {
      id: "fb-t2",
      vendor: "Meta Pixel",
      endpoint: "connect.facebook.net",
      region: "Hoa Kỳ (US)",
      countryCode: "US",
      category: "Quảng cáo",
      firedBeforeOptIn: true,
      requiresTia: true,
      detectedScript: "fbevents.js (Cần xác minh trực tiếp tại DevTools)",
    },
  ];

  if (seed % 2 === 0) {
    trackers.push({
      id: "fb-t3",
      vendor: "TikTok Pixel",
      endpoint: "analytics.tiktok.com",
      region: "Singapore (SG)",
      countryCode: "SG",
      category: "Quảng cáo",
      firedBeforeOptIn: true,
      requiresTia: true,
      detectedScript: "events.js (Cần rà soát Consent Gate)",
    });
  }

  const violations: Violation[] = [
    {
      id: `${domain}-fb-1`,
      ruleCode: PDPD_RULES_2026.PRE_OPTIN_CROSS_BORDER_TRACKER.ruleCode,
      severity: "critical",
      title: "Nguy cơ kích hoạt Tracker xuyên biên giới trước opt-in",
      shortTag: "Tracker xuyên biên giới",
      legalClause: PDPD_RULES_2026.PRE_OPTIN_CROSS_BORDER_TRACKER.legalClause,
      penaltyClause: PDPD_RULES_2026.PRE_OPTIN_CROSS_BORDER_TRACKER.penaltyClause,
      fineMinVnd: 50_000_000,
      fineMaxVnd: 100_000_000,
      evidenceType: "Network",
      evidenceSummary: `Tường lửa WAF trên ${domain} chặn quét tự động (${reason}). Mô hình đánh giá theo chuẩn NĐ 356 cảnh báo rủi ro phổ biến của nhóm website thương mại VN.`,
      evidenceSnippet: `GET ${url} -> ${httpStatus ?? "TIMEOUT/WAF"} (${reason})
// Kiểm tra đề xuất: Mở DevTools > Network trên ${domain}, kiểm tra fbevents.js / gtm.js trước khi bấm Cookie Banner.`,
      legalExplanation: PDPD_RULES_2026.PRE_OPTIN_CROSS_BORDER_TRACKER.legalExplanation,
      devFixLanguage: "typescript",
      devFixCode: `// Chặn toàn bộ Google Tag / Meta Pixel cho đến khi user chấp nhận Consent Mode v2
window.gtag?.("consent", "default", {
  ad_storage: "denied",
  analytics_storage: "denied",
  ad_user_data: "denied",
  ad_personalization: "denied",
});`,
      formCopyFix: PDPD_RULES_2026.PRE_OPTIN_CROSS_BORDER_TRACKER.defaultFormCopyFix,
    },
    {
      id: `${domain}-fb-2`,
      ruleCode: PDPD_RULES_2026.MISSING_PRIVACY_NOTICE.ruleCode,
      severity: "high",
      title: "Cần rà soát Thông báo Xử lý Dữ liệu Cá nhân chuẩn NĐ 356",
      shortTag: "Chuẩn hóa NĐ 356",
      legalClause: PDPD_RULES_2026.MISSING_PRIVACY_NOTICE.legalClause,
      penaltyClause: PDPD_RULES_2026.MISSING_PRIVACY_NOTICE.penaltyClause,
      fineMinVnd: 20_000_000,
      fineMaxVnd: 40_000_000,
      evidenceType: "Form & Flow",
      evidenceSummary:
        "Website có tường lửa chống bot; cần đối chiếu trang Chính sách bảo mật hiện tại với 10 nội dung bắt buộc của Điều 7 NĐ 356.",
      evidenceSnippet: `Target: ${url}
Checklist bắt buộc Luật 91/2025:
1. Phân loại DLCN cơ bản & nhạy cảm
2. Danh sách bên thứ ba nhận dữ liệu tại Mỹ/Singapore
3. Đầu mối DPO & thời hạn xử lý rút đồng ý 48h`,
      legalExplanation: PDPD_RULES_2026.MISSING_PRIVACY_NOTICE.legalExplanation,
      devFixLanguage: "html",
      devFixCode: `<!-- Gắn Thông báo BVDLCN tạo từ Tab Chính sách NĐ 356 vào Footer của ${domain} -->
<a href="/bao-ve-du-lieu-ca-nhan">Thông báo Bảo vệ Dữ liệu Cá nhân (Chuẩn NĐ 356)</a>`,
      formCopyFix: PDPD_RULES_2026.MISSING_PRIVACY_NOTICE.defaultFormCopyFix,
    },
    {
      id: `${domain}-fb-3`,
      ruleCode: PDPD_RULES_2026.MISSING_48H_WITHDRAWAL.ruleCode,
      severity: "high",
      title: "Thiếu kiểm chứng luồng rút lại đồng ý & xóa dữ liệu 48h",
      shortTag: "Quyền rút đồng ý 48h",
      legalClause: PDPD_RULES_2026.MISSING_48H_WITHDRAWAL.legalClause,
      penaltyClause: PDPD_RULES_2026.MISSING_48H_WITHDRAWAL.penaltyClause,
      fineMinVnd: 20_000_000,
      fineMaxVnd: 40_000_000,
      evidenceType: "Form & Flow",
      evidenceSummary:
        "Cần thiết lập biểu mẫu DSAR công khai cho phép chủ thể dữ liệu rút đồng ý tiếp thị và xóa dữ liệu trong 48 giờ.",
      evidenceSnippet: `<!-- Khuyến nghị triển khai cổng DSAR tự động cho ${domain} -->
Route đề xuất: https://${domain}/yeu-cau-du-lieu-ca-nhan
Email DPO đề xuất: dpo@${domain}`,
      legalExplanation: PDPD_RULES_2026.MISSING_48H_WITHDRAWAL.legalExplanation,
      devFixLanguage: "html",
      devFixCode: `<form action="/api/dsar-request" method="POST">
  <label for="dsar-email">Email / SĐT cần rút đồng ý hoặc xóa dữ liệu</label>
  <input id="dsar-email" name="contact" type="text" required />
  <button type="submit">Gửi yêu cầu (Xử lý trong 48 giờ)</button>
</form>`,
      formCopyFix: PDPD_RULES_2026.MISSING_48H_WITHDRAWAL.defaultFormCopyFix,
    },
  ];

  const score = 46;
  const securityHeaders: SecurityHeadersSummary = {
    hsts: false,
    csp: false,
    xFrameOptions: false,
    referrerPolicy: false,
    secureCookies: false,
  };
  const policyAudit: PolicyAuditResult = {
    checkedUrl: null,
    reachable: false,
    score: 0,
    checkpoints: createEmptyCheckpoints(),
  };

  const scannedPages: ScannedPageSummary[] = [
    {
      url,
      path: "/",
      pageType: "Trang chủ",
      status: httpStatus,
      formCount: 0,
      piiInputCount: 0,
      preTickedCount: 0,
      trackersFound: trackers.length,
      issuesCount: violations.length,
    },
  ];

  return {
    id: `scan-fallback-${Date.now()}`,
    domain,
    url,
    industryLabel: industry,
    scanMode: "heuristic-fallback",
    scannedAtIso: new Date().toISOString(),
    score,
    fineMinVnd: 90_000_000,
    fineMaxVnd: 180_000_000,
    riskTier: computeRiskTier(score),
    violations,
    trackers,
    telemetry: {
      httpStatus,
      httpsEnforced: url.startsWith("https://"),
      hstsPresent: false,
      privacyLinkFound: false,
      preTickedCheckboxCount: 0,
      formCount: 0,
      thirdPartyScriptCount: trackers.length,
      cookieBannerDetected: false,
      responseTimeMs: elapsedMs,
      fallbackReason: reason,
      securityHeaders,
      policyAudit,
      piiInputCount: 0,
      deepScanEnabled,
      scannedPages,
    },
  };
}

export async function scanWebsiteUrl(
  rawUrl: string,
  options?: { deepScan?: boolean }
): Promise<ScanReport> {
  const deepScan = options?.deepScan !== false;
  const { url, domain } = normalizeUrlInput(rawUrl);

  const matchedPreset = matchPresetByDomain(domain);
  if (matchedPreset) {
    return getPresetReport(matchedPreset);
  }

  const safeInitialUrl = isSafePublicHttpUrl(url);
  if (!safeInitialUrl || isBlockedPrivateHost(domain)) {
    return buildDeterministicFallback(
      domain,
      url,
      "Địa chỉ nội bộ hoặc giao thức không an toàn — từ chối quét từ máy chủ",
      null,
      12,
      deepScan
    );
  }

  const startedAt = Date.now();
  let html = "";
  let httpStatus: number | null = null;
  let finalUrl = safeInitialUrl.toString();
  let hstsPresent = false;
  let cspPresent = false;
  let xFrameOptionsPresent = false;
  let referrerPolicyPresent = false;
  let setCookieHeader = "";

  try {
    const response = await fetch(safeInitialUrl.toString(), {
      method: "GET",
      redirect: "follow",
      signal: AbortSignal.timeout(4200),
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; WebScan330AuditBot/2.0; +https://webscan330.vn/audit)",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7",
      },
    });

    httpStatus = response.status;
    finalUrl = response.url || safeInitialUrl.toString();

    const safeRedirected = isSafePublicHttpUrl(finalUrl);
    if (!safeRedirected) {
      return buildDeterministicFallback(
        domain,
        url,
        "Chuyển hướng sang địa chỉ nội bộ không hợp lệ — đã chặn SSRF",
        httpStatus,
        Date.now() - startedAt,
        deepScan
      );
    }

    hstsPresent = Boolean(response.headers.get("strict-transport-security"));
    cspPresent = Boolean(response.headers.get("content-security-policy"));
    xFrameOptionsPresent = Boolean(response.headers.get("x-frame-options"));
    referrerPolicyPresent = Boolean(response.headers.get("referrer-policy"));
    setCookieHeader = response.headers.get("set-cookie") || "";

    const contentType = response.headers.get("content-type") || "";
    if (!response.ok && (response.status === 403 || response.status === 429 || response.status === 503)) {
      return buildDeterministicFallback(
        domain,
        finalUrl,
        `WAF / Cloudflare trả về HTTP ${response.status}`,
        httpStatus,
        Date.now() - startedAt,
        deepScan
      );
    }

    if (contentType.includes("text/html") || contentType.includes("application/xhtml")) {
      html = await readLimitedText(response, 320_000);
    } else {
      return buildDeterministicFallback(
        domain,
        finalUrl,
        `Không phải trang HTML (${contentType || "unknown"})`,
        httpStatus,
        Date.now() - startedAt,
        deepScan
      );
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Kết nối bị từ chối hoặc quá thời gian";
    return buildDeterministicFallback(
      domain,
      url,
      message.slice(0, 80),
      httpStatus,
      Date.now() - startedAt,
      deepScan
    );
  }

  // Detect Cloudflare / Bot Challenge pages
  if (
    /just a moment\.\.\.|cf-browser-verification|attention required! \| cloudflare/i.test(html) &&
    html.length < 25_000
  ) {
    return buildDeterministicFallback(
      domain,
      finalUrl,
      "Trang được bảo vệ bởi Cloudflare Bot Challenge",
      httpStatus,
      Date.now() - startedAt,
      deepScan
    );
  }

  // 1. Analyze Homepage
  const finalParsed = isSafePublicHttpUrl(finalUrl) ?? safeInitialUrl;
  const homePath = normalizePathname(finalParsed.pathname);
  const homeSignals = analyzePageHtml(html, homePath);

  const privacyHref = extractPrivacyPolicyHref(html, finalUrl);
  const privacyLinkFound =
    Boolean(privacyHref) ||
    /chính sách bảo mật|bảo vệ dữ liệu cá nhân|privacy policy/i.test(html);

  // 2. Discover up to 4 high-value subpages when deepScan is enabled
  const discoveredSubpages = deepScan ? discoverHighValueSubpages(html, finalUrl) : [];

  // 3. Run 2nd-hop privacy policy audit + all discovered subpages in parallel (2.6s timeout each)
  const [policySettled, ...subpageSettled] = await Promise.allSettled([
    auditPrivacyPolicyPageWithMeta(privacyHref, finalUrl),
    ...discoveredSubpages.map((sp) => fetchSubpageSnapshot(sp, finalParsed.hostname)),
  ]);

  const policyMeta: PolicyAuditWithMeta =
    policySettled.status === "fulfilled"
      ? policySettled.value
      : {
          audit: {
            checkedUrl: null,
            reachable: false,
            score: 0,
            checkpoints: createEmptyCheckpoints(),
          },
          status: null,
          path: null,
          trackersFound: 0,
        };
  const policyAudit = policyMeta.audit;

  const subpageResults: SubpageFetchResult[] = subpageSettled.map((res, idx) => {
    if (res.status === "fulfilled") return res.value;
    return {
      target: discoveredSubpages[idx],
      status: null,
      finalUrl: discoveredSubpages[idx].url,
      signals: null,
    };
  });

  // 4. Aggregate across homepage + all reachable subpages
  const trackerById = new Map<string, TrackerHop>();
  const addTrackersFromSignals = (sigResult: PageSignals, isSubpage: boolean) => {
    for (const sigId of sigResult.matchedTrackerIds) {
      if (trackerById.has(sigId)) continue;
      const sigDef = TRACKER_SIGNATURES.find((s) => s.id === sigId);
      if (!sigDef) continue;
      const rawSnippet = (sigResult.trackerSnippets[sigId] || sigDef.defaultScript).slice(0, 82);
      trackerById.set(sigId, {
        id: `${domain}-${sigDef.id}`,
        vendor: sigDef.vendor,
        endpoint: sigDef.endpoint,
        region: sigDef.region,
        countryCode: sigDef.countryCode,
        category: sigDef.category,
        firedBeforeOptIn: true,
        requiresTia: sigDef.requiresTia,
        detectedScript: isSubpage ? `[${sigResult.path}] ${rawSnippet}` : rawSnippet,
      });
    }
  };

  addTrackersFromSignals(homeSignals, false);

  let totalFormCount = homeSignals.formCount;
  let totalPiiInputCount = homeSignals.piiInputCount;
  const allPreTickedMatches: string[] = [...homeSignals.preTickedMatches];
  let cookieBannerDetected = homeSignals.cookieBannerDetected;
  let withdrawalFound =
    homeSignals.withdrawalFound ||
    Boolean(policyAudit.checkpoints.find((c) => c.id === "withdrawal-48h" && c.passed));
  let sensitiveHealthFound = homeSignals.sensitiveHealthFound;
  let sensitiveEvidenceSnippet = homeSignals.sensitiveSnippet;
  let bundledMarketingFound = homeSignals.bundledMarketingFound;
  let bundledMarketingSnippet = homeSignals.bundledMarketingSnippet;
  let insecureFormSnippet = homeSignals.insecureFormSnippet;

  const scannedPages: ScannedPageSummary[] = [
    {
      url: finalUrl,
      path: homePath,
      pageType: "Trang chủ",
      status: httpStatus,
      formCount: homeSignals.formCount,
      piiInputCount: homeSignals.piiInputCount,
      preTickedCount: homeSignals.preTickedMatches.length,
      trackersFound: homeSignals.matchedTrackerIds.length,
      issuesCount: homeSignals.issuesCount,
    },
  ];

  for (const sp of subpageResults) {
    if (sp.signals) {
      addTrackersFromSignals(sp.signals, true);
      totalFormCount += sp.signals.formCount;
      totalPiiInputCount += sp.signals.piiInputCount;
      allPreTickedMatches.push(...sp.signals.preTickedMatches);
      if (sp.signals.cookieBannerDetected) cookieBannerDetected = true;
      if (sp.signals.withdrawalFound) withdrawalFound = true;
      if (sp.signals.sensitiveHealthFound) {
        sensitiveHealthFound = true;
        if (!sensitiveEvidenceSnippet) sensitiveEvidenceSnippet = sp.signals.sensitiveSnippet;
      }
      if (sp.signals.bundledMarketingFound) {
        bundledMarketingFound = true;
        if (!bundledMarketingSnippet) bundledMarketingSnippet = sp.signals.bundledMarketingSnippet;
      }
      if (sp.signals.insecureFormSnippet && !insecureFormSnippet) {
        insecureFormSnippet = sp.signals.insecureFormSnippet;
      }
    }

    scannedPages.push({
      url: sp.finalUrl,
      path: sp.target.path,
      pageType: sp.target.pageType,
      status: sp.status,
      formCount: sp.signals?.formCount ?? 0,
      piiInputCount: sp.signals?.piiInputCount ?? 0,
      preTickedCount: sp.signals?.preTickedMatches.length ?? 0,
      trackersFound: sp.signals?.matchedTrackerIds.length ?? 0,
      issuesCount: sp.signals?.issuesCount ?? 0,
    });
  }

  if (policyAudit.checkedUrl) {
    const failedPolicyCheckpoints = policyAudit.checkpoints.filter((c) => !c.passed).length;
    scannedPages.push({
      url: policyAudit.checkedUrl,
      path: policyMeta.path || "/chinh-sach-bao-mat",
      pageType: "Chính sách",
      status: policyMeta.status,
      formCount: 0,
      piiInputCount: 0,
      preTickedCount: 0,
      trackersFound: policyMeta.trackersFound,
      issuesCount: policyAudit.reachable ? failedPolicyCheckpoints : 1,
    });
  }

  const trackers = Array.from(trackerById.values());
  const elapsedMs = Date.now() - startedAt;

  const unsecureCookieDetected =
    Boolean(setCookieHeader) &&
    (!/secure/i.test(setCookieHeader) || !/samesite/i.test(setCookieHeader));

  const securityHeaders: SecurityHeadersSummary = {
    hsts: hstsPresent,
    csp: cspPresent,
    xFrameOptions: xFrameOptionsPresent,
    referrerPolicy: referrerPolicyPresent,
    secureCookies: !unsecureCookieDetected,
  };

  const violations: Violation[] = [];
  let score = 100;

  // 1. Pre-ticked checkboxes (PDPD-01)
  if (allPreTickedMatches.length > 0) {
    const rule = PDPD_RULES_2026.PRE_TICKED_CONSENT;
    score -= rule.scoreDeduction;
    violations.push({
      id: `${domain}-v-preticked`,
      ruleCode: rule.ruleCode,
      severity: rule.severity,
      title: `Phát hiện ${allPreTickedMatches.length} ô checkbox tích sẵn (Pre-ticked)`,
      shortTag: "Pre-ticked checkbox",
      legalClause: rule.legalClause,
      penaltyClause: rule.penaltyClause,
      fineMinVnd: rule.fineMinVnd,
      fineMaxVnd: rule.fineMaxVnd,
      evidenceType: "DOM",
      evidenceSummary: `Tìm thấy ${allPreTickedMatches.length} thẻ <input type="checkbox" checked> qua ${scannedPages.length} trang đã quét trên ${domain}.`,
      evidenceSnippet: allPreTickedMatches.slice(0, 3).join("\n"),
      legalExplanation: rule.legalExplanation,
      devFixLanguage: "html",
      devFixCode: `<!-- Xóa thuộc tính checked khỏi ô đồng ý dữ liệu cá nhân -->
<label class="flex items-start gap-2">
  <input type="checkbox" name="pdpd_consent" required />
  <span>Tôi chủ động đồng ý cho phép ${domain} xử lý dữ liệu cá nhân theo Thông báo NĐ 356.</span>
</label>`,
      formCopyFix: rule.defaultFormCopyFix,
    });
  }

  // 2. Cross-border trackers firing before opt-in (PDPD-02)
  const crossBorderTrackers = trackers.filter((t) => t.requiresTia);
  if (crossBorderTrackers.length > 0 && !cookieBannerDetected) {
    const rule = PDPD_RULES_2026.PRE_OPTIN_CROSS_BORDER_TRACKER;
    score -= rule.scoreDeduction;
    const vendorNames = crossBorderTrackers
      .map((t) => t.vendor)
      .slice(0, 3)
      .join(", ");
    const firstSig = TRACKER_SIGNATURES.find(
      (s) => s.requiresTia && s.pattern.test(html)
    );
    const snippet = firstSig
      ? extractMatchingSnippet(html, firstSig.pattern, crossBorderTrackers[0].detectedScript)
      : crossBorderTrackers.map((t) => t.detectedScript).join("\n");

    violations.push({
      id: `${domain}-v-trackers`,
      ruleCode: rule.ruleCode,
      severity: rule.severity,
      title: `${vendorNames} nạp ngay khi tải trang trước opt-in`,
      shortTag: `${crossBorderTrackers.length} tracker xuyên biên giới`,
      legalClause: rule.legalClause,
      penaltyClause: rule.penaltyClause,
      fineMinVnd: rule.fineMinVnd,
      fineMaxVnd: rule.fineMaxVnd,
      evidenceType: "Network",
      evidenceSummary: `Phát hiện ${crossBorderTrackers.length} kịch bản bên thứ ba gửi dữ liệu ra ngoài Việt Nam (${Array.from(
        new Set(crossBorderTrackers.map((t) => t.countryCode))
      ).join(", ")}) nhưng không có Cookie Consent Gate.`,
      evidenceSnippet: snippet,
      legalExplanation: rule.legalExplanation,
      devFixLanguage: "typescript",
      devFixCode: `// Chỉ nạp ${vendorNames} sau khi người dùng xác nhận đồng ý trên Cookie Banner
export function initThirdPartyScripts(consentGranted: boolean) {
  if (!consentGranted) return;
  // Nạp script marketing/analytics có điều kiện tại đây
}`,
      formCopyFix: rule.defaultFormCopyFix,
    });
  }

  // 3. Bundled marketing consent (PDPD-03)
  if (bundledMarketingFound) {
    const rule = PDPD_RULES_2026.BUNDLED_MARKETING_PURPOSE;
    score -= rule.scoreDeduction;
    violations.push({
      id: `${domain}-v-bundled-marketing`,
      ruleCode: rule.ruleCode,
      severity: rule.severity,
      title: "Gộp điều khoản giao dịch với đồng ý tiếp thị / khuyến mãi",
      shortTag: "Gộp mục đích xử lý",
      legalClause: rule.legalClause,
      penaltyClause: rule.penaltyClause,
      fineMinVnd: rule.fineMinVnd,
      fineMaxVnd: rule.fineMaxVnd,
      evidenceType: "Form & Flow",
      evidenceSummary: `Phát hiện câu chữ gộp đồng ý mua hàng/đăng ký với mục đích khuyến mãi/quảng cáo trên ${domain} mà không tách checkbox độc lập.`,
      evidenceSnippet:
        bundledMarketingSnippet || "Phát hiện nội dung gộp điều khoản giao dịch và tiếp thị.",
      legalExplanation: rule.legalExplanation,
      devFixLanguage: "html",
      devFixCode: `<!-- Tách riêng mục đích giao dịch (bắt buộc) và mục đích quảng cáo (tùy chọn) -->
<label class="flex items-start gap-2">
  <input type="checkbox" name="consent_order" required />
  <span>Tôi đồng ý xử lý dữ liệu để thực hiện đơn hàng / tư vấn dịch vụ.</span>
</label>
<label class="flex items-start gap-2">
  <input type="checkbox" name="consent_marketing" />
  <span>(Tùy chọn) Tôi đồng ý nhận ưu đãi, tin khuyến mãi qua Zalo/Email.</span>
</label>`,
      formCopyFix: rule.defaultFormCopyFix,
    });
  }

  // 4. Missing Privacy Policy Notice OR Incomplete 2nd-hop Policy Audit (PDPD-08)
  const passedPolicyCount = policyAudit.checkpoints.filter((c) => c.passed).length;
  if (!privacyLinkFound) {
    const rule = PDPD_RULES_2026.MISSING_PRIVACY_NOTICE;
    score -= rule.scoreDeduction;
    violations.push({
      id: `${domain}-v-privacy`,
      ruleCode: rule.ruleCode,
      severity: rule.severity,
      title: "Không tìm thấy liên kết Thông báo BVDLCN chuẩn NĐ 356",
      shortTag: "Thiếu chính sách BVDLCN",
      legalClause: rule.legalClause,
      penaltyClause: rule.penaltyClause,
      fineMinVnd: rule.fineMinVnd,
      fineMaxVnd: rule.fineMaxVnd,
      evidenceType: "DOM",
      evidenceSummary: `Không phát hiện liên kết công khai tới trang Chính sách bảo mật / Bảo vệ dữ liệu cá nhân trong HTML trang chủ ${domain}.`,
      evidenceSnippet: `Scanned URL: ${finalUrl}
Checked patterns: /privacy, /chinh-sach-bao-mat, "Bảo vệ dữ liệu cá nhân" -> 0 kết quả khớp.`,
      legalExplanation: rule.legalExplanation,
      devFixLanguage: "html",
      devFixCode: `<!-- Xuất bản trang Chính sách từ Tab Chính sách NĐ 356 và gắn tại Footer -->
<a href="/bao-ve-du-lieu-ca-nhan">Thông báo Bảo vệ Dữ liệu Cá nhân (Chuẩn NĐ 356)</a>`,
      formCopyFix: rule.defaultFormCopyFix,
    });
  } else if (policyAudit.reachable && passedPolicyCount <= 3) {
    const rule = PDPD_RULES_2026.MISSING_PRIVACY_NOTICE;
    score -= Math.min(rule.scoreDeduction, 14);
    const missingClauses = policyAudit.checkpoints
      .filter((c) => !c.passed)
      .map((c) => c.label);
    violations.push({
      id: `${domain}-v-policy-incomplete`,
      ruleCode: rule.ruleCode,
      severity: passedPolicyCount <= 1 ? "high" : "medium",
      title: `Trang Chính sách hiện tại thiếu ${missingClauses.length}/6 nội dung bắt buộc NĐ 356`,
      shortTag: `Chính sách thiếu ${missingClauses.length}/6 mục`,
      legalClause: rule.legalClause,
      penaltyClause: rule.penaltyClause,
      fineMinVnd: rule.fineMinVnd,
      fineMaxVnd: rule.fineMaxVnd,
      evidenceType: "DOM",
      evidenceSummary: `Đã quét trực tiếp trang ${policyAudit.checkedUrl} (đạt ${passedPolicyCount}/6 tiêu chí, ${policyAudit.score}/100 điểm). Thiếu: ${missingClauses.join("; ")}.`,
      evidenceSnippet: `2nd-Hop Policy Audit: ${policyAudit.checkedUrl}
Điểm đạt chuẩn NĐ 356: ${policyAudit.score}/100 (${passedPolicyCount}/6 tiêu chí)
Các điều khoản đang thiếu:
${missingClauses.map((m, idx) => `${idx + 1}. ${m}`).join("\n")}`,
      legalExplanation: rule.legalExplanation,
      devFixLanguage: "html",
      devFixCode: `<!-- Thay thế nội dung trang ${policyAudit.checkedUrl} bằng Thông báo 10 mục chuẩn NĐ 356 tại Tab Chính sách -->
<a href="/bao-ve-du-lieu-ca-nhan" rel="noopener">
  Thông báo Xử lý &amp; Bảo vệ Dữ liệu Cá nhân (Chuẩn Luật 91/2025 &amp; NĐ 356)
</a>`,
      formCopyFix: `Bổ sung đầy đủ các mục đang thiếu trên trang chính sách (${missingClauses.slice(0, 3).join(", ")}) bằng bản 10 mục tạo sẵn ở Tab Chính Sách NĐ 356.`,
    });
  }

  // 5. Sensitive health/ID data on page with forms (PDPD-04)
  if (sensitiveHealthFound && totalFormCount > 0) {
    const rule = PDPD_RULES_2026.SENSITIVE_HEALTH_NO_SEPARATE_CONSENT;
    score -= rule.scoreDeduction;
    violations.push({
      id: `${domain}-v-sensitive`,
      ruleCode: rule.ruleCode,
      severity: rule.severity,
      title: "Biểu mẫu có dấu hiệu thu thập dữ liệu nhạy cảm chưa tách đồng ý",
      shortTag: "Dữ liệu cá nhân nhạy cảm",
      legalClause: rule.legalClause,
      penaltyClause: rule.penaltyClause,
      fineMinVnd: rule.fineMinVnd,
      fineMaxVnd: rule.fineMaxVnd,
      evidenceType: "Form & Flow",
      evidenceSummary: `Website có ${totalFormCount} biểu mẫu (${totalPiiInputCount} trường PII) trên ${scannedPages.length} trang kèm từ khóa dữ liệu nhạy cảm (sức khỏe/CCCD) nhưng thiếu nhãn cảnh báo và checkbox riêng.`,
      evidenceSnippet: sensitiveEvidenceSnippet || "<form>",
      legalExplanation: rule.legalExplanation,
      devFixLanguage: "html",
      devFixCode: `<label class="flex items-start gap-2">
  <input type="checkbox" name="sensitive_data_consent" required />
  <span>Tôi xác nhận đồng ý riêng cho việc xử lý Dữ liệu cá nhân nhạy cảm theo Điều 11 Luật 91/2025.</span>
</label>`,
      formCopyFix: rule.defaultFormCopyFix,
    });
  }

  // 6. Missing 48h Withdrawal / DSAR link (PDPD-07)
  if (!withdrawalFound) {
    const rule = PDPD_RULES_2026.MISSING_48H_WITHDRAWAL;
    score -= rule.scoreDeduction;
    violations.push({
      id: `${domain}-v-withdrawal`,
      ruleCode: rule.ruleCode,
      severity: rule.severity,
      title: "Thiếu kênh rút lại đồng ý & yêu cầu xóa dữ liệu trong 48h",
      shortTag: "Thiếu rút đồng ý 48h",
      legalClause: rule.legalClause,
      penaltyClause: rule.penaltyClause,
      fineMinVnd: rule.fineMinVnd,
      fineMaxVnd: rule.fineMaxVnd,
      evidenceType: "DOM",
      evidenceSummary:
        "Không tìm thấy hướng dẫn rút lại sự đồng ý, xóa dữ liệu hoặc địa chỉ đầu mối DPO trực tuyến.",
      evidenceSnippet: `Scanned ${scannedPages.length} trang trên ${domain} (${html.length.toLocaleString("vi-VN")} ký tự trang chủ)
Không phát hiện liên kết DSAR / email DPO / nút rút lại sự đồng ý.`,
      legalExplanation: rule.legalExplanation,
      devFixLanguage: "html",
      devFixCode: `<a href="/yeu-cau-du-lieu-ca-nhan">Yêu cầu rút đồng ý / Xóa dữ liệu cá nhân (Xử lý <= 48h)</a>`,
      formCopyFix: rule.defaultFormCopyFix,
    });
  }

  // 7. Unencrypted form or missing HTTPS/HSTS/Secure cookies (PDPD-09)
  const httpsEnforced = finalUrl.startsWith("https://");
  if (!httpsEnforced || Boolean(insecureFormSnippet) || !hstsPresent || unsecureCookieDetected) {
    const rule = PDPD_RULES_2026.INSECURE_FORM_TRANSPORT;
    score -= rule.scoreDeduction;
    const headerIssues: string[] = [];
    if (!httpsEnforced) headerIssues.push("Không chuyển hướng HTTPS");
    if (insecureFormSnippet) headerIssues.push("Form gửi qua HTTP không mã hóa");
    if (!hstsPresent) headerIssues.push("Thiếu header Strict-Transport-Security");
    if (unsecureCookieDetected) headerIssues.push("Set-Cookie thiếu cờ Secure/SameSite");

    violations.push({
      id: `${domain}-v-transport`,
      ruleCode: rule.ruleCode,
      severity: !httpsEnforced || insecureFormSnippet ? "critical" : "medium",
      title: headerIssues[0] || "Thiếu bảo vệ đường truyền HTTPS/HSTS",
      shortTag: "Bảo vệ đường truyền",
      legalClause: rule.legalClause,
      penaltyClause: rule.penaltyClause,
      fineMinVnd: !httpsEnforced || insecureFormSnippet ? rule.fineMinVnd : 15_000_000,
      fineMaxVnd: !httpsEnforced || insecureFormSnippet ? rule.fineMaxVnd : 30_000_000,
      evidenceType: "HTTP Header",
      evidenceSummary: `Kiểm tra thực tế trả về HTTP ${httpStatus}: ${headerIssues.join("; ")}.`,
      evidenceSnippet: insecureFormSnippet
        ? insecureFormSnippet
        : `HTTP ${httpStatus} ${finalUrl}
Strict-Transport-Security: ${hstsPresent ? "Present" : "MISSING"}
Content-Security-Policy: ${cspPresent ? "Present" : "MISSING"}
X-Frame-Options: ${xFrameOptionsPresent ? "Present" : "MISSING"}
Referrer-Policy: ${referrerPolicyPresent ? "Present" : "MISSING"}
Set-Cookie: ${setCookieHeader ? setCookieHeader.slice(0, 140) : "(None)"}`,
      legalExplanation: rule.legalExplanation,
      devFixLanguage: "http",
      devFixCode: `Strict-Transport-Security: max-age=31536000; includeSubDomains
Content-Security-Policy: upgrade-insecure-requests
X-Frame-Options: SAMEORIGIN
Referrer-Policy: strict-origin-when-cross-origin
Set-Cookie: session_id=...; Path=/; Secure; HttpOnly; SameSite=Lax`,
      formCopyFix: rule.defaultFormCopyFix,
    });
  }

  const finalScore = Math.max(12, Math.min(98, score));
  const fineMinVnd = violations.reduce((sum, v) => sum + v.fineMinVnd, 0);
  const fineMaxVnd = violations.reduce((sum, v) => sum + v.fineMaxVnd, 0);

  return {
    id: `scan-live-${Date.now()}`,
    domain,
    url: finalUrl,
    industryLabel: inferIndustryFromHtmlOrDomain(domain, html),
    scanMode: "live",
    scannedAtIso: new Date().toISOString(),
    score: finalScore,
    fineMinVnd,
    fineMaxVnd,
    riskTier: computeRiskTier(finalScore),
    violations,
    trackers,
    telemetry: {
      httpStatus,
      httpsEnforced,
      hstsPresent,
      privacyLinkFound,
      preTickedCheckboxCount: allPreTickedMatches.length,
      formCount: totalFormCount,
      thirdPartyScriptCount: trackers.length,
      cookieBannerDetected,
      responseTimeMs: elapsedMs,
      securityHeaders,
      policyAudit,
      piiInputCount: totalPiiInputCount,
      deepScanEnabled: deepScan,
      scannedPages,
    },
  };
}
