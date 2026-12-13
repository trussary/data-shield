"use client";

import React, { useEffect, useId, useState } from "react";
import { Building2, Globe, RotateCcw, X } from "lucide-react";
import { SCENARIOS } from "@/features/dsar/lib/scenarios";
import { useDsarStore } from "@/features/dsar/lib/dsar-store";
import { NativeDialog } from "./NativeDialog";

interface BrandCustomizerDialogProps {
  open: boolean;
  onClose: () => void;
}

function slugifyDomain(name: string): string {
  const normalized = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 24);
  return normalized ? `privacy.${normalized}.vn` : "privacy.tencongty.vn";
}

export function BrandCustomizerDialog({
  open,
  onClose,
}: BrandCustomizerDialogProps) {
  const titleId = useId();
  const brandInputId = useId();
  const domainInputId = useId();
  const { scenarioId, brand, updateBrand } = useDsarStore();

  const [brandName, setBrandName] = useState(brand.brandName);
  const [subdomain, setSubdomain] = useState(brand.subdomain);
  const [domainManuallyEdited, setDomainManuallyEdited] = useState(false);

  useEffect(() => {
    if (open) {
      setBrandName(brand.brandName);
      setSubdomain(brand.subdomain);
      setDomainManuallyEdited(false);
    }
  }, [open, brand]);

  const handleNameChange = (value: string) => {
    setBrandName(value);
    if (!domainManuallyEdited) {
      setSubdomain(slugifyDomain(value));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateBrand({ brandName, subdomain });
    onClose();
  };

  const handleReset = () => {
    const def = SCENARIOS[scenarioId].defaultBrand;
    setBrandName(def.brandName);
    setSubdomain(def.subdomain);
    setDomainManuallyEdited(false);
    updateBrand(def);
  };

  return (
    <NativeDialog open={open} onClose={onClose} labelledBy={titleId}>
      <div className="w-full sm:w-[460px] rounded-t-2xl sm:rounded-xl bg-white border border-[#E5E7EB] shadow-xl overflow-hidden pb-safe sm:pb-0">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E5E7EB]">
          <div>
            <h1 id={titleId} className="text-[15px] font-semibold text-[#0F172A]">
              Tùy chỉnh thương hiệu khách hàng (5 giây)
            </h1>
            <p className="text-xs text-[#64748B] mt-0.5">
              Cập nhật tức thì Cổng khách hàng, Biên nhận &amp; Biên bản xóa dữ liệu.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại tùy chỉnh thương hiệu"
            className="p-2 -mr-1 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F7F8F9] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor={brandInputId}
              className="flex items-center gap-1.5 text-xs font-medium text-[#334155]"
            >
              <Building2 className="w-3.5 h-3.5 text-[#64748B]" />
              Tên doanh nghiệp / thương hiệu khách hàng
            </label>
            <input
              id={brandInputId}
              name="brandName"
              type="text"
              required
              autoFocus
              value={brandName}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="VD: Thẩm Mỹ Viện Thu Cúc, Nha Khoa Paris..."
              className="w-full min-h-[48px] px-3.5 rounded-lg border border-[#D1D5DB] bg-white text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0F172A] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={domainInputId}
              className="flex items-center gap-1.5 text-xs font-medium text-[#334155]"
            >
              <Globe className="w-3.5 h-3.5 text-[#64748B]" />
              Tên miền Cổng Quyền Dữ Liệu (White-label)
            </label>
            <input
              id={domainInputId}
              name="subdomain"
              type="text"
              required
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              value={subdomain}
              onChange={(e) => {
                setSubdomain(e.target.value);
                setDomainManuallyEdited(true);
              }}
              placeholder="privacy.tencongty.vn"
              className="w-full min-h-[48px] px-3.5 rounded-lg border border-[#D1D5DB] bg-white font-mono text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0F172A] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#F1F5F9]">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-lg text-xs font-medium text-[#475569] hover:text-[#0F172A] hover:bg-[#F7F8F9] transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Mặc định ngành
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 min-h-[44px] rounded-lg border border-[#E5E7EB] text-sm font-medium text-[#334155] hover:bg-[#F7F8F9] transition-colors"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 min-h-[44px] rounded-lg bg-[#0F172A] text-white text-sm font-medium hover:bg-[#1E293B] transition-colors"
              >
                Áp dụng ngay
              </button>
            </div>
          </div>
        </form>
      </div>
    </NativeDialog>
  );
}
