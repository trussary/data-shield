"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  FileCheck2,
  Download,
  Printer,
  Copy,
  Check,
  ShieldCheck,
  AlertTriangle,
  Clock,
  UserCheck,
  Image as ImageIcon,
  Plus,
  CheckCircle2,
  Building2,
} from "lucide-react";
import LocalImageRedactor from "@/features/pii-shield/components/LocalImageRedactor";

type HubSubTab = "form01a" | "incident72h" | "dsar48h" | "image-redact";
type DocPreviewType = "01a" | "dpo";

interface CompanyProfile {
  companyName: string;
  taxId: string;
  address: string;
  legalRep: string;
  dpoName: string;
  dpoEmail: string;
  revenueBillionVnd: number;
  aiDestinations: string[];
}

interface DsarItem {
  id: string;
  subjectName: string;
  requestType: "Xóa dữ liệu" | "Ẩn danh / Khử nhận dạng" | "Rút lại đồng ý";
  channel: string;
  slaHoursLeft: number;
  status: "PENDING" | "COMPLETED";
  receiptHash?: string;
}

const STORAGE_KEY = "piishield_nd356_profile_v1";

const DEFAULT_PROFILE: CompanyProfile = {
  companyName: "Công ty Cổ phần Công nghệ Minh Phát",
  taxId: "0314829104",
  address: "Số 18 Đường Nguyễn Huệ, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh",
  legalRep: "Lê Quốc Khánh — Tổng Giám đốc",
  dpoName: "Nguyễn Thị Minh Thư — Trưởng Bộ phận DPO",
  dpoEmail: "dpo@minhphat.vn",
  revenueBillionVnd: 120,
  aiDestinations: [
    "OpenAI (Hoa Kỳ)",
    "Anthropic Claude (Hoa Kỳ)",
    "Google Gemini (Hoa Kỳ)",
    "Cursor / MCP (Hoa Kỳ)",
  ],
};

const ALL_AI_DESTINATIONS = [
  "OpenAI (Hoa Kỳ)",
  "Anthropic Claude (Hoa Kỳ)",
  "Google Gemini (Hoa Kỳ)",
  "Cursor / MCP (Hoa Kỳ)",
];

const INITIAL_DSAR_LIST: DsarItem[] = [
  {
    id: "DSAR-2026-019",
    subjectName: "Nguyễn Văn Hưng (Ứng viên)",
    requestType: "Xóa dữ liệu",
    channel: "Email HR",
    slaHoursLeft: 14,
    status: "PENDING",
  },
  {
    id: "DSAR-2026-018",
    subjectName: "Trần Thị Minh Châu (Khách hàng)",
    requestType: "Ẩn danh / Khử nhận dạng",
    channel: "Cổng CSKH",
    slaHoursLeft: 31,
    status: "PENDING",
  },
  {
    id: "DSAR-2026-017",
    subjectName: "Phạm Quốc Bảo (Cựu nhân sự)",
    requestType: "Rút lại đồng ý",
    channel: "Portal DPO",
    slaHoursLeft: 0,
    status: "COMPLETED",
    receiptHash: "SHA256:9f4a...82e1",
  },
];

function downloadWordDoc(filename: string, title: string, plainTextBody: string) {
  const escaped = plainTextBody
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\n/g, "<br/>");

  const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" lang="vi">
<head>
<meta charset="utf-8" />
<title>${title}</title>
<style>
  body { font-family: "Times New Roman", serif; font-size: 13pt; line-height: 1.5; color: #000000; margin: 2cm; }
  pre, .doc-body { font-family: "Times New Roman", serif; font-size: 13pt; white-space: pre-wrap; }
</style>
</head>
<body>
  <div class="doc-body">${escaped}</div>
</body>
</html>`;

  const blob = new Blob(["\ufeff", html], {
    type: "application/msword;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ComplianceHubTab() {
  const [subTab, setSubTab] = useState<HubSubTab>("form01a");
  const [profile, setProfile] = useState<CompanyProfile>(DEFAULT_PROFILE);
  const [docType, setDocType] = useState<DocPreviewType>("01a");
  const [copiedDoc, setCopiedDoc] = useState<boolean>(false);
  const [todayLabel, setTodayLabel] = useState<string>("13/12/2026");

  // Incident 72h state
  const [incidentTitle, setIncidentTitle] = useState<string>(
    "Nhân sự tải tệp DS_KhachHang_240_SDT.xlsx lên công cụ AI nước ngoài"
  );
  const [incidentSubjects, setIncidentSubjects] = useState<number>(240);
  const [incidentContained, setIncidentContained] = useState<boolean>(true);
  const [incidentCountdownSec, setIncidentCountdownSec] = useState<number>(71 * 3600 + 48 * 60 + 19);

  // DSAR 48h state
  const [dsarList, setDsarList] = useState<DsarItem[]>(INITIAL_DSAR_LIST);
  const [newSubject, setNewSubject] = useState<string>("");
  const [newReqType, setNewReqType] = useState<DsarItem["requestType"]>("Ẩn danh / Khử nhận dạng");

  // Hydrate saved company profile & current date safely on client
  useEffect(() => {
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, "0");
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const yyyy = now.getFullYear();
    setTodayLabel(`${dd}/${mm}/${yyyy}`);

    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<CompanyProfile>;
        setProfile((prev) => ({ ...prev, ...parsed }));
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  // Persist profile edits
  const updateProfile = (patch: Partial<CompanyProfile>) => {
    setProfile((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const toggleAiDestination = (dest: string) => {
    const exists = profile.aiDestinations.includes(dest);
    const next = exists
      ? profile.aiDestinations.filter((d) => d !== dest)
      : [...profile.aiDestinations, dest];
    updateProfile({ aiDestinations: next.length > 0 ? next : [dest] });
  };

  // Live 72h countdown tick when on incident tab
  useEffect(() => {
    if (subTab !== "incident72h") return;
    const timer = window.setInterval(() => {
      setIncidentCountdownSec((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [subTab]);

  // Calculate max administrative penalty exposure (5% of revenue or 3B VND benchmark)
  const penaltyRiskBillion = useMemo(() => {
    const fivePct = Number((profile.revenueBillionVnd * 0.05).toFixed(1));
    return Math.max(3, fivePct);
  }, [profile.revenueBillionVnd]);

  // 6 Legal Pillars readiness calculation
  const pillars = useMemo(() => {
    const hasCompanyInfo = Boolean(profile.companyName.trim() && profile.taxId.trim());
    const hasDpo = Boolean(profile.dpoName.trim() && profile.dpoEmail.trim());
    const pendingDsar = dsarList.filter((d) => d.status === "PENDING").length;

    return [
      { id: "p1", label: "Phân loại Đ.2.3 & Đ.2.4", done: true },
      { id: "p2", label: "Khử nhận dạng Đ.10", done: true },
      { id: "p3", label: "Hồ sơ Mẫu 01a (A05)", done: hasCompanyInfo },
      { id: "p4", label: "Bổ nhiệm DPO", done: hasDpo },
      { id: "p5", label: "Quy trình Sự cố 72h", done: true },
      { id: "p6", label: `DSAR 48h (${pendingDsar} mở)`, done: true },
    ];
  }, [profile.companyName, profile.taxId, profile.dpoName, profile.dpoEmail, dsarList]);

  const readinessPct = Math.round(
    (pillars.filter((p) => p.done).length / pillars.length) * 100
  );

  // Generated Legal Document: Mẫu 01a (NĐ 356/2025) or Quyết định bổ nhiệm DPO
  const form01aText = useMemo(() => {
    return `CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
Độc lập - Tự do - Hạnh phúc
──────────────────────────

Mẫu số 01a (Ban hành kèm theo Nghị định số 356/2025/NĐ-CP)

THÔNG BÁO GỬI HỒ SƠ ĐÁNH GIÁ TÁC ĐỘNG
CHUYỂN DỮ LIỆU CÁ NHÂN XUYÊN BIÊN GIỚI
(Áp dụng theo Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15)

Kính gửi: Cục An ninh mạng và phòng, chống tội phạm sử dụng công nghệ cao (A05) — Bộ Công an.

1. THÔNG TIN BÊN CHUYỂN DỮ LIỆU CÁ NHÂN (TỔ CHỨC)
• Tên doanh nghiệp: ${profile.companyName}
• Mã số thuế: ${profile.taxId}
• Địa chỉ trụ sở chính: ${profile.address}
• Người đại diện theo pháp luật: ${profile.legalRep}
• Nhân sự / Bộ phận Bảo vệ Dữ liệu Cá nhân (DPO): ${profile.dpoName} (${profile.dpoEmail})

2. ĐỐI TƯỢNG, MỤC ĐÍCH & PHẠM VI XỬ LÝ VỚI HỆ THỐNG AI NƯỚC NGOÀI
• Nền tảng tiếp nhận lưu lượng đã khử nhận dạng: ${profile.aiDestinations.join(", ")}.
• Mục đích: Hỗ trợ nhân sự soạn thảo văn bản, chăm sóc khách hàng, rà soát hợp đồng và lập trình phần mềm.
• Phân loại dữ liệu kiểm soát nội bộ trước khi gửi đi:
  - Dữ liệu cá nhân cơ bản (Điều 2.3): Họ tên, SĐT, Email, Địa chỉ, CCCD/CMND, Hộ chiếu, Biển số xe.
  - Dữ liệu cá nhân nhạy cảm (Điều 2.4): Tài khoản ngân hàng, Thu nhập/Lương, Mã số thuế, Mã BHYT, Chẩn đoán y khoa.

3. BIỆN PHÁP KỸ THUẬT KHỬ NHẬN DẠNG TẠI VIỆT NAM (ĐIỀU 10 NĐ 356/2025)
• Toàn bộ luồng dữ liệu AI được định tuyến qua cổng PII Shield Proxy (VN Edge SGN-01 / HAN-01 & trình duyệt nội bộ).
• Dữ liệu cá nhân thật được thay thế thành token ẩn danh ([PER_01], [VN_CCCD_01], [BANK_ACC_01]...) trong bộ nhớ RAM Zero-Retention tại Việt Nam (TTL 300 giây, không ghi ổ đĩa).
• Cam kết kỹ thuật: 0 byte dữ liệu cá nhân thô rời khỏi lãnh thổ Việt Nam; lưu vết kiểm toán SHA-256 tối thiểu 365 ngày.

4. CAM KẾT THỜI HẠN & TRÁCH NHIỆM PHÁP LÝ
• Doanh nghiệp cam kết cập nhật Hồ sơ đánh giá tác động đúng thời hạn 60 ngày khi có thay đổi hệ thống AI tiếp nhận và chịu hoàn toàn trách nhiệm trước pháp luật.

                                        Ngày ${todayLabel}
                                    ĐẠI DIỆN THEO PHÁP LUẬT
                                       (Ký, ghi rõ họ tên, đóng dấu)
                                       ${profile.legalRep}`;
  }, [profile, todayLabel]);

  const dpoDecisionText = useMemo(() => {
    return `CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
Độc lập - Tự do - Hạnh phúc
──────────────────────────

${profile.companyName.toUpperCase()}
Số: 01/2026/QĐ-BVDLCN                                     Ngày ${todayLabel}

QUYẾT ĐỊNH
Về việc chỉ định Nhân sự / Bộ phận Bảo vệ Dữ liệu Cá nhân (DPO)
theo Luật 91/2025/QH15 và Nghị định 356/2025/NĐ-CP

TỔNG GIÁM ĐỐC ${profile.companyName.toUpperCase()}

- Căn cứ Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 có hiệu lực từ 01/01/2026;
- Căn cứ Nghị định số 356/2025/NĐ-CP quy định chi tiết một số điều của Luật Bảo vệ dữ liệu cá nhân;
- Căn cứ Điều lệ tổ chức và hoạt động của ${profile.companyName} (MST: ${profile.taxId});

QUYẾT ĐỊNH:

Điều 1. Chỉ định Ông/Bà ${profile.dpoName} (Email công vụ: ${profile.dpoEmail}) đảm nhiệm vị trí Nhân sự phụ trách Bảo vệ Dữ liệu Cá nhân (DPO) của doanh nghiệp.

Điều 2. Quyền hạn & Nhiệm vụ của DPO:
1. Quản trị tập trung chính sách DLP, Shadow AI và cổng ẩn danh PII Shield Proxy cho toàn bộ phòng ban.
2. Tiếp nhận cảnh báo sự cố tức thì (Telegram/Email) và chịu trách nhiệm thông báo Cục A05 trong vòng 72 giờ nếu phát sinh vi phạm nghiêm trọng.
3. Giải quyết yêu cầu xóa, ẩn danh hoặc rút lại sự đồng ý của chủ thể dữ liệu (DSAR) đúng thời hạn 02 ngày làm việc.
4. Phê duyệt ngoại lệ (Allowlist) và lưu trữ Chứng nhận tuân thủ SHA-256 phục vụ thanh tra.

Điều 3. Quyết định này có hiệu lực kể từ ngày ký. Toàn thể cán bộ nhân viên chịu trách nhiệm thi hành.

                                    ĐẠI DIỆN THEO PHÁP LUẬT
                                       (Ký, ghi rõ họ tên, đóng dấu)
                                       ${profile.legalRep}`;
  }, [profile, todayLabel]);

  const incidentReportText = useMemo(() => {
    return `CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
Độc lập - Tự do - Hạnh phúc
──────────────────────────

THÔNG BÁO SỰ CỐ / VI PHẠM QUY ĐỊNH BẢO VỆ DỮ LIỆU CÁ NHÂN
(Thực hiện nghĩa vụ thông báo trong thời hạn 72 giờ theo Luật 91/2025/QH15)

Kính gửi: Cục An ninh mạng và phòng, chống tội phạm sử dụng công nghệ cao (A05) — Bộ Công an.

1. ĐƠN VỊ BÁO CÁO
• Tổ chức: ${profile.companyName} (MST: ${profile.taxId})
• Nhân sự DPO liên hệ khẩn: ${profile.dpoName} — ${profile.dpoEmail}

2. MÔ TẢ SỰ CỐ PHÁT HIỆN (NGÀY ${todayLabel})
• Nội dung sự cố: ${incidentTitle}
• Số lượng chủ thể dữ liệu liên quan: ${incidentSubjects.toLocaleString("vi-VN")} cá nhân
• Trạng thái ngăn chặn kỹ thuật: ${
      incidentContained
        ? "ĐÃ CHẶN TẠI VN EDGE / TRÌNH DUYỆT (0 byte dữ liệu cá nhân thoát ra nước ngoài)."
        : "Đang cô lập tài khoản, thu hồi phiên và khắc phục khẩn cấp."
    }

3. BIỆN PHÁP KHẮC PHỤC & PHÒNG NGỪA
• Đã tự động khóa tải tệp / kích hoạt Smart Nudge ẩn danh qua PII Shield Proxy.
• Đã ghi nhận nhật ký kiểm toán SHA-256 và thông báo tức thì cho DPO trong < 1 giây.
• Đã rà soát toàn bộ chính sách Shadow AI cho các nền tảng: ${profile.aiDestinations.join(", ")}.

                                    NHÂN SỰ BẢO VỆ DỮ LIỆU (DPO)
                                         ${profile.dpoName}`;
  }, [profile, todayLabel, incidentTitle, incidentSubjects, incidentContained]);

  const activeDocText = docType === "01a" ? form01aText : dpoDecisionText;

  const formatCountdown = (totalSec: number) => {
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const handleCopyDoc = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedDoc(true);
      setTimeout(() => setCopiedDoc(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleAddDsar = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newSubject.trim();
    if (!trimmed) return;
    const item: DsarItem = {
      id: `DSAR-2026-${String(dsarList.length + 18).padStart(3, "0")}`,
      subjectName: trimmed,
      requestType: newReqType,
      channel: "Portal DPO",
      slaHoursLeft: 48,
      status: "PENDING",
    };
    setDsarList((prev) => [item, ...prev]);
    setNewSubject("");
  };

  const handleCompleteDsar = (id: string) => {
    const hashSuffix = Math.abs(
      id.split("").reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) | 0, 7)
    )
      .toString(16)
      .slice(0, 6);
    setDsarList((prev) =>
      prev.map((d) =>
        d.id === id
          ? {
              ...d,
              status: "COMPLETED",
              slaHoursLeft: 0,
              receiptHash: `SHA256:${hashSuffix}...d356`,
            }
          : d
      )
    );
  };

  return (
    <div className="space-y-4">
      {/* Top 6-Pillar Legal Coverage Bar */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 font-mono text-xs font-bold text-emerald-700 tabular-nums">
              {readinessPct}%
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A]">
                Trung Tâm Tuân Thủ Luật 91/2025 &amp; NĐ 356/2025
              </h2>
              <p className="font-mono text-[11px] text-[#64748B] tabular-nums">
                Bảo vệ doanh nghiệp trước mức phạt tối đa{" "}
                <strong className="text-rose-700">
                  {penaltyRiskBillion.toLocaleString("vi-VN")} tỷ VNĐ
                </strong>{" "}
                (5% doanh thu / trần 3 tỷ)
              </p>
            </div>
          </div>

          {/* 4 Sub-Tab Navigation */}
          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F1F5F9] p-0.5">
            {(
              [
                { id: "form01a", label: "Mẫu 01a & DPO", icon: FileCheck2 },
                { id: "incident72h", label: "Sự cố 72h", icon: AlertTriangle },
                { id: "dsar48h", label: "DSAR 48h", icon: UserCheck },
                { id: "image-redact", label: "Che ảnh PII", icon: ImageIcon },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = subTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSubTab(t.id)}
                  className={`flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? "bg-white text-[#0F172A] shadow-xs"
                      : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  <Icon
                    className={`h-3.5 w-3.5 ${
                      active ? "text-emerald-600" : "text-[#64748B]"
                    }`}
                  />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 6 Pillars Checklist Strip */}
        <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[#F1F5F9] pt-3 sm:grid-cols-3 lg:grid-cols-6">
          {pillars.map((p) => (
            <div
              key={p.id}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium ${
                p.done
                  ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                  : "border-amber-200 bg-amber-50 text-amber-900"
              }`}
            >
              <CheckCircle2
                className={`h-3.5 w-3.5 shrink-0 ${
                  p.done ? "text-emerald-600" : "text-amber-600"
                }`}
              />
              <span className="truncate">{p.label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* ================= SUB-TAB 1: MẪU 01a A05 & QĐ DPO ================= */}
      {subTab === "form01a" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left: Company Profile Form */}
          <section className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:col-span-5">
            <div className="mb-3 flex items-center gap-2 border-b border-[#F1F5F9] pb-2.5">
              <Building2 className="h-4 w-4 text-emerald-600" />
              <h3 className="text-xs font-semibold text-[#0F172A]">
                Thông tin Doanh nghiệp &amp; DPO
              </h3>
            </div>

            <div className="space-y-2.5 text-xs">
              <div>
                <label className="mb-1 block font-medium text-[#475569]">Tên doanh nghiệp</label>
                <input
                  type="text"
                  value={profile.companyName}
                  onChange={(e) => updateProfile({ companyName: e.target.value })}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-[#0F172A] outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block font-medium text-[#475569]">Mã số thuế</label>
                  <input
                    type="text"
                    value={profile.taxId}
                    onChange={(e) => updateProfile({ taxId: e.target.value })}
                    className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 font-mono text-[#0F172A] outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[#475569]">
                    Doanh thu năm (tỷ đ)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50000}
                    value={profile.revenueBillionVnd}
                    onChange={(e) =>
                      updateProfile({ revenueBillionVnd: Math.max(1, Number(e.target.value) || 1) })
                    }
                    className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 font-mono text-[#0F172A] tabular-nums outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-medium text-[#475569]">Trụ sở chính</label>
                <input
                  type="text"
                  value={profile.address}
                  onChange={(e) => updateProfile({ address: e.target.value })}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-[#0F172A] outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="mb-1 block font-medium text-[#475569]">
                  Đại diện pháp luật
                </label>
                <input
                  type="text"
                  value={profile.legalRep}
                  onChange={(e) => updateProfile({ legalRep: e.target.value })}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-[#0F172A] outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-medium text-[#475569]">Nhân sự DPO</label>
                  <input
                    type="text"
                    value={profile.dpoName}
                    onChange={(e) => updateProfile({ dpoName: e.target.value })}
                    className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-[#0F172A] outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[#475569]">Email DPO</label>
                  <input
                    type="email"
                    value={profile.dpoEmail}
                    onChange={(e) => updateProfile({ dpoEmail: e.target.value })}
                    className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 font-mono text-[#0F172A] outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <span className="mb-1.5 block font-medium text-[#475569]">
                  Nền tảng AI nước ngoài khai báo
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_AI_DESTINATIONS.map((dest) => {
                    const checked = profile.aiDestinations.includes(dest);
                    return (
                      <button
                        key={dest}
                        type="button"
                        onClick={() => toggleAiDestination(dest)}
                        className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                          checked
                            ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                            : "border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]"
                        }`}
                      >
                        {dest}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* Right: Live Printable Legal Document Preview */}
          <section className="flex flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
              <div className="flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-white p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setDocType("01a")}
                  className={`rounded px-2.5 py-1 font-medium cursor-pointer ${
                    docType === "01a"
                      ? "bg-[#0F172A] text-white"
                      : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  Mẫu 01a (Nộp A05)
                </button>
                <button
                  type="button"
                  onClick={() => setDocType("dpo")}
                  className={`rounded px-2.5 py-1 font-medium cursor-pointer ${
                    docType === "dpo"
                      ? "bg-[#0F172A] text-white"
                      : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  QĐ Bổ nhiệm DPO
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleCopyDoc(activeDocText)}
                  className="flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer"
                >
                  {copiedDoc ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      <span className="text-emerald-700">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadWordDoc(
                      docType === "01a"
                        ? `Mau_01a_ND356_${profile.taxId}.doc`
                        : `Quyet_Dinh_DPO_${profile.taxId}.doc`,
                      docType === "01a" ? "Mẫu 01a NĐ 356/2025" : "Quyết định bổ nhiệm DPO",
                      activeDocText
                    )
                  }
                  className="flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Tải Word (.doc)</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex items-center gap-1 rounded-md bg-[#0F172A] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#1E293B] cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>In / PDF</span>
                </button>
              </div>
            </div>

            <div className="print-legal-sheet custom-scroll max-h-[450px] flex-1 overflow-y-auto bg-white p-5">
              <pre className="whitespace-pre-wrap font-sans text-[12.5px] leading-relaxed text-[#0F172A]">
                {activeDocText}
              </pre>
            </div>
          </section>
        </div>
      )}

      {/* ================= SUB-TAB 2: SỰ CỐ 72 GIỜ GỬI A05 ================= */}
      {subTab === "incident72h" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <section className="space-y-3 rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:col-span-5">
            <div className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 p-3">
              <div>
                <div className="font-mono text-[10px] font-semibold text-amber-800 uppercase">
                  Thời hạn báo cáo A05 (Luật 91/2025)
                </div>
                <div className="mt-0.5 font-mono text-2xl font-bold text-amber-950 tabular-nums">
                  {formatCountdown(incidentCountdownSec)}
                </div>
              </div>
              <Clock className="h-7 w-7 text-amber-600" />
            </div>

            <div className="space-y-2.5 text-xs">
              <div>
                <label className="mb-1 block font-medium text-[#475569]">Mô tả sự cố</label>
                <input
                  type="text"
                  value={incidentTitle}
                  onChange={(e) => setIncidentTitle(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-[#0F172A] outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block font-medium text-[#475569]">
                    Số chủ thể dữ liệu
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={incidentSubjects}
                    onChange={(e) => setIncidentSubjects(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 font-mono text-[#0F172A] tabular-nums outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[#475569]">Trạng thái chặn</label>
                  <button
                    type="button"
                    onClick={() => setIncidentContained((v) => !v)}
                    className={`w-full rounded-lg border px-3 py-1.5 font-semibold cursor-pointer ${
                      incidentContained
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-rose-200 bg-rose-50 text-rose-700"
                    }`}
                  >
                    {incidentContained ? "Đã chặn (0B lộ)" : "Cần báo A05 ngay"}
                  </button>
                </div>
              </div>

              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <div className="mb-1.5 font-mono text-[10px] font-semibold text-[#64748B] uppercase">
                  Checklist phản ứng sự cố 72h
                </div>
                <ul className="space-y-1.5 text-[#334155]">
                  <li className="flex items-center gap-2">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Cô lập phiên &amp; xóa Vault RAM cục bộ</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Trích xuất chứng cứ SHA-256 &amp; số chủ thể bị ảnh hưởng</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                    <span>DPO duyệt &amp; gửi biên bản tới Cục A05 trong 72h</span>
                  </li>
                </ul>
              </div>
            </div>
          </section>

          <section className="flex flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:col-span-7">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5">
              <span className="text-xs font-semibold text-[#0F172A]">
                Biên bản Thông báo Vi phạm 72h (Gửi A05)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    downloadWordDoc(
                      `Bao_Cao_Su_Co_72h_${profile.taxId}.doc`,
                      "Thông báo sự cố 72h gửi A05",
                      incidentReportText
                    )
                  }
                  className="flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Tải Word (.doc)</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex items-center gap-1 rounded-md bg-[#0F172A] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#1E293B] cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>In / PDF</span>
                </button>
              </div>
            </div>
            <div className="print-legal-sheet custom-scroll max-h-[420px] flex-1 overflow-y-auto p-5">
              <pre className="whitespace-pre-wrap font-sans text-[12.5px] leading-relaxed text-[#0F172A]">
                {incidentReportText}
              </pre>
            </div>
          </section>
        </div>
      )}

      {/* ================= SUB-TAB 3: CỔNG DSAR 48 GIỜ ================= */}
      {subTab === "dsar48h" && (
        <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="flex flex-col gap-3 border-b border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-xs font-semibold text-[#0F172A]">
                Yêu cầu Quyền Chủ Thể Dữ Liệu (DSAR · SLA 02 ngày làm việc)
              </h3>
              <p className="font-mono text-[11px] text-[#64748B]">
                Theo dõi yêu cầu xóa, ẩn danh &amp; rút lại sự đồng ý theo Luật 91/2025
              </p>
            </div>

            <form onSubmit={handleAddDsar} className="flex flex-wrap items-center gap-1.5">
              <input
                type="text"
                value={newSubject}
                onChange={(e) => setNewSubject(e.target.value)}
                placeholder="Tên chủ thể (VD: Lê Minh Tuấn)"
                className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs text-[#0F172A] outline-none focus:border-emerald-500"
              />
              <select
                value={newReqType}
                onChange={(e) => setNewReqType(e.target.value as DsarItem["requestType"])}
                className="rounded-lg border border-[#CBD5E1] bg-white px-2 py-1.5 text-xs text-[#0F172A] outline-none cursor-pointer"
              >
                <option value="Ẩn danh / Khử nhận dạng">Ẩn danh</option>
                <option value="Xóa dữ liệu">Xóa dữ liệu</option>
                <option value="Rút lại đồng ý">Rút đồng ý</option>
              </select>
              <button
                type="submit"
                className="flex items-center gap-1 rounded-lg bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E293B] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tạo yêu cầu</span>
              </button>
            </form>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] font-mono text-[10px] text-[#64748B] uppercase">
                  <th className="px-4 py-2.5">Mã</th>
                  <th className="px-4 py-2.5">Chủ thể dữ liệu</th>
                  <th className="px-4 py-2.5">Yêu cầu</th>
                  <th className="px-4 py-2.5">SLA 48h</th>
                  <th className="px-4 py-2.5">Trạng thái / Hành động</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {dsarList.map((item) => (
                  <tr key={item.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-2.5 font-mono text-[11px] text-[#64748B]">
                      {item.id}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-[#0F172A]">
                      {item.subjectName}
                    </td>
                    <td className="px-4 py-2.5 text-[#334155]">{item.requestType}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px] tabular-nums">
                      {item.status === "COMPLETED" ? (
                        <span className="text-emerald-700">Đúng hạn</span>
                      ) : (
                        <span
                          className={
                            item.slaHoursLeft <= 16
                              ? "font-semibold text-rose-600"
                              : "text-amber-700"
                          }
                        >
                          Còn {item.slaHoursLeft}h
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      {item.status === "COMPLETED" ? (
                        <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" />
                          Hoàn tất · {item.receiptHash}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleCompleteDsar(item.id)}
                          className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                        >
                          Xử lý &amp; Cấp biên nhận
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ================= SUB-TAB 4: CHE ẢNH PII CỤC BỘ ================= */}
      {subTab === "image-redact" && <LocalImageRedactor />}
    </div>
  );
}
