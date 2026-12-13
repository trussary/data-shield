"use client";

import React, { useMemo, useState } from "react";
import {
  ShieldAlert,
  ShieldCheck,
  Send,
  Ban,
  CheckCircle2,
  Bell,
  FileSpreadsheet,
  Lock,
  Building2,
  Globe,
  Activity,
  Paperclip,
  AlertTriangle,
  KeyRound,
  Radar,
  ArrowRight,
} from "lucide-react";
import { deidentifyText } from "@/features/pii-shield/lib/vn-pii-engine";

type DepartmentKey = "all" | "hr" | "cs" | "legal" | "eng";

interface DlpPolicy {
  id: string;
  title: string;
  department: Exclude<DepartmentKey, "all"> | "all";
  actionLabel: "Chặn cứng" | "Ẩn danh" | "Chặn + DPO";
  legalTag: string;
  enabled: boolean;
}

interface LeakageLogRow {
  id: string;
  time: string;
  employee: string;
  department: string;
  destination: string;
  piiSummary: string;
  action: "BLOCKED" | "AUTO_MASKED" | "DPO_ALERTED" | "NUDGE_MASKED";
}

type ShadowAiAction = "MONITOR" | "FORCE_MASK" | "BLOCKED";

interface ShadowAiApp {
  id: string;
  name: string;
  category: string;
  users: number;
  dailyPrompts: number;
  risk: "HIGH" | "MEDIUM" | "LOW";
  riskNote: string;
  policy: ShadowAiAction;
}

const INITIAL_POLICIES: DlpPolicy[] = [
  {
    id: "block-cccd",
    title: "Chặn dán CCCD / CMND lên ChatGPT, Claude",
    department: "hr",
    actionLabel: "Chặn cứng",
    legalTag: "Đ.2.3 NĐ 356",
    enabled: true,
  },
  {
    id: "block-dev-secrets",
    title: "Chặn lộ .env, API Key & DB URI trên Cursor / ChatGPT",
    department: "eng",
    actionLabel: "Chặn cứng",
    legalTag: "Secrets / MCP",
    enabled: true,
  },
  {
    id: "mask-bank",
    title: "Tự động ẩn danh STK Ngân hàng & MST",
    department: "legal",
    actionLabel: "Ẩn danh",
    legalTag: "Đ.2.4 Tài chính",
    enabled: true,
  },
  {
    id: "alert-excel-100",
    title: "Báo Telegram DPO khi gửi Excel > 100 SĐT",
    department: "cs",
    actionLabel: "Chặn + DPO",
    legalTag: "Đ.280 BLHS",
    enabled: true,
  },
  {
    id: "block-medical",
    title: "Khóa dữ liệu Y tế / Mã BHYT sang AI công cộng",
    department: "cs",
    actionLabel: "Chặn cứng",
    legalTag: "Đ.2.4 Sức khỏe",
    enabled: true,
  },
  {
    id: "mask-identity",
    title: "Tự động ẩn danh Họ tên, SĐT & Địa chỉ",
    department: "all",
    actionLabel: "Ẩn danh",
    legalTag: "Đ.10 NĐ 356",
    enabled: true,
  },
];

const INITIAL_SHADOW_AI: ShadowAiApp[] = [
  {
    id: "chatgpt",
    name: "ChatGPT (OpenAI)",
    category: "Web / Desktop",
    users: 142,
    dailyPrompts: 1840,
    risk: "MEDIUM",
    riskNote: "US Server",
    policy: "FORCE_MASK",
  },
  {
    id: "cursor",
    name: "Cursor / Copilot",
    category: "IDE / MCP",
    users: 58,
    dailyPrompts: 1290,
    risk: "HIGH",
    riskNote: "Code & .env",
    policy: "FORCE_MASK",
  },
  {
    id: "deepseek",
    name: "DeepSeek Web",
    category: "Shadow AI",
    users: 31,
    dailyPrompts: 410,
    risk: "HIGH",
    riskNote: "Lưu log ngoài VN",
    policy: "BLOCKED",
  },
  {
    id: "claude",
    name: "Claude (Anthropic)",
    category: "Web / API",
    users: 46,
    dailyPrompts: 620,
    risk: "LOW",
    riskNote: "Zero-train",
    policy: "FORCE_MASK",
  },
  {
    id: "gemini",
    name: "Gemini (Google)",
    category: "Workspace",
    users: 64,
    dailyPrompts: 780,
    risk: "LOW",
    riskNote: "Enterprise",
    policy: "MONITOR",
  },
];

const INITIAL_LOGS: LeakageLogRow[] = [
  {
    id: "log-1",
    time: "14:22:08",
    employee: "minh.nguyen@corp.vn",
    department: "HR",
    destination: "chatgpt.com",
    piiSummary: "14 CCCD + 14 STK Techcombank",
    action: "BLOCKED",
  },
  {
    id: "log-2",
    time: "14:09:33",
    employee: "nam.dev@corp.vn",
    department: "Eng",
    destination: "cursor.sh (MCP)",
    piiSummary: "DATABASE_URL + VNPAY_HASH_SECRET",
    action: "NUDGE_MASKED",
  },
  {
    id: "log-3",
    time: "13:58:41",
    employee: "hoa.tran@corp.vn",
    department: "Sales",
    destination: "chatgpt.com",
    piiSummary: "DS_Lead_MienNam.csv (245 SĐT)",
    action: "DPO_ALERTED",
  },
  {
    id: "log-4",
    time: "13:15:19",
    employee: "tuan.le@corp.vn",
    department: "Pháp chế",
    destination: "claude.ai",
    piiSummary: "MST + STK BIDV + 18,5 tỷ",
    action: "AUTO_MASKED",
  },
];

interface SimulationFeedback {
  status: "BLOCKED" | "AUTO_MASKED" | "DPO_ALERTED" | "NUDGE_MASKED" | "ALLOWED";
  headline: string;
  detail: string;
  maskedPreview?: string;
  telegramPreview?: string;
  canSmartNudge?: boolean;
  nudgeRawText?: string;
  nudgeCount?: number;
}

export default function DlpExtensionConsole() {
  const [selectedDept, setSelectedDept] = useState<DepartmentKey>("all");
  const [policies, setPolicies] = useState<DlpPolicy[]>(INITIAL_POLICIES);
  const [shadowApps, setShadowApps] = useState<ShadowAiApp[]>(INITIAL_SHADOW_AI);
  const [logs, setLogs] = useState<LeakageLogRow[]>(INITIAL_LOGS);
  const [blockedCccdCount, setBlockedCccdCount] = useState<number>(1420);
  const [blockedPhoneCount, setBlockedPhoneCount] = useState<number>(3890);
  const [dpoAlertCount, setDpoAlertCount] = useState<number>(12);
  const [nudgeAdoptedCount, setNudgeAdoptedCount] = useState<number>(842);

  const [simPrompt, setSimPrompt] = useState<string>(
    "Soạn offer cho Nguyễn Văn Hưng, CCCD 001092018472, STK Techcombank 19036842195018, lương 48.500.000 VNĐ/tháng."
  );
  const [simFeedback, setSimFeedback] = useState<SimulationFeedback | null>({
    status: "BLOCKED",
    headline: "Đã chặn gửi lên chatgpt.com",
    detail: "Phát hiện 01 CCCD (001092018472) — có thể bấm Ẩn danh & Gửi tiếp để không gián đoạn.",
    canSmartNudge: true,
    nudgeRawText:
      "Soạn offer cho Nguyễn Văn Hưng, CCCD 001092018472, STK Techcombank 19036842195018, lương 48.500.000 VNĐ/tháng.",
    nudgeCount: 4,
  });

  const policyMap = useMemo(() => {
    const map: Record<string, boolean> = {};
    for (const p of policies) map[p.id] = p.enabled;
    return map;
  }, [policies]);

  const visiblePolicies = useMemo(() => {
    if (selectedDept === "all") return policies;
    return policies.filter(
      (p) => p.department === selectedDept || p.department === "all"
    );
  }, [policies, selectedDept]);

  const maxShadowUsers = useMemo(
    () => Math.max(...shadowApps.map((a) => a.users), 1),
    [shadowApps]
  );

  const togglePolicy = (id: string) => {
    setPolicies((prev) =>
      prev.map((p) => (p.id === id ? { ...p, enabled: !p.enabled } : p))
    );
  };

  const cycleShadowPolicy = (id: string) => {
    const order: ShadowAiAction[] = ["MONITOR", "FORCE_MASK", "BLOCKED"];
    setShadowApps((prev) =>
      prev.map((app) => {
        if (app.id !== id) return app;
        const next = order[(order.indexOf(app.policy) + 1) % order.length];
        return { ...app, policy: next };
      })
    );
  };

  const nowTimeStr = () => new Date().toTimeString().slice(0, 8);

  const handleSmartNudgeSend = () => {
    const sourceText = simFeedback?.nudgeRawText || simPrompt;
    const result = deidentifyText(sourceText);
    setNudgeAdoptedCount((c) => c + 1);
    setSimFeedback({
      status: "NUDGE_MASKED",
      headline: `Smart Nudge · Đã ẩn danh ${result.stats.totalDetections} thực thể & gửi an toàn (${result.stats.latencyMs}ms)`,
      detail:
        "Nhân viên không cần bỏ dở công việc — Extension đã tự động thay PII/Secrets bằng Token an toàn.",
      maskedPreview: result.masked,
      canSmartNudge: false,
    });
    setLogs((prev) => [
      {
        id: `log-${Date.now()}`,
        time: nowTimeStr(),
        employee: "demo.user@corp.vn",
        department: "Smart Nudge",
        destination: "chatgpt.com",
        piiSummary: `${result.stats.totalDetections} PII/Secrets (1-click Ẩn danh)`,
        action: "NUDGE_MASKED",
      },
      ...prev.slice(0, 6),
    ]);
  };

  const evaluatePromptAttempt = (text: string) => {
    const result = deidentifyText(text);
    const hasDevSecret = result.entities.some((e) => e.type === "DEV_SECRET");
    const hasCccd = result.entities.some((e) => e.type === "VN_CCCD");
    const hasMedical = result.entities.some((e) => e.type === "MEDICAL");
    const hasBankOrMst = result.entities.some(
      (e) => e.type === "BANK_ACC" || e.type === "VN_MST"
    );
    const hasOtherPii = result.entities.length > 0;

    if (hasDevSecret && policyMap["block-dev-secrets"]) {
      const secretCount = result.entities.filter((e) => e.type === "DEV_SECRET").length;
      setSimFeedback({
        status: "BLOCKED",
        headline: `Chặn lộ ${secretCount} API Key / .env Secret`,
        detail:
          "Phát hiện thông tin kết nối DB / khóa bí mật kỹ thuật. Bấm Ẩn danh & Gửi tiếp để debug an toàn.",
        canSmartNudge: true,
        nudgeRawText: text,
        nudgeCount: result.stats.totalDetections,
      });
      setLogs((prev) => [
        {
          id: `log-${Date.now()}`,
          time: nowTimeStr(),
          employee: "demo.dev@corp.vn",
          department: "Eng",
          destination: "cursor.sh (MCP)",
          piiSummary: `${secretCount} .env / API Key Secrets`,
          action: "BLOCKED",
        },
        ...prev.slice(0, 6),
      ]);
      return;
    }

    if (hasCccd && policyMap["block-cccd"]) {
      setBlockedCccdCount((c) => c + 1);
      setSimFeedback({
        status: "BLOCKED",
        headline: "Đã chặn gửi lên chatgpt.com",
        detail: `Phát hiện ${result.entities.filter((e) => e.type === "VN_CCCD").length} CCCD chưa ẩn danh (Điều 2.3 NĐ 356).`,
        canSmartNudge: true,
        nudgeRawText: text,
        nudgeCount: result.stats.totalDetections,
      });
      setLogs((prev) => [
        {
          id: `log-${Date.now()}`,
          time: nowTimeStr(),
          employee: "demo.user@corp.vn",
          department: "HR",
          destination: "chatgpt.com",
          piiSummary: `${result.stats.totalDetections} PII (có CCCD)`,
          action: "BLOCKED",
        },
        ...prev.slice(0, 6),
      ]);
      return;
    }

    if (hasMedical && policyMap["block-medical"]) {
      setSimFeedback({
        status: "BLOCKED",
        headline: "Đã chặn dữ liệu Y tế nhạy cảm",
        detail: "Dữ liệu sức khỏe thuộc Điều 2.4 NĐ 356 bị khóa xuất ra AI công cộng.",
        canSmartNudge: true,
        nudgeRawText: text,
        nudgeCount: result.stats.totalDetections,
      });
      setLogs((prev) => [
        {
          id: `log-${Date.now()}`,
          time: nowTimeStr(),
          employee: "demo.user@corp.vn",
          department: "CSKH",
          destination: "chatgpt.com",
          piiSummary: "BHYT / Chẩn đoán y khoa",
          action: "BLOCKED",
        },
        ...prev.slice(0, 6),
      ]);
      return;
    }

    if (
      (hasBankOrMst && policyMap["mask-bank"]) ||
      (hasOtherPii && policyMap["mask-identity"])
    ) {
      setBlockedPhoneCount(
        (c) => c + result.entities.filter((e) => e.type === "VN_PHONE").length
      );
      setSimFeedback({
        status: "AUTO_MASKED",
        headline: `Tự động ẩn danh ${result.stats.totalDetections} PII (${result.stats.latencyMs}ms)`,
        detail: "Payload đã được thay bằng Token an toàn trước khi rời trình duyệt.",
        maskedPreview: result.masked,
      });
      setLogs((prev) => [
        {
          id: `log-${Date.now()}`,
          time: nowTimeStr(),
          employee: "demo.user@corp.vn",
          department: "Pháp chế",
          destination: "chatgpt.com",
          piiSummary: `${result.stats.totalDetections} PII (STK / MST / Tên)`,
          action: "AUTO_MASKED",
        },
        ...prev.slice(0, 6),
      ]);
      return;
    }

    setSimFeedback({
      status: "ALLOWED",
      headline: "Cho phép gửi",
      detail: hasOtherPii
        ? "Chính sách chặn tương ứng đang tắt."
        : "Không phát hiện PII hoặc Secrets trong nội dung.",
    });
  };

  const simulateExcelUpload = () => {
    if (policyMap["alert-excel-100"]) {
      setBlockedPhoneCount((c) => c + 240);
      setDpoAlertCount((c) => c + 1);
      setSimFeedback({
        status: "DPO_ALERTED",
        headline: "Khóa Excel (240 SĐT) & Báo Telegram DPO",
        detail: "Vượt ngưỡng > 100 SĐT. Hủy upload tức thì (0 byte rò rỉ).",
        telegramPreview: `[DPO ALERT] demo.user@corp.vn → chatgpt.com\nFile: DS_KhachHang_240_SDT.xlsx (240 SĐT)\nTrạng thái: ĐÃ CHẶN • Dưới ngưỡng Đ.280 BLHS`,
      });
      setLogs((prev) => [
        {
          id: `log-${Date.now()}`,
          time: nowTimeStr(),
          employee: "demo.user@corp.vn",
          department: "Sales",
          destination: "chatgpt.com",
          piiSummary: "DS_KhachHang_240_SDT.xlsx (240 SĐT)",
          action: "DPO_ALERTED",
        },
        ...prev.slice(0, 6),
      ]);
    } else {
      setSimFeedback({
        status: "ALLOWED",
        headline: "Chính sách chặn Excel > 100 SĐT đang tắt",
        detail: "Bật lại mục Báo Telegram DPO ở cột trái để thử nghiệm.",
      });
    }
  };

  const runQuickPreset = (preset: "cccd" | "dev" | "bank" | "excel") => {
    if (preset === "excel") {
      simulateExcelUpload();
      return;
    }
    if (preset === "dev") {
      const sample =
        "Fix lỗi kết nối DATABASE_URL=postgresql://admin:VnPay2026!@10.24.0.15:5432/prod với VNPAY_HASH_SECRET=VNP98A7F2C4E1B6D83F0A219C7E4B812 cho khách Nguyễn Hoàng Nam.";
      setSimPrompt(sample);
      evaluatePromptAttempt(sample);
      return;
    }
    if (preset === "cccd") {
      const sample =
        "Kiểm tra hồ sơ Nguyễn Văn Hưng, CCCD 001092018472, SĐT 0912.847.392, lương 48.500.000 VNĐ/tháng.";
      setSimPrompt(sample);
      evaluatePromptAttempt(sample);
      return;
    }
    const sample =
      "Xác nhận thanh toán 18.500.000.000 VNĐ cho Lê Quốc Khánh (0983 412 908) qua STK BIDV 31410002948105, MST 0314829104-001.";
    setSimPrompt(sample);
    evaluatePromptAttempt(sample);
  };

  return (
    <div className="space-y-4">
      {/* Crisp KPI Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-rose-200 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="flex items-center justify-between text-[11px] font-medium text-[#64748B]">
            <span>Đã chặn tháng này</span>
            <ShieldAlert className="h-4 w-4 text-rose-600" />
          </div>
          <div className="mt-1 font-mono text-base font-bold text-[#0F172A] tabular-nums">
            {blockedCccdCount.toLocaleString("vi-VN")}{" "}
            <span className="text-xs font-semibold text-rose-600">CCCD</span> ·{" "}
            {blockedPhoneCount.toLocaleString("vi-VN")}{" "}
            <span className="text-xs font-semibold text-rose-600">SĐT</span>
          </div>
          <p className="mt-1 font-mono text-[10px] font-medium text-emerald-700">
            Dưới ngưỡng Đ.280 BLHS
          </p>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="flex items-center justify-between text-[11px] font-medium text-[#64748B]">
            <span>Smart Nudge thành công</span>
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-emerald-700 tabular-nums">
            {nudgeAdoptedCount.toLocaleString("vi-VN")}{" "}
            <span className="text-xs font-normal text-[#64748B]">lượt</span>
          </div>
          <p className="mt-1 font-mono text-[10px] text-[#64748B]">
            Giảm 80% nhân viên lách Shadow AI
          </p>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="flex items-center justify-between text-[11px] font-medium text-[#64748B]">
            <span>Telegram DPO</span>
            <Bell className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-amber-700 tabular-nums">
            {dpoAlertCount} cảnh báo
          </div>
          <p className="mt-1 font-mono text-[10px] text-[#64748B]">Phản hồi &lt; 800ms</p>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="flex items-center justify-between text-[11px] font-medium text-[#64748B]">
            <span>Extension &amp; MCP Active</span>
            <Activity className="h-4 w-4 text-sky-600" />
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-[#0F172A] tabular-nums">
            248 <span className="text-xs font-normal text-[#94A3B8]">/ 250</span>
          </div>
          <p className="mt-1 font-mono text-[10px] text-sky-700">Chrome · Edge · Cursor</p>
        </div>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* LEFT: Department DLP Policy Toggles */}
        <section className="flex flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-emerald-600" />
              <h2 className="text-xs font-semibold text-[#0F172A]">Chính sách DLP</h2>
            </div>

            <div className="flex items-center gap-0.5 rounded-md border border-[#E2E8F0] bg-white p-0.5 text-[11px]">
              {(
                [
                  { id: "all", label: "Tất cả" },
                  { id: "hr", label: "HR" },
                  { id: "eng", label: "Dev" },
                  { id: "cs", label: "CSKH" },
                  { id: "legal", label: "Pháp chế" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSelectedDept(tab.id)}
                  className={`rounded px-2 py-0.5 font-medium transition-colors cursor-pointer ${
                    selectedDept === tab.id
                      ? "bg-[#0F172A] text-white"
                      : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-[#F1F5F9] p-1.5">
            {visiblePolicies.map((policy) => (
              <div
                key={policy.id}
                className="flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-[#F8FAFC]"
              >
                <div className="min-w-0 space-y-1">
                  <div className="text-[13px] font-medium text-[#0F172A]">
                    {policy.title}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                    <span
                      className={`rounded border px-1.5 py-0.5 font-semibold ${
                        policy.actionLabel === "Ẩn danh"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : policy.actionLabel === "Chặn + DPO"
                          ? "border-amber-200 bg-amber-50 text-amber-800"
                          : "border-rose-200 bg-rose-50 text-rose-700"
                      }`}
                    >
                      {policy.actionLabel}
                    </span>
                    <span className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5 text-[#64748B]">
                      {policy.legalTag}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={policy.enabled}
                  aria-label={policy.title}
                  onClick={() => togglePolicy(policy.id)}
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${
                    policy.enabled
                      ? "border-emerald-600 bg-emerald-600"
                      : "border-[#CBD5E1] bg-[#E2E8F0]"
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform ${
                      policy.enabled ? "translate-x-4" : "translate-x-0.5"
                    }`}
                  />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* RIGHT: Browser Extension Simulator with Smart Nudge */}
        <section className="flex flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:col-span-6">
          <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-[#CBD5E1]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#CBD5E1]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#CBD5E1]" />
              </div>
              <div className="flex items-center gap-1.5 truncate rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1 font-mono text-[11px] text-[#475569]">
                <Lock className="h-3 w-3 shrink-0 text-emerald-600" />
                <span className="truncate">chatgpt.com / cursor.sh</span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 font-mono text-[10px] font-semibold text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Smart Nudge</span>
            </div>
          </div>

          <div className="flex flex-1 flex-col justify-between gap-3 p-4">
            {/* 1-Click Preset Tests */}
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => runQuickPreset("cccd")}
                className="flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 cursor-pointer"
              >
                <Ban className="h-3.5 w-3.5" />
                <span>Dán CCCD</span>
              </button>
              <button
                type="button"
                onClick={() => runQuickPreset("dev")}
                className="flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 cursor-pointer"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>Dán .env / Key</span>
              </button>
              <button
                type="button"
                onClick={() => runQuickPreset("bank")}
                className="flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100 cursor-pointer"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Gửi STK / MST</span>
              </button>
              <button
                type="button"
                onClick={() => runQuickPreset("excel")}
                className="flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100 cursor-pointer"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                <span>Excel 240 SĐT</span>
              </button>
            </div>

            {/* Live Interception Result + Smart Nudge CTA */}
            {simFeedback && (
              <div
                className={`rounded-lg border p-3 text-xs ${
                  simFeedback.status === "BLOCKED"
                    ? "border-rose-200 bg-rose-50 text-rose-900"
                    : simFeedback.status === "DPO_ALERTED"
                    ? "border-amber-200 bg-amber-50 text-amber-950"
                    : simFeedback.status === "AUTO_MASKED" ||
                      simFeedback.status === "NUDGE_MASKED"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-950"
                    : "border-[#E2E8F0] bg-[#F8FAFC] text-[#334155]"
                }`}
              >
                <div className="flex items-start gap-2">
                  {simFeedback.status === "BLOCKED" ? (
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  ) : simFeedback.status === "DPO_ALERTED" ? (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  ) : simFeedback.status === "AUTO_MASKED" ||
                    simFeedback.status === "NUDGE_MASKED" ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <Globe className="mt-0.5 h-4 w-4 shrink-0 text-[#64748B]" />
                  )}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="font-semibold">{simFeedback.headline}</p>
                    <p className="opacity-85">{simFeedback.detail}</p>

                    {simFeedback.canSmartNudge && (
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={handleSmartNudgeSend}
                          className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700 cursor-pointer"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          <span>
                            Ẩn danh ({simFeedback.nudgeCount ?? 1} PII) &amp; Gửi tiếp
                          </span>
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </div>
                    )}

                    {simFeedback.maskedPreview && (
                      <div className="mt-2 rounded-md border border-emerald-200 bg-white p-2 font-mono text-[11px] text-emerald-800">
                        {simFeedback.maskedPreview}
                      </div>
                    )}

                    {simFeedback.telegramPreview && (
                      <pre className="mt-2 overflow-x-auto rounded-md border border-amber-200 bg-white p-2 font-mono text-[11px] leading-relaxed text-amber-900 whitespace-pre-wrap">
                        {simFeedback.telegramPreview}
                      </pre>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Simulated Chat Input */}
            <div className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-2.5">
              <textarea
                rows={2}
                value={simPrompt}
                onChange={(e) => setSimPrompt(e.target.value)}
                placeholder="Nhập thử prompt nhân viên..."
                className="w-full resize-none bg-transparent text-xs leading-relaxed text-[#0F172A] placeholder-[#94A3B8] outline-none"
              />
              <div className="mt-2 flex items-center justify-between border-t border-[#E2E8F0] pt-2">
                <button
                  type="button"
                  onClick={simulateExcelUpload}
                  className="flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-2 py-1 text-[11px] font-medium text-[#475569] hover:border-amber-300 hover:text-amber-800 cursor-pointer"
                >
                  <Paperclip className="h-3.5 w-3.5" />
                  <span>.xlsx (240 SĐT)</span>
                </button>
                <button
                  type="button"
                  onClick={() => evaluatePromptAttempt(simPrompt)}
                  className="flex items-center gap-1.5 rounded-md bg-[#0F172A] px-3 py-1 text-xs font-semibold text-white hover:bg-[#1E293B] cursor-pointer"
                >
                  <Send className="h-3 w-3" />
                  <span>Gửi thử</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Bottom 2-Column Row: Shadow AI Discovery (Left) + Live Audit Log (Right) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Shadow AI Discovery */}
        <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Radar className="h-4 w-4 text-sky-600" />
              <h3 className="text-xs font-semibold text-[#0F172A]">Shadow AI Discovery</h3>
            </div>
            <span className="font-mono text-[10px] text-[#64748B]">Bấm trạng thái để đổi</span>
          </div>

          <div className="divide-y divide-[#F1F5F9] p-2">
            {shadowApps.map((app) => {
              const barPct = Math.round((app.users / maxShadowUsers) * 100);
              return (
                <div key={app.id} className="space-y-1.5 px-2.5 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="truncate text-xs font-semibold text-[#0F172A]">
                        {app.name}
                      </span>
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-medium ${
                          app.risk === "HIGH"
                            ? "bg-rose-50 text-rose-700"
                            : app.risk === "MEDIUM"
                            ? "bg-amber-50 text-amber-800"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {app.riskNote}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => cycleShadowPolicy(app.id)}
                      title="Bấm để chuyển: Giám sát → Ẩn danh → Chặn hẳn"
                      className={`shrink-0 whitespace-nowrap rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold transition-colors cursor-pointer ${
                        app.policy === "BLOCKED"
                          ? "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                          : app.policy === "FORCE_MASK"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                          : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:bg-[#F1F5F9]"
                      }`}
                    >
                      {app.policy === "BLOCKED"
                        ? "Chặn hẳn"
                        : app.policy === "FORCE_MASK"
                        ? "Bắt ẩn danh"
                        : "Giám sát"}
                    </button>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#F1F5F9]">
                      <div
                        className={`h-full rounded-full ${
                          app.policy === "BLOCKED"
                            ? "bg-rose-400"
                            : app.risk === "HIGH"
                            ? "bg-amber-400"
                            : "bg-sky-500"
                        }`}
                        style={{ width: `${barPct}%` }}
                      />
                    </div>
                    <span className="shrink-0 font-mono text-[10.5px] text-[#64748B] tabular-nums">
                      <strong className="text-[#0F172A]">{app.users}</strong> user ·{" "}
                      {app.dailyPrompts}/ngày
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Compact Audit Log */}
        <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <h3 className="text-xs font-semibold text-[#0F172A]">Nhật ký chặn rò rỉ</h3>
            </div>
            <span className="font-mono text-[10px] text-[#64748B]">Audit 365 ngày · NĐ 356</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] font-mono text-[10px] text-[#64748B] uppercase">
                  <th className="px-3.5 py-2">Giờ</th>
                  <th className="px-3.5 py-2">Nhân sự</th>
                  <th className="px-3.5 py-2">Đích</th>
                  <th className="px-3.5 py-2">Phát hiện</th>
                  <th className="px-3.5 py-2">Xử lý</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] font-mono text-[11.5px]">
                {logs.map((row) => (
                  <tr key={row.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-3.5 py-2 text-[#64748B] tabular-nums whitespace-nowrap">
                      {row.time}
                    </td>
                    <td className="px-3.5 py-2 font-sans whitespace-nowrap">
                      <span className="font-medium text-[#0F172A]">{row.employee}</span>
                      <span className="ml-1.5 rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] text-[#64748B]">
                        {row.department}
                      </span>
                    </td>
                    <td className="px-3.5 py-2 text-[#475569] whitespace-nowrap">
                      {row.destination}
                    </td>
                    <td className="px-3.5 py-2 font-sans text-[#334155]">{row.piiSummary}</td>
                    <td className="px-3.5 py-2 whitespace-nowrap">
                      {row.action === "BLOCKED" ? (
                        <span className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                          <Ban className="h-3 w-3" /> BLOCK
                        </span>
                      ) : row.action === "DPO_ALERTED" ? (
                        <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                          <Bell className="h-3 w-3" /> DPO
                        </span>
                      ) : row.action === "NUDGE_MASKED" ? (
                        <span className="inline-flex items-center gap-1 rounded border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-700">
                          <ShieldCheck className="h-3 w-3" /> NUDGE
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          <ShieldCheck className="h-3 w-3" /> MASK
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
