"use client";

import React, { useEffect, useId, useMemo, useState, useCallback, useRef } from "react";
import {
  ShieldAlert,
  ShieldCheck,
  ArrowRight,
  Copy,
  Check,
  Play,
  RotateCcw,
  Eye,
  EyeOff,
  Lock,
  Trash2,
  FileText,
  Server,
  Globe,
  Pencil,
  ScanSearch,
  Code2,
  CheckCircle2,
  Clock,
  SlidersHorizontal,
  Plus,
  X,
  FileCheck2,
  ClipboardPaste,
} from "lucide-react";
import {
  deidentifyText,
  rehydrateText,
  PII_ENTITY_META,
  PII_TOKEN_PATTERN,
  type PiiEntityType,
} from "@/features/pii-shield/lib/vn-pii-engine";
import {
  ENTERPRISE_SCENARIOS,
  TARGET_LLM_MODELS,
  type ScenarioId,
} from "@/features/pii-shield/lib/scenarios";
import ComplianceCertDialog from "@/features/pii-shield/components/ComplianceCertDialog";

interface ProxyApiResult {
  maskedResponse: string;
  executionMode: "live-upstream" | "local-simulator";
  targetModel: string;
  llmLatencyMs: number;
  bytesSentCrossBorder: number;
  tokensProtected: number;
  rawPiiLeaked: number;
  gatewayRegion: string;
  complianceRef: string;
}

interface XRayPlaygroundProps {
  paywallPreview: boolean;
  onOpenPricing: () => void;
  onTelemetryUpdate?: (stats: {
    maskLatencyMs: number;
    detectedCount: number;
    sensitiveCount: number;
  }) => void;
}

const ALL_ENTITY_TYPES = Object.keys(PII_ENTITY_META) as PiiEntityType[];

const SHORT_ENTITY_LABELS: Record<PiiEntityType, string> = {
  VN_CCCD: "CCCD",
  VN_PASSPORT: "Hộ chiếu",
  VN_PLATE: "Biển số",
  BANK_ACC: "STK",
  MEDICAL: "Y tế",
  SALARY_FIN: "Tài chính",
  VN_MST: "MST",
  VN_PHONE: "SĐT",
  VN_ADDRESS: "Địa chỉ",
  PER_NAME: "Họ tên",
  EMAIL: "Email",
  DEV_SECRET: "API Key",
  CUSTOM_SECRET: "Bí mật",
};

const CUSTOM_RULES_STORAGE_KEY = "piishield_custom_rules_v1";
const SECRET_SUGGESTIONS = ["Dự án Phoenix", "MNV-2025-881"];
const ALLOWLIST_SUGGESTIONS = ["Nguyễn Kim", "Hoàng Hà Mobile"];

export default function XRayPlayground({
  paywallPreview,
  onOpenPricing,
  onTelemetryUpdate,
}: XRayPlaygroundProps) {
  const [scenarioId, setScenarioId] = useState<ScenarioId>("hr");
  const [rawText, setRawText] = useState<string>(ENTERPRISE_SCENARIOS[0].prompt);
  const [isEditingInput, setIsEditingInput] = useState<boolean>(false);
  const [targetModelId, setTargetModelId] = useState<string>(TARGET_LLM_MODELS[0].id);
  const [enabledTypes, setEnabledTypes] = useState<PiiEntityType[]>(ALL_ENTITY_TYPES);

  // Pane 2 view states
  const [pane2Mode, setPane2Mode] = useState<"text" | "json">("text");
  const [revealVaultValues, setRevealVaultValues] = useState<boolean>(true);
  const [vaultPurged, setVaultPurged] = useState<boolean>(false);

  // Custom Secrets & Allowlist (persisted safely after hydration)
  const [customSecrets, setCustomSecrets] = useState<string[]>([]);
  const [allowlist, setAllowlist] = useState<string[]>([]);
  const [rulesLoaded, setRulesLoaded] = useState<boolean>(false);
  const [rulesDialogOpen, setRulesDialogOpen] = useState<boolean>(false);
  const [newSecretInput, setNewSecretInput] = useState<string>("");
  const [newAllowInput, setNewAllowInput] = useState<string>("");

  // Compliance Certificate dialog state
  const [certDialogOpen, setCertDialogOpen] = useState<boolean>(false);

  // Pane 3 states
  const [pane3Mode, setPane3Mode] = useState<"rehydrated" | "raw-ai" | "external">("rehydrated");
  const [externalAiText, setExternalAiText] = useState<string>("");
  const [proxyResult, setProxyResult] = useState<ProxyApiResult | null>(null);
  const [isSending, setIsSending] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [copiedPane, setCopiedPane] = useState<"pane2" | "pane3" | null>(null);
  const [hydrated, setHydrated] = useState<boolean>(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const rulesDialogRef = useRef<HTMLDialogElement | null>(null);
  const rulesTitleId = useId();
  const secretInputId = useId();
  const allowInputId = useId();

  useEffect(() => {
    setHydrated(true);
    try {
      const saved = window.localStorage.getItem(CUSTOM_RULES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as {
          customSecrets?: unknown;
          allowlist?: unknown;
        };
        if (Array.isArray(parsed.customSecrets)) {
          setCustomSecrets(
            parsed.customSecrets.filter((v): v is string => typeof v === "string" && v.trim().length > 0)
          );
        }
        if (Array.isArray(parsed.allowlist)) {
          setAllowlist(
            parsed.allowlist.filter((v): v is string => typeof v === "string" && v.trim().length > 0)
          );
        }
      }
    } catch {
      // Ignore malformed storage
    } finally {
      setRulesLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!rulesLoaded) return;
    try {
      window.localStorage.setItem(
        CUSTOM_RULES_STORAGE_KEY,
        JSON.stringify({ customSecrets, allowlist })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [customSecrets, allowlist, rulesLoaded]);

  // Sync native <dialog> for Custom Rules
  useEffect(() => {
    const dialog = rulesDialogRef.current;
    if (!dialog) return;
    if (rulesDialogOpen) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [rulesDialogOpen]);

  useEffect(() => {
    const dialog = rulesDialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = "";
      setRulesDialogOpen(false);
    };
    dialog.addEventListener("close", handleClose);

    if (
      typeof HTMLDialogElement !== "undefined" &&
      !("closedBy" in HTMLDialogElement.prototype)
    ) {
      let pressedOutside = false;
      const isOutside = (e: PointerEvent) => {
        const r = dialog.getBoundingClientRect();
        return (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        );
      };
      const onDown = (e: PointerEvent) => {
        pressedOutside = isOutside(e);
      };
      const onUp = (e: PointerEvent) => {
        if (pressedOutside && isOutside(e)) {
          dialog.close();
        }
      };
      dialog.addEventListener("pointerdown", onDown);
      dialog.addEventListener("pointerup", onUp);
      return () => {
        dialog.removeEventListener("close", handleClose);
        dialog.removeEventListener("pointerdown", onDown);
        dialog.removeEventListener("pointerup", onUp);
      };
    }

    return () => {
      dialog.removeEventListener("close", handleClose);
    };
  }, []);

  const selectedModel = useMemo(
    () => TARGET_LLM_MODELS.find((m) => m.id === targetModelId) ?? TARGET_LLM_MODELS[0],
    [targetModelId]
  );

  // Real-time deterministic Vietnamese PII de-identification (< 1ms)
  const deid = useMemo(
    () => deidentifyText(rawText, { enabledTypes, customSecrets, allowlist }),
    [rawText, enabledTypes, customSecrets, allowlist]
  );

  // Sync live telemetry to top bar
  useEffect(() => {
    onTelemetryUpdate?.({
      maskLatencyMs: deid.stats.latencyMs,
      detectedCount: deid.stats.totalDetections,
      sensitiveCount: deid.stats.sensitiveCount,
    });
  }, [deid.stats.latencyMs, deid.stats.totalDetections, deid.stats.sensitiveCount, onTelemetryUpdate]);

  const runProxyGateway = useCallback(
    async (maskedPromptToSend: string, activeScenario: ScenarioId, modelId: string) => {
      if (!maskedPromptToSend.trim()) {
        setProxyResult(null);
        return;
      }
      setIsSending(true);
      setApiError(null);
      setVaultPurged(false);

      try {
        const res = await fetch("/api/proxy-chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            maskedPrompt: maskedPromptToSend,
            scenarioId: activeScenario,
            targetModel: modelId,
            policyProfile: "vn-nd356-strict",
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setApiError(data.error || "Gateway từ chối yêu cầu.");
          setProxyResult(null);
        } else {
          setProxyResult(data as ProxyApiResult);
        }
      } catch {
        setApiError("Không thể kết nối tới API Gateway.");
      } finally {
        setIsSending(false);
      }
    },
    []
  );

  useEffect(() => {
    const currentDeid = deidentifyText(
      scenarioId === "custom"
        ? rawText
        : ENTERPRISE_SCENARIOS.find((s) => s.id === scenarioId)?.prompt ?? rawText,
      { enabledTypes, customSecrets, allowlist }
    );
    if (scenarioId !== "custom") {
      runProxyGateway(currentDeid.masked, scenarioId, targetModelId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenarioId, targetModelId]);

  const rehydrated = useMemo(() => {
    if (!proxyResult?.maskedResponse) {
      return { rehydrated: "", segments: [], restoredCount: 0, latencyMs: 0.08 };
    }
    if (vaultPurged) {
      return {
        rehydrated: proxyResult.maskedResponse,
        segments: [{ kind: "text" as const, text: proxyResult.maskedResponse }],
        restoredCount: 0,
        latencyMs: 0.05,
      };
    }
    const t0 = typeof performance !== "undefined" ? performance.now() : 0;
    const out = rehydrateText(proxyResult.maskedResponse, deid.vaultMap);
    const dt =
      typeof performance !== "undefined"
        ? Math.max(0.06, Number((performance.now() - t0).toFixed(2)))
        : 0.12;
    return { ...out, latencyMs: dt };
  }, [proxyResult?.maskedResponse, deid.vaultMap, vaultPurged]);

  const externalRehydrated = useMemo(() => {
    if (!externalAiText.trim()) {
      return { rehydrated: "", segments: [], restoredCount: 0, latencyMs: 0.04 };
    }
    if (vaultPurged) {
      return {
        rehydrated: externalAiText,
        segments: [{ kind: "text" as const, text: externalAiText }],
        restoredCount: 0,
        latencyMs: 0.04,
      };
    }
    const t0 = typeof performance !== "undefined" ? performance.now() : 0;
    const out = rehydrateText(externalAiText, deid.vaultMap);
    const dt =
      typeof performance !== "undefined"
        ? Math.max(0.05, Number((performance.now() - t0).toFixed(2)))
        : 0.09;
    return { ...out, latencyMs: dt };
  }, [externalAiText, deid.vaultMap, vaultPurged]);

  const handleFillExternalSample = () => {
    if (deid.vaultMap.length === 0) {
      setExternalAiText(
        "Kính gửi [PER_01],\n\nHồ sơ CCCD [VN_CCCD_01] đã được xác nhận. Khoản thanh toán sẽ chuyển về tài khoản [BANK_ACC_01] trong ngày làm việc."
      );
      return;
    }
    const byPrefix = (prefix: string) =>
      deid.vaultMap.find((v) => v.token.startsWith(`[${prefix}_`))?.token;
    const per = byPrefix("PER") ?? deid.vaultMap[0].token;
    const details = deid.vaultMap
      .slice(0, 6)
      .map((entry) => `• ${entry.labelVi}: ${entry.token}`)
      .join("\n");

    setExternalAiText(
      `Kính gửi ${per},\n\nPhản hồi từ ChatGPT / Claude bên ngoài đã hoàn tất rà soát hồ sơ theo các thông tin mã hóa sau:\n${details}\n\nVui lòng xác nhận để hoàn tất quy trình xử lý nội bộ.`
    );
  };

  const addCustomSecret = (rawVal?: string) => {
    const trimmed = (rawVal ?? newSecretInput).trim();
    if (!trimmed) return;
    setCustomSecrets((prev) =>
      prev.some((s) => s.toLowerCase() === trimmed.toLowerCase()) ? prev : [...prev, trimmed]
    );
    if (!rawVal) setNewSecretInput("");
  };

  const removeCustomSecret = (val: string) => {
    setCustomSecrets((prev) => prev.filter((s) => s !== val));
  };

  const addAllowlistItem = (rawVal?: string) => {
    const trimmed = (rawVal ?? newAllowInput).trim();
    if (!trimmed) return;
    setAllowlist((prev) =>
      prev.some((s) => s.toLowerCase() === trimmed.toLowerCase()) ? prev : [...prev, trimmed]
    );
    if (!rawVal) setNewAllowInput("");
  };

  const removeAllowlistItem = (val: string) => {
    setAllowlist((prev) => prev.filter((s) => s !== val));
  };

  const customRuleCount = customSecrets.length + allowlist.length;

  const handleLoadScenario = (id: Exclude<ScenarioId, "custom">) => {
    const sc = ENTERPRISE_SCENARIOS.find((s) => s.id === id);
    if (!sc) return;
    setScenarioId(id);
    setRawText(sc.prompt);
    setIsEditingInput(false);
    setVaultPurged(false);
  };

  const handleClearForCustom = () => {
    setScenarioId("custom");
    setRawText("");
    setProxyResult(null);
    setIsEditingInput(true);
    setTimeout(() => textareaRef.current?.focus(), 20);
  };

  const toggleEntityType = (type: PiiEntityType) => {
    setEnabledTypes((prev) => {
      if (prev.includes(type)) {
        if (prev.length === 1) return prev;
        return prev.filter((t) => t !== type);
      }
      return [...prev, type];
    });
  };

  const handleCopy = async (pane: "pane2" | "pane3", text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPane(pane);
      setTimeout(() => setCopiedPane(null), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const outboundJsonPreview = useMemo(() => {
    return JSON.stringify(
      {
        endpoint: selectedModel.endpoint,
        region: selectedModel.region,
        headers: {
          "x-piishield-node": "vn-sgn1",
          "x-piishield-compliance": "ND-356-Art10",
          "x-piishield-raw-pii-bytes": 0,
        },
        body: {
          model: selectedModel.id,
          messages: [{ role: "user", content: deid.masked }],
        },
      },
      null,
      2
    );
  }, [selectedModel, deid.masked]);

  return (
    <div className="space-y-4">
      {/* Compact Control Toolbar */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          {/* 3 Enterprise Scenarios + Custom */}
          <div className="flex flex-wrap items-center gap-1.5">
            {ENTERPRISE_SCENARIOS.map((sc, idx) => {
              const active = scenarioId === sc.id;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => handleLoadScenario(sc.id)}
                  className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                      : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#CBD5E1] hover:text-[#0F172A]"
                  }`}
                >
                  <span
                    className={`font-mono text-[10px] ${
                      active ? "text-emerald-600" : "text-[#94A3B8]"
                    }`}
                  >
                    0{idx + 1}
                  </span>
                  <span>{sc.shortTitle}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={handleClearForCustom}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                scenarioId === "custom"
                  ? "border-sky-300 bg-sky-50 text-sky-900"
                  : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#CBD5E1] hover:text-[#0F172A]"
              }`}
            >
              <Pencil className="h-3 w-3" />
              <span>Tự nhập</span>
            </button>
          </div>

          {/* Model + Rules + Run CTA */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setRulesDialogOpen(true)}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                customRuleCount > 0
                  ? "border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100"
                  : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#CBD5E1] hover:text-[#0F172A]"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Quy tắc</span>
              {customRuleCount > 0 && (
                <span className="rounded bg-rose-100 px-1 font-mono text-[10px] font-semibold text-rose-700 tabular-nums">
                  {customRuleCount}
                </span>
              )}
            </button>

            <div className="flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5">
              <Globe className="h-3.5 w-3.5 text-[#64748B]" />
              <label htmlFor="target-llm-select" className="sr-only">
                Mô hình AI đích
              </label>
              <select
                id="target-llm-select"
                value={targetModelId}
                onChange={(e) => setTargetModelId(e.target.value)}
                className="bg-transparent font-mono text-xs font-medium text-[#0F172A] outline-none cursor-pointer"
              >
                {TARGET_LLM_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.provider} · {m.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              disabled={isSending || !rawText.trim()}
              onClick={() => runProxyGateway(deid.masked, scenarioId, targetModelId)}
              className="flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1E293B] disabled:opacity-45 cursor-pointer"
            >
              <Play className="h-3 w-3 fill-current" />
              <span>{isSending ? "Đang gửi..." : "Chạy Gateway"}</span>
            </button>
          </div>
        </div>

        {/* Minimal Entity Filter Chips */}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-[#F1F5F9] pt-2.5">
          {ALL_ENTITY_TYPES.map((type) => {
            const enabled = enabledTypes.includes(type);
            const count = deid.entities.filter((e) => e.type === type).length;
            return (
              <button
                key={type}
                type="button"
                onClick={() => toggleEntityType(type)}
                className={`flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[11px] transition-colors cursor-pointer ${
                  enabled
                    ? count > 0
                      ? "border-rose-200 bg-rose-50 text-rose-700 font-medium"
                      : "border-[#E2E8F0] bg-white text-[#475569] hover:border-[#CBD5E1]"
                    : "border-[#F1F5F9] bg-[#F8FAFC] text-[#94A3B8] line-through"
                }`}
              >
                <span>{SHORT_ENTITY_LABELS[type]}</span>
                {count > 0 && enabled && (
                  <span className="rounded bg-rose-100 px-1 text-[10px] font-semibold text-rose-700 tabular-nums">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Compact Paywall Preview Banner */}
      {paywallPreview && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <Lock className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            <span>
              <strong>Paywall Preview:</strong> Dùng thử 50 lượt/ngày — gói doanh nghiệp từ{" "}
              <span className="font-mono font-semibold tabular-nums">299.000đ/tháng</span>.
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenPricing}
            className="rounded-md border border-amber-300 bg-white px-2.5 py-1 font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer"
          >
            Mở VietQR
          </button>
        </div>
      )}

      {/* 3-Pane Live X-Ray Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* ================= PANE 1: VN RAW INPUT ================= */}
        <section className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-rose-100 font-mono text-[10px] font-bold text-rose-700">
                01
              </span>
              <h2 className="truncate text-xs font-semibold text-[#0F172A]">
                Đầu vào nội bộ (VN)
              </h2>
            </div>

            <div className="flex shrink-0 items-center rounded-md border border-[#E2E8F0] bg-white p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setIsEditingInput(false)}
                className={`flex items-center gap-1 rounded px-2 py-0.5 font-medium transition-colors cursor-pointer ${
                  !isEditingInput
                    ? "bg-rose-50 text-rose-700"
                    : "text-[#64748B] hover:text-[#0F172A]"
                }`}
              >
                <ScanSearch className="h-3 w-3" />
                <span>X-Ray</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsEditingInput(true);
                  setTimeout(() => textareaRef.current?.focus(), 20);
                }}
                className={`flex items-center gap-1 rounded px-2 py-0.5 font-medium transition-colors cursor-pointer ${
                  isEditingInput
                    ? "bg-[#F1F5F9] text-[#0F172A]"
                    : "text-[#64748B] hover:text-[#0F172A]"
                }`}
              >
                <Pencil className="h-3 w-3" />
                <span>Sửa</span>
              </button>
            </div>
          </div>

          {/* Crisp Risk Legend Strip */}
          <div className="flex items-center justify-between gap-2 border-b border-[#F1F5F9] bg-white px-3.5 py-2">
            <div className="flex items-center gap-1.5">
              <ShieldAlert className="h-3.5 w-3.5 text-rose-600" />
              <span className="font-mono text-[11px] font-semibold text-rose-700 tabular-nums">
                {deid.stats.totalDetections} PII
              </span>
            </div>
            <div className="flex items-center gap-2.5 font-mono text-[10.5px] text-[#475569] tabular-nums">
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-rose-500" />
                Nhạy cảm: <strong className="text-[#0F172A]">{deid.stats.sensitiveCount}</strong>
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                Cơ bản: <strong className="text-[#0F172A]">{deid.stats.basicCount}</strong>
              </span>
            </div>
          </div>

          {/* Body */}
          <div className="relative flex-1 bg-white p-4">
            {isEditingInput ? (
              <div className="flex h-full flex-col gap-2">
                <textarea
                  ref={textareaRef}
                  value={rawText}
                  onChange={(e) => {
                    setRawText(e.target.value);
                    setScenarioId("custom");
                  }}
                  placeholder="Dán văn bản có Họ tên, CCCD, SĐT, STK, MST, lương, bệnh án..."
                  className="custom-scroll min-h-[340px] w-full flex-1 resize-none rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-3 font-sans text-[13px] leading-relaxed text-[#0F172A] placeholder-[#94A3B8] outline-none focus:border-sky-500"
                />
                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() => setIsEditingInput(false)}
                    className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100 cursor-pointer"
                  >
                    Xem X-Ray
                  </button>
                </div>
              </div>
            ) : (
              <div
                onDoubleClick={() => setIsEditingInput(true)}
                className="custom-scroll max-h-[380px] min-h-[340px] overflow-y-auto whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-[13px] leading-7 text-[#334155]"
              >
                {deid.originalSegments.length === 0 ? (
                  <p className="text-[#94A3B8] italic">
                    Chọn kịch bản mẫu hoặc bấm &ldquo;Sửa&rdquo; để dán văn bản.
                  </p>
                ) : (
                  deid.originalSegments.map((seg, i) => {
                    if (seg.kind === "text" || !seg.entity) {
                      return <React.Fragment key={i}>{seg.text}</React.Fragment>;
                    }
                    const isSensitive = seg.entity.classification === "SENSITIVE";
                    return (
                      <mark
                        key={seg.entity.id}
                        title={`${seg.entity.labelVi} (${isSensitive ? "Nhạy cảm" : "Cơ bản"} · ${seg.entity.legalBasis}) → ${seg.entity.token}`}
                        className={`rounded border px-1 py-0.5 font-medium box-decoration-clone ${
                          isSensitive
                            ? "border-rose-200 bg-rose-50 text-rose-700"
                            : "border-amber-200 bg-amber-50 text-amber-800"
                        }`}
                      >
                        {seg.text}
                      </mark>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between border-t border-[#F1F5F9] bg-[#F8FAFC] px-3.5 py-2 text-[11px] text-[#64748B]">
            <span className="flex items-center gap-1 font-mono tabular-nums">
              <Clock className="h-3 w-3" />
              <strong className="text-[#0F172A]">
                {hydrated ? deid.stats.latencyMs : "0.34"}ms
              </strong>
            </span>
            <button
              type="button"
              onClick={() => setIsEditingInput((v) => !v)}
              className="font-medium text-sky-700 hover:text-sky-900 cursor-pointer"
            >
              {isEditingInput ? "Quay lại X-Ray" : "Dán văn bản khác"}
            </button>
          </div>
        </section>

        {/* ================= PANE 2: CROSS-BORDER SAFE PAYLOAD ================= */}
        <section className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-emerald-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="flex items-center justify-between gap-2 border-b border-emerald-100 bg-emerald-50/50 px-3.5 py-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-emerald-100 font-mono text-[10px] font-bold text-emerald-700">
                02
              </span>
              <h2 className="truncate text-xs font-semibold text-[#0F172A]">
                Gửi đi → {selectedModel.provider}
              </h2>
            </div>

            <div className="flex shrink-0 items-center rounded-md border border-[#E2E8F0] bg-white p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setPane2Mode("text")}
                className={`flex items-center gap-1 rounded px-2 py-0.5 font-medium transition-colors cursor-pointer ${
                  pane2Mode === "text"
                    ? "bg-emerald-50 text-emerald-700"
                    : "text-[#64748B] hover:text-[#0F172A]"
                }`}
              >
                <FileText className="h-3 w-3" />
                <span>Text</span>
              </button>
              <button
                type="button"
                onClick={() => setPane2Mode("json")}
                className={`flex items-center gap-1 rounded px-2 py-0.5 font-medium transition-colors cursor-pointer ${
                  pane2Mode === "json"
                    ? "bg-emerald-50 text-emerald-700"
                    : "text-[#64748B] hover:text-[#0F172A]"
                }`}
              >
                <Code2 className="h-3 w-3" />
                <span>JSON</span>
              </button>
            </div>
          </div>

          {/* Zero-Leak Status Strip */}
          <div className="flex items-center justify-between gap-2 border-b border-[#F1F5F9] bg-white px-3.5 py-2">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              <span className="font-mono text-[11px] font-semibold text-emerald-700">
                0 PII lộ ra ngoài
              </span>
            </div>
            <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-emerald-700">
              Điều 10 NĐ 356
            </span>
          </div>

          {/* Masked Body + Local Vault */}
          <div className="flex flex-1 flex-col bg-white">
            <div className="custom-scroll max-h-[240px] min-h-[205px] flex-1 overflow-y-auto p-4">
              {pane2Mode === "json" ? (
                <pre className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 font-mono text-[11px] leading-relaxed text-[#0F172A] whitespace-pre-wrap break-words">
                  {outboundJsonPreview}
                </pre>
              ) : (
                <div className="whitespace-pre-wrap text-[13px] leading-7 text-[#334155]">
                  {deid.maskedSegments.length === 0 ? (
                    <p className="text-[#94A3B8] italic">Payload ẩn danh hiển thị tại đây.</p>
                  ) : (
                    deid.maskedSegments.map((seg, i) => {
                      if (seg.kind === "text" || !seg.entity) {
                        return <React.Fragment key={i}>{seg.text}</React.Fragment>;
                      }
                      return (
                        <span
                          key={seg.entity.id}
                          title={`Token an toàn (${seg.entity.labelVi})`}
                          className="mx-0.5 inline-block rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-mono text-[11.5px] font-semibold text-emerald-700"
                        >
                          {seg.text}
                        </span>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            {/* Compact Local RAM Vault */}
            <div className="border-t border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Server className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span className="truncate font-mono text-[10.5px] font-semibold text-[#334155]">
                    Vault RAM · VN (TTL 300s)
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setRevealVaultValues((v) => !v)}
                    className="flex items-center gap-1 whitespace-nowrap rounded border border-[#E2E8F0] bg-white px-2 py-0.5 font-mono text-[10px] text-[#475569] hover:text-[#0F172A] cursor-pointer"
                  >
                    {revealVaultValues ? (
                      <EyeOff className="h-3 w-3" />
                    ) : (
                      <Eye className="h-3 w-3" />
                    )}
                    <span>{revealVaultValues ? "Che" : "Hiện"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setVaultPurged((v) => !v)}
                    className={`flex items-center gap-1 whitespace-nowrap rounded border px-2 py-0.5 font-mono text-[10px] transition-colors cursor-pointer ${
                      vaultPurged
                        ? "border-amber-300 bg-amber-50 text-amber-800"
                        : "border-[#E2E8F0] bg-white text-[#475569] hover:border-rose-200 hover:text-rose-700"
                    }`}
                  >
                    {vaultPurged ? (
                      <>
                        <RotateCcw className="h-3 w-3" />
                        <span>Khôi phục</span>
                      </>
                    ) : (
                      <>
                        <Trash2 className="h-3 w-3" />
                        <span>Xóa RAM</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {vaultPurged ? (
                <div className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-2 font-mono text-[11px] text-amber-800">
                  Vault đã xóa sạch. Bấm Khôi phục để ghép lại tên thật ở cột 03.
                </div>
              ) : deid.vaultMap.length === 0 ? (
                <p className="font-mono text-[11px] text-[#94A3B8]">0 khóa ánh xạ.</p>
              ) : (
                <div className="custom-scroll max-h-[112px] space-y-1 overflow-y-auto pr-1">
                  {deid.vaultMap.map((entry) => (
                    <div
                      key={entry.token}
                      className="flex items-center justify-between gap-2 rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1 font-mono text-[11px]"
                    >
                      <span className="shrink-0 font-semibold text-emerald-700">
                        {entry.token}
                      </span>
                      <ArrowRight className="h-3 w-3 shrink-0 text-[#CBD5E1]" />
                      <span className="truncate text-right text-[#334155]">
                        {revealVaultValues
                          ? entry.originalValue
                          : "•".repeat(Math.min(10, entry.originalValue.length))}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-[11px] text-[#64748B]">
            <span className="font-mono tabular-nums">
              <strong className="text-emerald-700">{deid.vaultMap.length}</strong> tokens ·{" "}
              <strong className="text-emerald-700">0B</strong> leak
            </span>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={!rawText.trim()}
                onClick={() => setCertDialogOpen(true)}
                className="flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700 transition-colors hover:bg-emerald-100 disabled:opacity-40 cursor-pointer"
              >
                <FileCheck2 className="h-3 w-3" />
                <span>Chứng nhận NĐ 356</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  handleCopy("pane2", pane2Mode === "json" ? outboundJsonPreview : deid.masked)
                }
                className="flex items-center gap-1 font-medium text-[#475569] hover:text-emerald-700 cursor-pointer"
              >
                {copiedPane === "pane2" ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span className="text-emerald-700">Đã copy</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </section>

        {/* ================= PANE 3: RE-HYDRATED LOCAL OUTPUT ================= */}
        <section className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-sky-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="flex items-center justify-between gap-2 border-b border-sky-100 bg-sky-50/50 px-3.5 py-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-sky-100 font-mono text-[10px] font-bold text-sky-700">
                03
              </span>
              <h2 className="truncate text-xs font-semibold text-[#0F172A]">
                Kết quả AI
              </h2>
            </div>

            <div className="flex shrink-0 items-center rounded-md border border-[#E2E8F0] bg-white p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setPane3Mode("rehydrated")}
                className={`rounded px-2 py-0.5 font-medium transition-colors cursor-pointer ${
                  pane3Mode === "rehydrated"
                    ? "bg-sky-50 text-sky-700"
                    : "text-[#64748B] hover:text-[#0F172A]"
                }`}
              >
                Tên thật
              </button>
              <button
                type="button"
                onClick={() => setPane3Mode("raw-ai")}
                className={`rounded px-2 py-0.5 font-medium transition-colors cursor-pointer ${
                  pane3Mode === "raw-ai"
                    ? "bg-emerald-50 text-emerald-700"
                    : "text-[#64748B] hover:text-[#0F172A]"
                }`}
              >
                Raw AI
              </button>
              <button
                type="button"
                onClick={() => setPane3Mode("external")}
                className={`rounded px-2 py-0.5 font-medium transition-colors cursor-pointer ${
                  pane3Mode === "external"
                    ? "bg-sky-50 text-sky-700"
                    : "text-[#64748B] hover:text-[#0F172A]"
                }`}
              >
                Ghép ngoài
              </button>
            </div>
          </div>

          {/* Re-hydration Strip */}
          <div className="flex items-center justify-between gap-2 border-b border-[#F1F5F9] bg-white px-3.5 py-2">
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-sky-600" />
              <span className="font-mono text-[11px] font-semibold text-sky-700 tabular-nums">
                {vaultPurged
                  ? "Vault đã xóa"
                  : pane3Mode === "external"
                  ? `Ghép ngoài ${externalRehydrated.restoredCount} thực thể`
                  : `Ghép lại ${rehydrated.restoredCount} thực thể`}
              </span>
            </div>
            {pane3Mode === "external" ? (
              <span className="rounded bg-sky-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-sky-700">
                Local RAM
              </span>
            ) : (
              proxyResult && (
                <span className="rounded bg-sky-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-sky-700 tabular-nums">
                  {proxyResult.llmLatencyMs}ms
                </span>
              )
            )}
          </div>

          {/* Output Body */}
          <div className="custom-scroll max-h-[380px] min-h-[340px] flex-1 overflow-y-auto bg-white p-4">
            {pane3Mode === "external" ? (
              <div className="flex flex-col gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1 text-[11px] font-medium text-[#475569]">
                      <ClipboardPaste className="h-3 w-3 shrink-0 text-sky-600" />
                      <span>Dán kết quả AI ngoài</span>
                    </span>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleFillExternalSample}
                        className="whitespace-nowrap rounded border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-700 hover:bg-sky-100 cursor-pointer"
                      >
                        Điền mẫu
                      </button>
                      {externalAiText && (
                        <button
                          type="button"
                          onClick={() => setExternalAiText("")}
                          className="rounded border border-[#E2E8F0] bg-white px-2 py-0.5 text-[11px] text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                        >
                          Xóa
                        </button>
                      )}
                    </div>
                  </div>
                  <textarea
                    value={externalAiText}
                    onChange={(e) => setExternalAiText(e.target.value)}
                    rows={4}
                    placeholder="Dán phản hồi chứa token như [PER_01], [VN_CCCD_01], [BANK_ACC_01] để ghép lại dữ liệu thật cục bộ..."
                    className="custom-scroll w-full resize-none rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-2.5 font-mono text-[11.5px] leading-relaxed text-[#0F172A] placeholder-[#94A3B8] outline-none focus:border-sky-500"
                  />
                </div>

                <div className="rounded-lg border border-sky-200 bg-sky-50/30 p-3">
                  <div className="mb-1.5 flex items-center justify-between font-mono text-[10.5px] text-sky-800">
                    <span className="font-semibold">Kết quả đã ghép từ Vault RAM</span>
                    <span className="tabular-nums">
                      {externalRehydrated.restoredCount} thực thể
                    </span>
                  </div>
                  {!externalAiText.trim() ? (
                    <p className="text-xs italic text-[#94A3B8]">
                      Dán phản hồi AI bên trên hoặc bấm &ldquo;Điền mẫu&rdquo; để xem ghép ngược tức thì.
                    </p>
                  ) : (
                    <div className="whitespace-pre-wrap text-[12.5px] leading-6 text-[#1E293B]">
                      {externalRehydrated.segments.map((seg, i) => {
                        if (seg.kind === "text") {
                          return <React.Fragment key={i}>{seg.text}</React.Fragment>;
                        }
                        return (
                          <span
                            key={i}
                            title={`Ghép cục bộ từ ${seg.token} (${seg.labelVi})`}
                            className="rounded border border-sky-200 bg-sky-100/80 px-1 py-0.5 font-medium text-sky-900"
                          >
                            {seg.text}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ) : apiError ? (
              <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 font-mono text-xs text-rose-700">
                {apiError}
              </div>
            ) : isSending ? (
              <div className="flex h-full min-h-[260px] flex-col items-center justify-center gap-2 font-mono text-xs text-[#64748B]">
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#E2E8F0] border-t-sky-600" />
                <span>Đang chuyển tiếp...</span>
              </div>
            ) : !proxyResult ? (
              <div className="flex h-full min-h-[260px] items-center justify-center text-center text-xs text-[#64748B]">
                Bấm <strong className="mx-1 text-[#0F172A]">Chạy Gateway</strong> để nhận kết quả.
              </div>
            ) : pane3Mode === "raw-ai" ? (
              <div className="whitespace-pre-wrap font-mono text-[12px] leading-relaxed text-[#334155]">
                {proxyResult.maskedResponse
                  .split(new RegExp(`(${PII_TOKEN_PATTERN})`, "g"))
                  .map((part, idx) =>
                    part.startsWith("[") && part.endsWith("]") ? (
                      <span
                        key={idx}
                        className="rounded border border-emerald-200 bg-emerald-50 px-1 py-0.5 font-semibold text-emerald-700"
                      >
                        {part}
                      </span>
                    ) : (
                      <React.Fragment key={idx}>{part}</React.Fragment>
                    )
                  )}
              </div>
            ) : (
              <div className="whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-[13px] leading-7 text-[#1E293B]">
                {rehydrated.segments.map((seg, i) => {
                  if (seg.kind === "text") {
                    return <React.Fragment key={i}>{seg.text}</React.Fragment>;
                  }
                  return (
                    <span
                      key={i}
                      title={`Ghép cục bộ từ ${seg.token} (${seg.labelVi})`}
                      className="rounded border border-sky-200 bg-sky-50 px-1 py-0.5 font-medium text-sky-800"
                    >
                      {seg.text}
                    </span>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between border-t border-[#F1F5F9] bg-[#F8FAFC] px-3.5 py-2 text-[11px] text-[#64748B]">
            <span className="font-mono tabular-nums">
              Re-hydrate:{" "}
              <strong className="text-sky-700">
                {hydrated
                  ? pane3Mode === "external"
                    ? externalRehydrated.latencyMs
                    : rehydrated.latencyMs
                  : "0.08"}
                ms
              </strong>
            </span>
            <button
              type="button"
              disabled={
                pane3Mode === "external"
                  ? !externalRehydrated.rehydrated.trim()
                  : !proxyResult
              }
              onClick={() =>
                handleCopy(
                  "pane3",
                  pane3Mode === "external"
                    ? externalRehydrated.rehydrated
                    : pane3Mode === "raw-ai"
                    ? proxyResult?.maskedResponse ?? ""
                    : rehydrated.rehydrated
                )
              }
              className="flex items-center gap-1 font-medium text-[#475569] hover:text-sky-700 disabled:opacity-40 cursor-pointer"
            >
              {copiedPane === "pane3" ? (
                <>
                  <Check className="h-3.5 w-3.5 text-sky-600" />
                  <span className="text-sky-700">Đã copy</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        </section>
      </div>

      {/* Native <dialog>: Custom Secrets & Allowlist Rules */}
      <dialog
        ref={rulesDialogRef}
        aria-labelledby={rulesTitleId}
        {...({ closedby: "any" } as Record<string, string>)}
        className="w-full"
      >
        <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-emerald-600" />
              <h1 id={rulesTitleId} className="text-sm font-semibold text-[#0F172A]">
                Quy tắc nội bộ &amp; Ngoại lệ
              </h1>
            </div>
            <button
              type="button"
              onClick={() => rulesDialogRef.current?.close()}
              aria-label="Đóng"
              className="rounded-md p-1 text-[#64748B] hover:bg-[#E2E8F0]/60 hover:text-[#0F172A] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-5 p-5">
            {/* Custom Secrets */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor={secretInputId}
                  className="text-xs font-semibold text-[#0F172A]"
                >
                  Từ khóa mật{" "}
                  <span className="font-mono text-[10.5px] font-medium text-rose-600">
                    [SECRET_01]
                  </span>
                </label>
                <span className="font-mono text-[10.5px] text-[#64748B]">
                  Luôn ẩn danh (Nhạy cảm)
                </span>
              </div>

              <div className="flex items-center gap-2">
                <input
                  id={secretInputId}
                  type="text"
                  value={newSecretInput}
                  onChange={(e) => setNewSecretInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addCustomSecret();
                    }
                  }}
                  placeholder="VD: Dự án Phoenix, MNV-2025-881..."
                  className="flex-1 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-xs text-[#0F172A] placeholder-[#94A3B8] outline-none focus:border-rose-400"
                />
                <button
                  type="button"
                  onClick={() => addCustomSecret()}
                  className="flex items-center gap-1 rounded-lg bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E293B] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Thêm</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-[#64748B]">Gợi ý:</span>
                {SECRET_SUGGESTIONS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => addCustomSecret(item)}
                    className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 font-mono text-[10.5px] text-[#475569] hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                  >
                    + {item}
                  </button>
                ))}
              </div>

              {customSecrets.length === 0 ? (
                <p className="rounded-lg border border-dashed border-[#E2E8F0] px-3 py-2 font-mono text-[11px] text-[#94A3B8]">
                  Chưa có từ khóa mật nào.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {customSecrets.map((secret) => (
                    <span
                      key={secret}
                      className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 font-mono text-[11px] font-medium text-rose-800"
                    >
                      <span>{secret}</span>
                      <button
                        type="button"
                        onClick={() => removeCustomSecret(secret)}
                        aria-label={`Xóa ${secret}`}
                        className="rounded text-rose-500 hover:text-rose-800 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Allowlist */}
            <div className="space-y-2.5 border-t border-[#F1F5F9] pt-4">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor={allowInputId}
                  className="text-xs font-semibold text-[#0F172A]"
                >
                  Ngoại lệ (Allowlist)
                </label>
                <span className="font-mono text-[10.5px] text-[#64748B]">
                  Bỏ qua, không ẩn danh
                </span>
              </div>

              <div className="flex items-center gap-2">
                <input
                  id={allowInputId}
                  type="text"
                  value={newAllowInput}
                  onChange={(e) => setNewAllowInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addAllowlistItem();
                    }
                  }}
                  placeholder="VD: Nguyễn Kim, Hoàng Hà Mobile..."
                  className="flex-1 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-xs text-[#0F172A] placeholder-[#94A3B8] outline-none focus:border-emerald-500"
                />
                <button
                  type="button"
                  onClick={() => addAllowlistItem()}
                  className="flex items-center gap-1 rounded-lg bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E293B] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Thêm</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-[#64748B]">Gợi ý:</span>
                {ALLOWLIST_SUGGESTIONS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => addAllowlistItem(item)}
                    className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 font-mono text-[10.5px] text-[#475569] hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700 cursor-pointer"
                  >
                    + {item}
                  </button>
                ))}
              </div>

              {allowlist.length === 0 ? (
                <p className="rounded-lg border border-dashed border-[#E2E8F0] px-3 py-2 font-mono text-[11px] text-[#94A3B8]">
                  Chưa có ngoại lệ nào.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {allowlist.map((entry) => (
                    <span
                      key={entry}
                      className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-mono text-[11px] font-medium text-emerald-800"
                    >
                      <span>{entry}</span>
                      <button
                        type="button"
                        onClick={() => removeAllowlistItem(entry)}
                        aria-label={`Xóa ${entry}`}
                        className="rounded text-emerald-600 hover:text-emerald-900 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3">
            <span className="font-mono text-[10.5px] text-[#64748B]">
              Lưu cục bộ trên trình duyệt (localStorage)
            </span>
            <button
              type="button"
              onClick={() => rulesDialogRef.current?.close()}
              className="rounded-lg bg-[#0F172A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1E293B] cursor-pointer"
            >
              Xong
            </button>
          </div>
        </div>
      </dialog>

      {/* Native <dialog>: NĐ 356/2025 SHA-256 Compliance Certificate */}
      <ComplianceCertDialog
        open={certDialogOpen}
        onClose={() => setCertDialogOpen(false)}
        maskedContent={deid.masked}
        entities={deid.entities}
        sourceLabel="Live AI Firewall"
        targetLabel={`${selectedModel.provider} · ${selectedModel.label}`}
      />
    </div>
  );
}
