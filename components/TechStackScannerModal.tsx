"use client";

import React, { useRef, useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { detectVendorsFromText, SAMPLE_PACKAGE_JSON } from "@/lib/tech-scanner";
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  Code2,
  Globe2,
  Loader2,
  Radar,
  Sparkles,
  Upload,
} from "lucide-react";

interface ScanResultRow {
  vendorId: string;
  shortName: string;
  name: string;
  countryCode: string;
  isCrossBorder: boolean;
  evidence: string[];
}

interface TechStackScannerModalProps {
  open: boolean;
  onClose: () => void;
  existingVendorIds: string[];
  onApplyVendors: (vendorIds: string[]) => void;
  onOpenWebScanModule?: () => void;
}

export function TechStackScannerModal({
  open,
  onClose,
  existingVendorIds,
  onApplyVendors,
  onOpenWebScanModule,
}: TechStackScannerModalProps) {
  const [mode, setMode] = useState<"url" | "code">("url");
  const [urlInput, setUrlInput] = useState("");
  const [codeInput, setCodeInput] = useState("");
  const [scanning, setScanning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [results, setResults] = useState<ScanResultRow[]>([]);
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [hasScanned, setHasScanned] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const applyDetectedList = (rows: ScanResultRow[]) => {
    setResults(rows);
    setCheckedIds(rows.map((r) => r.vendorId));
    setHasScanned(true);
    setErrorMsg(null);
  };

  const handleScanUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    setScanning(true);
    setErrorMsg(null);
    setHasScanned(false);

    try {
      const res = await fetch("/api/scan-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: urlInput.trim() }),
      });
      const data = (await res.json()) as {
        matches?: ScanResultRow[];
        error?: string;
      };
      if (!res.ok) {
        setErrorMsg(data.error || "Không thể quét URL này.");
        setResults([]);
        setHasScanned(true);
      } else {
        applyDetectedList(data.matches ?? []);
      }
    } catch {
      setErrorMsg("Lỗi kết nối máy chủ quét. Hãy thử chế độ tải lên package.json.");
    } finally {
      setScanning(false);
    }
  };

  const handleScanCode = (textOverride?: string) => {
    const content = textOverride ?? codeInput;
    if (!content.trim()) {
      setErrorMsg("Vui lòng dán nội dung package.json, .env.example hoặc HTML.");
      return;
    }
    const found = detectVendorsFromText(content);
    applyDetectedList(
      found.map((m) => ({
        vendorId: m.vendor.id,
        shortName: m.vendor.shortName,
        name: m.vendor.name,
        countryCode: m.vendor.countryCode,
        isCrossBorder: m.vendor.isCrossBorder,
        evidence: m.evidence,
      }))
    );
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? "");
      setCodeInput(text);
      handleScanCode(text);
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const toggleResultId = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const newIdsToAdd = checkedIds.filter((id) => !existingVendorIds.includes(id));

  const handleConfirmApply = () => {
    if (checkedIds.length === 0) return;
    onApplyVendors(checkedIds);
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Quét tự động Tech Stack"
      subtitle="Phát hiện Cloud, Database, AI & Analytics từ Website hoặc mã nguồn dự án"
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-4">
        {/* Mode Switcher */}
        <div className="grid grid-cols-2 rounded-xl bg-[#F1F5F9] p-1 gap-1">
          <button
            type="button"
            onClick={() => {
              setMode("url");
              setErrorMsg(null);
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all cursor-pointer ${
              mode === "url"
                ? "bg-white text-[#1D4ED8] shadow-2xs"
                : "text-[#64748B] hover:text-[#0F172A]"
            }`}
          >
            <Globe2 className="h-3.5 w-3.5" />
            <span>Quét Website (URL)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("code");
              setErrorMsg(null);
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all cursor-pointer ${
              mode === "code"
                ? "bg-white text-[#1D4ED8] shadow-2xs"
                : "text-[#64748B] hover:text-[#0F172A]"
            }`}
          >
            <Code2 className="h-3.5 w-3.5" />
            <span>package.json / .env / HTML</span>
          </button>
        </div>

        {/* Mode 1: URL Scanner */}
        {mode === "url" && (
          <form onSubmit={handleScanUrl} className="space-y-2.5">
            <div className="flex gap-2">
              <input
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="VD: https://congty.vn"
                className="flex-1 rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs sm:text-sm text-[#0F172A] focus:border-[#2563EB]"
              />
              <Button type="submit" variant="primary" size="md" disabled={scanning || !urlInput.trim()}>
                {scanning ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Đang quét...</span>
                  </>
                ) : (
                  <>
                    <Radar className="h-4 w-4" />
                    <span>Quét ngay</span>
                  </>
                )}
              </Button>
            </div>
            <p className="text-[11px] text-[#64748B]">
              Hệ thống kiểm tra HTTP headers & script nhúng công khai (GA4, Meta Pixel, TikTok, Cloudflare, Vercel, Stripe, Zalo OA, HubSpot...).
            </p>
            {onOpenWebScanModule && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E5ECF4] bg-[#F8FAFC] px-3 py-2 text-[11px] text-[#475569]">
                <span>Cần báo cáo lỗ hổng & ước tính khung phạt NĐ 330?</span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenWebScanModule();
                  }}
                  className="inline-flex items-center gap-1 font-semibold text-[#2563EB] hover:underline shrink-0 cursor-pointer"
                >
                  <span>Mở phân hệ Quét Web</span>
                  <ArrowUpRight className="h-3 w-3" />
                </button>
              </div>
            )}
          </form>
        )}

        {/* Mode 2: Local Code / Package Scanner */}
        {mode === "code" && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => fileRef.current?.click()}
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Chọn file cấu hình</span>
                </Button>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".json,.txt,.env,.example,.html,.htm"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => {
                    setCodeInput(SAMPLE_PACKAGE_JSON);
                    handleScanCode(SAMPLE_PACKAGE_JSON);
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-[#EFF6FF] px-2.5 py-1 text-[11px] font-medium text-[#1D4ED8] hover:bg-[#DBEAFE] transition-colors cursor-pointer"
                >
                  <Sparkles className="h-3 w-3" />
                  <span>Dùng thử mẫu</span>
                </button>
              </div>
              <span className="text-[11px] text-[#059669] font-medium">
                100% xử lý cục bộ trên trình duyệt
              </span>
            </div>

            <textarea
              rows={5}
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder='Dán nội dung package.json, requirements.txt, .env.example hoặc thẻ <head> HTML tại đây...'
              className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3 font-mono text-[11.5px] text-[#0F172A] focus:bg-white focus:border-[#2563EB]"
            />

            <div className="flex justify-end">
              <Button
                variant="primary"
                size="sm"
                onClick={() => handleScanCode()}
                disabled={!codeInput.trim()}
              >
                <Radar className="h-3.5 w-3.5" />
                <span>Phân tích cấu hình</span>
              </Button>
            </div>
          </div>
        )}

        {/* Error Banner */}
        {errorMsg && (
          <div className="flex items-start gap-2 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] p-3 text-xs text-[#9F1239]">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#E11D48]" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Scan Results */}
        {hasScanned && !errorMsg && (
          <div className="space-y-2.5 pt-2 border-t border-[#E5ECF4]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#0F172A]">
                Kết quả nhận diện ({results.length} dịch vụ)
              </span>
              {results.length > 0 && (
                <Badge tone="steel">{newIdsToAdd.length} dịch vụ mới</Badge>
              )}
            </div>

            {results.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#CBD5E1] py-6 text-center text-xs text-[#64748B]">
                Chưa phát hiện dịch vụ trùng khớp. Bạn có thể chọn thủ công hoặc dùng nút &ldquo;+ Thêm dịch vụ&rdquo;.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-[240px] overflow-y-auto pr-0.5">
                {results.map((item) => {
                  const checked = checkedIds.includes(item.vendorId);
                  const alreadyIn = existingVendorIds.includes(item.vendorId);
                  return (
                    <button
                      key={item.vendorId}
                      type="button"
                      onClick={() => toggleResultId(item.vendorId)}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-all cursor-pointer ${
                        checked
                          ? "border-[#93C5FD] bg-[#EFF6FF]/60"
                          : "border-[#E5ECF4] bg-white hover:bg-[#F8FAFC]"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-md border ${
                            checked
                              ? "border-[#2563EB] bg-[#2563EB] text-white"
                              : "border-[#CBD5E1] bg-white"
                          }`}
                        >
                          {checked && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold text-[#0F172A] truncate">
                              {item.name}
                            </span>
                            {alreadyIn && <Badge tone="slate">Đã có</Badge>}
                          </div>
                          <div className="text-[11px] text-[#64748B] truncate">
                            {item.evidence.join(" · ")}
                          </div>
                        </div>
                      </div>
                      <Badge tone={item.isCrossBorder ? "steel" : "emerald"} className="shrink-0">
                        {item.isCrossBorder ? `${item.countryCode} · TIA` : "VN"}
                      </Badge>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={onClose}>
                Đóng
              </Button>
              {results.length > 0 && (
                <Button
                  variant="primary"
                  size="sm"
                  disabled={checkedIds.length === 0}
                  onClick={handleConfirmApply}
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Áp dụng {checkedIds.length} dịch vụ</span>
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
}
