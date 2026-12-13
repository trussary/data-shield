"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Upload,
  Download,
  Undo2,
  Trash2,
  EyeOff,
  Square,
  Image as ImageIcon,
  ShieldCheck,
  Wand2,
} from "lucide-react";

interface RedactBox {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  mode: "solid" | "blur";
}

function drawSampleVietnameseDocument(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const W = 820;
  const H = 480;
  canvas.width = W;
  canvas.height = H;

  // Crisp light card background
  ctx.fillStyle = "#F8FAFC";
  ctx.fillRect(0, 0, W, H);

  // Outer document card
  ctx.fillStyle = "#FFFFFF";
  ctx.strokeStyle = "#CBD5E1";
  ctx.lineWidth = 2;
  ctx.fillRect(28, 24, W - 56, H - 48);
  ctx.strokeRect(28, 24, W - 56, H - 48);

  // Top header strip (VN HR Salary & CCCD verification sheet)
  ctx.fillStyle = "#0F172A";
  ctx.fillRect(28, 24, W - 56, 54);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 16px sans-serif";
  ctx.fillText("PHIẾU XÁC NHẬN NHÂN SỰ & CHI TRẢ LƯƠNG (MẪU DEMO)", 50, 56);

  // Left: Simulated CCCD Card box
  ctx.fillStyle = "#EFF6FF";
  ctx.strokeStyle = "#93C5FD";
  ctx.lineWidth = 1.5;
  ctx.fillRect(50, 102, 340, 212);
  ctx.strokeRect(50, 102, 340, 212);

  ctx.fillStyle = "#1E3A8A";
  ctx.font = "bold 12px sans-serif";
  ctx.fillText("CĂN CƯỚC CÔNG DÂN (MẪU GIẢ LẬP)", 68, 126);

  // Avatar placeholder
  ctx.fillStyle = "#CBD5E1";
  ctx.fillRect(68, 144, 72, 92);
  ctx.fillStyle = "#475569";
  ctx.font = "11px sans-serif";
  ctx.fillText("Ảnh 3x4", 84, 194);

  // CCCD sensitive text fields
  ctx.fillStyle = "#64748B";
  ctx.font = "11px sans-serif";
  ctx.fillText("Số định danh / No.:", 154, 158);
  ctx.fillStyle = "#BE123C";
  ctx.font = "bold 16px monospace";
  ctx.fillText("001092018472", 154, 178);

  ctx.fillStyle = "#64748B";
  ctx.font = "11px sans-serif";
  ctx.fillText("Họ và tên / Full name:", 154, 204);
  ctx.fillStyle = "#0F172A";
  ctx.font = "bold 14px sans-serif";
  ctx.fillText("NGUYỄN VĂN HƯNG", 154, 223);

  ctx.fillStyle = "#64748B";
  ctx.font = "11px sans-serif";
  ctx.fillText("Nơi thường trú:", 68, 262);
  ctx.fillStyle = "#0F172A";
  ctx.font = "12px sans-serif";
  ctx.fillText("Số 42 Ngõ 165 Cầu Giấy, Q. Cầu Giấy, Hà Nội", 68, 282);

  // Right: Payroll & Bank Info
  ctx.fillStyle = "#F8FAFC";
  ctx.strokeStyle = "#E2E8F0";
  ctx.fillRect(412, 102, 358, 212);
  ctx.strokeRect(412, 102, 358, 212);

  ctx.fillStyle = "#0F172A";
  ctx.font = "bold 13px sans-serif";
  ctx.fillText("THÔNG TIN CHUYỂN KHOẢN LƯƠNG T12", 430, 128);

  const rows: Array<[string, string, string]> = [
    ["Số điện thoại:", "0912.847.392", "#0F172A"],
    ["Ngân hàng:", "Techcombank — CN Hà Nội", "#0F172A"],
    ["Số tài khoản:", "1903 6842 1950 18", "#BE123C"],
    ["Lương Gross:", "48.500.000 VNĐ/tháng", "#BE123C"],
    ["Thưởng KPI:", "120.000.000 VNĐ/năm", "#0F172A"],
    ["Mã số thuế:", "8049210482", "#0F172A"],
  ];

  rows.forEach(([label, val, color], idx) => {
    const y = 158 + idx * 25;
    ctx.fillStyle = "#64748B";
    ctx.font = "12px sans-serif";
    ctx.fillText(label, 430, y);
    ctx.fillStyle = color;
    ctx.font = "bold 12px monospace";
    ctx.fillText(val, 540, y);
  });

  // Footer note
  ctx.fillStyle = "#F1F5F9";
  ctx.fillRect(50, 336, 720, 92);
  ctx.fillStyle = "#334155";
  ctx.font = "12px sans-serif";
  ctx.fillText("Ghi chú gửi AI Vision: Kéo chuột khoanh lên số CCCD, Họ tên, STK, Lương hoặc bấm", 68, 366);
  ctx.fillStyle = "#047857";
  ctx.font = "bold 12px sans-serif";
  ctx.fillText("\"Che nhanh vùng nhạy cảm\" để che sạch 100% tại trình duyệt trước khi tải ảnh sạch.", 68, 390);
}

const SAMPLE_AUTO_BOXES: RedactBox[] = [
  { id: "auto-cccd", x: 148, y: 158, w: 165, h: 28, mode: "solid" },
  { id: "auto-name", x: 148, y: 205, w: 185, h: 26, mode: "solid" },
  { id: "auto-addr", x: 64, y: 265, w: 310, h: 26, mode: "blur" },
  { id: "auto-phone", x: 534, y: 142, w: 135, h: 22, mode: "solid" },
  { id: "auto-bank", x: 534, y: 192, w: 190, h: 24, mode: "solid" },
  { id: "auto-salary", x: 534, y: 217, w: 195, h: 24, mode: "blur" },
  { id: "auto-mst", x: 534, y: 267, w: 120, h: 22, mode: "solid" },
];

export default function LocalImageRedactor() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sourceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [imageName, setImageName] = useState<string>("Mau_CCCD_BangLuong.png");
  const [isSample, setIsSample] = useState<boolean>(true);
  const [toolMode, setToolMode] = useState<"solid" | "blur">("solid");
  const [boxes, setBoxes] = useState<RedactBox[]>([]);
  const [draftBox, setDraftBox] = useState<RedactBox | null>(null);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);

  const renderComposite = useCallback(
    (activeBoxes: RedactBox[], previewDraft: RedactBox | null) => {
      const target = canvasRef.current;
      const source = sourceCanvasRef.current;
      if (!target || !source) return;

      target.width = source.width;
      target.height = source.height;
      const ctx = target.getContext("2d");
      if (!ctx) return;

      ctx.clearRect(0, 0, target.width, target.height);
      ctx.drawImage(source, 0, 0);

      const all = previewDraft ? [...activeBoxes, previewDraft] : activeBoxes;

      for (const b of all) {
        const rx = Math.round(Math.min(b.x, b.x + b.w));
        const ry = Math.round(Math.min(b.y, b.y + b.h));
        const rw = Math.round(Math.abs(b.w));
        const rh = Math.round(Math.abs(b.h));
        if (rw < 4 || rh < 4) continue;

        if (b.mode === "solid") {
          ctx.fillStyle = "#0F172A";
          ctx.fillRect(rx, ry, rw, rh);
          if (rw >= 62 && rh >= 18) {
            ctx.fillStyle = "#34D399";
            ctx.font = "bold 10px monospace";
            ctx.fillText("PII REDACTED", rx + 6, ry + Math.min(rh - 5, 14));
          }
        } else {
          // Pixelate / mosaic blur using offscreen downscale
          const block = 10;
          const sw = Math.max(1, Math.floor(rw / block));
          const sh = Math.max(1, Math.floor(rh / block));
          const temp = document.createElement("canvas");
          temp.width = sw;
          temp.height = sh;
          const tctx = temp.getContext("2d");
          if (tctx) {
            tctx.imageSmoothingEnabled = false;
            tctx.drawImage(source, rx, ry, rw, rh, 0, 0, sw, sh);
            ctx.save();
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(temp, 0, 0, sw, sh, rx, ry, rw, rh);
            ctx.strokeStyle = "rgba(15, 23, 42, 0.35)";
            ctx.lineWidth = 1;
            ctx.strokeRect(rx, ry, rw, rh);
            ctx.restore();
          }
        }
      }
    },
    []
  );

  // Initialize built-in Vietnamese sample image on mount
  const loadSampleImage = useCallback(() => {
    if (!sourceCanvasRef.current) {
      sourceCanvasRef.current = document.createElement("canvas");
    }
    drawSampleVietnameseDocument(sourceCanvasRef.current);
    setImageName("Mau_CCCD_BangLuong.png");
    setIsSample(true);
    setBoxes([]);
    setDraftBox(null);
    renderComposite([], null);
  }, [renderComposite]);

  useEffect(() => {
    loadSampleImage();
  }, [loadSampleImage]);

  useEffect(() => {
    renderComposite(boxes, draftBox);
  }, [boxes, draftBox, renderComposite]);

  const handleUploadImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      if (!sourceCanvasRef.current) {
        sourceCanvasRef.current = document.createElement("canvas");
      }
      const maxDim = 1280;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      sourceCanvasRef.current.width = Math.round(img.width * scale);
      sourceCanvasRef.current.height = Math.round(img.height * scale);
      const sctx = sourceCanvasRef.current.getContext("2d");
      if (sctx) {
        sctx.drawImage(
          img,
          0,
          0,
          sourceCanvasRef.current.width,
          sourceCanvasRef.current.height
        );
      }
      URL.revokeObjectURL(url);
      setImageName(file.name);
      setIsSample(false);
      setBoxes([]);
      setDraftBox(null);
      renderComposite([], null);
    };
    img.src = url;
    e.target.value = "";
  };

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getCanvasPoint(e);
    dragStartRef.current = pt;
    setDraftBox({ id: "draft", x: pt.x, y: pt.y, w: 0, h: 0, mode: toolMode });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragStartRef.current) return;
    const pt = getCanvasPoint(e);
    setDraftBox({
      id: "draft",
      x: dragStartRef.current.x,
      y: dragStartRef.current.y,
      w: pt.x - dragStartRef.current.x,
      h: pt.y - dragStartRef.current.y,
      mode: toolMode,
    });
  };

  const handlePointerUp = () => {
    if (!dragStartRef.current || !draftBox) return;
    if (Math.abs(draftBox.w) >= 8 && Math.abs(draftBox.h) >= 8) {
      setBoxes((prev) => [...prev, { ...draftBox, id: `box-${Date.now()}` }]);
    }
    dragStartRef.current = null;
    setDraftBox(null);
  };

  const handleDownloadRedacted = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `sanitized_${imageName.replace(/\.[^.]+$/, "")}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleUploadImage}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Tải ảnh lên</span>
          </button>

          <button
            type="button"
            onClick={loadSampleImage}
            className="flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer"
          >
            <ImageIcon className="h-3.5 w-3.5" />
            <span>Ảnh mẫu CCCD</span>
          </button>

          {isSample && (
            <button
              type="button"
              onClick={() => setBoxes(SAMPLE_AUTO_BOXES)}
              className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
            >
              <Wand2 className="h-3.5 w-3.5" />
              <span>Che nhanh vùng nhạy cảm</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center rounded-lg border border-[#E2E8F0] bg-white p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setToolMode("solid")}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                toolMode === "solid"
                  ? "bg-[#0F172A] text-white"
                  : "text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              <Square className="h-3 w-3 fill-current" />
              <span>Tô đen</span>
            </button>
            <button
              type="button"
              onClick={() => setToolMode("blur")}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                toolMode === "blur"
                  ? "bg-[#0F172A] text-white"
                  : "text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              <EyeOff className="h-3 w-3" />
              <span>Làm mờ</span>
            </button>
          </div>

          <button
            type="button"
            disabled={boxes.length === 0}
            onClick={() => setBoxes((prev) => prev.slice(0, -1))}
            className="flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs text-[#475569] hover:text-[#0F172A] disabled:opacity-40 cursor-pointer"
          >
            <Undo2 className="h-3.5 w-3.5" />
            <span>Hoàn tác</span>
          </button>

          <button
            type="button"
            disabled={boxes.length === 0}
            onClick={() => setBoxes([])}
            className="flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs text-rose-600 hover:bg-rose-50 disabled:opacity-40 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Xóa hết</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadRedacted}
            className="flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E293B] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Tải ảnh sạch (.png)</span>
          </button>
        </div>
      </div>

      {/* Interactive Canvas Workspace */}
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-mono text-[11px] text-[#64748B]">
            {imageName} · Kéo chuột lên ảnh để che vùng PII (0B upload)
          </span>
          <span className="flex items-center gap-1 font-mono text-[11px] font-semibold text-emerald-700 tabular-nums">
            <ShieldCheck className="h-3.5 w-3.5" />
            Đã che {boxes.length} vùng
          </span>
        </div>

        <div className="flex justify-center overflow-auto rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-2">
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className="max-h-[460px] w-auto max-w-full cursor-crosshair rounded shadow-xs touch-none"
          />
        </div>
      </div>
    </div>
  );
}
