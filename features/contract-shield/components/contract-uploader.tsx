'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  FileUp,
  FileText,
  ShieldCheck,
  Sparkles,
  Loader2,
  Trash2,
  EyeOff,
  Upload,
} from 'lucide-react';
import { Drawer } from './ui/drawer';
import { Switch } from './ui/switch';
import { ExpandableTextarea } from './ui/expandable-textarea';
import { CONTRACT_LAW_PACKS, CONTRACT_TYPE_GROUPS } from '@/features/contract-shield/lib/vn-law-knowledge';
import { maskSensitiveInfo } from '@/features/contract-shield/lib/privacy-masker';
import { readJsonResponse } from '@/features/contract-shield/lib/http';
import type { ContractDocument, ContractTypeSelection } from '@/features/contract-shield/lib/types';

export interface ContractUploadFormProps {
  defaultContractType?: ContractTypeSelection;
  playbookRules?: string[];
  onAnalyzed: (contract: ContractDocument, notice?: string) => void;
  onDone?: () => void;
}

type UploadTab = 'camera' | 'file' | 'paste';

const SAMPLE_COMMERCIAL_LEASE_SNIPPET = `HỢP ĐỒNG THUÊ MẶT BẰNG KINH DOANH

Điều 1. Tiền thuê và Đặt cọc
Giá thuê mặt bằng là 45.000.000 VNĐ/tháng, thời hạn thuê 36 tháng. Bên B đặt cọc cho Bên A số tiền 135.000.000 VNĐ (tương đương 03 tháng tiền thuê). Trường hợp Bên B chấm dứt hợp đồng trước hạn vì bất kỳ lý do gì, kể cả không xin được giấy phép kinh doanh hoặc PCCC, Bên B mất toàn bộ tiền cọc và phải bồi thường thêm 06 tháng tiền thuê.

Điều 2. Điều chỉnh giá thuê và Đơn phương chấm dứt
Bên A có quyền điều chỉnh tăng giá thuê theo giá thị trường bất cứ lúc nào sau 12 tháng mà không cần báo trước, đồng thời có quyền đơn phương lấy lại mặt bằng trước hạn chỉ cần thông báo trước 07 ngày và không phải bồi thường chi phí cải tạo, sửa chữa của Bên B.

Điều 3. Tiền điện, nước và Xử lý vi phạm
Bên B thanh toán tiền điện theo đơn giá 5.500 VNĐ/kWh do Bên A ấn định. Nếu Bên B chậm thanh toán tiền thuê quá 03 ngày, Bên A có quyền tự ý cắt điện nước, khóa cửa mặt bằng và giữ toàn bộ máy móc, trang thiết bị của Bên B để cấn trừ công nợ, đồng thời phạt chậm trả 0,5%/ngày.

Điều 4. Bàn giao và Thuế
Mọi khoản thuế cho thuê nhà (10%) và phí phát sinh do Bên B tự chịu. Khi hết hạn hợp đồng, Bên A hoàn trả tiền đặt cọc cho Bên B trong vòng 60 ngày sau khi trừ mọi chi phí sơn sửa lại mặt bằng theo báo giá do Bên A chỉ định.`;

interface CompressedPhoto {
  id: string;
  name: string;
  previewUrl: string;
  base64: string;
  mimeType: string;
}

async function compressImageToBase64(file: File): Promise<CompressedPhoto> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không đọc được ảnh'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Định dạng ảnh không hợp lệ'));
      img.onload = () => {
        const maxDim = 1100;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas không khả dụng'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.66);
        const base64 = dataUrl.split(',')[1] || '';
        resolve({
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          name: file.name,
          previewUrl: dataUrl,
          base64,
          mimeType: 'image/jpeg',
        });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function ContractUploadForm({
  defaultContractType = 'auto',
  playbookRules,
  onAnalyzed,
  onDone,
}: ContractUploadFormProps) {
  const [tab, setTab] = useState<UploadTab>('file');
  const [contractType, setContractType] = useState<ContractTypeSelection>(defaultContractType);
  const [privacyMask, setPrivacyMask] = useState(true);

  const [photos, setPhotos] = useState<CompressedPhoto[]>([]);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [rawText, setRawText] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const maskPreview = useMemo(() => maskSensitiveInfo(rawText), [rawText]);

  const handlePhotosPicked = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError(null);
    const remaining = Math.max(0, 10 - photos.length);
    const slice = Array.from(files).slice(0, remaining);

    try {
      const compressed = await Promise.all(slice.map(compressImageToBase64));
      setPhotos((prev) => [...prev, ...compressed].slice(0, 10));
    } catch {
      setError('Không xử lý được một số ảnh. Vui lòng chọn file .jpg, .png hoặc .webp.');
    }
  };

  const handleRunPhotoOcr = async () => {
    if (photos.length === 0) {
      setError('Vui lòng chụp hoặc tải ít nhất 1 trang ảnh hợp đồng.');
      return;
    }
    const payloadString = JSON.stringify({
      contractType,
      images: photos.map((p) => ({ base64: p.base64, mimeType: p.mimeType })),
      playbookRules: playbookRules && playbookRules.length > 0 ? playbookRules : undefined,
    });
    if (payloadString.length > 4_200_000) {
      setError(
        'Tổng dung lượng ảnh vượt quá giới hạn 4.2MB mỗi lượt gửi. Vui lòng xóa bớt vài trang ảnh (gửi tối đa 4–6 trang/lượt) để hệ thống OCR nhanh và ổn định.'
      );
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/ocr-and-analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payloadString,
      });
      const data = await readJsonResponse<{ contract: ContractDocument; notice?: string }>(
        res,
        'Lỗi OCR hợp đồng'
      );
      onAnalyzed(data.contract, data.notice);
      setPhotos([]);
      onDone?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi phân tích ảnh');
    } finally {
      setLoading(false);
    }
  };

  const handleRunFileAnalyze = async () => {
    if (!selectedFile) {
      setError('Vui lòng chọn file .DOCX, .PDF hoặc .TXT.');
      return;
    }
    if (selectedFile.size > 4_200_000) {
      setError(
        `File "${selectedFile.name}" (${(selectedFile.size / (1024 * 1024)).toFixed(1)}MB) vượt quá giới hạn 4.2MB. Vui lòng nén file PDF hoặc copy dán văn bản vào tab "Dán Văn Bản".`
      );
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const lower = selectedFile.name.toLowerCase();
      if (privacyMask && (lower.endsWith('.txt') || lower.endsWith('.docx'))) {
        let extractedText = '';
        if (lower.endsWith('.txt')) {
          extractedText = await selectedFile.text();
        } else {
          const fd = new FormData();
          fd.append('file', selectedFile);
          const exRes = await fetch('/api/extract-text', { method: 'POST', body: fd });
          const exData = await readJsonResponse<{ text?: string }>(
            exRes,
            'Không đọc được file Word'
          );
          extractedText = exData.text || '';
        }

        const masked = maskSensitiveInfo(extractedText);
        const res = await fetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: masked.maskedText,
            contractType,
            docTitle: selectedFile.name.replace(/\.(docx|pdf|txt)$/i, '').toUpperCase(),
            maskedMap: masked.maskMap,
            playbookRules: playbookRules && playbookRules.length > 0 ? playbookRules : undefined,
          }),
        });
        const data = await readJsonResponse<{ contract: ContractDocument; notice?: string }>(
          res,
          'Lỗi phân tích file'
        );
        onAnalyzed(data.contract, data.notice);
        setSelectedFile(null);
        onDone?.();
        return;
      }

      const fd = new FormData();
      fd.append('file', selectedFile);
      fd.append('contractType', contractType);
      if (playbookRules && playbookRules.length > 0) {
        fd.append('playbookRules', JSON.stringify(playbookRules));
      }
      const res = await fetch('/api/analyze', { method: 'POST', body: fd });
      const data = await readJsonResponse<{ contract: ContractDocument; notice?: string }>(
        res,
        'Lỗi phân tích file'
      );
      onAnalyzed(data.contract, data.notice);
      setSelectedFile(null);
      onDone?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi xử lý file');
    } finally {
      setLoading(false);
    }
  };

  const handleRunPasteAnalyze = async () => {
    if (rawText.trim().length < 15) {
      setError('Vui lòng dán ít nhất 1 điều khoản hợp đồng (trên 15 ký tự).');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const payloadText = privacyMask ? maskPreview.maskedText : rawText;
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: payloadText,
          contractType,
          maskedMap: privacyMask ? maskPreview.maskMap : undefined,
          playbookRules: playbookRules && playbookRules.length > 0 ? playbookRules : undefined,
        }),
      });
      const data = await readJsonResponse<{ contract: ContractDocument; notice?: string }>(
        res,
        'Không phân tích được văn bản'
      );
      onAnalyzed(data.contract, data.notice);
      setRawText('');
      onDone?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi kết nối máy chủ');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Chọn loại hợp đồng + Toggle Ẩn danh 1-Click */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="bg-[#FAF9F6] border border-stone-200 rounded-xl p-3">
          <label
            htmlFor="uploader-contract-type"
            className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5"
          >
            Loại hợp đồng
          </label>
          <select
            id="uploader-contract-type"
            value={contractType}
            onChange={(e) => setContractType(e.target.value as ContractTypeSelection)}
            className="w-full bg-white border border-stone-300 rounded-lg px-2.5 py-2 text-base sm:text-xs font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none"
          >
            <option value="auto">✨ Tự động nhận diện loại hợp đồng (14 nhóm)</option>
            {CONTRACT_TYPE_GROUPS.map((group) => (
              <optgroup key={group.groupLabel} label={group.groupLabel}>
                {group.types.map((typeKey) => (
                  <option key={typeKey} value={typeKey}>
                    {CONTRACT_LAW_PACKS[typeKey].label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
              <EyeOff className="w-3.5 h-3.5 text-emerald-700" />
              Che thông tin nhạy cảm
            </span>
            <Switch checked={privacyMask} onChange={setPrivacyMask} />
          </div>
          <p className="text-[11px] text-emerald-800/80 mt-1.5 leading-snug">
            Tự ẩn CCCD, SĐT, STK, Địa chỉ trước khi gửi AI và tự khôi phục khi xuất file Word.
          </p>
        </div>
      </div>

      {/* 3 Tab nạp hợp đồng */}
      <div className="grid grid-cols-3 gap-1.5 bg-stone-100 p-1 rounded-xl border border-stone-200">
        <button
          type="button"
          onClick={() => {
            setTab('file');
            setError(null);
          }}
          className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-lg text-xs font-bold transition cursor-pointer ${
            tab === 'file'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <FileUp className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
          <span className="truncate">.DOCX / .PDF</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('camera');
            setError(null);
          }}
          className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-lg text-xs font-bold transition cursor-pointer ${
            tab === 'camera'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Camera className="w-3.5 h-3.5 shrink-0 text-sky-600" />
          <span className="truncate">Chụp Ảnh</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('paste');
            setError(null);
          }}
          className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-lg text-xs font-bold transition cursor-pointer ${
            tab === 'paste'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <FileText className="w-3.5 h-3.5 shrink-0 text-slate-700" />
          <span className="truncate">Dán Văn Bản</span>
        </button>
      </div>

      {/* TAB A: FILE UPLOAD */}
      {tab === 'file' && (
        <div className="space-y-3">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const dropped = e.dataTransfer.files?.[0];
              if (dropped) setSelectedFile(dropped);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`rounded-2xl border-2 border-dashed p-6 text-center space-y-2 transition cursor-pointer ${
              isDragging
                ? 'border-emerald-500 bg-emerald-50'
                : 'border-stone-300 hover:border-emerald-400 bg-[#FAF9F6]'
            }`}
          >
            <FileUp className="w-8 h-8 text-emerald-600 mx-auto" />
            <p className="text-sm font-bold text-slate-900">
              {selectedFile
                ? `Đã chọn: ${selectedFile.name} (${Math.round(selectedFile.size / 1024)} KB)`
                : 'Nhấn chọn hoặc kéo thả file .DOCX, .PDF hoặc .TXT'}
            </p>
            <p className="text-xs text-slate-500">
              Tự giữ cấu trúc Điều 1, Điều 2... và lọc bỏ tiêu đề hành chính lặp lại.
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".docx,.pdf,.txt,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/pdf,text/plain"
              onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
              className="hidden"
            />
          </div>

          <button
            type="button"
            disabled={loading || !selectedFile}
            onClick={handleRunFileAnalyze}
            className="w-full py-3 rounded-xl text-sm font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50 shadow-sm"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Đang trích xuất &amp; soi bẫy hợp đồng...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Phân tích file ngay</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* TAB B: MULTI-IMAGE CAMERA OCR */}
      {tab === 'camera' && (
        <div className="space-y-3">
          <div className="rounded-2xl border-2 border-dashed border-sky-300 bg-sky-50/40 p-5 text-center space-y-2.5">
            <Camera className="w-8 h-8 text-sky-600 mx-auto" />
            <div>
              <p className="text-sm font-bold text-slate-900">
                Chụp hoặc chọn 1–10 trang hợp đồng giấy
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                Tự nén nhẹ trên điện thoại rồi ghép mạch lạc Điều 1, Điều 2... bằng Gemini Vision.
              </p>
            </div>
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              capture="environment"
              onChange={(e) => handlePhotosPicked(e.target.files)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-white hover:bg-sky-50 text-sky-700 border border-sky-300 shadow-sm cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Mở Camera / Thư viện ảnh ({photos.length}/10)</span>
            </button>
          </div>

          {photos.length > 0 && (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {photos.map((photo, idx) => (
                <div
                  key={photo.id}
                  className="relative rounded-xl overflow-hidden border border-stone-300 bg-stone-100 aspect-[3/4]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photo.previewUrl}
                    alt={`Trang ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-slate-900/80 text-[10px] font-bold text-white">
                    Trang {idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPhotos((prev) => prev.filter((p) => p.id !== photo.id))}
                    aria-label={`Xóa trang ${idx + 1}`}
                    className="absolute top-1 right-1 p-1.5 rounded-lg bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            disabled={loading || photos.length === 0}
            onClick={handleRunPhotoOcr}
            className="w-full py-3 rounded-xl text-sm font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Đang OCR &amp; dò bẫy {photos.length} trang ảnh...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Quét OCR &amp; Soi Bẫy Ngay ({photos.length} trang)</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* TAB C: QUICK PASTE */}
      {tab === 'paste' && (
        <div className="space-y-3">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1.5">
              <label htmlFor="paste-contract-box" className="text-xs font-bold text-slate-700">
                Dán nội dung điều khoản hợp đồng
              </label>
              {rawText.trim().length === 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setRawText(SAMPLE_COMMERCIAL_LEASE_SNIPPET);
                    setError(null);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 transition cursor-pointer"
                >
                  <Sparkles className="w-3 h-3 text-amber-600" />
                  <span>Điền thử đoạn mẫu có bẫy (Thuê mặt bằng)</span>
                </button>
              ) : (
                privacyMask &&
                maskPreview.maskedCount > 0 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Sẽ ẩn {maskPreview.maskedCount} thông tin cá nhân
                  </span>
                )
              )}
            </div>
            <ExpandableTextarea
              id="paste-contract-box"
              collapsedRows={6}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Dán nội dung hợp đồng cần kiểm tra vào đây (VD: Điều 1, Điều 2 về tiền cọc, tăng giá, phạt vi phạm, nghiệm thu...)"
              className="w-full rounded-xl bg-[#FAF9F6] border border-stone-300 focus:border-emerald-600 focus:bg-white focus:outline-none p-3 text-base sm:text-xs text-slate-800 leading-relaxed"
            />
          </div>

          <button
            type="button"
            disabled={loading || rawText.trim().length < 15}
            onClick={handleRunPasteAnalyze}
            className="w-full py-3 rounded-xl text-sm font-extrabold bg-slate-900 hover:bg-slate-800 text-white flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50 shadow-sm"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Đang quét radar pháp lý VN...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-emerald-400" />
                <span>Quét &amp; Soi Bẫy Hợp Đồng Ngay</span>
              </>
            )}
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
          {error}
        </div>
      )}
    </div>
  );
}

interface ContractUploaderProps {
  open: boolean;
  onClose: () => void;
  defaultContractType?: ContractTypeSelection;
  playbookRules?: string[];
  onAnalyzed: (contract: ContractDocument, notice?: string) => void;
}

export function ContractUploader({
  open,
  onClose,
  defaultContractType,
  playbookRules,
  onAnalyzed,
}: ContractUploaderProps) {
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Nạp Hợp Đồng Mới"
      icon={<Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />}
    >
      <ContractUploadForm
        defaultContractType={defaultContractType}
        playbookRules={playbookRules}
        onAnalyzed={onAnalyzed}
        onDone={onClose}
      />
    </Drawer>
  );
}
