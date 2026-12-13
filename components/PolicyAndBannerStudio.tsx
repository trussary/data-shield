"use client";

import React, { useMemo, useState } from "react";
import { ComplianceEvaluation, DossierState } from "@/lib/types";
import { DATA_CATEGORIES } from "@/lib/vendor-legal-db";
import { formatVnDateFull, getAllVendors, getTodayVnDate } from "@/lib/compliance-engine";
import { PlatformModuleId } from "@/components/modules/OverviewModule";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  ArrowUpRight,
  Check,
  Code2,
  Copy,
  Cookie,
  FileCode2,
  FileDown,
  FileText,
  ShieldCheck,
} from "lucide-react";

interface PolicyAndBannerStudioProps {
  state: DossierState;
  evaluation: ComplianceEvaluation;
  onNotify?: (msg: string) => void;
  onSwitchModule?: (mod: PlatformModuleId) => void;
}

type BannerAccent = "blue" | "emerald" | "slate";
type BannerPosition = "bottom-right" | "bottom-bar";

const ACCENT_HEX: Record<BannerAccent, string> = {
  blue: "#2563EB",
  emerald: "#059669",
  slate: "#334155",
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function PolicyAndBannerStudio({
  state,
  evaluation,
  onNotify,
  onSwitchModule,
}: PolicyAndBannerStudioProps) {
  const [subTab, setSubTab] = useState<"policy" | "cookie">("policy");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Cookie Banner customization state
  const [accent, setAccent] = useState<BannerAccent>("blue");
  const [position, setPosition] = useState<BannerPosition>("bottom-right");
  const [previewAnalytics, setPreviewAnalytics] = useState(false); // Strictly unchecked (Opt-in!)
  const [previewAds, setPreviewAds] = useState(false); // Strictly unchecked (Opt-in!)
  const [previewDecision, setPreviewDecision] = useState<string | null>(null);

  const todayFull = formatVnDateFull(getTodayVnDate());
  const selectedData = useMemo(
    () => DATA_CATEGORIES.filter((d) => state.selectedDataCategoryIds.includes(d.id)),
    [state.selectedDataCategoryIds]
  );
  const basicData = useMemo(
    () => selectedData.filter((d) => d.classification === "basic"),
    [selectedData]
  );
  const sensitiveData = useMemo(
    () => selectedData.filter((d) => d.classification === "sensitive"),
    [selectedData]
  );
  const selectedVendors = useMemo(
    () => getAllVendors(state).filter((v) => state.selectedVendorIds.includes(v.id)),
    [state]
  );
  const trackingVendors = useMemo(
    () =>
      selectedVendors.filter(
        (v) => v.category === "analytics" || v.id === "hubspot" || v.id === "cloudflare"
      ),
    [selectedVendors]
  );

  const companyName = state.company.companyName || "DOANH NGHIỆP CỦA BẠN";
  const dpoContactEmail =
    state.dpo.mode === "sme_exempt"
      ? state.company.contactEmail
      : state.dpo.email || state.company.contactEmail;
  const dpoContact =
    state.dpo.mode === "sme_exempt"
      ? `${state.company.legalRepName} (${state.company.contactEmail})`
      : `${state.dpo.fullName || "Bộ phận DPO"} (${state.dpo.email || state.company.contactEmail})`;

  const markdownPolicy = useMemo(() => {
    const basicList =
      basicData.length > 0
        ? basicData.map((d) => `- ${d.label}`).join("\n")
        : "- Chưa khai báo dữ liệu cơ bản";
    const sensitiveList =
      sensitiveData.length > 0
        ? sensitiveData.map((d) => `- ${d.label}`).join("\n")
        : "- Không thu thập dữ liệu cá nhân nhạy cảm";
    const crossBorderList =
      evaluation.crossBorderVendors.length > 0
        ? evaluation.crossBorderVendors
            .map(
              (v) =>
                `- **${v.name}** (${v.legalEntity} — ${v.country}): ${v.transferMechanism}`
            )
            .join("\n")
        : "- 100% dữ liệu cá nhân được lưu trữ và xử lý nội địa tại Việt Nam.";
    const measuresList = state.securityMeasures.map((m) => `- ${m}`).join("\n");

    return `# CHÍNH SÁCH BẢO VỆ DỮ LIỆU CÁ NHÂN

*Cập nhật lần cuối: ${todayFull}*  
*Tuân thủ Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 và Nghị định 356/2025/NĐ-CP*

## 1. Đơn vị Kiểm soát Dữ liệu & Liên hệ DPO
- **Tổ chức:** ${companyName}
- **Mã số thuế:** ${state.company.taxCode || "[Chưa nhập]"}
- **Trụ sở chính:** ${state.company.businessAddress || "[Chưa nhập]"}
- **Đầu mối Bảo vệ Dữ liệu Cá nhân (DPO):** ${dpoContact}
- **Email hỗ trợ quyền dữ liệu:** ${state.company.contactEmail || "[Chưa nhập]"} | **SĐT:** ${state.company.contactPhone || "[Chưa nhập]"}

## 2. Loại Dữ liệu Cá nhân Chúng tôi Xử lý
### 2.1. Dữ liệu cá nhân cơ bản
${basicList}

### 2.2. Dữ liệu cá nhân nhạy cảm
${sensitiveList}

## 3. Mục đích Xử lý & Thời hạn Lưu trữ
- **Mục đích:** ${state.company.processingPurpose}
- **Thời hạn lưu trữ:** ${state.company.retentionPeriod}

## 4. Chuyển Dữ liệu Xuyên Biên Giới & Bên Thứ Ba
${crossBorderList}

## 5. Quyền của Chủ thể Dữ liệu (Luật 91/2025/QH15)
Bạn có đầy đủ các quyền sau đối với dữ liệu cá nhân của mình:
1. **Quyền được biết & Quyền đồng ý** (sự đồng ý phải được thể hiện rõ ràng, không mặc định tích sẵn).
2. **Quyền truy cập, chỉnh sửa và yêu cầu cung cấp bản sao dữ liệu**.
3. **Quyền rút lại sự đồng ý, hạn chế xử lý hoặc yêu cầu xóa dữ liệu** (được phản hồi trong vòng 72 giờ).
4. **Quyền khiếu nại, tố cáo và yêu cầu bồi thường thiệt hại** theo quy định pháp luật Việt Nam.

Để thực hiện các quyền trên, vui lòng gửi email tới **${dpoContactEmail}**.

## 6. Biện pháp Bảo vệ Kỹ thuật & Tổ chức
${measuresList}
`;
  }, [
    basicData,
    sensitiveData,
    evaluation.crossBorderVendors,
    state,
    todayFull,
    companyName,
    dpoContact,
  ]);

  const htmlPolicy = useMemo(() => {
    const basicItems = basicData.map((d) => `<li>${escapeHtml(d.label)}</li>`).join("");
    const sensItems =
      sensitiveData.length > 0
        ? sensitiveData.map((d) => `<li>${escapeHtml(d.label)}</li>`).join("")
        : "<li>Không thu thập dữ liệu cá nhân nhạy cảm.</li>";
    const cbItems =
      evaluation.crossBorderVendors.length > 0
        ? evaluation.crossBorderVendors
            .map(
              (v) =>
                `<li><strong>${escapeHtml(v.name)}</strong> (${escapeHtml(v.legalEntity)} — ${escapeHtml(
                  v.country
                )}): ${escapeHtml(v.transferMechanism)}</li>`
            )
            .join("")
        : "<li>100% dữ liệu được lưu trữ nội địa tại Việt Nam.</li>";
    const secItems = state.securityMeasures.map((m) => `<li>${escapeHtml(m)}</li>`).join("");

    return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Chính sách Bảo vệ Dữ liệu Cá nhân — ${escapeHtml(companyName)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; background: #f8fafc; margin: 0; padding: 32px 16px; line-height: 1.65; }
    main { max-width: 780px; margin: 0 auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 36px; }
    h1 { font-size: 24px; margin: 0 0 8px; }
    h2 { font-size: 17px; margin: 24px 0 8px; color: #1d4ed8; }
    .meta { color: #64748b; font-size: 13px; margin-bottom: 20px; }
    ul { padding-left: 20px; }
  </style>
</head>
<body>
  <main>
    <h1>Chính sách Bảo vệ Dữ liệu Cá nhân</h1>
    <div class="meta">Cập nhật: ${escapeHtml(todayFull)} · Tuân thủ Luật 91/2025/QH15 & NĐ 356/2025/NĐ-CP</div>
    <h2>1. Đơn vị Kiểm soát & Liên hệ DPO</h2>
    <p><strong>${escapeHtml(companyName)}</strong> (MST: ${escapeHtml(state.company.taxCode)})<br/>Địa chỉ: ${escapeHtml(state.company.businessAddress)}<br/>Đầu mối DPO: ${escapeHtml(dpoContact)}</p>
    <h2>2. Danh mục Dữ liệu Cá nhân</h2>
    <p><strong>Dữ liệu cơ bản:</strong></p><ul>${basicItems || "<li>Chưa khai báo</li>"}</ul>
    <p><strong>Dữ liệu nhạy cảm:</strong></p><ul>${sensItems}</ul>
    <h2>3. Mục đích & Thời hạn Lưu trữ</h2>
    <p>${escapeHtml(state.company.processingPurpose)}</p>
    <p><strong>Thời hạn lưu trữ:</strong> ${escapeHtml(state.company.retentionPeriod)}</p>
    <h2>4. Chuyển Dữ liệu Xuyên Biên Giới</h2>
    <ul>${cbItems}</ul>
    <h2>5. Quyền của Chủ thể Dữ liệu</h2>
    <p>Bạn có quyền được biết, đồng ý (không tích sẵn), truy cập, chỉnh sửa, rút lại sự đồng ý và yêu cầu xóa dữ liệu trong 72 giờ bằng cách liên hệ <strong>${escapeHtml(dpoContactEmail)}</strong>.</p>
    <h2>6. Biện pháp Bảo vệ</h2>
    <ul>${secItems}</ul>
  </main>
</body>
</html>`;
  }, [basicData, sensitiveData, evaluation.crossBorderVendors, state, companyName, dpoContact, todayFull]);

  const cookieEmbedSnippet = useMemo(() => {
    const color = ACCENT_HEX[accent];
    const trackingList =
      trackingVendors.length > 0
        ? trackingVendors.map((v) => v.shortName).join(", ")
        : "Google Analytics / Pixel quảng cáo";
    const posStyle =
      position === "bottom-bar"
        ? "left:16px;right:16px;bottom:16px;max-width:960px;margin:0 auto;"
        : "right:20px;bottom:20px;max-width:390px;";

    const escapeJsSingleQuotedHtml = (str: string) =>
      escapeHtml(str).replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/\r?\n/g, " ");
    const safeCompanyTitle = escapeJsSingleQuotedHtml(companyName.slice(0, 36));
    const safeTrackingList = escapeJsSingleQuotedHtml(trackingList);

    return `<!-- DataShield VN — Cookie Opt-in Banner (Chuẩn Luật 91/2025/QH15: Không tích sẵn) -->
<script>
(function(){
  if (localStorage.getItem("dpia_vn_consent_v1")) return;
  var box = document.createElement("div");
  box.id = "dpia-cookie-banner";
  box.style.cssText = "position:fixed;${posStyle}z-index:99999;background:#fff;color:#0f172a;border:1px solid #e2e8f0;border-radius:16px;padding:16px;box-shadow:0 12px 32px rgba(15,23,42,.12);font-family:system-ui,sans-serif;font-size:13px;line-height:1.5;";
  box.innerHTML = '<div style="font-weight:700;margin-bottom:4px;">Quyền riêng tư & Cookie (${safeCompanyTitle})</div>'
    + '<p style="margin:0 0 10px;color:#475569;font-size:12px;">Theo Luật 91/2025/QH15, chúng tôi chỉ bật cookie phân tích/quảng cáo (${safeTrackingList}) khi bạn chủ động đồng ý.</p>'
    + '<label style="display:flex;align-items:center;gap:8px;margin-bottom:6px;font-size:12px;"><input type="checkbox" checked disabled /> Thiết yếu (Bắt buộc vận hành)</label>'
    + '<label style="display:flex;align-items:center;gap:8px;margin-bottom:6px;font-size:12px;cursor:pointer;"><input id="dpia-c-analytics" type="checkbox" /> Phân tích & Hiệu năng</label>'
    + '<label style="display:flex;align-items:center;gap:8px;margin-bottom:12px;font-size:12px;cursor:pointer;"><input id="dpia-c-ads" type="checkbox" /> Quảng cáo & Đo lường</label>'
    + '<div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;">'
    + '<button id="dpia-btn-min" style="padding:7px 12px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;cursor:pointer;font-size:12px;font-weight:600;">Chỉ thiết yếu</button>'
    + '<button id="dpia-btn-save" style="padding:7px 12px;border-radius:8px;border:1px solid ${color};background:#fff;color:${color};cursor:pointer;font-size:12px;font-weight:600;">Lưu lựa chọn</button>'
    + '<button id="dpia-btn-all" style="padding:7px 12px;border-radius:8px;border:none;background:${color};color:#fff;cursor:pointer;font-size:12px;font-weight:600;">Đồng ý tất cả</button>'
    + '</div>';
  document.body.appendChild(box);
  function save(a, m) {
    var payload = { essential: true, analytics: a, ads: m, ts: new Date().toISOString() };
    localStorage.setItem("dpia_vn_consent_v1", JSON.stringify(payload));
    window.dispatchEvent(new CustomEvent("dpia-consent-updated", { detail: payload }));
    box.remove();
  }
  document.getElementById("dpia-btn-min").onclick = function(){ save(false, false); };
  document.getElementById("dpia-btn-save").onclick = function(){
    save(document.getElementById("dpia-c-analytics").checked, document.getElementById("dpia-c-ads").checked);
  };
  document.getElementById("dpia-btn-all").onclick = function(){ save(true, true); };
})();
</script>`;
  }, [accent, position, companyName, trackingVendors]);

  const copyText = async (key: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onNotify?.(`Đã sao chép ${label}`);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      onNotify?.("Trình duyệt không hỗ trợ sao chép tự động");
    }
  };

  const downloadHtmlPolicy = () => {
    const blob = new Blob([htmlPolicy], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `chinh-sach-bao-mat-${(state.company.taxCode || "vn").replace(/[^0-9A-Za-z]/g, "")}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    onNotify?.("Đã tải trang Chính sách Bảo mật (.HTML)");
  };

  return (
    <div className="space-y-3">
      {/* Sub-tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E5ECF4] bg-white p-2 shadow-2xs">
        <div className="inline-flex rounded-xl bg-[#F1F5F9] p-1 gap-0.5">
          <button
            type="button"
            onClick={() => setSubTab("policy")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
              subTab === "policy"
                ? "bg-white text-[#1D4ED8] shadow-2xs"
                : "text-[#64748B] hover:text-[#0F172A]"
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Chính sách Bảo mật</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab("cookie")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
              subTab === "cookie"
                ? "bg-white text-[#1D4ED8] shadow-2xs"
                : "text-[#64748B] hover:text-[#0F172A]"
            }`}
          >
            <Cookie className="h-3.5 w-3.5" />
            <span>Cookie Opt-in Banner</span>
          </button>
        </div>

        <Badge tone="emerald">Đồng bộ 100% với DPIA</Badge>
      </div>

      {/* ================================================================= */}
      {/* SUB-TAB 1: PRIVACY POLICY GENERATOR                               */}
      {/* ================================================================= */}
      {subTab === "policy" && (
        <div className="rounded-2xl border border-[#E5ECF4] bg-white overflow-hidden shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5ECF4] bg-[#F8FAFC] px-4 py-2.5">
            <div>
              <h3 className="text-xs font-bold text-[#0F172A]">
                Chính sách Bảo vệ Dữ liệu Cá nhân (Công khai trên Website/App)
              </h3>
              <p className="text-[11px] text-[#64748B]">
                Tự động cập nhật theo {selectedData.length} nhóm dữ liệu & {evaluation.crossBorderVendors.length} đối tác quốc tế
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant="outline"
                onClick={() => copyText("md", markdownPolicy, "Markdown")}
              >
                {copiedKey === "md" ? <Check className="h-3.5 w-3.5 text-[#059669]" /> : <Copy className="h-3.5 w-3.5" />}
                <span>Copy MD</span>
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => copyText("html", htmlPolicy, "HTML")}
              >
                {copiedKey === "html" ? <Check className="h-3.5 w-3.5 text-[#059669]" /> : <FileCode2 className="h-3.5 w-3.5" />}
                <span>Copy HTML</span>
              </Button>
              <Button size="sm" variant="primary" onClick={downloadHtmlPolicy}>
                <FileDown className="h-3.5 w-3.5" />
                <span>Tải .HTML</span>
              </Button>
            </div>
          </div>

          <div className="p-5 sm:p-6 max-h-[560px] overflow-y-auto space-y-4 text-xs sm:text-[13px] text-[#334155] leading-relaxed">
            <div className="border-b border-[#F1F5F9] pb-3">
              <h4 className="text-base font-bold text-[#0F172A]">
                CHÍNH SÁCH BẢO VỆ DỮ LIỆU CÁ NHÂN
              </h4>
              <p className="text-[11.5px] text-[#64748B] mt-0.5">
                Cập nhật: {todayFull} · Tuân thủ Luật 91/2025/QH15 & Nghị định 356/2025/NĐ-CP
              </p>
            </div>

            <div>
              <h5 className="font-bold text-[#1D4ED8] mb-1">1. Đơn vị Kiểm soát & Đầu mối DPO</h5>
              <p>
                <strong>{companyName}</strong> (MST: {state.company.taxCode || "[Chưa nhập]"}) · Trụ sở:{" "}
                {state.company.businessAddress || "[Chưa nhập]"}.
              </p>
              <p className="mt-0.5">
                Đầu mối Bảo vệ Dữ liệu Cá nhân (DPO): <strong>{dpoContact}</strong>.
              </p>
            </div>

            <div>
              <h5 className="font-bold text-[#1D4ED8] mb-1">
                2. Dữ liệu Cá nhân Thu thập ({basicData.length} cơ bản · {sensitiveData.length} nhạy cảm)
              </h5>
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {basicData.map((d) => (
                  <Badge key={d.id} tone="steel">
                    {d.shortLabel}
                  </Badge>
                ))}
                {sensitiveData.map((d) => (
                  <Badge key={d.id} tone="crimson">
                    {d.shortLabel}
                  </Badge>
                ))}
              </div>
            </div>

            <div>
              <h5 className="font-bold text-[#1D4ED8] mb-1">3. Mục đích Xử lý & Thời hạn Lưu trữ</h5>
              <p>{state.company.processingPurpose}</p>
              <p className="mt-1">
                <strong>Thời hạn lưu trữ:</strong> {state.company.retentionPeriod}.
              </p>
            </div>

            <div>
              <h5 className="font-bold text-[#1D4ED8] mb-1">4. Chuyển Dữ liệu Xuyên Biên Giới</h5>
              {evaluation.crossBorderVendors.length === 0 ? (
                <p>100% dữ liệu cá nhân được lưu trữ và xử lý trong lãnh thổ Việt Nam.</p>
              ) : (
                <ul className="list-disc pl-5 space-y-1">
                  {evaluation.crossBorderVendors.map((v) => (
                    <li key={v.id}>
                      <strong>{v.name}</strong> ({v.legalEntity} — {v.country}): {v.transferMechanism}.
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h5 className="font-bold text-[#1D4ED8] mb-1">
                5. Quyền của Chủ thể Dữ liệu (Phản hồi trong 72 giờ)
              </h5>
              <p>
                Người dùng có quyền được biết, chủ động đồng ý (không tích sẵn), truy cập, chỉnh sửa, rút lại sự đồng ý và yêu cầu xóa dữ liệu qua email{" "}
                <strong>{dpoContactEmail}</strong>.
              </p>
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB]/80 px-3 py-2 text-[11.5px] text-[#92400E]">
                <span>
                  Muốn dùng <strong>Cổng tiếp nhận yêu cầu xóa/sửa tự động (SLA 48h)</strong> ngay trong nền tảng?
                </span>
                {onSwitchModule && (
                  <button
                    type="button"
                    onClick={() => onSwitchModule("dsar")}
                    className="inline-flex items-center gap-1 rounded-lg bg-white border border-[#FCD34D] px-2.5 py-1 font-semibold text-[#B45309] hover:bg-[#FEF3C7] transition-colors shrink-0 cursor-pointer"
                  >
                    <span>Mở phân hệ DSAR 48h</span>
                    <ArrowUpRight className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* SUB-TAB 2: COOKIE OPT-IN BANNER BUILDER                           */}
      {/* ================================================================= */}
      {subTab === "cookie" && (
        <div className="space-y-3">
          {/* Controls + Interactive Live Preview */}
          <div className="rounded-2xl border border-[#E5ECF4] bg-white p-4 shadow-2xs space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold text-[#0F172A]">
                  Xem trước Banner Cookie Opt-in (Chuẩn Luật 91/2025)
                </h3>
                <p className="text-[11px] text-[#64748B]">
                  Mặc định tắt các ô Phân tích & Quảng cáo (nghiêm cấm tích sẵn)
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] p-1">
                  {(["blue", "emerald", "slate"] as BannerAccent[]).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setAccent(c)}
                      aria-label={`Màu ${c}`}
                      className={`h-5 w-5 rounded-full transition-transform cursor-pointer ${
                        accent === c ? "scale-110 ring-2 ring-offset-1 ring-[#94A3B8]" : ""
                      }`}
                      style={{ backgroundColor: ACCENT_HEX[c] }}
                    />
                  ))}
                </div>

                <div className="inline-flex rounded-lg bg-[#F1F5F9] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setPosition("bottom-right")}
                    className={`rounded-md px-2 py-1 font-medium cursor-pointer ${
                      position === "bottom-right" ? "bg-white text-[#1D4ED8] shadow-2xs" : "text-[#64748B]"
                    }`}
                  >
                    Góc phải
                  </button>
                  <button
                    type="button"
                    onClick={() => setPosition("bottom-bar")}
                    className={`rounded-md px-2 py-1 font-medium cursor-pointer ${
                      position === "bottom-bar" ? "bg-white text-[#1D4ED8] shadow-2xs" : "text-[#64748B]"
                    }`}
                  >
                    Thanh ngang
                  </button>
                </div>
              </div>
            </div>

            {/* Mock Browser Preview Frame */}
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F1F5F9]/70 p-4 sm:p-5 flex flex-col justify-end min-h-[250px]">
              <div
                className={`rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-lg space-y-3 ${
                  position === "bottom-right" ? "ml-auto w-full max-w-sm" : "w-full"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-[#0F172A]">
                      Quyền riêng tư & Cookie
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#64748B]">
                      {trackingVendors.length > 0
                        ? `Chỉ kích hoạt ${trackingVendors.map((v) => v.shortName).join(", ")} khi bạn đồng ý.`
                        : "Chúng tôi chỉ dùng cookie phân tích/quảng cáo khi bạn chủ động đồng ý."}
                    </p>
                  </div>
                  <ShieldCheck className="h-4 w-4 shrink-0" style={{ color: ACCENT_HEX[accent] }} />
                </div>

                <div className="space-y-1.5 text-[11.5px]">
                  <div className="flex items-center justify-between rounded-lg bg-[#F8FAFC] px-2.5 py-1.5">
                    <span className="font-medium text-[#334155]">Thiết yếu (Vận hành)</span>
                    <span className="text-[10px] font-semibold text-[#059669]">Luôn bật</span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-[#F8FAFC] px-2.5 py-1.5">
                    <span className="text-[#334155]">Phân tích & Hiệu năng</span>
                    <Switch
                      checked={previewAnalytics}
                      onCheckedChange={setPreviewAnalytics}
                      label="Bật cookie phân tích"
                    />
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-[#F8FAFC] px-2.5 py-1.5">
                    <span className="text-[#334155]">Quảng cáo & Đo lường</span>
                    <Switch
                      checked={previewAds}
                      onCheckedChange={setPreviewAds}
                      label="Bật cookie quảng cáo"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewAnalytics(false);
                      setPreviewAds(false);
                      setPreviewDecision("Đã lưu: Chỉ Cookie thiết yếu");
                    }}
                    className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#334155] hover:bg-[#F8FAFC] cursor-pointer"
                  >
                    Chỉ thiết yếu
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewDecision(
                        `Đã lưu: Phân tích (${previewAnalytics ? "Bật" : "Tắt"}) · Quảng cáo (${
                          previewAds ? "Bật" : "Tắt"
                        })`
                      )
                    }
                    className="rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold bg-white cursor-pointer"
                    style={{ borderColor: ACCENT_HEX[accent], color: ACCENT_HEX[accent] }}
                  >
                    Lưu lựa chọn
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewAnalytics(true);
                      setPreviewAds(true);
                      setPreviewDecision("Đã lưu: Đồng ý tất cả");
                    }}
                    className="rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-white cursor-pointer"
                    style={{ backgroundColor: ACCENT_HEX[accent] }}
                  >
                    Đồng ý tất cả
                  </button>
                </div>

                {previewDecision && (
                  <div className="text-[11px] font-medium text-[#059669] bg-[#ECFDF5] rounded-lg px-2.5 py-1">
                    {previewDecision}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Embed Code Box */}
          <div className="rounded-2xl border border-[#E5ECF4] bg-white overflow-hidden shadow-2xs">
            <div className="flex items-center justify-between border-b border-[#E5ECF4] bg-[#F8FAFC] px-4 py-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F172A]">
                <Code2 className="h-4 w-4 text-[#2563EB]" />
                <span>Mã nhúng Website (Dán trước thẻ &lt;/body&gt;)</span>
              </div>
              <Button
                size="sm"
                variant="primary"
                onClick={() => copyText("script", cookieEmbedSnippet, "mã nhúng Cookie Banner")}
              >
                {copiedKey === "script" ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>Sao chép mã nhúng</span>
              </Button>
            </div>
            <pre className="p-3.5 text-[11px] font-mono text-[#334155] bg-[#F8FAFC]/50 overflow-x-auto max-h-[200px]">
              <code>{cookieEmbedSnippet}</code>
            </pre>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5ECF4] bg-[#ECFDF5]/60 px-4 py-2.5 text-[11.5px] text-[#065F46]">
              <span>
                Đoạn mã trên lưu trạng thái trên trình duyệt. Cần <strong>sổ cái Audit Log SHA-256 chống chối bỏ</strong> cho Cục A05?
              </span>
              {onSwitchModule && (
                <button
                  type="button"
                  onClick={() => onSwitchModule("consent")}
                  className="inline-flex items-center gap-1 rounded-lg bg-white border border-[#A7F3D0] px-2.5 py-1 font-semibold text-[#047857] hover:bg-[#D1FAE5] transition-colors shrink-0 cursor-pointer"
                >
                  <span>Mở Consent Vault</span>
                  <ArrowUpRight className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
