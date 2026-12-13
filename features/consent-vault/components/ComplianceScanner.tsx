"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Download,
  FileCode2,
  FileText,
  Globe,
  Loader2,
  Radar,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { PRODUCT_SCENARIOS } from "@/features/consent-vault/lib/scenarios";
import type {
  ComplianceScanResult,
  ScanFindingSeverity,
  ScenarioId,
  StudioConfig,
} from "@/features/consent-vault/lib/types";

interface ComplianceScannerProps {
  config: StudioConfig;
  onApplyStudioFix: (scenarioId: ScenarioId) => void;
}

const PRESET_AUDITS: Array<{
  id: string;
  buttonLabel: string;
  tag: string;
  result: Omit<ComplianceScanResult, "scannedAtIso">;
}> = [
  {
    id: "preset-ecom",
    buttonLabel: "Quét mẫu: Shop E-Commerce dùng Meta+TikTok Pixel",
    tag: "SCORE 22 · RỦI RO CAO",
    result: {
      url: "https://shop-thoitrang-demo.vn/checkout",
      httpStatus: 200,
      score: 22,
      ctiaRequired: true,
      detectedTrackers: [
        "Meta Pixel (Facebook)",
        "TikTok Pixel (ByteDance)",
        "Google Tag Manager / GA4",
      ],
      precheckedCount: 2,
      recommendedScenarioId: "ecommerce-store",
      source: "preset-audit",
      findings: [
        {
          id: "preset-ecom-ctia",
          severity: "CRITICAL",
          category: "CROSS_BORDER",
          title:
            "Bắt buộc lập Hồ sơ Đánh giá tác động chuyển dữ liệu ra nước ngoài (CTIA — Mẫu 09)",
          detail:
            "Phát hiện 3 mã theo dõi quảng cáo truyền cookie định danh (_fbp, _ttp, _ga) và hành vi mua sắm ra máy chủ tại Hoa Kỳ & Singapore. Phải nộp Hồ sơ Mẫu 09 lên Cục A05 trong 60 ngày.",
          legalRef: "Điều 25 NĐ 356/2025/NĐ-CP · Biểu mẫu 09 CTIA",
          crossBorder: true,
        },
        {
          id: "preset-ecom-prechecked",
          severity: "CRITICAL",
          category: "OPT_IN",
          title:
            "Phát hiện 2 ô checkbox đánh dấu sẵn (Pre-ticked Default Opt-in)",
          detail:
            "Form thanh toán tự động tick sẵn 'Đồng ý nhận tin khuyến mãi' và 'Chia sẻ dữ liệu đối tác'. Vi phạm trực tiếp nguyên tắc cấm mặc định đồng ý tại Điều 6.1 NĐ 356/2025/NĐ-CP.",
          legalRef: "Điều 6.1 NĐ 356/2025/NĐ-CP — Cấm Default Opt-in",
        },
        {
          id: "preset-ecom-meta",
          severity: "CRITICAL",
          category: "TRACKER",
          title: "Phát hiện Meta Pixel (fbevents.js / fbq) tải trước khi đồng ý",
          detail:
            "Script connect.facebook.net/en_US/fbevents.js bắn sự kiện PageView & ViewContent ngay khi tải trang mà chưa có lớp chặn Prior Consent Gate.",
          legalRef: "Điều 6.3 & Điều 25 NĐ 356/2025/NĐ-CP",
          vendor: "Meta Platforms (Hoa Kỳ)",
          crossBorder: true,
        },
        {
          id: "preset-ecom-tiktok",
          severity: "CRITICAL",
          category: "TRACKER",
          title:
            "Phát hiện TikTok Retargeting Pixel (analytics.tiktok.com) không qua chặn",
          detail:
            "ttq.load() kích hoạt theo dõi hành vi giỏ hàng xuyên biên giới ngay lập tức ngay cả khi khách hàng chưa tương tác hộp thoại quyền riêng tư.",
          legalRef: "Điều 6.3 & Điều 25 NĐ 356/2025/NĐ-CP",
          vendor: "ByteDance / TikTok (Cross-Border)",
          crossBorder: true,
        },
        {
          id: "preset-ecom-cmp",
          severity: "WARNING",
          category: "OPT_IN",
          title: "Chưa phát hiện nền tảng Quản trị Đồng ý (CMP / SHA-256 Vault)",
          detail:
            "Không có cơ chế lưu biên lai đồng ý đối chứng khi xảy ra khiếu nại hoặc thanh tra đột xuất từ Cục A05.",
          legalRef: "Điều 6.5 NĐ 356/2025/NĐ-CP",
        },
        {
          id: "preset-ecom-https",
          severity: "PASS",
          category: "SECURITY",
          title: "Kênh truyền mã hóa HTTPS (TLS 1.3) đang hoạt động",
          detail:
            "Cổng thanh toán sử dụng chứng chỉ HTTPS hợp lệ để bảo vệ dữ liệu đường truyền.",
          legalRef: "Điều 26 NĐ 356/2025/NĐ-CP",
        },
      ],
    },
  },
  {
    id: "preset-zalo",
    buttonLabel: "Quét mẫu: Zalo Mini App F&B chưa khóa GPS",
    tag: "SCORE 47 · CẦN KHẮC PHỤC",
    result: {
      url: "https://zalo.me/s/392847102948102",
      httpStatus: 200,
      score: 47,
      ctiaRequired: true,
      detectedTrackers: [
        "Zalo Pixel / ZMP SDK",
        "Meta Conversions API Bridge",
      ],
      precheckedCount: 1,
      recommendedScenarioId: "zalo-fnb",
      source: "preset-audit",
      findings: [
        {
          id: "preset-zalo-ctia",
          severity: "CRITICAL",
          category: "CROSS_BORDER",
          title:
            "Bắt buộc lập Hồ sơ CTIA Mẫu 09 cho luồng đồng bộ Meta Conversions API",
          detail:
            "Dữ liệu đơn hàng & vị trí chi nhánh từ Zalo Mini App được chuyển tiếp qua Meta CAPI tới máy chủ nước ngoài.",
          legalRef: "Điều 25 NĐ 356/2025/NĐ-CP · Biểu mẫu 09 CTIA",
          crossBorder: true,
        },
        {
          id: "preset-zalo-gps",
          severity: "CRITICAL",
          category: "OPT_IN",
          title:
            "Phát hiện 1 ô đồng ý gộp SĐT + ZNS + Vị trí GPS (Dữ liệu nhạy cảm)",
          detail:
            "API zmp.getLocation() thu thập tọa độ GPS (Dữ liệu cá nhân nhạy cảm) đang bị gộp chung với mục đích tích điểm SĐT mà không có ô xác nhận độc lập.",
          legalRef: "Điều 6.1 & 6.4 NĐ 356/2025/NĐ-CP — Dữ liệu nhạy cảm",
        },
        {
          id: "preset-zalo-sdk",
          severity: "WARNING",
          category: "TRACKER",
          title:
            "Phát hiện Zalo ZMP SDK (zmp.getPhoneNumber / ZNS) chưa qua Consent Gate",
          detail:
            "Cần chèn lớp kiểm tra useConsentGate() trước khi gọi zmp.getPhoneNumber() và kích hoạt webhook gửi ZNS khuyến mãi.",
          legalRef: "Điều 6.2 & 6.3 NĐ 356/2025/NĐ-CP",
          vendor: "Zalo / VNG (Việt Nam)",
          crossBorder: false,
        },
        {
          id: "preset-zalo-policy",
          severity: "PASS",
          category: "POLICY",
          title: "Có hiển thị thông báo Chính sách Bảo mật trên trang chào",
          detail:
            "Có liên kết điều khoản bảo mật nhưng cần bổ sung Policy Version Hash để đối chứng phiên bản.",
          legalRef: "Điều 13 NĐ 356/2025/NĐ-CP",
        },
      ],
    },
  },
  {
    id: "preset-clean",
    buttonLabel: "Quét mẫu: Cổng ConsentVault VN (Chuẩn)",
    tag: "SCORE 100 · CHUẨN NĐ 356",
    result: {
      url: "https://consent-vault-vn.vercel.app",
      httpStatus: 200,
      score: 100,
      ctiaRequired: false,
      detectedTrackers: [],
      precheckedCount: 0,
      recommendedScenarioId: "fintech-saas",
      source: "preset-audit",
      findings: [
        {
          id: "preset-clean-optin",
          severity: "PASS",
          category: "OPT_IN",
          title:
            "Không phát hiện ô checkbox đánh dấu sẵn (0 Pre-ticked Box)",
          detail:
            "Toàn bộ mục đích xử lý dữ liệu đều ở trạng thái chưa chọn mặc định, tuân thủ nghiêm ngặt Điều 6.1 Nghị định 356/2025/NĐ-CP.",
          legalRef: "Điều 6.1 NĐ 356/2025/NĐ-CP",
        },
        {
          id: "preset-clean-cmp",
          severity: "PASS",
          category: "OPT_IN",
          title:
            "Đã kích hoạt ConsentVault Gate & Sổ cái băm mật mã SHA-256",
          detail:
            "Mọi mã theo dõi bên thứ ba bị khóa cứng ở tầng trình duyệt cho tới khi chủ thể dữ liệu tick chọn và nhận biên lai băm SHA-256.",
          legalRef: "Điều 6.2 & 6.5 NĐ 356/2025/NĐ-CP",
        },
        {
          id: "preset-clean-policy",
          severity: "PASS",
          category: "POLICY",
          title:
            "Có thông báo xử lý Dữ liệu cá nhân & Policy Snapshot phiên bản v2.4",
          detail:
            "Hiển thị rõ mục đích, loại dữ liệu, thời hạn lưu trữ và quyền rút lại sự đồng ý theo đúng quy chuẩn NĐ 356/2025/NĐ-CP.",
          legalRef: "Điều 13 NĐ 356/2025/NĐ-CP",
        },
        {
          id: "preset-clean-https",
          severity: "PASS",
          category: "SECURITY",
          title: "Kênh truyền mã hóa HTTPS (TLS) & Bảo vệ SSRF hoạt động đầy đủ",
          detail:
            "Đáp ứng tiêu chuẩn bảo vệ kênh truyền và toàn vẹn dữ liệu theo Điều 26 NĐ 356/2025/NĐ-CP.",
          legalRef: "Điều 26 NĐ 356/2025/NĐ-CP",
        },
      ],
    },
  },
];

const SEVERITY_STYLE: Record<
  ScanFindingSeverity,
  { badge: string; label: string; icon: typeof AlertOctagon }
> = {
  CRITICAL: {
    badge: "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]",
    label: "CRITICAL",
    icon: AlertOctagon,
  },
  WARNING: {
    badge: "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]",
    label: "WARNING",
    icon: AlertTriangle,
  },
  PASS: {
    badge: "border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]",
    label: "PASS",
    icon: CheckCircle2,
  },
};

function escapeHtml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function getScoreTone(score: number): {
  ring: string;
  text: string;
  bg: string;
  verdict: string;
} {
  if (score >= 80) {
    return {
      ring: "border-[#A7F3D0]",
      text: "text-[#047857]",
      bg: "bg-[#ECFDF5]",
      verdict: "Mức độ tuân thủ tốt · Sẵn sàng kiểm tra A05",
    };
  }
  if (score >= 50) {
    return {
      ring: "border-[#FDE68A]",
      text: "text-[#B45309]",
      bg: "bg-[#FFFBEB]",
      verdict: "Cảnh báo rủi ro trung bình · Cần bổ sung Consent Gate",
    };
  }
  return {
    ring: "border-[#FECACA]",
    text: "text-[#B91C1C]",
    bg: "bg-[#FEF2F2]",
    verdict: "Rủi ro vi phạm cao theo Điều 6 & 25 NĐ 356/2025/NĐ-CP",
  };
}

interface DpiaFormState {
  companyName: string;
  taxCode: string;
  dpoName: string;
  dpoEmail: string;
  destinationCountries: string;
}

export function ComplianceScanner({
  config,
  onApplyStudioFix,
}: ComplianceScannerProps) {
  const scenario = PRODUCT_SCENARIOS[config.scenarioId];

  const [urlInput, setUrlInput] = useState("https://consent-vault-vn.vercel.app");
  const [isScanning, setIsScanning] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<ComplianceScanResult>(() => ({
    ...PRESET_AUDITS[0].result,
    scannedAtIso: new Date().toISOString(),
  }));

  const defaultDestinations = useMemo(() => {
    const crossBorderVendors = new Set<string>();
    for (const script of scenario.scripts) {
      if (script.crossBorder) {
        crossBorderVendors.add(script.vendor);
      }
    }
    if (scanResult && !scanResult.fetchError) {
      for (const finding of scanResult.findings) {
        if (finding.crossBorder && finding.vendor) {
          crossBorderVendors.add(finding.vendor);
        }
      }
    }
    if (crossBorderVendors.size === 0) {
      return "Singapore (AWS ap-southeast-1 — Sao lưu mã hóa dự phòng)";
    }
    return `Hoa Kỳ & Singapore (${Array.from(crossBorderVendors).join("; ")})`;
  }, [scenario.scripts, scanResult]);

  const [dpiaForm, setDpiaForm] = useState<DpiaFormState>({
    companyName: scenario.merchantName,
    taxCode: "0318492012",
    dpoName: "Nguyễn Đức Minh",
    dpoEmail: "dpo@consentvault.vn",
    destinationCountries: defaultDestinations,
  });

  useEffect(() => {
    setDpiaForm((prev) => ({
      ...prev,
      companyName: scenario.merchantName,
      destinationCountries: defaultDestinations,
    }));
  }, [scenario.merchantName, defaultDestinations]);

  const handleLiveScan = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = urlInput.trim();
    if (!target) return;

    setIsScanning(true);
    setApiError(null);
    try {
      const res = await fetch("/api/consent-vault/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: target }),
      });
      const data = (await res.json()) as ComplianceScanResult & {
        error?: string;
      };
      if (!res.ok) {
        setApiError(data.error ?? "Không thể quét URL này.");
        return;
      }
      setScanResult(data);
    } catch {
      setApiError("Lỗi kết nối tới API kiểm toán /api/scan.");
    } finally {
      setIsScanning(false);
    }
  };

  const handleRunPreset = (presetId: string) => {
    const preset = PRESET_AUDITS.find((p) => p.id === presetId);
    if (!preset) return;
    setApiError(null);
    setUrlInput(preset.result.url);
    setScanResult({
      ...preset.result,
      scannedAtIso: new Date().toISOString(),
    });
  };

  const crossBorderRecipients = useMemo(() => {
    const list: Array<{ name: string; endpoint: string; region: string }> = [];
    for (const s of scenario.scripts) {
      if (s.crossBorder) {
        list.push({
          name: `${s.name} (${s.vendor})`,
          endpoint: s.endpoint,
          region: "Hoa Kỳ / Singapore",
        });
      }
    }
    if (!scanResult.fetchError) {
      for (const f of scanResult.findings) {
        if (f.crossBorder && f.vendor) {
          const exists = list.some((item) =>
            item.name.toLowerCase().includes(f.vendor!.toLowerCase().slice(0, 8))
          );
          if (!exists) {
            list.push({
              name: f.vendor,
              endpoint: scanResult.url,
              region: "Xuyên biên giới (Phát hiện từ Scanner)",
            });
          }
        }
      }
    }
    return list;
  }, [scenario.scripts, scanResult]);

  const sensitivePurposes = useMemo(
    () => scenario.purposes.filter((p) => p.isSensitiveData),
    [scenario.purposes]
  );

  const buildDossierMarkdown = (): string => {
    const today = new Date().toLocaleDateString("vi-VN");
    const purposesMd = scenario.purposes
      .map(
        (p, idx) =>
          `${idx + 1}. **${p.title}** (\`${p.code}\`)\n   - Phân loại: ${p.isSensitiveData ? "Dữ liệu cá nhân NHẠY CẢM (Điều 6.4)" : "Dữ liệu cá nhân cơ bản"}\n   - Danh mục dữ liệu: ${p.dataCategories.join(", ")}\n   - Căn cứ pháp lý: ${p.legalBasis}\n   - Thời hạn lưu trữ: ${p.retentionPeriod}`
      )
      .join("\n");

    const recipientsMd =
      crossBorderRecipients.length > 0
        ? crossBorderRecipients
            .map(
              (r, idx) =>
                `${idx + 1}. **${r.name}** — Endpoint: \`${r.endpoint}\` (${r.region})`
            )
            .join("\n")
        : "1. Không phát hiện truyền dữ liệu quảng cáo xuyên biên giới không kiểm soát; hạ tầng sao lưu tuân thủ vùng địa lý đã khai báo.";

    return `# MẪU 09 — HỒ SƠ ĐÁNH GIÁ TÁC ĐỘNG CHUYỂN DỮ LIỆU CÁ NHÂN RA NƯỚC NGOÀI (CTIA)
*Ban hành kèm theo Nghị định 356/2025/NĐ-CP về Bảo vệ dữ liệu cá nhân · Ngày lập: ${today}*

---

## 1. Thông tin Bên chuyển dữ liệu (Bên Kiểm soát / Xử lý tại Việt Nam)
- **Tên doanh nghiệp:** ${dpiaForm.companyName}
- **Mã số thuế:** ${dpiaForm.taxCode}
- **Kênh / Hệ thống áp dụng:** ${scenario.name} (\`${scenario.merchantDomain}\`)
- **Phiên bản Chính sách đối chứng:** \`${config.policyVersion}\`
- **Nhân sự Bảo vệ Dữ liệu cá nhân (DPO):** ${dpiaForm.dpoName} — Email: ${dpiaForm.dpoEmail}

## 2. Thông tin Bên tiếp nhận dữ liệu ở nước ngoài & Quốc gia lưu trữ
- **Quốc gia / Khu vực máy chủ tiếp nhận:** ${dpiaForm.destinationCountries}
- **Danh sách hệ thống / SDK tiếp nhận dữ liệu:**
${recipientsMd}

## 3. Danh mục dữ liệu cá nhân chuyển đi & Phân loại Dữ liệu nhạy cảm
- Tổng số mục đích xử lý khai báo độc lập: **${scenario.purposes.length} mục đích** (trong đó có **${sensitivePurposes.length} mục đích chứa Dữ liệu cá nhân nhạy cảm**).
${purposesMd}

## 4. Căn cứ pháp lý & Bằng chứng sự đồng ý (Điều 6 NĐ 356/2025/NĐ-CP)
- **Cấm Default Opt-in (No Pre-ticked Box):** ${config.guardrails.blockDefaultOptIn ? "ĐANG KÍCH HOẠT (100% ô xác nhận để trống mặc định)" : "CẢNH BÁO — CHƯA KÍCH HOẠT"}
- **Tách riêng từng mục đích (Granular Opt-in):** ${config.guardrails.requireGranularPurposes ? "ĐANG KÍCH HOẠT" : "CHƯA KÍCH HOẠT"}
- **Chặn Pixel / SDK nước ngoài trước Opt-in:** ${config.guardrails.blockForeignTrackersPrior ? "ĐANG KÍCH HOẠT (ConsentVault Prior Gate)" : "CẢNH BÁO — CHƯA KÍCH HOẠT"}
- **Lưu trữ bằng chứng đối chứng:** Sổ cái bất biến băm mật mã SHA-256 (Web Crypto + Node.js SHA-256 Hash Chain), gắn kèm Policy Snapshot, IP và dấu thời gian UTC+07:00 tới mili-giây.

## 5. Đánh giá rủi ro & Biện pháp kỹ thuật bảo vệ dữ liệu
- **Điểm kiểm toán gần nhất (${scanResult.url}):** ${scanResult.fetchError ? "Chưa hoàn tất quét trực tiếp" : `${scanResult.score}/100`}
- **Biện pháp giảm thiểu rủi ro:**
  1. Khóa cứng toàn bộ script xuyên biên giới (Meta Pixel, TikTok Pixel, Amplitude, GA4) tại tầng trình duyệt / Zalo Mini App SDK trước khi có biên lai Opt-in hợp lệ.
  2. Mã hóa kênh truyền TLS 1.3 (HTTPS) và kiểm chứng toàn vẹn chuỗi băm SHA-256.
  3. Quy trình thực thi quyền Rút lại sự đồng ý (DSR) cam kết phản hồi trong **48 giờ (02 ngày làm việc)** và phát Webhook ký số HMAC-SHA256 ngắt kết nối toàn bộ kênh hạ nguồn (Zalo ZNS, Meta/TikTok Custom Audience, CRM).

## 6. Cam kết tuân thủ & Lộ trình nộp hồ sơ lên Cục A05 — Bộ Công an
- Doanh nghiệp cam kết lưu giữ bản gốc Hồ sơ Mẫu 09 tại trụ sở và gửi 01 bản chính về **Cục An ninh mạng và phòng, chống tội phạm sử dụng công nghệ cao (A05) — Bộ Công an** trong thời hạn **60 ngày** kể từ ngày tiến hành chuyển dữ liệu cá nhân ra nước ngoài.
- Đại diện pháp luật / DPO ký xác nhận: **${dpiaForm.dpoName}** (${dpiaForm.dpoEmail}).
`;
  };

  const buildDossierHtml = (): string => {
    const today = new Date().toLocaleDateString("vi-VN");
    const purposeRows = scenario.purposes
      .map(
        (p) => `
      <tr>
        <td style="padding:8px 10px;border:1px solid #d4d4d8;font-family:monospace;font-size:12px;">${escapeHtml(p.code)}</td>
        <td style="padding:8px 10px;border:1px solid #d4d4d8;font-size:13px;"><strong>${escapeHtml(p.title)}</strong><br/><span style="color:#52525b;font-size:12px;">${escapeHtml(p.dataCategories.join(", "))}</span></td>
        <td style="padding:8px 10px;border:1px solid #d4d4d8;font-size:12px;font-weight:600;color:${p.isSensitiveData ? "#b91c1c" : "#047857"};">${p.isSensitiveData ? "Dữ liệu nhạy cảm" : "Dữ liệu cơ bản"}</td>
        <td style="padding:8px 10px;border:1px solid #d4d4d8;font-size:12px;">${escapeHtml(p.retentionPeriod)}</td>
      </tr>`
      )
      .join("");

    const recipientRows =
      crossBorderRecipients.length > 0
        ? crossBorderRecipients
            .map(
              (r) => `
      <tr>
        <td style="padding:8px 10px;border:1px solid #d4d4d8;font-size:13px;font-weight:600;">${escapeHtml(r.name)}</td>
        <td style="padding:8px 10px;border:1px solid #d4d4d8;font-family:monospace;font-size:12px;">${escapeHtml(r.endpoint)}</td>
        <td style="padding:8px 10px;border:1px solid #d4d4d8;font-size:12px;">${escapeHtml(r.region)}</td>
      </tr>`
            )
            .join("")
        : `<tr><td colspan="3" style="padding:8px 10px;border:1px solid #d4d4d8;font-size:12px;color:#52525b;">Không phát hiện truyền dữ liệu quảng cáo xuyên biên giới chưa kiểm soát.</td></tr>`;

    return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>Mẫu 09 CTIA - ${escapeHtml(dpiaForm.companyName)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0a0a0b; max-width: 880px; margin: 32px auto; padding: 0 24px; line-height: 1.55; }
    .top { text-align: center; border-bottom: 2px solid #0a0a0b; padding-bottom: 16px; margin-bottom: 20px; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    .section { border: 1px solid #d4d4d8; border-radius: 6px; padding: 14px 16px; margin-bottom: 16px; background: #fafafa; }
    .section h2 { margin: 0 0 8px; font-size: 14px; text-transform: uppercase; letter-spacing: 0.03em; color: #0a0a0b; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; background: #ffffff; }
    th { text-align: left; background: #f4f4f5; padding: 8px 10px; border: 1px solid #d4d4d8; font-size: 11px; text-transform: uppercase; }
    .sig-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-top: 28px; text-align: center; font-size: 13px; }
  </style>
</head>
<body>
  <div class="top">
    <div style="font-size:12px;font-weight:700;">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
    <div style="font-size:12px;font-weight:600;margin-bottom:10px;">Độc lập - Tự do - Hạnh phúc</div>
    <div class="mono" style="font-size:11px;color:#52525b;">MẪU SỐ 09 · KÈM THEO NGHỊ ĐỊNH 356/2025/NĐ-CP</div>
    <h1 style="margin:6px 0 4px;font-size:19px;">HỒ SƠ ĐÁNH GIÁ TÁC ĐỘNG CHUYỂN DỮ LIỆU CÁ NHÂN RA NƯỚC NGOÀI (CTIA)</h1>
    <div style="font-size:12px;color:#52525b;">Ngày lập hồ sơ: ${escapeHtml(today)} · Kính gửi: Cục An ninh mạng và phòng, chống tội phạm sử dụng công nghệ cao (A05) — Bộ Công an</div>
  </div>

  <div class="section">
    <h2>1. Thông tin Bên chuyển dữ liệu &amp; Nhân sự Bảo vệ Dữ liệu (DPO)</h2>
    <div><strong>Tên đơn vị:</strong> ${escapeHtml(dpiaForm.companyName)}</div>
    <div><strong>Mã số thuế:</strong> <span class="mono">${escapeHtml(dpiaForm.taxCode)}</span></div>
    <div><strong>Hệ thống áp dụng:</strong> ${escapeHtml(scenario.name)} (<span class="mono">${escapeHtml(scenario.merchantDomain)}</span>)</div>
    <div><strong>Nhân sự DPO phụ trách:</strong> ${escapeHtml(dpiaForm.dpoName)} — <span class="mono">${escapeHtml(dpiaForm.dpoEmail)}</span></div>
    <div><strong>Phiên bản Điều khoản đối chứng:</strong> <span class="mono">${escapeHtml(config.policyVersion)}</span></div>
  </div>

  <div class="section">
    <h2>2. Thông tin Bên tiếp nhận dữ liệu ở nước ngoài &amp; Quốc gia lưu trữ</h2>
    <div style="margin-bottom:8px;"><strong>Quốc gia / Máy chủ tiếp nhận:</strong> ${escapeHtml(dpiaForm.destinationCountries)}</div>
    <table>
      <thead><tr><th>Đơn vị tiếp nhận / SDK</th><th>Endpoint / Nguồn phát hiện</th><th>Khu vực</th></tr></thead>
      <tbody>${recipientRows}</tbody>
    </table>
  </div>

  <div class="section">
    <h2>3. Danh mục dữ liệu cá nhân chuyển đi &amp; Phân loại Dữ liệu nhạy cảm</h2>
    <table>
      <thead><tr><th>Mã mục đích</th><th>Nội dung &amp; Danh mục dữ liệu</th><th>Phân loại</th><th>Lưu trữ</th></tr></thead>
      <tbody>${purposeRows}</tbody>
    </table>
  </div>

  <div class="section">
    <h2>4. Căn cứ pháp lý &amp; Cơ chế kiểm soát sự đồng ý (Điều 6 NĐ 356)</h2>
    <ul style="margin:6px 0 0 18px;padding:0;font-size:13px;">
      <li>Cấm Default Opt-in (No Pre-ticked Box): <strong>${config.guardrails.blockDefaultOptIn ? "ĐANG BẬT — Tuân thủ" : "CHƯA BẬT — Cần khắc phục"}</strong></li>
      <li>Tách riêng từng mục đích xử lý (Granular Opt-in): <strong>${config.guardrails.requireGranularPurposes ? "ĐANG BẬT — Tuân thủ" : "CHƯA BẬT"}</strong></li>
      <li>Chặn Pixel / SDK nước ngoài trước khi Opt-in: <strong>${config.guardrails.blockForeignTrackersPrior ? "ĐANG BẬT — Prior Consent Gate" : "CHƯA BẬT"}</strong></li>
      <li>Bằng chứng đồng ý lưu trên Sổ cái chuỗi băm mật mã SHA-256 bất biến (ConsentVault VN).</li>
    </ul>
  </div>

  <div class="section">
    <h2>5. Đánh giá rủi ro &amp; Biện pháp kỹ thuật giảm thiểu</h2>
    <p style="margin:0;font-size:13px;">Hệ thống áp dụng cơ chế chặn script xuyên biên giới mặc định trước khi có đồng ý, mã hóa đường truyền TLS 1.3, kiểm chứng toàn vẹn hash chain SHA-256 và quy trình tiếp nhận yêu cầu rút lại sự đồng ý (DSR) cam kết phản hồi trong 48 giờ (02 ngày làm việc) kèm phát Webhook ký số HMAC-SHA256 ngắt đồng bộ hạ nguồn.</p>
  </div>

  <div class="section">
    <h2>6. Cam kết tuân thủ &amp; Nộp hồ sơ Cục A05</h2>
    <p style="margin:0;font-size:13px;">${escapeHtml(dpiaForm.companyName)} cam kết chịu trách nhiệm trước pháp luật về tính chính xác của Hồ sơ Mẫu 09, duy trì bản lưu sẵn sàng thanh tra và gửi nộp về Cục A05 — Bộ Công an trong vòng 60 ngày kể từ ngày tiến hành chuyển dữ liệu ra nước ngoài.</p>
  </div>

  <div class="sig-grid">
    <div>
      <strong>NHÂN SỰ BẢO VỆ DỮ LIỆU (DPO)</strong><br/>
      <span style="color:#52525b;font-size:12px;">(Ký, ghi rõ họ tên)</span>
      <div style="margin-top:48px;font-weight:600;">${escapeHtml(dpiaForm.dpoName)}</div>
    </div>
    <div>
      <strong>ĐẠI DIỆN THEO PHÁP LUẬT</strong><br/>
      <span style="color:#52525b;font-size:12px;">(Ký tên, đóng dấu doanh nghiệp)</span>
      <div style="margin-top:48px;font-weight:600;">${escapeHtml(dpiaForm.companyName)}</div>
    </div>
  </div>
</body>
</html>`;
  };

  const triggerDownload = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(objectUrl);
  };

  const handleDownloadHtml = () => {
    const slug = dpiaForm.taxCode.replace(/[^0-9a-zA-Z]/g, "") || "doanhnghiep";
    triggerDownload(
      buildDossierHtml(),
      `Mau09-CTIA-ND356-${slug}.html`,
      "text/html;charset=utf-8"
    );
  };

  const handleDownloadMarkdown = () => {
    const slug = dpiaForm.taxCode.replace(/[^0-9a-zA-Z]/g, "") || "doanhnghiep";
    triggerDownload(
      buildDossierMarkdown(),
      `Mau09-CTIA-ND356-${slug}.md`,
      "text/markdown;charset=utf-8"
    );
  };

  const scoreTone = getScoreTone(scanResult.score);
  const criticalCount = scanResult.findings.filter(
    (f) => f.severity === "CRITICAL"
  ).length;
  const warningCount = scanResult.findings.filter(
    (f) => f.severity === "WARNING"
  ).length;
  const passCount = scanResult.findings.filter(
    (f) => f.severity === "PASS"
  ).length;

  return (
    <div className="space-y-6">
      {/* SECTION A: Live Website Compliance Scanner */}
      <section className="rounded-xl border border-[#E4E4E7] bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E4E4E7] pb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded border border-[#E4E4E7] bg-[#FAFAFA] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#3F3F46]">
              <Radar className="h-3 w-3 text-[#0A0A0B]" />
              PHẦN A · LIVE COMPLIANCE SCANNER (NĐ 356/2025/NĐ-CP)
            </div>
            <h2 className="mt-2 text-base font-bold tracking-tight text-[#0A0A0B]">
              Quét Trực Tiếp Mã Theo Dõi Xuyên Biên Giới &amp; Vi Phạm Default Opt-in
            </h2>
            <p className="mt-0.5 text-xs text-[#71717A]">
              Hệ thống gửi yêu cầu HTTP thật (có bảo vệ chống SSRF, giới hạn 6s &amp; 512KB) để phân tích Meta/TikTok Pixel, GTM, Zalo SDK, ô checkbox đánh dấu sẵn và yêu cầu Hồ sơ Mẫu 09.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-1.5 font-mono text-[11px] font-medium text-[#3F3F46]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#10B981]" />
            SSRF Guard Active
          </span>
        </div>

        {/* Live Scan Form */}
        <form
          onSubmit={handleLiveScan}
          className="mt-4 flex flex-col gap-2.5 sm:flex-row"
        >
          <div className="relative flex-1">
            <Globe className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717A]" />
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              aria-label="Nhập URL website công khai cần quét"
              placeholder="https://example.vn hoặc https://consent-vault-vn.vercel.app"
              className="w-full rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] py-2.5 pl-9 pr-3 font-mono text-xs text-[#0A0A0B] placeholder:text-[#71717A] focus:border-[#0A0A0B] focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={isScanning || !urlInput.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0A0A0B] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#27272A] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isScanning ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Đang quét HTML thực tế...
              </>
            ) : (
              <>
                <Radar className="h-3.5 w-3.5" />
                Quét tuân thủ NĐ 356
              </>
            )}
          </button>
        </form>

        {/* Quick Preset Audit Buttons */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
            Kịch bản quét nhanh:
          </span>
          {PRESET_AUDITS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleRunPreset(preset.id)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-1.5 text-[11px] font-medium text-[#0A0A0B] transition-colors hover:border-[#0A0A0B] hover:bg-white"
            >
              <span>{preset.buttonLabel}</span>
            </button>
          ))}
        </div>

        {/* Validation / SSRF API Error */}
        {apiError ? (
          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-xs text-[#B91C1C]">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold">Yêu cầu quét bị từ chối</p>
              <p className="mt-0.5 text-[#991B1B]">{apiError}</p>
            </div>
          </div>
        ) : null}

        {/* Scan Result Panel */}
        <div className="mt-5 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-4">
          {scanResult.fetchError ? (
            <div className="flex flex-col gap-3 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-4 text-xs text-[#92400E]">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
                <div>
                  <p className="font-semibold text-[#78350F]">
                    Không thể tải mã nguồn trực tiếp từ {scanResult.url}
                  </p>
                  <p className="mt-1 leading-relaxed">
                    {scanResult.fetchError}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 border-t border-[#FDE68A] pt-2.5">
                <span className="font-mono text-[10px] text-[#92400E]">
                  HTTP STATUS: {scanResult.httpStatus || "NETWORK_ERR"} · SOURCE: LIVE-FETCH
                </span>
                <button
                  type="button"
                  onClick={() => handleRunPreset("preset-ecom")}
                  className="ml-auto rounded border border-[#B45309]/30 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#92400E] hover:bg-[#FEF3C7]"
                >
                  Xem báo cáo mẫu E-Commerce thay thế
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Top Score Gauge + Summary + 1-Click Fix CTA */}
              <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
                {/* Crisp Score Card */}
                <div
                  className={`flex flex-col justify-between rounded-xl border bg-white p-4 ${scoreTone.ring}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                      ĐIỂM NĐ 356
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${scoreTone.bg} ${scoreTone.text}`}
                    >
                      {scanResult.source === "live-fetch"
                        ? "LIVE FETCH"
                        : "PRESET AUDIT"}
                    </span>
                  </div>
                  <div className="my-3 flex items-baseline gap-1">
                    <span
                      className={`font-mono text-4xl font-bold tracking-tight tabular-nums ${scoreTone.text}`}
                    >
                      {scanResult.score}
                    </span>
                    <span className="font-mono text-sm font-semibold text-[#71717A]">
                      / 100
                    </span>
                  </div>
                  <p className="text-[11px] font-medium leading-snug text-[#3F3F46]">
                    {scoreTone.verdict}
                  </p>
                </div>

                {/* Metadata & Action Bar */}
                <div className="flex flex-col justify-between rounded-xl border border-[#E4E4E7] bg-white p-4">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <code className="max-w-full truncate rounded bg-[#F4F4F5] px-2 py-0.5 font-mono text-xs font-semibold text-[#0A0A0B]">
                        {scanResult.url}
                      </code>
                      <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
                        HTTP {scanResult.httpStatus} ·{" "}
                        {new Date(scanResult.scannedAtIso).toLocaleTimeString(
                          "vi-VN"
                        )}
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-2">
                      <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2]/60 px-3 py-2">
                        <p className="font-mono text-[10px] font-semibold text-[#B91C1C]">
                          CRITICAL
                        </p>
                        <p className="mt-0.5 font-mono text-lg font-bold text-[#B91C1C] tabular-nums">
                          {criticalCount}
                        </p>
                      </div>
                      <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB]/60 px-3 py-2">
                        <p className="font-mono text-[10px] font-semibold text-[#B45309]">
                          WARNING
                        </p>
                        <p className="mt-0.5 font-mono text-lg font-bold text-[#B45309] tabular-nums">
                          {warningCount}
                        </p>
                      </div>
                      <div className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5]/60 px-3 py-2">
                        <p className="font-mono text-[10px] font-semibold text-[#047857]">
                          PASS
                        </p>
                        <p className="mt-0.5 font-mono text-lg font-bold text-[#047857] tabular-nums">
                          {passCount}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E4E7] pt-3">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#52525B]">
                      <span>Kịch bản đề xuất:</span>
                      <span className="rounded bg-[#F4F4F5] px-1.5 py-0.5 font-mono font-semibold text-[#0A0A0B]">
                        {PRODUCT_SCENARIOS[scanResult.recommendedScenarioId].shortLabel}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onApplyStudioFix(scanResult.recommendedScenarioId)
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0A0A0B] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#27272A]"
                    >
                      Áp dụng cấu hình chặn trong Live Studio
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* CTIA Mẫu 09 Alert Banner */}
              {scanResult.ctiaRequired ? (
                <div className="flex flex-col gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-2.5">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#B91C1C]" />
                    <div className="text-xs">
                      <p className="font-bold text-[#991B1B]">
                        Cảnh báo Bắt buộc lập Hồ sơ CTIA (Mẫu 09) gửi Cục A05 trong 60 ngày
                      </p>
                      <p className="mt-0.5 text-[#7F1D1D]">
                        Phát hiện tracker xuyên biên giới:{" "}
                        <span className="font-mono font-semibold">
                          {scanResult.detectedTrackers.join(", ")}
                        </span>
                        . Toàn bộ danh sách này đã tự động đồng bộ xuống Trình tạo Hồ sơ Mẫu 09 bên dưới.
                      </p>
                    </div>
                  </div>
                  <a
                    href="#ctia-dossier-builder"
                    className="shrink-0 rounded-lg border border-[#B91C1C]/30 bg-white px-3 py-1.5 text-center text-[11px] font-semibold text-[#991B1B] hover:bg-[#FEE2E2]"
                  >
                    Tạo Mẫu 09 ngay ↓
                  </a>
                </div>
              ) : null}

              {/* Findings List */}
              <div className="space-y-2">
                {scanResult.findings.map((finding) => {
                  const style = SEVERITY_STYLE[finding.severity];
                  const Icon = style.icon;
                  return (
                    <div
                      key={finding.id}
                      className="rounded-lg border border-[#E4E4E7] bg-white p-3.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5">
                          <Icon
                            className={`mt-0.5 h-4 w-4 shrink-0 ${
                              finding.severity === "CRITICAL"
                                ? "text-[#B91C1C]"
                                : finding.severity === "WARNING"
                                  ? "text-[#B45309]"
                                  : "text-[#047857]"
                            }`}
                          />
                          <div>
                            <p className="text-xs font-semibold text-[#0A0A0B]">
                              {finding.title}
                            </p>
                            <p className="mt-1 text-xs leading-relaxed text-[#52525B]">
                              {finding.detail}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold ${style.badge}`}
                          >
                            {style.label}
                          </span>
                          <span className="rounded border border-[#E4E4E7] bg-[#FAFAFA] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#52525B]">
                            {finding.category}
                          </span>
                          {finding.crossBorder ? (
                            <span className="rounded border border-[#FECACA] bg-[#FEF2F2] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#B91C1C]">
                              CROSS-BORDER
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#F4F4F5] pt-2 font-mono text-[10px] text-[#71717A]">
                        <span>Căn cứ: {finding.legalRef}</span>
                        {finding.vendor ? (
                          <span className="text-[#3F3F46]">
                            Vendor: {finding.vendor}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* SECTION B: Auto-Generated DPIA / CTIA (Mẫu 09) Dossier Builder */}
      <section
        id="ctia-dossier-builder"
        className="rounded-xl border border-[#E4E4E7] bg-white p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E4E4E7] pb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded border border-[#E4E4E7] bg-[#FAFAFA] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#3F3F46]">
              <FileText className="h-3 w-3 text-[#0A0A0B]" />
              PHẦN B · AUTO-GENERATED DPIA / CTIA (MẪU 09 — CỤC A05)
            </div>
            <h2 className="mt-2 text-base font-bold tracking-tight text-[#0A0A0B]">
              Trình Khởi Tạo Hồ Sơ Đánh Giá Tác Động Chuyển Dữ Liệu Ra Nước Ngoài (Mẫu 09)
            </h2>
            <p className="mt-0.5 text-xs text-[#71717A]">
              Tự động tổng hợp từ cấu hình Live Studio đang chọn ({scenario.shortLabel} ·{" "}
              {config.policyVersion}) và các mã theo dõi xuyên biên giới phát hiện bởi Scanner.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadMarkdown}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 text-xs font-semibold text-[#0A0A0B] transition-colors hover:bg-[#F4F4F5]"
            >
              <FileCode2 className="h-3.5 w-3.5" />
              Tải bản nháp (.md)
            </button>
            <button
              type="button"
              onClick={handleDownloadHtml}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0A0A0B] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#27272A]"
            >
              <Download className="h-3.5 w-3.5" />
              Tải Hồ sơ Mẫu 09 (.html)
            </button>
          </div>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-[360px_1fr]">
          {/* Left: DPO Customization Inputs */}
          <div className="space-y-3.5 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-4">
            <div className="flex items-center gap-2 border-b border-[#E4E4E7] pb-2.5">
              <Building2 className="h-4 w-4 text-[#0A0A0B]" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#0A0A0B]">
                Thông tin Doanh nghiệp &amp; DPO
              </h3>
            </div>

            <div>
              <label
                htmlFor="dpia-company-name"
                className="block text-[11px] font-semibold text-[#3F3F46]"
              >
                Tên Doanh nghiệp / Bên Kiểm soát dữ liệu
              </label>
              <input
                id="dpia-company-name"
                type="text"
                value={dpiaForm.companyName}
                onChange={(e) =>
                  setDpiaForm((prev) => ({
                    ...prev,
                    companyName: e.target.value,
                  }))
                }
                className="mt-1 w-full rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 text-xs text-[#0A0A0B] focus:border-[#0A0A0B] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="dpia-tax-code"
                className="block text-[11px] font-semibold text-[#3F3F46]"
              >
                Mã số thuế (MST)
              </label>
              <input
                id="dpia-tax-code"
                type="text"
                value={dpiaForm.taxCode}
                onChange={(e) =>
                  setDpiaForm((prev) => ({ ...prev, taxCode: e.target.value }))
                }
                className="mt-1 w-full rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 font-mono text-xs text-[#0A0A0B] focus:border-[#0A0A0B] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
              <div>
                <label
                  htmlFor="dpia-dpo-name"
                  className="block text-[11px] font-semibold text-[#3F3F46]"
                >
                  Họ tên Nhân sự Bảo vệ Dữ liệu (DPO)
                </label>
                <input
                  id="dpia-dpo-name"
                  type="text"
                  value={dpiaForm.dpoName}
                  onChange={(e) =>
                    setDpiaForm((prev) => ({ ...prev, dpoName: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 text-xs text-[#0A0A0B] focus:border-[#0A0A0B] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="dpia-dpo-email"
                  className="block text-[11px] font-semibold text-[#3F3F46]"
                >
                  Email liên hệ DPO (nhận công văn A05)
                </label>
                <input
                  id="dpia-dpo-email"
                  type="email"
                  value={dpiaForm.dpoEmail}
                  onChange={(e) =>
                    setDpiaForm((prev) => ({
                      ...prev,
                      dpoEmail: e.target.value,
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 font-mono text-xs text-[#0A0A0B] focus:border-[#0A0A0B] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="dpia-destinations"
                className="block text-[11px] font-semibold text-[#3F3F46]"
              >
                Quốc gia &amp; Máy chủ tiếp nhận dữ liệu
              </label>
              <textarea
                id="dpia-destinations"
                rows={3}
                value={dpiaForm.destinationCountries}
                onChange={(e) =>
                  setDpiaForm((prev) => ({
                    ...prev,
                    destinationCountries: e.target.value,
                  }))
                }
                className="mt-1 w-full rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 text-xs text-[#0A0A0B] focus:border-[#0A0A0B] focus:outline-none"
              />
            </div>

            <div className="rounded-lg border border-[#E4E4E7] bg-white p-3 text-[11px] text-[#52525B]">
              <p className="font-mono text-[10px] font-semibold text-[#0A0A0B]">
                ĐỒNG BỘ TỪ LIVE STUDIO
              </p>
              <p className="mt-1">
                Kịch bản: <strong className="text-[#0A0A0B]">{scenario.shortLabel}</strong>
              </p>
              <p className="mt-0.5">
                Số mục đích: <strong className="font-mono text-[#0A0A0B]">{scenario.purposes.length}</strong>{" "}
                ({sensitivePurposes.length} dữ liệu nhạy cảm)
              </p>
            </div>
          </div>

          {/* Right: Structured 6-Part Mẫu 09 Preview */}
          <div className="rounded-xl border border-[#E4E4E7] bg-white p-5">
            <div className="border-b-2 border-[#0A0A0B] pb-3 text-center">
              <p className="font-mono text-[10px] font-bold tracking-wider text-[#52525B]">
                CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM · MẪU SỐ 09 (NĐ 356/2025/NĐ-CP)
              </p>
              <h3 className="mt-1 text-sm font-bold tracking-tight text-[#0A0A0B]">
                HỒ SƠ ĐÁNH GIÁ TÁC ĐỘNG CHUYỂN DỮ LIỆU CÁ NHÂN RA NƯỚC NGOÀI (CTIA)
              </h3>
              <p className="mt-0.5 font-mono text-[11px] text-[#71717A]">
                Đơn vị: {dpiaForm.companyName} · MST: {dpiaForm.taxCode}
              </p>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              {/* Component 1 */}
              <div className="rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-3">
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#0A0A0B]">
                  1. Bên chuyển dữ liệu &amp; Nhân sự DPO
                </p>
                <div className="mt-1.5 grid gap-1 text-[#3F3F46] sm:grid-cols-2">
                  <span>
                    Doanh nghiệp: <strong className="text-[#0A0A0B]">{dpiaForm.companyName}</strong>
                  </span>
                  <span>
                    MST: <code className="font-mono font-semibold text-[#0A0A0B]">{dpiaForm.taxCode}</code>
                  </span>
                  <span>
                    DPO phụ trách: <strong className="text-[#0A0A0B]">{dpiaForm.dpoName}</strong>
                  </span>
                  <span>
                    Email A05: <code className="font-mono text-[#0A0A0B]">{dpiaForm.dpoEmail}</code>
                  </span>
                </div>
              </div>

              {/* Component 2 */}
              <div className="rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-3">
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#0A0A0B]">
                  2. Bên tiếp nhận ở nước ngoài &amp; Máy chủ lưu trữ
                </p>
                <p className="mt-1 text-[#3F3F46]">
                  <strong>Quốc gia / Khu vực:</strong> {dpiaForm.destinationCountries}
                </p>
                {crossBorderRecipients.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {crossBorderRecipients.map((r, idx) => (
                      <span
                        key={`${r.name}-${idx}`}
                        className="inline-flex items-center rounded border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#B91C1C]"
                      >
                        {r.name}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="mt-1 font-mono text-[11px] text-[#047857]">
                    ✓ Không phát hiện tracker quảng cáo xuyên biên giới không kiểm soát.
                  </p>
                )}
              </div>

              {/* Component 3 */}
              <div className="rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-3">
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#0A0A0B]">
                  3. Danh mục Dữ liệu cá nhân &amp; Phân loại Nhạy cảm
                </p>
                <div className="mt-2 space-y-1.5">
                  {scenario.purposes.map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#E4E4E7] bg-white px-2.5 py-1.5"
                    >
                      <div>
                        <span className="font-mono text-[10px] font-bold text-[#0A0A0B]">
                          {p.code}
                        </span>{" "}
                        <span className="text-[#3F3F46]">— {p.title}</span>
                      </div>
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                          p.isSensitiveData
                            ? "bg-[#FEF2F2] text-[#B91C1C]"
                            : "bg-[#F4F4F5] text-[#52525B]"
                        }`}
                      >
                        {p.isSensitiveData ? "DỮ LIỆU NHẠY CẢM" : "CƠ BẢN"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Component 4 */}
              <div className="rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-3">
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#0A0A0B]">
                  4. Căn cứ pháp lý &amp; Lớp bảo vệ Điều 6 NĐ 356 ({config.policyVersion})
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <span
                    className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                      config.guardrails.blockDefaultOptIn
                        ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]"
                        : "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
                    }`}
                  >
                    {config.guardrails.blockDefaultOptIn
                      ? "✓ Cấm Default Opt-in"
                      : "✗ Chưa cấm Default Opt-in"}
                  </span>
                  <span
                    className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                      config.guardrails.requireGranularPurposes
                        ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]"
                        : "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
                    }`}
                  >
                    {config.guardrails.requireGranularPurposes
                      ? "✓ Tách riêng mục đích"
                      : "✗ Đang gộp điều khoản"}
                  </span>
                  <span
                    className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                      config.guardrails.blockForeignTrackersPrior
                        ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]"
                        : "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
                    }`}
                  >
                    {config.guardrails.blockForeignTrackersPrior
                      ? "✓ Prior Pixel Blocker"
                      : "✗ Chưa chặn Pixel trước Opt-in"}
                  </span>
                </div>
              </div>

              {/* Component 5 */}
              <div className="rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-3">
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#0A0A0B]">
                  5. Đánh giá rủi ro &amp; Biện pháp kỹ thuật bảo vệ
                </p>
                <p className="mt-1 leading-relaxed text-[#3F3F46]">
                  Áp dụng ConsentVault Prior Gate khóa cứng script xuyên biên giới trước Opt-in, mã hóa TLS 1.3, ký băm mật mã SHA-256 trên toàn bộ chuỗi biên lai và kích hoạt Webhook HMAC-SHA256 ngắt đồng bộ hạ nguồn trong hạn SLA 48 giờ khi chủ thể rút lại sự đồng ý.
                </p>
              </div>

              {/* Component 6 */}
              <div className="rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-3">
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#0A0A0B]">
                  6. Cam kết tuân thủ &amp; Lộ trình nộp Cục A05 (Bộ Công an)
                </p>
                <p className="mt-1 leading-relaxed text-[#3F3F46]">
                  Lưu bản chính tại trụ sở doanh nghiệp và nộp 01 bộ Hồ sơ Mẫu 09 gửi Cục A05 — Bộ Công an trong vòng <strong className="font-mono text-[#0A0A0B]">60 ngày</strong> kể từ ngày bắt đầu chuyển dữ liệu cá nhân ra nước ngoài theo Điều 25 NĐ 356/2025/NĐ-CP.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
