import { NextRequest, NextResponse } from "next/server";
import { detectVendorsFromResponse } from "@/lib/tech-scanner";

function isDisallowedHostname(hostname: string): boolean {
  const h = hostname.toLowerCase().trim().replace(/\.+$/, "");
  if (!h || h === "localhost" || h.endsWith(".local") || h.endsWith(".internal")) {
    return true;
  }
  if (h.includes(":")) return true;
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    ) {
      return true;
    }
  }
  return false;
}

export interface WebScanFinding {
  id: string;
  severity: "critical" | "high" | "medium";
  title: string;
  legalRef: string;
  detail: string;
  fineRange: string;
}

export async function POST(request: NextRequest) {
  let body: { url?: string };
  try {
    body = (await request.json()) as { url?: string };
  } catch {
    return NextResponse.json({ error: "Dữ liệu yêu cầu không hợp lệ (JSON)." }, { status: 400 });
  }

  try {
    const rawUrl = (body?.url ?? "").trim();
    if (!rawUrl) {
      return NextResponse.json({ error: "Vui lòng nhập địa chỉ website." }, { status: 400 });
    }

    const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rawUrl);
    const normalized = hasScheme ? rawUrl : `https://${rawUrl}`;
    let parsed: URL;
    try {
      parsed = new URL(normalized);
    } catch {
      return NextResponse.json({ error: "URL không hợp lệ." }, { status: 400 });
    }

    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return NextResponse.json({ error: "Chỉ hỗ trợ giao thức HTTP/HTTPS." }, { status: 400 });
    }

    if (isDisallowedHostname(parsed.hostname)) {
      return NextResponse.json(
        { error: "Không hỗ trợ quét địa chỉ nội bộ hoặc localhost." },
        { status: 400 }
      );
    }

    const startTime = Date.now();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);

    let res: Response;
    try {
      res = await fetch(parsed.toString(), {
        method: "GET",
        redirect: "follow",
        signal: controller.signal,
        headers: {
          "User-Agent": "DataShieldVN-Scanner/1.0 (+https://datashield-vn.vercel.app)",
          Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
        },
      });
    } finally {
      clearTimeout(timeout);
    }

    const responseTimeMs = Date.now() - startTime;

    try {
      const finalUrl = new URL(res.url);
      if (isDisallowedHostname(finalUrl.hostname)) {
        return NextResponse.json({ error: "Chuyển hướng đến địa chỉ không hợp lệ." }, { status: 400 });
      }
    } catch {
      // ignore
    }

    const headersObj: Record<string, string> = {};
    res.headers.forEach((value, key) => {
      headersObj[key.toLowerCase()] = value;
    });

    const rawText = await res.text();
    const htmlSample = rawText.slice(0, 300_000);

    const matches = detectVendorsFromResponse(htmlSample, headersObj);

    // Rich Compliance Telemetry (WebScan 330 style)
    const httpsEnforced = (res.url || parsed.toString()).startsWith("https://");
    const hstsPresent = Boolean(headersObj["strict-transport-security"]);
    const cspPresent = Boolean(headersObj["content-security-policy"]);
    const privacyLinkFound =
      /chính\s*sách\s*bảo\s*mật|quyền\s*riêng\s*tư|privacy[-_\s]?policy|baomat|bao-mat/i.test(
        htmlSample
      );
    const cookieBannerDetected =
      /cookie[-_\s]?(consent|banner|notice|policy)|onetrust|cookiebot|dpia-cookie-banner|đồng ý cookie/i.test(
        htmlSample
      );
    const preTickedMatches = htmlSample.match(
      /<input[^>]*type=["']checkbox["'][^>]*checked[^>]*>/gi
    );
    const preTickedCount = preTickedMatches ? preTickedMatches.length : 0;
    const crossBorderCount = matches.filter((m) => m.vendor.isCrossBorder).length;

    const findings: WebScanFinding[] = [];
    let score = 100;

    if (!httpsEnforced) {
      score -= 20;
      findings.push({
        id: "ws-https",
        severity: "critical",
        title: "Chưa bắt buộc mã hóa HTTPS trên kênh truyền",
        legalRef: "NĐ 356/2025/NĐ-CP",
        detail: "Dữ liệu biểu mẫu người dùng có nguy cơ bị nghe lén khi truyền không mã hóa.",
        fineRange: "50 – 100 triệu đ",
      });
    }

    if (crossBorderCount > 0) {
      score -= Math.min(25, crossBorderCount * 8);
      findings.push({
        id: "ws-tia",
        severity: "critical",
        title: `Phát hiện ${crossBorderCount} dịch vụ chuyển dữ liệu xuyên biên giới (Cần TIA)`,
        legalRef: "Điều 25 Luật 91/2025 & NĐ 330/2026",
        detail: `Website kết nối tới hạ tầng nước ngoài (${matches
          .filter((m) => m.vendor.isCrossBorder)
          .map((m) => m.vendor.shortName)
          .join(", ")}) — bắt buộc lập Hồ sơ TIA nộp Cục A05 trong 60 ngày.`,
        fineRange: "Tới 5% doanh thu",
      });
    }

    if (!cookieBannerDetected && matches.some((m) => m.vendor.category === "analytics")) {
      score -= 18;
      findings.push({
        id: "ws-cookie",
        severity: "high",
        title: "Chưa phát hiện Cookie Opt-in Banner trước khi tải script theo dõi",
        legalRef: "Điều 9 Luật 91/2025/QH15",
        detail:
          "Pixel quảng cáo / phân tích đang chạy mà chưa có cơ chế xin đồng ý tường minh của người dùng.",
        fineRange: "80 – 150 triệu đ",
      });
    }

    if (!privacyLinkFound) {
      score -= 15;
      findings.push({
        id: "ws-privacy",
        severity: "high",
        title: "Không tìm thấy liên kết Chính sách Bảo vệ Dữ liệu Cá nhân",
        legalRef: "Điều 9 Luật 91/2025/QH15",
        detail:
          "Website cần công khai Chính sách Bảo mật nêu rõ mục đích xử lý, đầu mối DPO và quyền của chủ thể dữ liệu.",
        fineRange: "40 – 80 triệu đ",
      });
    }

    if (preTickedCount > 0) {
      score -= 15;
      findings.push({
        id: "ws-preticked",
        severity: "high",
        title: `Phát hiện ${preTickedCount} ô checkbox mặc định tích sẵn (checked)`,
        legalRef: "Điều 9 Luật 91/2025/QH15",
        detail:
          "Sự im lặng hoặc tích sẵn ô đồng ý không được công nhận là sự đồng ý hợp lệ của chủ thể dữ liệu.",
        fineRange: "50 – 100 triệu đ",
      });
    }

    if (!hstsPresent || !cspPresent) {
      score -= 6;
      findings.push({
        id: "ws-headers",
        severity: "medium",
        title: "Thiếu tiêu đề bảo mật HTTP (HSTS / CSP)",
        legalRef: "Biện pháp kỹ thuật NĐ 356/2025",
        detail: `Thiếu ${[!hstsPresent ? "Strict-Transport-Security" : "", !cspPresent ? "Content-Security-Policy" : ""]
          .filter(Boolean)
          .join(" & ")} giúp chống đánh cắp phiên và XSS.`,
        fineRange: "Khuyến nghị kỹ thuật",
      });
    }

    score = Math.max(18, score);

    return NextResponse.json({
      scannedUrl: res.url || parsed.toString(),
      status: res.status,
      score,
      responseTimeMs,
      telemetry: {
        httpsEnforced,
        hstsPresent,
        cspPresent,
        privacyLinkFound,
        cookieBannerDetected,
        preTickedCount,
        crossBorderCount,
      },
      findings,
      matches: matches.map((m) => ({
        vendorId: m.vendor.id,
        shortName: m.vendor.shortName,
        name: m.vendor.name,
        countryCode: m.vendor.countryCode,
        isCrossBorder: m.vendor.isCrossBorder,
        evidence: m.evidence,
        confidence: m.confidence,
      })),
    });
  } catch (err) {
    const isAbort = err instanceof Error && err.name === "AbortError";
    return NextResponse.json(
      {
        error: isAbort
          ? "Website phản hồi quá lâu (>6 giây). Vui lòng kiểm tra lại địa chỉ hoặc thử quét lại sau."
          : "Không thể truy cập website này (có thể bị tường lửa chặn). Vui lòng kiểm tra lại địa chỉ hoặc thử lại sau.",
      },
      { status: 502 }
    );
  }
}
