import { lookup } from "dns/promises";
import { isIP } from "net";
import { NextResponse } from "next/server";
import type {
  ComplianceScanResult,
  ScanFinding,
  ScenarioId,
} from "@/features/consent-vault/lib/types";

const MAX_HTML_BYTES = 512 * 1024;
const FETCH_TIMEOUT_MS = 6000;
const MAX_REDIRECTS = 3;

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split(".").map((segment) => Number(segment));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 192 && b === 0) return true; // 192.0.0.0/24 & 192.0.2.0/24
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 benchmark
  if (a >= 224) return true; // multicast & reserved
  return false;
}

function isPrivateIpv6(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized === "::" || normalized === "::1") return true;
  if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true; // fc00::/7 ULA
  if (
    normalized.startsWith("fe8") ||
    normalized.startsWith("fe9") ||
    normalized.startsWith("fea") ||
    normalized.startsWith("feb")
  ) {
    return true; // fe80::/10 link-local
  }
  if (normalized.startsWith("ff")) return true; // multicast
  if (normalized.startsWith("::ffff:")) {
    const mapped = normalized.slice("::ffff:".length);
    if (isIP(mapped) === 4) {
      return isPrivateIpv4(mapped);
    }
    return true;
  }
  return false;
}

function isBlockedIpAddress(ip: string): boolean {
  const version = isIP(ip);
  if (version === 4) return isPrivateIpv4(ip);
  if (version === 6) return isPrivateIpv6(ip);
  return true;
}

function validateTargetUrl(rawInput: string): {
  ok: true;
  url: URL;
} | {
  ok: false;
  error: string;
} {
  const trimmed = rawInput.trim();
  if (!trimmed || trimmed.length > 2048) {
    return { ok: false, error: "URL không hợp lệ hoặc vượt quá độ dài cho phép." };
  }

  // Reject explicit non-http(s) schemes before normalizing
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)) {
    if (!/^https?:\/\//i.test(trimmed)) {
      return {
        ok: false,
        error: "Chỉ chấp nhận giao thức http:// hoặc https:// công khai.",
      };
    }
  } else if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    return {
      ok: false,
      error: "Giao thức URL không được hỗ trợ (chỉ chấp nhận http/https).",
    };
  }

  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, error: "Định dạng URL không hợp lệ." };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return {
      ok: false,
      error: "Chỉ chấp nhận giao thức http:// hoặc https://.",
    };
  }

  if (parsed.username || parsed.password) {
    return {
      ok: false,
      error: "Không cho phép thông tin xác thực nhúng trong URL.",
    };
  }

  if (parsed.port && parsed.port !== "80" && parsed.port !== "443") {
    return {
      ok: false,
      error: "Chỉ cho phép cổng HTTP/HTTPS tiêu chuẩn (80, 443) để phòng chống SSRF.",
    };
  }

  const hostname = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (!hostname) {
    return { ok: false, error: "Thiếu tên miền đích hợp lệ." };
  }

  // Block IPv6 literals, localhost, internal TLDs, and single-label hostnames
  if (
    hostname.includes(":") ||
    hostname.startsWith("[") ||
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname.endsWith(".localdomain") ||
    hostname.endsWith(".home.arpa") ||
    !hostname.includes(".")
  ) {
    return {
      ok: false,
      error:
        "Tên miền nội bộ / loopback bị chặn bởi cơ chế bảo vệ SSRF của ConsentVault VN.",
    };
  }

  // Block raw numeric / IPv4 private addresses
  if (/^\d+$/.test(hostname) || /^0x[0-9a-f]+$/i.test(hostname)) {
    return {
      ok: false,
      error: "Không chấp nhận địa chỉ IP dạng số nguyên/hex để phòng chống SSRF.",
    };
  }

  const ipVersion = isIP(hostname);
  if (ipVersion !== 0 && isBlockedIpAddress(hostname)) {
    return {
      ok: false,
      error:
        "Địa chỉ IP thuộc dải mạng nội bộ / loopback / link-local bị chặn bởi SSRF Guard.",
    };
  }

  return { ok: true, url: parsed };
}

async function assertPublicDns(hostname: string): Promise<{
  ok: true;
} | {
  ok: false;
  error: string;
  isSsrfBlock: boolean;
}> {
  if (isIP(hostname) !== 0) {
    if (isBlockedIpAddress(hostname)) {
      return {
        ok: false,
        error: "Địa chỉ IP đích thuộc dải nội bộ bị chặn bởi SSRF Guard.",
        isSsrfBlock: true,
      };
    }
    return { ok: true };
  }

  try {
    const records = await lookup(hostname, { all: true });
    if (!records.length) {
      return {
        ok: false,
        error: `Không thể phân giải bản ghi DNS cho tên miền ${hostname}.`,
        isSsrfBlock: false,
      };
    }
    for (const record of records) {
      if (isBlockedIpAddress(record.address)) {
        return {
          ok: false,
          error:
            "Tên miền đích phân giải về dải IP nội bộ / loopback và đã bị chặn bởi SSRF Guard.",
          isSsrfBlock: true,
        };
      }
    }
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: `Không thể phân giải DNS cho tên miền ${hostname}. Vui lòng kiểm tra lại địa chỉ website.`,
      isSsrfBlock: false,
    };
  }
}

async function readHtmlCapped(response: Response): Promise<string> {
  if (!response.body) {
    return "";
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (totalBytes < MAX_HTML_BYTES) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      const remaining = MAX_HTML_BYTES - totalBytes;
      if (value.byteLength > remaining) {
        chunks.push(value.subarray(0, remaining));
        totalBytes += remaining;
        break;
      }
      chunks.push(value);
      totalBytes += value.byteLength;
    }
  } finally {
    await reader.cancel().catch(() => {});
  }

  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return new TextDecoder("utf-8", { fatal: false }).decode(merged);
}

function analyzeHtmlCompliance(
  html: string,
  finalUrl: URL,
  httpStatus: number
): ComplianceScanResult {
  const lowerHtml = html.toLowerCase();
  // Extract executable <script> and <noscript> blocks so prose/documentation mentions of gtag() or fbq() do not trigger false positives
  const executableBlocks = [
    ...(html.match(/<script\b[^>]*>[\s\S]*?<\/script>/gi) ?? []),
    ...(html.match(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi) ?? []),
  ].join("\n");
  // Exclude Next.js serialized RSC flight payload chunks (self.__next_f.push) from tracker regex scanning
  const nonRscExecutable = executableBlocks.replace(
    /<script\b[^>]*>[^<]*self\.__next_f\.push[\s\S]*?<\/script>/gi,
    " "
  );
  const lowerActiveHtml = nonRscExecutable.toLowerCase();
  const activeHtml = nonRscExecutable;
  const findings: ScanFinding[] = [];
  const detectedTrackers: string[] = [];
  let score = 100;

  // 1. Meta Pixel
  const hasMetaPixel =
    lowerActiveHtml.includes("fbevents.js") ||
    lowerActiveHtml.includes("connect.facebook.net") ||
    /\bfbq\s*\(/i.test(activeHtml);
  if (hasMetaPixel) {
    detectedTrackers.push("Meta Pixel (Facebook)");
    score -= 20;
    findings.push({
      id: "tracker-meta-pixel",
      severity: "CRITICAL",
      category: "TRACKER",
      title: "Phát hiện Meta Pixel (fbevents.js / fbq) tải trực tiếp",
      detail:
        "Mã theo dõi quảng cáo hành vi của Meta Platforms được nhúng trên trang. Theo Điều 6 NĐ 356, phải chặn hoàn toàn trước khi chủ thể chủ động tick Opt-in và lập hồ sơ chuyển dữ liệu ra nước ngoài.",
      legalRef: "Điều 6.3 & Điều 25 NĐ 356/2025/NĐ-CP",
      vendor: "Meta Platforms (Hoa Kỳ)",
      crossBorder: true,
    });
  }

  // 2. TikTok Pixel
  const hasTikTokPixel =
    lowerActiveHtml.includes("analytics.tiktok.com") ||
    /\bttq\.load\s*\(/i.test(activeHtml) ||
    /\bttq\.page\s*\(/i.test(activeHtml);
  if (hasTikTokPixel) {
    detectedTrackers.push("TikTok Pixel (ByteDance)");
    score -= 20;
    findings.push({
      id: "tracker-tiktok-pixel",
      severity: "CRITICAL",
      category: "TRACKER",
      title: "Phát hiện TikTok Retargeting Pixel (analytics.tiktok.com)",
      detail:
        "Script theo dõi chuyển đổi TikTok kích hoạt thu thập cookie _ttp, IP và hành vi duyệt trang xuyên biên giới. Bắt buộc áp dụng lớp chặn trước Opt-in (Prior Consent Gate).",
      legalRef: "Điều 6.3 & Điều 25 NĐ 356/2025/NĐ-CP",
      vendor: "ByteDance / TikTok (Cross-Border)",
      crossBorder: true,
    });
  }

  // 3. Google Analytics / Tag Manager
  const hasGoogleTag =
    lowerActiveHtml.includes("googletagmanager.com") ||
    lowerActiveHtml.includes("google-analytics.com") ||
    /\bgtag\s*\(/i.test(activeHtml);
  if (hasGoogleTag) {
    detectedTrackers.push("Google Tag Manager / GA4");
    score -= 10;
    findings.push({
      id: "tracker-google-analytics",
      severity: "WARNING",
      category: "TRACKER",
      title: "Phát hiện Google Tag Manager / Google Analytics (gtag.js)",
      detail:
        "Dữ liệu telemetry và định danh trình duyệt có thể truyền sang máy chủ Google ở nước ngoài. Cần kích hoạt Consent Mode v2 mặc định 'denied' cho tới khi người dùng đồng ý.",
      legalRef: "Điều 6.2 & Điều 25 NĐ 356/2025/NĐ-CP",
      vendor: "Google LLC (Hoa Kỳ)",
      crossBorder: true,
    });
  }

  // 4. Hotjar / Clarity / Amplitude / Mixpanel
  const behaviorVendors: string[] = [];
  if (lowerActiveHtml.includes("static.hotjar.com")) behaviorVendors.push("Hotjar");
  if (lowerActiveHtml.includes("clarity.ms")) behaviorVendors.push("Microsoft Clarity");
  if (lowerActiveHtml.includes("amplitude.com")) behaviorVendors.push("Amplitude");
  if (lowerActiveHtml.includes("mixpanel.com")) behaviorVendors.push("Mixpanel");

  if (behaviorVendors.length > 0) {
    for (const vendor of behaviorVendors) {
      detectedTrackers.push(`${vendor} Analytics`);
    }
    score -= 10;
    findings.push({
      id: "tracker-behavior-analytics",
      severity: "WARNING",
      category: "TRACKER",
      title: `Phát hiện SDK ghi phiên / phân tích hành vi (${behaviorVendors.join(", ")})`,
      detail:
        "Các công cụ heatmap, session replay và product analytics truyền sự kiện người dùng ra máy chủ nước ngoài; cần tách mục đích đồng ý riêng biệt và bổ sung vào Hồ sơ Mẫu 09.",
      legalRef: "Điều 6.2 & Điều 25 NĐ 356/2025/NĐ-CP",
      vendor: `${behaviorVendors.join(", ")} (Cross-Border)`,
      crossBorder: true,
    });
  }

  // 5. Zalo Pixel / ZMP SDK (match actual script loads / SDK endpoints)
  const hasZaloSdk =
    lowerActiveHtml.includes("sp.zalo.me") ||
    lowerActiveHtml.includes("zalo.me/s/") ||
    /<script[^>]+zalo/i.test(activeHtml);
  if (hasZaloSdk) {
    detectedTrackers.push("Zalo Pixel / ZMP SDK");
    score -= 8;
    findings.push({
      id: "tracker-zalo-sdk",
      severity: "WARNING",
      category: "TRACKER",
      title: "Phát hiện tích hợp Zalo SDK / Zalo Pixel (sp.zalo.me)",
      detail:
        "Cần đảm bảo các API nhạy cảm như zmp.getPhoneNumber(), zmp.getLocation() và ZNS Marketing chỉ kích hoạt sau khi chủ thể dữ liệu tick chọn từng mục đích độc lập.",
      legalRef: "Điều 6.2 & Điều 6.4 NĐ 356/2025/NĐ-CP",
      vendor: "Zalo / VNG (Việt Nam)",
      crossBorder: false,
    });
  }

  // 6. Pre-ticked checkboxes detection (exclude UI toggle switches with role="switch")
  const checkboxTags = html.match(/<input\b[^>]*>/gi) ?? [];
  let precheckedCount = 0;
  for (const tag of checkboxTags) {
    const isCheckbox = /\btype\s*=\s*["']?checkbox["']?/i.test(tag);
    const isSwitchRole = /\brole\s*=\s*["']?switch["']?/i.test(tag);
    const isChecked = /\bchecked(?:\s*=\s*(?:["'][^"']*["']|[^\s>]+))?(?=[\s/>])/i.test(
      tag
    );
    if (isCheckbox && !isSwitchRole && isChecked) {
      precheckedCount += 1;
    }
  }

  if (precheckedCount > 0) {
    score -= 25;
    findings.push({
      id: "optin-prechecked",
      severity: "CRITICAL",
      category: "OPT_IN",
      title: `Phát hiện ${precheckedCount} ô checkbox đánh dấu sẵn (Pre-ticked Default Opt-in)`,
      detail:
        "Nghị định 356/2025/NĐ-CP nghiêm cấm hành vi thiết lập mặc định đồng ý hoặc coi sự im lặng là đồng ý. Toàn bộ ô xác nhận mục đích xử lý dữ liệu bắt buộc để trống ban đầu.",
      legalRef: "Điều 6.1 NĐ 356/2025/NĐ-CP — Cấm Default Opt-in",
    });
  } else {
    findings.push({
      id: "optin-no-prechecked",
      severity: "PASS",
      category: "OPT_IN",
      title: "Không phát hiện ô checkbox đánh dấu sẵn (Pre-ticked Box) trên HTML tĩnh",
      detail:
        "Không tìm thấy thẻ <input type='checkbox' checked> vi phạm nguyên tắc cấm mặc định đồng ý trong mã nguồn trả về.",
      legalRef: "Điều 6.1 NĐ 356/2025/NĐ-CP",
    });
  }

  // 7. Consent Management Platform (CMP) detection
  const hasCmp =
    lowerHtml.includes("consentvault") ||
    lowerHtml.includes("consent-vault") ||
    lowerHtml.includes("onetrust") ||
    lowerHtml.includes("cookiebot") ||
    lowerHtml.includes("didomi") ||
    lowerHtml.includes("usercentrics") ||
    lowerHtml.includes("cookie-consent");

  if (hasCmp) {
    findings.push({
      id: "cmp-detected",
      severity: "PASS",
      category: "OPT_IN",
      title: "Phát hiện cơ chế Quản trị Đồng ý (CMP / Consent Gate)",
      detail:
        "Website có dấu hiệu tích hợp nền tảng quản trị sự đồng ý (ConsentVault / CMP). Cần kiểm tra định kỳ để đảm bảo mã băm biên lai SHA-256 được lưu đối chứng đầy đủ.",
      legalRef: "Điều 6.2 & 6.5 NĐ 356/2025/NĐ-CP",
    });
  } else {
    score -= 15;
    findings.push({
      id: "cmp-missing",
      severity: "WARNING",
      category: "OPT_IN",
      title: "Chưa phát hiện lớp chặn Consent Management Platform (CMP)",
      detail:
        "Không tìm thấy tín hiệu của ConsentVault Gate hoặc CMP tiêu chuẩn trong mã nguồn. Doanh nghiệp có nguy cơ không xuất trình được bằng chứng đồng ý khi Cục A05 thanh tra.",
      legalRef: "Điều 6.5 NĐ 356/2025/NĐ-CP — Nghĩa vụ chứng minh sự đồng ý",
    });
  }

  // 8. Privacy Policy link/notice detection
  const hasPrivacyPolicy =
    lowerHtml.includes("chính sách bảo mật") ||
    lowerHtml.includes("quyền riêng tư") ||
    lowerHtml.includes("dữ liệu cá nhân") ||
    lowerHtml.includes("356/2025") ||
    lowerHtml.includes("13/2023") ||
    lowerHtml.includes("privacy policy") ||
    /\bprivacy\b/i.test(lowerHtml);

  if (hasPrivacyPolicy) {
    findings.push({
      id: "policy-detected",
      severity: "PASS",
      category: "POLICY",
      title: "Có hiển thị thông báo / liên kết Chính sách Bảo vệ Dữ liệu cá nhân",
      detail:
        "Phát hiện nội dung hoặc liên kết đề cập tới Chính sách bảo mật / Dữ liệu cá nhân. Khuyến nghị gắn mã băm SHA-256 theo từng phiên bản điều khoản (Policy Snapshot).",
      legalRef: "Điều 13 & Điều 6.2 NĐ 356/2025/NĐ-CP",
    });
  } else {
    score -= 12;
    findings.push({
      id: "policy-missing",
      severity: "WARNING",
      category: "POLICY",
      title: "Chưa tìm thấy liên kết Chính sách Bảo mật / Thông báo NĐ 356",
      detail:
        "Không phát hiện văn bản hoặc đường dẫn Chính sách bảo mật dữ liệu cá nhân rõ ràng trên trang đích. Chủ thể dữ liệu phải được thông báo đầy đủ trước khi thu thập.",
      legalRef: "Điều 13 NĐ 356/2025/NĐ-CP — Nghĩa vụ thông báo xử lý dữ liệu",
    });
  }

  // 9. HTTPS Transport check
  if (finalUrl.protocol === "https:") {
    findings.push({
      id: "security-https-pass",
      severity: "PASS",
      category: "SECURITY",
      title: "Kênh truyền mã hóa HTTPS (TLS) đang được kích hoạt",
      detail:
        "Trang đích sử dụng giao thức HTTPS, đáp ứng yêu cầu tối thiểu về bảo mật kênh truyền khi thu thập dữ liệu cá nhân.",
      legalRef: "Điều 26 NĐ 356/2025/NĐ-CP — Biện pháp kỹ thuật bảo vệ DLCN",
    });
  } else {
    score -= 20;
    findings.push({
      id: "security-https-fail",
      severity: "CRITICAL",
      category: "SECURITY",
      title: "Website đang chạy qua giao thức HTTP không mã hóa",
      detail:
        "Truyền tải thông tin đăng nhập, SĐT hoặc lựa chọn đồng ý qua HTTP không mã hóa có nguy cơ bị nghe lén và vi phạm quy chuẩn bảo vệ dữ liệu cá nhân.",
      legalRef: "Điều 26 NĐ 356/2025/NĐ-CP",
    });
  }

  const ctiaRequired = findings.some((f) => f.crossBorder);
  if (ctiaRequired) {
    findings.unshift({
      id: "cross-border-ctia-required",
      severity: "CRITICAL",
      category: "CROSS_BORDER",
      title: "Bắt buộc lập Hồ sơ Đánh giá tác động chuyển dữ liệu ra nước ngoài (CTIA — Mẫu 09)",
      detail: `Phát hiện ${findings.filter((f) => f.crossBorder).length} nhóm mã theo dõi xuyên biên giới. Doanh nghiệp phải lập và nộp Hồ sơ Mẫu 09 gửi Cục A05 (Bộ Công an) trong vòng 60 ngày kể từ ngày tiến hành chuyển dữ liệu.`,
      legalRef: "Điều 25 NĐ 356/2025/NĐ-CP · Biểu mẫu 09 CTIA",
      crossBorder: true,
    });
  }

  let recommendedScenarioId: ScenarioId = "ecommerce-store";
  if (hasZaloSdk) {
    recommendedScenarioId = "zalo-fnb";
  } else if (hasMetaPixel || hasTikTokPixel) {
    recommendedScenarioId = "ecommerce-store";
  } else if (
    behaviorVendors.includes("Amplitude") ||
    behaviorVendors.includes("Mixpanel") ||
    lowerHtml.includes("ekyc") ||
    lowerHtml.includes("fintech") ||
    lowerHtml.includes("tín dụng")
  ) {
    recommendedScenarioId = "fintech-saas";
  }

  const clampedScore = Math.max(0, Math.min(100, score));

  return {
    url: finalUrl.toString(),
    scannedAtIso: new Date().toISOString(),
    httpStatus,
    score: clampedScore,
    ctiaRequired,
    detectedTrackers,
    precheckedCount,
    findings,
    recommendedScenarioId,
    source: "live-fetch",
  };
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { url?: string };
    if (!body.url || typeof body.url !== "string") {
      return NextResponse.json(
        { error: "Vui lòng nhập URL website cần kiểm toán tuân thủ NĐ 356." },
        { status: 400 }
      );
    }

    const initialValidation = validateTargetUrl(body.url);
    if (!initialValidation.ok) {
      return NextResponse.json(
        { error: initialValidation.error },
        { status: 400 }
      );
    }

    let currentUrl = initialValidation.url;
    let response: Response | null = null;

    for (let redirectCount = 0; redirectCount <= MAX_REDIRECTS; redirectCount++) {
      const dnsCheck = await assertPublicDns(currentUrl.hostname);
      if (!dnsCheck.ok) {
        if (dnsCheck.isSsrfBlock) {
          return NextResponse.json({ error: dnsCheck.error }, { status: 400 });
        }
        const failResult: ComplianceScanResult = {
          url: currentUrl.toString(),
          scannedAtIso: new Date().toISOString(),
          httpStatus: 0,
          score: 0,
          ctiaRequired: false,
          detectedTrackers: [],
          precheckedCount: 0,
          findings: [],
          recommendedScenarioId: "ecommerce-store",
          source: "live-fetch",
          fetchError: dnsCheck.error,
        };
        return NextResponse.json(failResult);
      }

      try {
        response = await fetch(currentUrl.toString(), {
          method: "GET",
          redirect: "manual",
          signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
          headers: {
            "User-Agent":
              "ConsentVaultVN-ComplianceBot/1.0 (+https://consent-vault-vn.vercel.app)",
            Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "vi-VN,vi;q=0.9,en;q=0.8",
          },
        });
      } catch (err) {
        const isTimeout =
          err instanceof Error &&
          (err.name === "TimeoutError" || err.name === "AbortError");
        const failResult: ComplianceScanResult = {
          url: currentUrl.toString(),
          scannedAtIso: new Date().toISOString(),
          httpStatus: 0,
          score: 0,
          ctiaRequired: false,
          detectedTrackers: [],
          precheckedCount: 0,
          findings: [],
          recommendedScenarioId: "ecommerce-store",
          source: "live-fetch",
          fetchError: isTimeout
            ? `Hết thời gian chờ (${FETCH_TIMEOUT_MS / 1000}s) khi kết nối tới ${currentUrl.hostname}. Máy chủ đích phản hồi quá chậm hoặc đang chặn kết nối tự động.`
            : `Không thể kết nối tới ${currentUrl.hostname} (lỗi mạng, chứng chỉ TLS hoặc tường lửa chặn bot). Hệ thống không giả lập kết quả quét.`,
        };
        return NextResponse.json(failResult);
      }

      if (
        response.status >= 300 &&
        response.status < 400 &&
        response.headers.get("location")
      ) {
        if (redirectCount === MAX_REDIRECTS) {
          const failResult: ComplianceScanResult = {
            url: currentUrl.toString(),
            scannedAtIso: new Date().toISOString(),
            httpStatus: response.status,
            score: 0,
            ctiaRequired: false,
            detectedTrackers: [],
            precheckedCount: 0,
            findings: [],
            recommendedScenarioId: "ecommerce-store",
            source: "live-fetch",
            fetchError: "Website chuyển hướng quá số lần cho phép (tối đa 3 lần).",
          };
          return NextResponse.json(failResult);
        }

        const locationHeader = response.headers.get("location") ?? "";
        let nextUrl: URL;
        try {
          nextUrl = new URL(locationHeader, currentUrl);
        } catch {
          return NextResponse.json(
            { error: "Địa chỉ chuyển hướng không hợp lệ." },
            { status: 400 }
          );
        }

        const redirectCheck = validateTargetUrl(nextUrl.toString());
        if (!redirectCheck.ok) {
          return NextResponse.json(
            { error: `Chuyển hướng bị chặn: ${redirectCheck.error}` },
            { status: 400 }
          );
        }
        currentUrl = redirectCheck.url;
        continue;
      }

      break;
    }

    if (!response) {
      return NextResponse.json(
        { error: "Không nhận được phản hồi từ máy chủ đích." },
        { status: 502 }
      );
    }

    if (response.status >= 400) {
      const failResult: ComplianceScanResult = {
        url: currentUrl.toString(),
        scannedAtIso: new Date().toISOString(),
        httpStatus: response.status,
        score: 0,
        ctiaRequired: false,
        detectedTrackers: [],
        precheckedCount: 0,
        findings: [],
        recommendedScenarioId: "ecommerce-store",
        source: "live-fetch",
        fetchError: `Máy chủ đích trả về mã HTTP ${response.status} (có thể do tường lửa WAF / Cloudflare chống bot hoặc đường dẫn không tồn tại). Hệ thống không giả lập dữ liệu quét.`,
      };
      return NextResponse.json(failResult);
    }

    const html = await readHtmlCapped(response);
    const result = analyzeHtmlCompliance(html, currentUrl, response.status);
    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { error: "Yêu cầu quét không hợp lệ." },
      { status: 400 }
    );
  }
}
