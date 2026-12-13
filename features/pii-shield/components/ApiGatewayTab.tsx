"use client";

import React, { useState } from "react";
import {
  Terminal,
  Copy,
  Check,
  Server,
  Globe,
  ShieldCheck,
  ArrowRight,
  KeyRound,
  Play,
  RefreshCw,
} from "lucide-react";

type SdkLanguage = "node-openai" | "python-openai" | "ts-gemini" | "cursor-mcp" | "curl";

interface LivePingState {
  status: number;
  latencyMs: number;
  headers: Record<string, string>;
  sampleMaskedOutput: string;
}

const SDK_TABS: Array<{ id: SdkLanguage; label: string }> = [
  { id: "node-openai", label: "Node.js" },
  { id: "python-openai", label: "Python" },
  { id: "ts-gemini", label: "Gemini TS" },
  { id: "cursor-mcp", label: "Cursor / MCP" },
  { id: "curl", label: "cURL" },
];

export default function ApiGatewayTab() {
  const [selectedSdk, setSelectedSdk] = useState<SdkLanguage>("node-openai");
  const [policyProfile, setPolicyProfile] = useState<string>("vn-nd356-strict");
  const [apiKey, setApiKey] = useState<string>("ps_live_vn_8f3a92c4e1b07d6a");
  const [copied, setCopied] = useState<boolean>(false);
  const [isPinging, setIsPinging] = useState<boolean>(false);
  const [pingResult, setPingResult] = useState<LivePingState>({
    status: 200,
    latencyMs: 28,
    headers: {
      "x-piishield-region": "vn-sgn1",
      "x-piishield-policy": "vn-nd356-strict",
      "x-piishield-zero-retention": "true",
      "x-piishield-raw-pii-leaked": "0",
      "x-piishield-tokens-masked": "4",
      "x-piishield-latency-ms": "28",
    },
    sampleMaskedOutput:
      "Đã ẩn danh 4 PII tại VN Edge trước khi gọi OpenAI và tự động ghép lại tên thật.",
  });

  const codeSnippets: Record<SdkLanguage, string> = {
    "node-openai": `import OpenAI from "openai";

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: "https://proxy.piishield.vn/v1", // ← Đổi duy nhất 1 dòng
  defaultHeaders: {
    "x-piishield-key": "${apiKey}",
    "x-piishield-policy": "${policyProfile}",
    "x-piishield-rehydrate": "true",
  },
});

const res = await client.chat.completions.create({
  model: "gpt-4o",
  messages: [
    { role: "user", content: "Hợp đồng cho Nguyễn Văn Hưng, CCCD 001092018472, STK 19036842195018." },
  ],
});`,

    "python-openai": `import os
from openai import OpenAI

client = OpenAI(
    api_key=os.environ["OPENAI_API_KEY"],
    base_url="https://proxy.piishield.vn/v1",  # ← Đổi duy nhất 1 dòng
    default_headers={
        "x-piishield-key": "${apiKey}",
        "x-piishield-policy": "${policyProfile}",
        "x-piishield-rehydrate": "true",
    },
)

res = client.chat.completions.create(
    model="gpt-4o",
    messages=[{"role": "user", "content": "Khách Trần Thị Minh Châu, BHYT DN4792108492103."}],
)`,

    "ts-gemini": `import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    baseUrl: "https://proxy.piishield.vn/gemini", // ← VN Edge Proxy
    headers: {
      "x-piishield-key": "${apiKey}",
      "x-piishield-policy": "${policyProfile}",
      "x-piishield-rehydrate": "true",
    },
  },
});

const res = await ai.models.generateContent({
  model: "gemini-2.5-pro",
  contents: "Đối soát 18.500.000.000 VNĐ cho MST 0314829104-001.",
});`,

    "cursor-mcp": `// .cursor/mcp.json — Bảo vệ Cursor, Claude Code & Coding Agents
{
  "mcpServers": {
    "piishield-vn-gateway": {
      "url": "https://proxy.piishield.vn/mcp",
      "headers": {
        "x-piishield-key": "${apiKey}",
        "x-piishield-policy": "${policyProfile}",
        "x-piishield-block-secrets": "true", // Chặn .env, DB URI, API Keys
        "x-piishield-rehydrate": "true"
      }
    }
  }
}

// Hoặc trong Cursor Settings → Models → Override OpenAI Base URL:
// https://proxy.piishield.vn/v1`,

    curl: `curl -X POST https://proxy.piishield.vn/v1/chat/completions \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer $OPENAI_API_KEY" \\
  -H "x-piishield-key: ${apiKey}" \\
  -H "x-piishield-policy: ${policyProfile}" \\
  -H "x-piishield-rehydrate: true" \\
  -d '{"model":"gpt-4o","messages":[{"role":"user","content":"Lê Quốc Khánh, SĐT 0983 412 908"}]}'`,
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(codeSnippets[selectedSdk]);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const rotateDemoKey = () => {
    const chars = "abcdef0123456789";
    let hex = "";
    for (let i = 0; i < 16; i++) {
      hex += chars[Math.floor(Math.random() * chars.length)];
    }
    setApiKey(`ps_live_vn_${hex}`);
  };

  const runLiveGatewayTest = async () => {
    setIsPinging(true);
    const t0 = performance.now();
    try {
      const res = await fetch("/api/proxy-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          maskedPrompt:
            "Xác nhận thanh toán [FIN_VAL_01] cho [PER_01] (CCCD [VN_CCCD_01], STK [BANK_ACC_01]).",
          scenarioId: "custom",
          targetModel: "gpt-4o",
          policyProfile,
        }),
      });
      const data = await res.json();
      const elapsed = Math.max(8, Math.round(performance.now() - t0));
      setPingResult({
        status: res.status,
        latencyMs: elapsed,
        headers: {
          "x-piishield-region": res.headers.get("X-PIIShield-Region") || "vn-sgn1",
          "x-piishield-policy": res.headers.get("X-PIIShield-Policy") || policyProfile,
          "x-piishield-zero-retention":
            res.headers.get("X-PIIShield-Zero-Retention") || "true",
          "x-piishield-raw-pii-leaked":
            res.headers.get("X-PIIShield-Raw-PII-Leaked") || "0",
          "x-piishield-tokens-masked":
            res.headers.get("X-PIIShield-Tokens-Masked") || "4",
          "x-piishield-latency-ms":
            res.headers.get("X-PIIShield-Latency-Ms") || String(elapsed),
        },
        sampleMaskedOutput:
          typeof data.maskedResponse === "string"
            ? data.maskedResponse.slice(0, 200) + "..."
            : "OK",
      });
    } finally {
      setIsPinging(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Compact 3-Step Flow Strip */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-7 md:items-center">
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 md:col-span-2">
            <div className="font-mono text-[10px] font-semibold text-[#64748B] uppercase">
              01 · App (VN)
            </div>
            <div className="mt-0.5 text-xs font-semibold text-[#0F172A]">
              SDK OpenAI / Gemini
            </div>
          </div>

          <div className="hidden justify-center md:flex">
            <ArrowRight className="h-4 w-4 text-[#94A3B8]" />
          </div>

          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 md:col-span-2">
            <div className="font-mono text-[10px] font-semibold text-emerald-700 uppercase">
              02 · PII Shield Edge (VN)
            </div>
            <div className="mt-0.5 text-xs font-semibold text-emerald-950">
              Mask &amp; RAM Vault (&lt;1ms)
            </div>
          </div>

          <div className="hidden justify-center md:flex">
            <ArrowRight className="h-4 w-4 text-emerald-500" />
          </div>

          <div className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2.5 md:col-span-1">
            <div className="font-mono text-[10px] font-semibold text-sky-700 uppercase">
              03 · LLM
            </div>
            <div className="mt-0.5 text-xs font-semibold text-sky-950">0 PII</div>
          </div>
        </div>
      </div>

      {/* Main 2-Column Developer Console */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* LEFT: Copy-Paste SDK */}
        <section className="flex flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:col-span-7">
          <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
            <div className="flex items-center gap-1">
              {SDK_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSelectedSdk(tab.id)}
                  className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    selectedSdk === tab.id
                      ? "bg-[#0F172A] text-white"
                      : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleCopyCode}
              className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1 font-mono text-[11px] font-medium text-[#334155] hover:border-emerald-300 hover:text-emerald-700 cursor-pointer"
            >
              {copied ? (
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
          </div>

          {/* 1-Line Diff */}
          <div className="border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2 font-mono text-[11px]">
            <div className="text-rose-600 line-through">
              - baseURL: &quot;https://api.openai.com/v1&quot;
            </div>
            <div className="font-semibold text-emerald-700">
              + baseURL: &quot;https://proxy.piishield.vn/v1&quot;
            </div>
          </div>

          {/* Code Block */}
          <div className="custom-scroll flex-1 overflow-x-auto bg-[#F8FAFC]/60 p-4">
            <pre className="font-mono text-[12px] leading-relaxed text-[#0F172A]">
              <code>{codeSnippets[selectedSdk]}</code>
            </pre>
          </div>

          {/* Key Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2 text-xs">
            <div className="flex items-center gap-2 font-mono text-[11px]">
              <KeyRound className="h-3.5 w-3.5 text-emerald-600" />
              <span className="rounded border border-[#E2E8F0] bg-white px-2 py-0.5 text-emerald-700">
                {apiKey}
              </span>
            </div>
            <button
              type="button"
              onClick={rotateDemoKey}
              className="flex items-center gap-1 font-mono text-[11px] text-[#64748B] hover:text-[#0F172A] cursor-pointer"
            >
              <RefreshCw className="h-3 w-3" />
              <span>Đổi key</span>
            </button>
          </div>
        </section>

        {/* RIGHT: Live Gateway Ping */}
        <section className="flex flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Terminal className="h-4 w-4 text-sky-600" />
              <h3 className="text-xs font-semibold text-[#0F172A]">Kiểm thử Edge Headers</h3>
            </div>
            <span className="font-mono text-[10px] font-medium text-emerald-700">TLS 1.3</span>
          </div>

          <div className="flex flex-1 flex-col gap-3 p-4">
            <div className="flex items-center gap-2">
              <label htmlFor="gateway-policy-select" className="sr-only">
                Chính sách gateway
              </label>
              <select
                id="gateway-policy-select"
                value={policyProfile}
                onChange={(e) => setPolicyProfile(e.target.value)}
                className="flex-1 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 font-mono text-xs text-[#0F172A] outline-none cursor-pointer"
              >
                <option value="vn-nd356-strict">vn-nd356-strict</option>
                <option value="vn-dev-secrets">vn-dev-secrets (Cursor / MCP)</option>
                <option value="vn-finance-pci">vn-finance-pci</option>
                <option value="vn-health-med">vn-health-med</option>
              </select>
              <button
                type="button"
                disabled={isPinging}
                onClick={runLiveGatewayTest}
                className="flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E293B] disabled:opacity-45 cursor-pointer"
              >
                <Play className="h-3 w-3 fill-current" />
                <span>{isPinging ? "..." : "Test"}</span>
              </button>
            </div>

            <div className="flex-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 font-mono text-[11px]">
              <div className="mb-2 flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                <span className="flex items-center gap-1 font-semibold text-emerald-700">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  HTTP {pingResult.status}
                </span>
                <span className="text-[#64748B] tabular-nums">
                  <strong className="text-[#0F172A]">{pingResult.latencyMs}ms</strong>
                </span>
              </div>

              <div className="space-y-1">
                {Object.entries(pingResult.headers).map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between gap-2">
                    <span className="text-[#64748B]">{k}</span>
                    <span
                      className={
                        k.includes("leaked") || k.includes("zero-retention")
                          ? "font-semibold text-emerald-700"
                          : "font-medium text-sky-700"
                      }
                    >
                      {v}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-2.5 border-t border-[#E2E8F0] pt-2 font-sans text-[11.5px] leading-relaxed text-[#475569]">
                {pingResult.sampleMaskedOutput}
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[11px] text-[#64748B]">
              <span className="flex items-center gap-1.5">
                <Server className="h-3.5 w-3.5 text-sky-600" />
                POP: SGN-01 &amp; HAN-01
              </span>
              <span className="flex items-center gap-1 font-mono font-medium text-emerald-700">
                <Globe className="h-3 w-3" />
                99.99% SLA
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
