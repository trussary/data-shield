"use client";

import React, { useEffect, useState } from "react";
import { Building2, Search } from "lucide-react";
import type { ProspectBranding } from "@/features/webscan/types/scanner";
import { ModalDialog } from "@/features/webscan/components/ui/ModalDialog";
import { Button } from "@/features/webscan/components/ui/Button";

interface PitchModeModalProps {
  open: boolean;
  onClose: () => void;
  prospect: ProspectBranding;
  currentDomain: string;
  onSave: (nextProspect: ProspectBranding, targetUrlToScan?: string) => void;
}

export function PitchModeModal({
  open,
  onClose,
  prospect,
  currentDomain,
  onSave,
}: PitchModeModalProps) {
  const [companyName, setCompanyName] = useState(prospect.companyName);
  const [ceoName, setCeoName] = useState(prospect.ceoName);
  const [ceoTitle, setCeoTitle] = useState(prospect.ceoTitle || "Anh");
  const [senderName, setSenderName] = useState(prospect.senderName);
  const [senderRole, setSenderRole] = useState(prospect.senderRole);
  const [targetUrl, setTargetUrl] = useState(currentDomain);

  useEffect(() => {
    if (open) {
      setCompanyName(prospect.companyName);
      setCeoName(prospect.ceoName);
      setCeoTitle(prospect.ceoTitle || "Anh");
      setSenderName(prospect.senderName);
      setSenderRole(prospect.senderRole);
      setTargetUrl(currentDomain);
    }
  }, [open, prospect, currentDomain]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedUrl = targetUrl.trim();
    const shouldScan =
      trimmedUrl.length > 0 &&
      trimmedUrl.replace(/^https?:\/\//i, "").replace(/^www\./i, "").split("/")[0].toLowerCase() !==
        currentDomain.toLowerCase();

    onSave(
      {
        companyName: companyName.trim(),
        ceoName: ceoName.trim(),
        ceoTitle: ceoTitle.trim() || "Anh/Chị",
        senderName: senderName.trim() || "Đội ngũ Tư vấn WebScan 330",
        senderRole: senderRole.trim(),
        active: Boolean(companyName.trim() || ceoName.trim()),
      },
      shouldScan ? trimmedUrl : undefined
    );
    onClose();
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Chế độ Pitching 5 Giây — Quét Nhanh Tên Khách"
      subtitle="Gắn thương hiệu Công ty & CEO khách hàng vào Báo cáo PDF, Chính sách NĐ 356 và Thẻ Pitch."
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label htmlFor="pitch-url" className="block text-xs font-medium text-obsidian">
            Tên miền khách hàng (tùy chọn quét live ngay)
          </label>
          <div className="relative mt-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-obsidian-subtle"
              aria-hidden="true"
            />
            <input
              id="pitch-url"
              type="text"
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
              placeholder="vd: nhakhoakim.com hoặc levents-demo.vn"
              className="w-full rounded-md border border-hairline bg-canvas py-2 pl-8 pr-3 font-mono text-xs text-obsidian focus:border-obsidian focus:bg-surface focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="pitch-company" className="block text-xs font-medium text-obsidian">
            Tên Công ty / Thương hiệu khách hàng
          </label>
          <div className="relative mt-1">
            <Building2
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-obsidian-subtle"
              aria-hidden="true"
            />
            <input
              id="pitch-company"
              type="text"
              autoFocus
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Công ty CP Thương mại ABC"
              className="w-full rounded-md border border-hairline bg-canvas py-2 pl-8 pr-3 text-xs text-obsidian focus:border-obsidian focus:bg-surface focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-[110px_1fr] gap-2.5">
          <div>
            <label htmlFor="pitch-title" className="block text-xs font-medium text-obsidian">
              Danh xưng
            </label>
            <select
              id="pitch-title"
              value={ceoTitle}
              onChange={(e) => setCeoTitle(e.target.value)}
              className="mt-1 w-full rounded-md border border-hairline bg-canvas px-2.5 py-2 text-xs text-obsidian focus:border-obsidian focus:bg-surface focus:outline-none"
            >
              <option value="Anh">Anh</option>
              <option value="Chị">Chị</option>
              <option value="Ông">Ông</option>
              <option value="Bà">Bà</option>
              <option value="BS.">BS.</option>
            </select>
          </div>
          <div>
            <label htmlFor="pitch-ceo" className="block text-xs font-medium text-obsidian">
              Tên CEO / Người ra quyết định
            </label>
            <input
              id="pitch-ceo"
              type="text"
              value={ceoName}
              onChange={(e) => setCeoName(e.target.value)}
              placeholder="Nguyễn Văn Minh"
              className="mt-1 w-full rounded-md border border-hairline bg-canvas px-3 py-2 text-xs text-obsidian focus:border-obsidian focus:bg-surface focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 border-t border-hairline pt-3">
          <div>
            <label htmlFor="pitch-sender" className="block text-xs font-medium text-obsidian">
              Tên người gửi (Sales / Founder)
            </label>
            <input
              id="pitch-sender"
              type="text"
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              placeholder="Trần Hoàng"
              className="mt-1 w-full rounded-md border border-hairline bg-canvas px-3 py-2 text-xs text-obsidian focus:border-obsidian focus:bg-surface focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="pitch-sender-role" className="block text-xs font-medium text-obsidian">
              Chức danh người gửi
            </label>
            <input
              id="pitch-sender-role"
              type="text"
              value={senderRole}
              onChange={(e) => setSenderRole(e.target.value)}
              placeholder="Chuyên viên Tuân thủ BVDLCN"
              className="mt-1 w-full rounded-md border border-hairline bg-canvas px-3 py-2 text-xs text-obsidian focus:border-obsidian focus:bg-surface focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" variant="primary" size="sm">
            Áp dụng &amp; Cập nhật Báo cáo
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}
