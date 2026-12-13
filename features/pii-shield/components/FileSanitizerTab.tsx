"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  FileSpreadsheet,
  Upload,
  Download,
  KeyRound,
  FileCheck2,
  ShieldCheck,
  ShieldAlert,
  RotateCcw,
  ScanSearch,
  CheckCircle2,
  FileText,
  ArrowRight,
  Lock,
} from "lucide-react";
import {
  createVaultContext,
  deidentifyText,
  rehydrateText,
  type DetectedEntity,
  type DeidentifyResult,
  type VaultEntry,
} from "@/features/pii-shield/lib/vn-pii-engine";
import ComplianceCertDialog from "@/features/pii-shield/components/ComplianceCertDialog";

const CUSTOM_RULES_STORAGE_KEY = "piishield_custom_rules_v1";

const SAMPLE_PAYROLL_CSV = `Ma_NV,Ho_ten,CCCD,SDT,STK_Ngan_hang,Luong_Gross,Dia_chi
NV001,Nguyễn Văn Hưng,001092018472,0912.847.392,Techcombank 19036842195018,48.500.000 VNĐ,"Số 42 Ngõ 165 Cầu Giấy, Phường Dịch Vọng, Quận Cầu Giấy, TP. Hà Nội"
NV002,Trần Thị Minh Châu,079194028195,0908.731.445,VCB 0071001284950,36.000.000 VNĐ,"Căn hộ B14-08 Vinhomes Central Park, Phường 22, Quận Bình Thạnh, TP. Hồ Chí Minh"
NV003,Lê Quốc Khánh,034085009184,0983.412.908,BIDV 31410002948105,62.000.000 VNĐ,"Số 18 Đường Nguyễn Huệ, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh"
NV004,Phạm Thị Lan Anh,038196012345,0974.558.210,MBBank 097455821088,41.200.000 VNĐ,"Số 105 Đường Lê Lợi, Phường Hải Châu 1, Quận Hải Châu, TP. Đà Nẵng"
NV005,Nguyễn Văn Hưng,001092018472,0912.847.392,Techcombank 19036842195018,12.500.000 VNĐ,"Số 42 Ngõ 165 Cầu Giấy, Phường Dịch Vọng, Quận Cầu Giấy, TP. Hà Nội"`;

const SAMPLE_HEALTHCARE_CSV = `Ma_HS,Ho_ten,Ma_BHYT,Chan_doan,SDT,Bien_so_Ho_chieu,STK_Hoan_phi
HS-9941,Trần Thị Minh Châu,DN4792108492103,tiểu đường tuýp 2 và tăng huyết áp độ 2,0908.731.445,29A-123.45 / Hộ chiếu C1234567,VCB 0071001284950
HS-9942,Đặng Hoàng Nam,GD4012098765432,viêm gan B mạn tính,0913.662.819,51F-889.99 / Passport P01234567,Techcombank 19038811223344
HS-9943,Vũ Thị Thanh Mai,HS4319876543210,rối loạn nhịp tim,0988.204.511,43A1-234.56 / Hộ chiếu E01928374,ACB 188293041
HS-9944,Bùi Đức Thắng,SV4791122334455,suy thận mạn độ 2,0936.449.702,30K-45678 / Hộ chiếu B9876543,BIDV 21510008492011
HS-9945,Hoàng Thị Ngọc Ánh,DN4018877665544,tăng huyết áp độ 1,0902.119.834,51F-889.99 / Passport K8812345,VPBank 22890123456`;

/** RFC-4180 compliant CSV parser handling quoted commas, escaped quotes, CRLF & LF */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(cell);
        cell = "";
      } else if (ch === "\r" && next === "\n") {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = "";
        i++;
      } else if (ch === "\n") {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = "";
      } else {
        cell += ch;
      }
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows.filter((r) => r.some((c) => c.trim().length > 0));
}

function serializeCsv(rows: string[][]): string {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          if (/[",\r\n]/.test(cell)) {
            return `"${cell.replace(/"/g, '""')}"`;
          }
          return cell;
        })
        .join(",")
    )
    .join("\n");
}

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

interface ProcessedCsvCell {
  raw: string;
  deid: DeidentifyResult;
}

interface ProcessedFileState {
  fileName: string;
  isCsv: boolean;
  rawContent: string;
  maskedContent: string;
  headers: string[];
  csvRows: ProcessedCsvCell[][];
  textDeid: DeidentifyResult | null;
  allEntities: DetectedEntity[];
  vaultMap: VaultEntry[];
  sensitiveCount: number;
  basicCount: number;
}

interface RehydratedFileState {
  fileName: string;
  isCsv: boolean;
  rehydratedContent: string;
  restoredCount: number;
  previewRows: string[][];
}

export default function FileSanitizerTab() {
  const [fileName, setFileName] = useState<string>("Bang_Luong_T12.csv");
  const [rawContent, setRawContent] = useState<string>(SAMPLE_PAYROLL_CSV);
  const [viewMode, setViewMode] = useState<"xray" | "clean">("clean");
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isDraggingRehydrate, setIsDraggingRehydrate] = useState<boolean>(false);
  const [certDialogOpen, setCertDialogOpen] = useState<boolean>(false);
  const [rehydratedFile, setRehydratedFile] = useState<RehydratedFileState | null>(null);
  const [customSecrets, setCustomSecrets] = useState<string[]>([]);
  const [allowlist, setAllowlist] = useState<string[]>([]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const rehydrateInputRef = useRef<HTMLInputElement | null>(null);

  // Sync custom rules from localStorage after hydration
  useEffect(() => {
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
      // ignore storage errors
    }
  }, []);

  // Process file 100% client-side with ONE unified Vault Map across all cells
  const processed: ProcessedFileState = useMemo(() => {
    const isCsv = fileName.toLowerCase().endsWith(".csv");
    const vaultContext = createVaultContext();
    const allEntities: DetectedEntity[] = [];

    if (isCsv) {
      const parsedRows = parseCsv(rawContent);
      const headers = parsedRows[0] ?? [];
      const dataRows = parsedRows.slice(1);

      const csvRows: ProcessedCsvCell[][] = dataRows.map((row) =>
        row.map((cell) => {
          const deid = deidentifyText(cell, {
            customSecrets,
            allowlist,
            vaultContext,
          });
          allEntities.push(...deid.entities);
          return { raw: cell, deid };
        })
      );

      const maskedMatrix: string[][] = [
        headers,
        ...csvRows.map((row) => row.map((cell) => cell.deid.masked)),
      ];

      const maskedContent = serializeCsv(maskedMatrix);
      const vaultMap = Array.from(vaultContext.vaultByToken.values());
      const sensitiveCount = allEntities.filter(
        (e) => e.classification === "SENSITIVE"
      ).length;
      const basicCount = allEntities.filter((e) => e.classification === "BASIC").length;

      return {
        fileName,
        isCsv: true,
        rawContent,
        maskedContent,
        headers,
        csvRows,
        textDeid: null,
        allEntities,
        vaultMap,
        sensitiveCount,
        basicCount,
      };
    }

    const textDeid = deidentifyText(rawContent, {
      customSecrets,
      allowlist,
      vaultContext,
    });
    const vaultMap = Array.from(vaultContext.vaultByToken.values());

    return {
      fileName,
      isCsv: false,
      rawContent,
      maskedContent: textDeid.masked,
      headers: [],
      csvRows: [],
      textDeid,
      allEntities: textDeid.entities,
      vaultMap,
      sensitiveCount: textDeid.stats.sensitiveCount,
      basicCount: textDeid.stats.basicCount,
    };
  }, [fileName, rawContent, customSecrets, allowlist]);

  const loadLocalFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : "";
      setFileName(file.name);
      setRawContent(content);
      setRehydratedFile(null);
    };
    reader.readAsText(file, "utf-8");
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      loadLocalFile(file);
    }
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      loadLocalFile(file);
    }
  };

  const handleLoadSample = (sampleName: string, sampleContent: string) => {
    setFileName(sampleName);
    setRawContent(sampleContent);
    setRehydratedFile(null);
  };

  const handleDownloadSanitized = () => {
    const mime = processed.isCsv
      ? "text/csv;charset=utf-8"
      : "text/plain;charset=utf-8";
    triggerDownload(`sanitized_${processed.fileName}`, processed.maskedContent, mime);
  };

  const handleDownloadVault = () => {
    const payload = {
      sourceFile: processed.fileName,
      zeroRetention: true,
      vaultCount: processed.vaultMap.length,
      vaultMap: processed.vaultMap,
    };
    triggerDownload(
      `vault_${processed.fileName}.json`,
      JSON.stringify(payload, null, 2),
      "application/json;charset=utf-8"
    );
  };

  const runRehydrateOnContent = (targetName: string, content: string) => {
    const isCsv = targetName.toLowerCase().endsWith(".csv");
    if (isCsv) {
      const parsed = parseCsv(content);
      let restoredCount = 0;
      const restoredMatrix = parsed.map((row) =>
        row.map((cell) => {
          const cellRes = rehydrateText(cell, processed.vaultMap);
          restoredCount += cellRes.restoredCount;
          return cellRes.rehydrated;
        })
      );
      const rehydratedContent = serializeCsv(restoredMatrix);
      setRehydratedFile({
        fileName: targetName.replace(/^sanitized_/, ""),
        isCsv: true,
        rehydratedContent,
        restoredCount,
        previewRows: restoredMatrix.slice(0, 6),
      });
      return;
    }

    const result = rehydrateText(content, processed.vaultMap);
    setRehydratedFile({
      fileName: targetName.replace(/^sanitized_/, ""),
      isCsv: false,
      rehydratedContent: result.rehydrated,
      restoredCount: result.restoredCount,
      previewRows: [],
    });
  };

  const handleRehydrateFileUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : "";
      runRehydrateOnContent(file.name, content);
    };
    reader.readAsText(file, "utf-8");
  };

  const handleQuickRehydrateTest = () => {
    runRehydrateOnContent(`sanitized_${processed.fileName}`, processed.maskedContent);
  };

  const handleDownloadRehydrated = () => {
    if (!rehydratedFile) return;
    const mime = rehydratedFile.isCsv
      ? "text/csv;charset=utf-8"
      : "text/plain;charset=utf-8";
    triggerDownload(
      `rehydrated_${rehydratedFile.fileName}`,
      rehydratedFile.rehydratedContent,
      mime
    );
  };

  return (
    <div className="space-y-4">
      {/* Top Toolbar: Upload Zone + 2 Sample Loaders */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700">
              <FileSpreadsheet className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A]">
                Quét File cục bộ (.csv, .txt, .md, .json)
              </h2>
              <p className="font-mono text-[11px] text-[#64748B]">
                100% RAM trình duyệt · 0B upload · 1 Vault thống nhất toàn file
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleLoadSample("Bang_Luong_T12.csv", SAMPLE_PAYROLL_CSV)}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                fileName === "Bang_Luong_T12.csv"
                  ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                  : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#CBD5E1] hover:text-[#0F172A]"
              }`}
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
              <span>Mẫu Bang_Luong_T12.csv</span>
            </button>
            <button
              type="button"
              onClick={() => handleLoadSample("CSKH_YTe.csv", SAMPLE_HEALTHCARE_CSV)}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                fileName === "CSKH_YTe.csv"
                  ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                  : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#CBD5E1] hover:text-[#0F172A]"
              }`}
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-rose-600" />
              <span>Mẫu CSKH_YTe.csv</span>
            </button>
          </div>
        </div>

        {/* Drag & Drop Picker */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed px-4 py-3 transition-colors ${
            isDragging
              ? "border-emerald-500 bg-emerald-50/70"
              : "border-[#CBD5E1] bg-[#F8FAFC]"
          }`}
        >
          <div className="flex items-center gap-2.5 text-xs text-[#475569]">
            <Upload className="h-4 w-4 text-emerald-600" />
            <span>
              Kéo thả file <strong className="font-mono text-[#0F172A]">.csv / .txt / .md / .json</strong> vào đây hoặc chọn từ máy
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-emerald-700">
              {processed.fileName}
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.txt,.md,.json,text/csv,text/plain,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="rounded-lg bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E293B] cursor-pointer"
            >
              Chọn File
            </button>
          </div>
        </div>
      </section>

      {/* Main Preview + Unified Vault Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Table / Text Preview Card */}
        <section className="flex flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:col-span-9">
          {/* Card Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1.5">
                {viewMode === "clean" ? (
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                ) : (
                  <ShieldAlert className="h-4 w-4 text-rose-600" />
                )}
                <span className="font-mono text-xs font-semibold text-[#0F172A]">
                  {processed.fileName}
                </span>
              </div>
              <span className="font-mono text-[11px] text-[#64748B] tabular-nums">
                {processed.isCsv
                  ? `${processed.csvRows.length} dòng · ${processed.headers.length} cột`
                  : `${processed.rawContent.length.toLocaleString("vi-VN")} ký tự`}
              </span>
              <span className="rounded bg-rose-50 px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-rose-700 tabular-nums">
                Nhạy cảm: {processed.sensitiveCount}
              </span>
              <span className="rounded bg-amber-50 px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-amber-800 tabular-nums">
                Cơ bản: {processed.basicCount}
              </span>
            </div>

            {/* X-Ray vs Clean Toggle */}
            <div className="flex items-center rounded-md border border-[#E2E8F0] bg-white p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setViewMode("xray")}
                className={`flex items-center gap-1 rounded px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                  viewMode === "xray"
                    ? "bg-rose-50 text-rose-700"
                    : "text-[#64748B] hover:text-[#0F172A]"
                }`}
              >
                <ScanSearch className="h-3 w-3" />
                <span>{processed.isCsv ? "Bảng gốc (X-Ray)" : "Gốc (X-Ray)"}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("clean")}
                className={`flex items-center gap-1 rounded px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                  viewMode === "clean"
                    ? "bg-emerald-50 text-emerald-700"
                    : "text-[#64748B] hover:text-[#0F172A]"
                }`}
              >
                <ShieldCheck className="h-3 w-3" />
                <span>{processed.isCsv ? "Bảng sạch (0 PII)" : "Sạch (0 PII)"}</span>
              </button>
            </div>
          </div>

          {/* Preview Body */}
          <div className="custom-scroll max-h-[380px] flex-1 overflow-auto bg-white">
            {processed.isCsv ? (
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 z-10 border-b border-[#E2E8F0] bg-[#F8FAFC] font-mono text-[11px] text-[#475569]">
                  <tr>
                    <th className="w-10 border-r border-[#F1F5F9] px-3 py-2 text-center font-medium">
                      #
                    </th>
                    {processed.headers.map((h, idx) => (
                      <th
                        key={idx}
                        className="whitespace-nowrap border-r border-[#F1F5F9] px-3 py-2 font-semibold text-[#0F172A] last:border-r-0"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {processed.csvRows.map((row, rIdx) => (
                    <tr key={rIdx} className="hover:bg-[#F8FAFC]/70">
                      <td className="border-r border-[#F1F5F9] px-3 py-2 text-center font-mono text-[10.5px] text-[#94A3B8] tabular-nums">
                        {rIdx + 1}
                      </td>
                      {row.map((cell, cIdx) => {
                        const hasPii = cell.deid.entities.length > 0;
                        const hasSensitive = cell.deid.stats.sensitiveCount > 0;
                        return (
                          <td
                            key={cIdx}
                            className={`max-w-[260px] border-r border-[#F1F5F9] px-3 py-2 align-top leading-relaxed last:border-r-0 ${
                              hasPii
                                ? viewMode === "clean"
                                  ? "bg-emerald-50/30"
                                  : hasSensitive
                                  ? "bg-rose-50/35"
                                  : "bg-amber-50/35"
                                : ""
                            }`}
                          >
                            {viewMode === "xray" ? (
                              <div className="break-words text-[#334155]">
                                {cell.deid.originalSegments.map((seg, sIdx) => {
                                  if (seg.kind === "text" || !seg.entity) {
                                    return (
                                      <React.Fragment key={sIdx}>{seg.text}</React.Fragment>
                                    );
                                  }
                                  const isSens = seg.entity.classification === "SENSITIVE";
                                  return (
                                    <mark
                                      key={sIdx}
                                      title={`${seg.entity.labelVi} → ${seg.entity.token}`}
                                      className={`rounded border px-1 py-0.5 font-medium box-decoration-clone ${
                                        isSens
                                          ? "border-rose-200 bg-rose-50 text-rose-700"
                                          : "border-amber-200 bg-amber-50 text-amber-800"
                                      }`}
                                    >
                                      {seg.text}
                                    </mark>
                                  );
                                })}
                              </div>
                            ) : (
                              <div className="break-words text-[#334155]">
                                {cell.deid.maskedSegments.map((seg, sIdx) => {
                                  if (seg.kind === "text" || !seg.entity) {
                                    return (
                                      <React.Fragment key={sIdx}>{seg.text}</React.Fragment>
                                    );
                                  }
                                  return (
                                    <span
                                      key={sIdx}
                                      title={`Token an toàn (${seg.entity.labelVi})`}
                                      className="mx-0.5 inline-block rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-700"
                                    >
                                      {seg.text}
                                    </span>
                                  );
                                })}
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="p-4 whitespace-pre-wrap font-mono text-[12px] leading-6 text-[#334155]">
                {processed.textDeid &&
                  (viewMode === "xray"
                    ? processed.textDeid.originalSegments.map((seg, i) => {
                        if (seg.kind === "text" || !seg.entity) {
                          return <React.Fragment key={i}>{seg.text}</React.Fragment>;
                        }
                        const isSens = seg.entity.classification === "SENSITIVE";
                        return (
                          <mark
                            key={i}
                            title={`${seg.entity.labelVi} → ${seg.entity.token}`}
                            className={`rounded border px-1 py-0.5 font-medium ${
                              isSens
                                ? "border-rose-200 bg-rose-50 text-rose-700"
                                : "border-amber-200 bg-amber-50 text-amber-800"
                            }`}
                          >
                            {seg.text}
                          </mark>
                        );
                      })
                    : processed.textDeid.maskedSegments.map((seg, i) => {
                        if (seg.kind === "text" || !seg.entity) {
                          return <React.Fragment key={i}>{seg.text}</React.Fragment>;
                        }
                        return (
                          <span
                            key={i}
                            className="mx-0.5 inline-block rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-semibold text-emerald-700"
                          >
                            {seg.text}
                          </span>
                        );
                      }))}
              </div>
            )}
          </div>

          {/* Action Bar Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5">
            <span className="flex items-center gap-1.5 font-mono text-[11px] text-emerald-700 tabular-nums">
              <Lock className="h-3.5 w-3.5" />
              <strong>{processed.allEntities.length}</strong> PII đã ẩn danh ·{" "}
              <strong>{processed.vaultMap.length}</strong> khóa Vault duy nhất
            </span>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadSanitized}
                className="flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E293B] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 text-emerald-400" />
                <span>Tải file sạch</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadVault}
                className="flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
              >
                <KeyRound className="h-3.5 w-3.5 text-sky-600" />
                <span>Tải Vault JSON</span>
              </button>
              <button
                type="button"
                onClick={() => setCertDialogOpen(true)}
                className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
              >
                <FileCheck2 className="h-3.5 w-3.5" />
                <span>Chứng nhận NĐ 356</span>
              </button>
            </div>
          </div>
        </section>

        {/* Right: Unified File Vault Map */}
        <section className="flex flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:col-span-3">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
            <span className="font-mono text-xs font-semibold text-[#0F172A]">
              Vault File (Thống nhất)
            </span>
            <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-emerald-700 tabular-nums">
              {processed.vaultMap.length} khóa
            </span>
          </div>

          <div className="custom-scroll max-h-[380px] flex-1 space-y-1.5 overflow-y-auto p-3">
            {processed.vaultMap.length === 0 ? (
              <p className="font-mono text-xs text-[#94A3B8]">
                Không có khóa ánh xạ.
              </p>
            ) : (
              processed.vaultMap.map((entry) => (
                <div
                  key={entry.token}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 font-mono text-[11px]"
                >
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="font-semibold text-emerald-700">
                      {entry.token}
                    </span>
                    {entry.occurrences > 1 && (
                      <span
                        title={`Xuất hiện ${entry.occurrences} lần — giữ cùng token`}
                        className="rounded bg-sky-100 px-1 text-[9.5px] font-semibold text-sky-700 tabular-nums"
                      >
                        ×{entry.occurrences}
                      </span>
                    )}
                  </div>
                  <ArrowRight className="h-3 w-3 shrink-0 text-[#CBD5E1]" />
                  <span
                    className="truncate text-right text-[#334155]"
                    title={entry.originalValue}
                  >
                    {entry.originalValue}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Compact Re-hydrate Returned AI File Card */}
      <section className="rounded-xl border border-sky-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-sky-200 bg-sky-50 text-sky-700">
              <RotateCcw className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-xs font-semibold text-[#0F172A]">
                Ghép ngược file AI trả về
              </h3>
              <p className="font-mono text-[11px] text-[#64748B]">
                Thả file .csv / .txt chứa token từ ChatGPT/Claude để khôi phục dữ liệu thật cục bộ
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleQuickRehydrateTest}
              className="flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-100 cursor-pointer"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Thử ghép ngược nhanh</span>
            </button>

            <input
              ref={rehydrateInputRef}
              type="file"
              accept=".csv,.txt,.md,.json,text/csv,text/plain,application/json"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleRehydrateFileUpload(file);
                e.target.value = "";
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => rehydrateInputRef.current?.click()}
              className="flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5 text-sky-600" />
              <span>Chọn file chứa token</span>
            </button>
          </div>
        </div>

        {/* Drop Target / Result */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingRehydrate(true);
          }}
          onDragLeave={() => setIsDraggingRehydrate(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDraggingRehydrate(false);
            const file = e.dataTransfer.files?.[0];
            if (file) handleRehydrateFileUpload(file);
          }}
          className={`mt-3 rounded-xl border p-3 transition-colors ${
            isDraggingRehydrate
              ? "border-sky-500 bg-sky-50/70"
              : "border-[#E2E8F0] bg-[#F8FAFC]"
          }`}
        >
          {!rehydratedFile ? (
            <div className="flex items-center justify-center gap-2 py-2 font-mono text-[11px] text-[#64748B]">
              <FileText className="h-3.5 w-3.5 text-sky-600" />
              <span>
                Kéo thả file AI trả về vào đây hoặc bấm &ldquo;Thử ghép ngược nhanh&rdquo; để đối chiếu tức thì.
              </span>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-mono text-xs">
                  <CheckCircle2 className="h-4 w-4 text-sky-600" />
                  <span className="font-semibold text-sky-900">
                    rehydrated_{rehydratedFile.fileName}
                  </span>
                  <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[10.5px] font-semibold text-sky-800 tabular-nums">
                    Khôi phục {rehydratedFile.restoredCount} giá trị thật
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadRehydrated}
                  className="flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Tải rehydrated_{rehydratedFile.fileName}</span>
                </button>
              </div>

              {rehydratedFile.isCsv && rehydratedFile.previewRows.length > 0 ? (
                <div className="custom-scroll max-h-[160px] overflow-auto rounded-lg border border-sky-200 bg-white">
                  <table className="w-full border-collapse text-left font-mono text-[11px]">
                    <thead className="border-b border-sky-100 bg-sky-50/50 text-[#0F172A]">
                      <tr>
                        {rehydratedFile.previewRows[0].map((h, i) => (
                          <th key={i} className="whitespace-nowrap px-2.5 py-1.5 font-semibold">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9] text-[#334155]">
                      {rehydratedFile.previewRows.slice(1).map((row, rIdx) => (
                        <tr key={rIdx}>
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="max-w-[220px] truncate px-2.5 py-1.5">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <pre className="custom-scroll max-h-[140px] overflow-auto rounded-lg border border-sky-200 bg-white p-2.5 font-mono text-[11px] text-[#1E293B] whitespace-pre-wrap">
                  {rehydratedFile.rehydratedContent.slice(0, 1200)}
                </pre>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Native <dialog>: NĐ 356/2025 SHA-256 Compliance Certificate */}
      <ComplianceCertDialog
        open={certDialogOpen}
        onClose={() => setCertDialogOpen(false)}
        maskedContent={processed.maskedContent}
        entities={processed.allEntities}
        sourceLabel={processed.fileName}
        targetLabel="Local File Export"
      />
    </div>
  );
}
