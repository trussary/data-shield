"use client";

import React, { useMemo, useState } from "react";
import {
  ComplianceEvaluation,
  DataClassification,
  DossierState,
  DpoQualificationMode,
  VendorCategory,
  VendorLegalRecord,
} from "@/lib/types";
import {
  DATA_CATEGORIES,
  DEFAULT_SECURITY_MEASURES,
  VENDOR_CATEGORY_LABELS,
  VENDOR_CATEGORY_ORDER,
} from "@/lib/vendor-legal-db";
import { getAllVendors } from "@/lib/compliance-engine";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { TechStackScannerModal } from "@/components/TechStackScannerModal";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Bot,
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  Cloud,
  CreditCard,
  Database,
  HardDrive,
  Info,
  Layers,
  Lock,
  Mail,
  Plus,
  Radar,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Truck,
  UserCheck,
  Users,
  X,
} from "lucide-react";

export type QuestionnaireStep = "company" | "data" | "vendors" | "dpo";

interface QuestionnairePaneProps {
  state: DossierState;
  evaluation: ComplianceEvaluation;
  activeStep: QuestionnaireStep;
  onStepChange: (step: QuestionnaireStep) => void;
  onChange: (updater: (prev: DossierState) => DossierState) => void;
  onJumpToMarketplace: () => void;
  onOpenWebScan?: () => void;
  onNotify?: (msg: string) => void;
}

const STEP_LIST: { id: QuestionnaireStep; num: number; label: string }[] = [
  { id: "company", num: 1, label: "Doanh nghiệp" },
  { id: "data", num: 2, label: "Dữ liệu" },
  { id: "vendors", num: 3, label: "Tech Stack" },
  { id: "dpo", num: 4, label: "DPO & Bảo mật" },
];

const CATEGORY_ICONS: Record<VendorCategory, React.ComponentType<{ className?: string }>> = {
  cloud: Cloud,
  database: HardDrive,
  ai: Bot,
  analytics: BarChart3,
  payment: CreditCard,
  messaging: Mail,
  crm: Users,
  logistics: Truck,
};

const QUICK_VN_VENDORS: {
  name: string;
  category: VendorCategory;
  legalEntity: string;
  isCrossBorder: boolean;
  country: string;
  countryCode: string;
  region: string;
}[] = [
  {
    name: "MISA AMIS",
    category: "crm",
    legalEntity: "Công ty Cổ phần MISA",
    isCrossBorder: false,
    country: "Việt Nam",
    countryCode: "VN",
    region: "Việt Nam (MISA Cloud)",
  },
  {
    name: "KiotViet",
    category: "crm",
    legalEntity: "Công ty Cổ phần Công nghệ KiotViet",
    isCrossBorder: false,
    country: "Việt Nam",
    countryCode: "VN",
    region: "Việt Nam",
  },
  {
    name: "Base.vn",
    category: "crm",
    legalEntity: "Công ty Cổ phần Base Enterprise (FPT)",
    isCrossBorder: false,
    country: "Việt Nam",
    countryCode: "VN",
    region: "Việt Nam (FPT Cloud)",
  },
  {
    name: "Haravan",
    category: "crm",
    legalEntity: "Công ty Cổ phần Công nghệ Haravan",
    isCrossBorder: false,
    country: "Việt Nam",
    countryCode: "VN",
    region: "Việt Nam",
  },
  {
    name: "Lark Suite",
    category: "messaging",
    legalEntity: "Lark Technologies Pte. Ltd.",
    isCrossBorder: true,
    country: "Singapore",
    countryCode: "SG",
    region: "Singapore / Japan (AWS)",
  },
];

export function QuestionnairePane({
  state,
  evaluation,
  activeStep,
  onStepChange,
  onChange,
  onJumpToMarketplace,
  onOpenWebScan,
  onNotify,
}: QuestionnairePaneProps) {
  // Step 1: Collapsible Scope & Purpose
  const [showScopeDetails, setShowScopeDetails] = useState(false);

  // Step 2: Personal Data filters
  const [dataFilter, setDataFilter] = useState<"all" | DataClassification>("all");
  const [dataSearch, setDataSearch] = useState("");

  // Step 3: Tech Stack filters & Custom Vendor modal
  const [vendorSearch, setVendorSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<VendorCategory | "all">("all");
  const [vendorScope, setVendorScope] = useState<"all" | "cross_border" | "domestic">("all");
  const [inspectedVendorId, setInspectedVendorId] = useState<string | null>(null);
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [scannerModalOpen, setScannerModalOpen] = useState(false);

  // Custom vendor form state
  const [cvName, setCvName] = useState("");
  const [cvCategory, setCvCategory] = useState<VendorCategory>("cloud");
  const [cvLegalEntity, setCvLegalEntity] = useState("");
  const [cvIsCrossBorder, setCvIsCrossBorder] = useState(false);
  const [cvCountry, setCvCountry] = useState("Singapore");
  const [cvCountryCode, setCvCountryCode] = useState("SG");
  const [cvRegion, setCvRegion] = useState("Singapore");

  // Step 4: Security measures editor
  const [showSecurityMeasures, setShowSecurityMeasures] = useState(true);
  const [newMeasureText, setNewMeasureText] = useState("");

  const allVendors = useMemo(() => getAllVendors(state), [state]);

  // Selected count per vendor category
  const selectedCountByCategory = useMemo(() => {
    const counts: Record<VendorCategory, number> = {
      cloud: 0,
      database: 0,
      ai: 0,
      analytics: 0,
      payment: 0,
      messaging: 0,
      crm: 0,
      logistics: 0,
    };
    for (const v of allVendors) {
      if (state.selectedVendorIds.includes(v.id)) {
        counts[v.category] += 1;
      }
    }
    return counts;
  }, [allVendors, state.selectedVendorIds]);

  const totalCountByCategory = useMemo(() => {
    const counts: Record<VendorCategory, number> = {
      cloud: 0,
      database: 0,
      ai: 0,
      analytics: 0,
      payment: 0,
      messaging: 0,
      crm: 0,
      logistics: 0,
    };
    for (const v of allVendors) {
      counts[v.category] += 1;
    }
    return counts;
  }, [allVendors]);

  const filteredDataCategories = useMemo(() => {
    const q = dataSearch.trim().toLowerCase();
    return DATA_CATEGORIES.filter((item) => {
      const classMatch = dataFilter === "all" || item.classification === dataFilter;
      const queryMatch =
        !q ||
        item.shortLabel.toLowerCase().includes(q) ||
        item.examples.toLowerCase().includes(q) ||
        item.label.toLowerCase().includes(q);
      return classMatch && queryMatch;
    });
  }, [dataFilter, dataSearch]);

  const filteredVendors = useMemo(() => {
    const q = vendorSearch.trim().toLowerCase();
    return allVendors.filter((v) => {
      const catMatch = activeCategory === "all" || v.category === activeCategory;
      const scopeMatch =
        vendorScope === "all" ||
        (vendorScope === "cross_border" && v.isCrossBorder) ||
        (vendorScope === "domestic" && !v.isCrossBorder);
      const queryMatch =
        !q ||
        v.name.toLowerCase().includes(q) ||
        v.shortName.toLowerCase().includes(q) ||
        v.legalEntity.toLowerCase().includes(q) ||
        v.country.toLowerCase().includes(q) ||
        VENDOR_CATEGORY_LABELS[v.category].toLowerCase().includes(q);
      return catMatch && scopeMatch && queryMatch;
    });
  }, [allVendors, vendorSearch, activeCategory, vendorScope]);

  const groupedVendors = useMemo(() => {
    const groups: { category: VendorCategory; items: VendorLegalRecord[] }[] = [];
    for (const cat of VENDOR_CATEGORY_ORDER) {
      const items = filteredVendors.filter((v) => v.category === cat);
      if (items.length > 0) {
        groups.push({ category: cat, items });
      }
    }
    return groups;
  }, [filteredVendors]);

  const selectedVendors = useMemo(
    () => allVendors.filter((v) => state.selectedVendorIds.includes(v.id)),
    [allVendors, state.selectedVendorIds]
  );

  const toggleDataCategory = (id: string) => {
    onChange((prev) => {
      const exists = prev.selectedDataCategoryIds.includes(id);
      return {
        ...prev,
        selectedDataCategoryIds: exists
          ? prev.selectedDataCategoryIds.filter((item) => item !== id)
          : [...prev.selectedDataCategoryIds, id],
      };
    });
  };

  const toggleVendor = (id: string) => {
    onChange((prev) => {
      const exists = prev.selectedVendorIds.includes(id);
      return {
        ...prev,
        selectedVendorIds: exists
          ? prev.selectedVendorIds.filter((item) => item !== id)
          : [...prev.selectedVendorIds, id],
      };
    });
  };

  const handleAddCustomVendor = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = cvName.trim();
    if (!trimmedName) return;

    const id = `custom-${Date.now()}`;
    const isCB = cvIsCrossBorder;
    const country = isCB ? cvCountry.trim() || "Nước ngoài" : "Việt Nam";
    const countryCode = isCB
      ? (cvCountryCode.trim().toUpperCase().slice(0, 3) || "INT")
      : "VN";
    const region = isCB ? cvRegion.trim() || country : "Việt Nam";

    const newVendor: VendorLegalRecord = {
      id,
      name: trimmedName,
      shortName: trimmedName.slice(0, 18),
      category: cvCategory,
      legalEntity: cvLegalEntity.trim() || `Nhà cung cấp ${trimmedName}`,
      entityAddress: isCB
        ? `Trụ sở đăng ký tại ${country} (cập nhật theo hợp đồng dịch vụ)`
        : "Việt Nam (theo hợp đồng dịch vụ nội địa)",
      country,
      countryCode,
      dataCenterRegion: region,
      isCrossBorder: isCB,
      receivingCountryLaw: isCB
        ? `Pháp luật bảo vệ dữ liệu sở tại (${country})`
        : "Luật 91/2025/QH15 & Nghị định 356/2025/NĐ-CP — Việt Nam",
      transferMechanism: isCB
        ? "Thỏa thuận xử lý dữ liệu (DPA) & Điều khoản hợp đồng tiêu chuẩn (SCC)"
        : "Lưu trữ & xử lý nội địa Việt Nam — Ký Phụ lục bảo mật (DPA nội địa)",
      certifications: ["ISO/IEC 27001 (theo cam kết nhà cung cấp)"],
      safeguards:
        "Mã hóa truyền tải TLS, phân quyền truy cập theo vai trò, cam kết bảo mật và xóa dữ liệu khi chấm dứt dịch vụ.",
      defaultDataFlow: "Dữ liệu nghiệp vụ và tài khoản người dùng phục vụ vận hành hệ thống",
      riskLevel: isCB ? "medium" : "low",
      a05Note: isCB
        ? `Dịch vụ tùy chỉnh đặt tại ${country} — tự động đưa vào Hồ sơ TIA.`
        : "Dịch vụ nội địa tùy chỉnh — chỉ kê khai trong Báo cáo DPIA.",
      isCustom: true,
    };

    onChange((prev) => ({
      ...prev,
      customVendors: [...(prev.customVendors ?? []), newVendor],
      selectedVendorIds: [...prev.selectedVendorIds, id],
    }));

    setInspectedVendorId(id);
    setCustomModalOpen(false);
    setCvName("");
    setCvLegalEntity("");
    onNotify?.(`Đã thêm ${trimmedName} vào Tech Stack`);
  };

  const handleDeleteCustomVendor = (id: string) => {
    onChange((prev) => ({
      ...prev,
      customVendors: (prev.customVendors ?? []).filter((v) => v.id !== id),
      selectedVendorIds: prev.selectedVendorIds.filter((vid) => vid !== id),
    }));
    if (inspectedVendorId === id) setInspectedVendorId(null);
    onNotify?.("Đã xóa dịch vụ tùy chỉnh");
  };

  const toggleSecurityMeasure = (measure: string) => {
    onChange((prev) => {
      const exists = prev.securityMeasures.includes(measure);
      return {
        ...prev,
        securityMeasures: exists
          ? prev.securityMeasures.filter((m) => m !== measure)
          : [...prev.securityMeasures, measure],
      };
    });
  };

  const handleAddCustomMeasure = () => {
    const clean = newMeasureText.trim();
    if (!clean) return;
    if (!state.securityMeasures.includes(clean)) {
      onChange((prev) => ({
        ...prev,
        securityMeasures: [...prev.securityMeasures, clean],
      }));
    }
    setNewMeasureText("");
  };

  const setDpoMode = (mode: DpoQualificationMode) => {
    onChange((prev) => {
      if (mode === "outsourced_vdpo") {
        return {
          ...prev,
          dpo: {
            ...prev.dpo,
            mode,
            fullName: "LS. Nguyễn Minh Quân (vDPO — DataShield VN Legal)",
            title: "Nhân sự Bảo vệ DLCN được ủy quyền (vDPO)",
            email: "vdpo@datashield.vn",
            phone: "0909 881 205",
            hasCollegeDegreeOrHigher: true,
            yearsOfExperience: 11,
          },
        };
      }
      return {
        ...prev,
        dpo: { ...prev.dpo, mode },
      };
    });
  };

  const stepStatus = (step: QuestionnaireStep): "error" | "done" => {
    if (step === "company") {
      return evaluation.missingFields.some((m) => m.section === "company") ? "error" : "done";
    }
    if (step === "data") {
      return state.selectedDataCategoryIds.length === 0 ? "error" : "done";
    }
    if (step === "vendors") {
      return state.selectedVendorIds.length === 0 ? "error" : "done";
    }
    return evaluation.dpoStatus === "non_compliant" ? "error" : "done";
  };

  const currentStepIndex = STEP_LIST.findIndex((s) => s.id === activeStep);
  const goPrev = () => {
    if (currentStepIndex > 0) onStepChange(STEP_LIST[currentStepIndex - 1].id);
  };
  const goNext = () => {
    if (currentStepIndex < STEP_LIST.length - 1) onStepChange(STEP_LIST[currentStepIndex + 1].id);
  };

  const basicItems = filteredDataCategories.filter((c) => c.classification === "basic");
  const sensitiveItems = filteredDataCategories.filter((c) => c.classification === "sensitive");
  const totalBasic = DATA_CATEGORIES.filter((c) => c.classification === "basic").length;
  const totalSensitive = DATA_CATEGORIES.filter((c) => c.classification === "sensitive").length;

  const inspectedVendor = allVendors.find((v) => v.id === inspectedVendorId) ?? null;

  const customMeasuresOnly = state.securityMeasures.filter(
    (m) => !DEFAULT_SECURITY_MEASURES.includes(m)
  );

  const renderDataGrid = (items: typeof DATA_CATEGORIES) => (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      {items.map((item) => {
        const selected = state.selectedDataCategoryIds.includes(item.id);
        const isSensitive = item.classification === "sensitive";
        return (
          <button
            key={item.id}
            type="button"
            aria-pressed={selected}
            title={item.description}
            onClick={() => toggleDataCategory(item.id)}
            className={`group flex items-start justify-between gap-2.5 rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
              selected
                ? isSensitive
                  ? "border-[#FDA4AF] bg-[#FFF1F2] shadow-2xs"
                  : "border-[#93C5FD] bg-[#EFF6FF] shadow-2xs"
                : "border-[#E5ECF4] bg-white hover:border-[#CBD5E1] hover:bg-[#F8FAFC]"
            }`}
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                    isSensitive ? "bg-[#E11D48]" : "bg-[#2563EB]"
                  }`}
                />
                <span
                  className={`truncate text-xs font-semibold ${
                    selected
                      ? isSensitive
                        ? "text-[#9F1239]"
                        : "text-[#1E40AF]"
                      : "text-[#0F172A]"
                  }`}
                >
                  {item.shortLabel}
                </span>
              </div>
              <p className="mt-0.5 truncate pl-3 text-[11px] text-[#64748B]">
                {item.examples}
              </p>
            </div>
            <span
              className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
                selected
                  ? isSensitive
                    ? "border-[#E11D48] bg-[#E11D48] text-white"
                    : "border-[#2563EB] bg-[#2563EB] text-white"
                  : "border-[#CBD5E1] bg-white group-hover:border-[#94A3B8]"
              }`}
            >
              {selected && <Check className="h-2.5 w-2.5 stroke-[3]" />}
            </span>
          </button>
        );
      })}
    </div>
  );

  const renderVendorCard = (vendor: VendorLegalRecord) => {
    const selected = state.selectedVendorIds.includes(vendor.id);
    const isHighRisk = vendor.isCrossBorder && vendor.riskLevel === "high";
    const selectedStyle = !vendor.isCrossBorder
      ? "border-[#6EE7B7] bg-[#ECFDF5] text-[#065F46]"
      : isHighRisk
      ? "border-[#FDA4AF] bg-[#FFF1F2] text-[#9F1239]"
      : "border-[#93C5FD] bg-[#EFF6FF] text-[#1E40AF]";

    return (
      <button
        key={vendor.id}
        type="button"
        aria-pressed={selected}
        onClick={() => {
          toggleVendor(vendor.id);
          setInspectedVendorId(vendor.id);
        }}
        className={`group flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-all cursor-pointer ${
          selected
            ? `${selectedStyle} shadow-2xs`
            : "border-[#E5ECF4] bg-white text-[#334155] hover:border-[#CBD5E1] hover:bg-[#F8FAFC]"
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-md border transition-colors ${
              selected
                ? !vendor.isCrossBorder
                  ? "border-[#059669] bg-[#059669] text-white"
                  : isHighRisk
                  ? "border-[#E11D48] bg-[#E11D48] text-white"
                  : "border-[#2563EB] bg-[#2563EB] text-white"
                : "border-[#CBD5E1] bg-white group-hover:border-[#94A3B8]"
            }`}
          >
            {selected && <Check className="h-2.5 w-2.5 stroke-[3]" />}
          </span>
          <span className="truncate text-xs font-medium">{vendor.shortName}</span>
        </div>

        <span
          className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
            !vendor.isCrossBorder
              ? "bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]"
              : isHighRisk
              ? "bg-[#FFF1F2] text-[#E11D48] border border-[#FECDD3]"
              : "bg-[#F0F9FF] text-[#0284C7] border border-[#BAE6FD]"
          }`}
        >
          {vendor.isCrossBorder ? `${vendor.countryCode} · TIA` : "VN"}
        </span>
      </button>
    );
  };

  return (
    <div className="flex flex-col rounded-2xl border border-[#E5ECF4] bg-white shadow-xs overflow-hidden">
      {/* ================================================================= */}
      {/* GUIDED 4-STEP HORIZONTAL STEPPER                                  */}
      {/* ================================================================= */}
      <nav
        aria-label="Các bước khai báo hồ sơ"
        className="grid grid-cols-4 border-b border-[#E5ECF4] bg-[#F8FAFC]/80 p-1.5 gap-1"
      >
        {STEP_LIST.map((step) => {
          const isActive = activeStep === step.id;
          const status = stepStatus(step.id);

          return (
            <button
              key={step.id}
              type="button"
              onClick={() => onStepChange(step.id)}
              aria-current={isActive ? "step" : undefined}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl px-1.5 py-2 text-[11px] font-medium transition-all cursor-pointer ${
                isActive
                  ? "bg-white text-[#1D4ED8] font-semibold shadow-xs ring-1 ring-[#BFDBFE]"
                  : "text-[#64748B] hover:bg-white/70 hover:text-[#0F172A]"
              }`}
            >
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold tabular-nums ${
                  isActive
                    ? "bg-[#2563EB] text-white"
                    : status === "error"
                    ? "bg-[#FFF1F2] text-[#E11D48] border border-[#FECDD3]"
                    : "bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]"
                }`}
              >
                {status === "done" && !isActive ? (
                  <Check className="h-3 w-3 stroke-[2.5]" />
                ) : (
                  step.num
                )}
              </span>
              <span className="w-full truncate text-center text-[10.5px] leading-tight">
                {step.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* ================================================================= */}
      {/* STEP BODY CONTENT                                                 */}
      {/* ================================================================= */}
      <div className="p-4 sm:p-5">
        {/* --------------------------------------------------------------- */}
        {/* STEP 1: COMPANY INFO + COLLAPSIBLE SCOPE & PURPOSE              */}
        {/* --------------------------------------------------------------- */}
        {activeStep === "company" && (
          <section aria-labelledby="sec-company-title" className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
                  <Building2 className="h-4 w-4" />
                </div>
                <div>
                  <h2 id="sec-company-title" className="text-sm font-semibold text-[#0F172A]">
                    Thông tin doanh nghiệp
                  </h2>
                  <p className="text-xs text-[#64748B]">Tự động điền vào 4 biểu mẫu A05</p>
                </div>
              </div>
              {stepStatus("company") === "error" ? (
                <Badge tone="crimson">Còn trường thiếu</Badge>
              ) : (
                <Badge tone="emerald">Hợp lệ</Badge>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label htmlFor="company-name" className="block text-xs font-medium text-[#334155] mb-1">
                  Tên doanh nghiệp <span className="text-[#E11D48]">*</span>
                </label>
                <input
                  id="company-name"
                  name="companyName"
                  type="text"
                  value={state.company.companyName}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      company: { ...prev.company, companyName: e.target.value },
                    }))
                  }
                  placeholder="CÔNG TY CỔ PHẦN CÔNG NGHỆ..."
                  className={`w-full rounded-xl border px-3 py-2 text-xs sm:text-sm text-[#0F172A] bg-white transition-colors ${
                    state.company.companyName.trim().length < 5
                      ? "border-[#FDA4AF] bg-[#FFF1F2]/50"
                      : "border-[#CBD5E1] focus:border-[#2563EB]"
                  }`}
                />
              </div>

              <div>
                <label htmlFor="company-mst" className="block text-xs font-medium text-[#334155] mb-1">
                  Mã số thuế <span className="text-[#E11D48]">*</span>
                </label>
                <input
                  id="company-mst"
                  name="taxCode"
                  type="text"
                  inputMode="numeric"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="10 hoặc 13 chữ số"
                  value={state.company.taxCode}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      company: { ...prev.company, taxCode: e.target.value },
                    }))
                  }
                  className={`w-full rounded-xl border px-3 py-2 text-xs sm:text-sm tabular-nums text-[#0F172A] bg-white ${
                    !/^\d{10}(\d{3})?$/.test(state.company.taxCode.replace(/[\s-]/g, ""))
                      ? "border-[#FDA4AF] bg-[#FFF1F2]/50"
                      : "border-[#CBD5E1] focus:border-[#2563EB]"
                  }`}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="start-date" className="text-xs font-medium text-[#334155]">
                    Ngày bắt đầu xử lý
                  </label>
                  <span className="text-[11px] font-medium text-[#2563EB] tabular-nums">
                    Hạn: {evaluation.deadlineDateFormatted}
                  </span>
                </div>
                <input
                  id="start-date"
                  name="processingStartDate"
                  type="date"
                  value={state.company.processingStartDate}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      company: { ...prev.company, processingStartDate: e.target.value },
                    }))
                  }
                  className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs sm:text-sm tabular-nums text-[#0F172A] bg-white focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label htmlFor="legal-rep" className="block text-xs font-medium text-[#334155] mb-1">
                  Người đại diện <span className="text-[#E11D48]">*</span>
                </label>
                <input
                  id="legal-rep"
                  name="legalRepName"
                  type="text"
                  placeholder="Họ và tên"
                  value={state.company.legalRepName}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      company: { ...prev.company, legalRepName: e.target.value },
                    }))
                  }
                  className={`w-full rounded-xl border px-3 py-2 text-xs sm:text-sm text-[#0F172A] bg-white ${
                    state.company.legalRepName.trim().length < 3
                      ? "border-[#FDA4AF] bg-[#FFF1F2]/50"
                      : "border-[#CBD5E1] focus:border-[#2563EB]"
                  }`}
                />
              </div>

              <div>
                <label htmlFor="user-count" className="block text-xs font-medium text-[#334155] mb-1">
                  Số người dùng
                </label>
                <input
                  id="user-count"
                  name="estimatedDataSubjects"
                  type="text"
                  inputMode="numeric"
                  placeholder="VD: 45000"
                  value={state.company.estimatedDataSubjects.toString()}
                  onChange={(e) => {
                    const numeric = Number(e.target.value.replace(/[^0-9]/g, "")) || 0;
                    onChange((prev) => ({
                      ...prev,
                      company: { ...prev.company, estimatedDataSubjects: numeric },
                    }));
                  }}
                  className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs sm:text-sm tabular-nums text-[#0F172A] bg-white focus:border-[#2563EB]"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="biz-address" className="block text-xs font-medium text-[#334155] mb-1">
                  Địa chỉ trụ sở <span className="text-[#E11D48]">*</span>
                </label>
                <input
                  id="biz-address"
                  name="businessAddress"
                  type="text"
                  value={state.company.businessAddress}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      company: { ...prev.company, businessAddress: e.target.value },
                    }))
                  }
                  className={`w-full rounded-xl border px-3 py-2 text-xs sm:text-sm text-[#0F172A] bg-white ${
                    state.company.businessAddress.trim().length < 10
                      ? "border-[#FDA4AF] bg-[#FFF1F2]/50"
                      : "border-[#CBD5E1] focus:border-[#2563EB]"
                  }`}
                />
              </div>

              <div>
                <label htmlFor="contact-email" className="block text-xs font-medium text-[#334155] mb-1">
                  Email liên hệ
                </label>
                <input
                  id="contact-email"
                  name="contactEmail"
                  type="email"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={state.company.contactEmail}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      company: { ...prev.company, contactEmail: e.target.value },
                    }))
                  }
                  className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs sm:text-sm text-[#0F172A] bg-white focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label htmlFor="contact-phone" className="block text-xs font-medium text-[#334155] mb-1">
                  Số điện thoại
                </label>
                <input
                  id="contact-phone"
                  name="contactPhone"
                  type="tel"
                  value={state.company.contactPhone}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      company: { ...prev.company, contactPhone: e.target.value },
                    }))
                  }
                  className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs sm:text-sm tabular-nums text-[#0F172A] bg-white focus:border-[#2563EB]"
                />
              </div>
            </div>

            {/* Progressive Disclosure: Purpose, Role & Retention */}
            <div className="rounded-xl border border-[#E5ECF4] bg-[#F8FAFC]/70 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowScopeDetails((v) => !v)}
                className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-semibold text-[#334155] hover:bg-[#F1F5F9]/70 transition-colors cursor-pointer"
              >
                <span>Mục đích, Vai trò & Thời hạn lưu trữ</span>
                {showScopeDetails ? (
                  <ChevronUp className="h-4 w-4 text-[#64748B]" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-[#64748B]" />
                )}
              </button>

              {showScopeDetails && (
                <div className="border-t border-[#E5ECF4] bg-white p-3.5 space-y-3">
                  <div>
                    <span className="block text-xs font-medium text-[#334155] mb-1.5">
                      Vai trò xử lý
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { id: "controller" as const, label: "Bên kiểm soát" },
                        { id: "controller_processor" as const, label: "Kiểm soát & Xử lý" },
                        { id: "processor" as const, label: "Bên xử lý" },
                      ].map((role) => {
                        const active = state.company.processingRole === role.id;
                        return (
                          <button
                            key={role.id}
                            type="button"
                            onClick={() =>
                              onChange((prev) => ({
                                ...prev,
                                company: { ...prev.company, processingRole: role.id },
                              }))
                            }
                            className={`rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-all cursor-pointer ${
                              active
                                ? "border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8] font-semibold"
                                : "border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]"
                            }`}
                          >
                            {role.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="company-industry" className="block text-xs font-medium text-[#334155] mb-1">
                      Lĩnh vực hoạt động
                    </label>
                    <input
                      id="company-industry"
                      type="text"
                      value={state.company.industry}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          company: { ...prev.company, industry: e.target.value },
                        }))
                      }
                      className="w-full rounded-xl border border-[#CBD5E1] px-3 py-1.5 text-xs text-[#0F172A] bg-white focus:border-[#2563EB]"
                    />
                  </div>

                  <div>
                    <label htmlFor="company-purpose" className="block text-xs font-medium text-[#334155] mb-1">
                      Mục đích xử lý
                    </label>
                    <textarea
                      id="company-purpose"
                      rows={2}
                      value={state.company.processingPurpose}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          company: { ...prev.company, processingPurpose: e.target.value },
                        }))
                      }
                      className="w-full rounded-xl border border-[#CBD5E1] px-3 py-1.5 text-xs text-[#0F172A] bg-white focus:border-[#2563EB]"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label htmlFor="company-retention" className="text-xs font-medium text-[#334155]">
                        Thời hạn lưu trữ
                      </label>
                      <div className="flex items-center gap-1">
                        {["24 tháng", "05 năm", "10–20 năm (Y tế)"].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() =>
                              onChange((prev) => ({
                                ...prev,
                                company: { ...prev.company, retentionPeriod: preset },
                              }))
                            }
                            className="rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-medium text-[#475569] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] cursor-pointer"
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    </div>
                    <input
                      id="company-retention"
                      type="text"
                      value={state.company.retentionPeriod}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          company: { ...prev.company, retentionPeriod: e.target.value },
                        }))
                      }
                      className="w-full rounded-xl border border-[#CBD5E1] px-3 py-1.5 text-xs text-[#0F172A] bg-white focus:border-[#2563EB]"
                    />
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* --------------------------------------------------------------- */}
        {/* STEP 2: PERSONAL DATA CATEGORIES (20 STATUTORY TYPES)           */}
        {/* --------------------------------------------------------------- */}
        {activeStep === "data" && (
          <section aria-labelledby="sec-data-title" className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
                  <Database className="h-4 w-4" />
                </div>
                <div>
                  <h2 id="sec-data-title" className="text-sm font-semibold text-[#0F172A]">
                    Loại dữ liệu cá nhân
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Chuẩn phân loại Luật 91/2025 ({DATA_CATEGORIES.length} nhóm)
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 tabular-nums">
                <Badge tone="steel">{evaluation.basicDataCount} Cơ bản</Badge>
                <Badge tone={evaluation.hasSensitiveData ? "crimson" : "slate"}>
                  {evaluation.sensitiveDataCount} Nhạy cảm
                </Badge>
              </div>
            </div>

            {/* Filter Bar: Segmented Classification + Compact Search */}
            <div className="flex flex-col sm:flex-row gap-2">
              <div
                className="inline-flex rounded-xl bg-[#F1F5F9] p-1 shrink-0"
                role="tablist"
                aria-label="Lọc nhóm dữ liệu cá nhân"
              >
                {[
                  { id: "all" as const, label: `Tất cả (${DATA_CATEGORIES.length})` },
                  { id: "basic" as const, label: `Cơ bản (${totalBasic})` },
                  { id: "sensitive" as const, label: `Nhạy cảm (${totalSensitive})` },
                ].map((tab) => {
                  const active = dataFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setDataFilter(tab.id)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-all cursor-pointer ${
                        active
                          ? tab.id === "sensitive"
                            ? "bg-white text-[#BE123C] font-semibold shadow-2xs"
                            : "bg-white text-[#1D4ED8] font-semibold shadow-2xs"
                          : "text-[#64748B] hover:text-[#0F172A]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#94A3B8]" />
                <input
                  type="search"
                  aria-label="Tìm loại dữ liệu cá nhân"
                  value={dataSearch}
                  onChange={(e) => setDataSearch(e.target.value)}
                  placeholder="Tìm: CCCD, bệnh án, GPS, ngân hàng..."
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-8 pr-3 py-1.5 text-xs text-[#0F172A] focus:bg-white focus:border-[#2563EB]"
                />
              </div>
            </div>

            {/* Grouped Cards */}
            <div className="space-y-4 max-h-[520px] overflow-y-auto pr-0.5">
              {(dataFilter === "all" || dataFilter === "basic") && basicItems.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between px-0.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#2563EB]">
                      Dữ liệu cơ bản
                    </span>
                    <span className="text-[11px] text-[#64748B] tabular-nums">
                      Đã chọn {evaluation.basicDataCount}/{totalBasic}
                    </span>
                  </div>
                  {renderDataGrid(basicItems)}
                </div>
              )}

              {(dataFilter === "all" || dataFilter === "sensitive") && sensitiveItems.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between px-0.5">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#E11D48]">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      Dữ liệu nhạy cảm
                    </span>
                    <span className="text-[11px] text-[#64748B] tabular-nums">
                      Đã chọn {evaluation.sensitiveDataCount}/{totalSensitive}
                    </span>
                  </div>
                  {renderDataGrid(sensitiveItems)}
                </div>
              )}

              {filteredDataCategories.length === 0 && (
                <div className="rounded-xl border border-dashed border-[#CBD5E1] py-8 text-center text-xs text-[#64748B]">
                  Không tìm thấy loại dữ liệu phù hợp với &ldquo;{dataSearch}&rdquo;.
                </div>
              )}
            </div>
          </section>
        )}

        {/* --------------------------------------------------------------- */}
        {/* STEP 3: CATEGORIZED TECH STACK PICKER + CUSTOM VENDOR           */}
        {/* --------------------------------------------------------------- */}
        {activeStep === "vendors" && (
          <section aria-labelledby="sec-vendors-title" className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
                  <Layers className="h-4 w-4" />
                </div>
                <div>
                  <h2 id="sec-vendors-title" className="text-sm font-semibold text-[#0F172A]">
                    Tech Stack & Hạ tầng
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Chọn theo nhóm hoặc tự thêm hệ thống riêng
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setScannerModalOpen(true)}
                >
                  <Radar className="h-3.5 w-3.5 text-[#2563EB]" />
                  <span>Quét tự động</span>
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setCustomModalOpen(true)}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Thêm riêng</span>
                </Button>
              </div>
            </div>

            {/* Selected Stack Tray */}
            {selectedVendors.length > 0 && (
              <div className="rounded-xl border border-[#E5ECF4] bg-[#F8FAFC] p-2.5">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-medium text-[#64748B] tabular-nums">
                    Đang chọn {selectedVendors.length} ({evaluation.crossBorderVendors.length} TIA ·{" "}
                    {evaluation.domesticVendors.length} VN)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onChange((prev) => ({ ...prev, selectedVendorIds: [] }))
                    }
                    className="text-[11px] font-medium text-[#64748B] hover:text-[#E11D48] cursor-pointer"
                  >
                    Xóa hết
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedVendors.map((v) => (
                    <span
                      key={v.id}
                      className={`inline-flex items-center gap-1 rounded-full border pl-2.5 pr-1.5 py-0.5 text-[11px] font-medium ${
                        !v.isCrossBorder
                          ? "border-[#A7F3D0] bg-white text-[#047857]"
                          : v.riskLevel === "high"
                          ? "border-[#FECDD3] bg-white text-[#BE123C]"
                          : "border-[#BFDBFE] bg-white text-[#1D4ED8]"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setInspectedVendorId(v.id)}
                        className="cursor-pointer hover:underline"
                      >
                        {v.shortName}
                      </button>
                      <button
                        type="button"
                        aria-label={`Bỏ chọn ${v.shortName}`}
                        onClick={() => toggleVendor(v.id)}
                        className="rounded-full p-0.5 hover:bg-[#F1F5F9] cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Search + Scope Filter */}
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#94A3B8]" />
                <input
                  type="search"
                  aria-label="Tìm nhà cung cấp"
                  value={vendorSearch}
                  onChange={(e) => setVendorSearch(e.target.value)}
                  placeholder="Tìm: AWS, Supabase, OpenAI, MoMo..."
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-8 pr-3 py-1.5 text-xs text-[#0F172A] focus:bg-white focus:border-[#2563EB]"
                />
              </div>

              <div className="inline-flex rounded-xl bg-[#F1F5F9] p-1 shrink-0">
                {[
                  { id: "all" as const, label: "Tất cả" },
                  { id: "cross_border" as const, label: "Quốc tế" },
                  { id: "domestic" as const, label: "Việt Nam" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setVendorScope(opt.id)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-all cursor-pointer ${
                      vendorScope === opt.id
                        ? "bg-white text-[#1D4ED8] font-semibold shadow-2xs"
                        : "text-[#64748B] hover:text-[#0F172A]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Category Filter Pills with Icons & Selected Count */}
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setActiveCategory("all")}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-all cursor-pointer ${
                  activeCategory === "all"
                    ? "border-[#2563EB] bg-[#2563EB] text-white shadow-2xs"
                    : "border-[#E2E8F0] bg-white text-[#475569] hover:border-[#CBD5E1] hover:bg-[#F8FAFC]"
                }`}
              >
                <span>Tất cả</span>
                <span
                  className={`text-[10px] tabular-nums ${
                    activeCategory === "all" ? "text-blue-100" : "text-[#94A3B8]"
                  }`}
                >
                  {allVendors.length}
                </span>
              </button>

              {VENDOR_CATEGORY_ORDER.map((cat) => {
                const Icon = CATEGORY_ICONS[cat];
                const isActive = activeCategory === cat;
                const selCount = selectedCountByCategory[cat];
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-all cursor-pointer ${
                      isActive
                        ? "border-[#2563EB] bg-[#2563EB] text-white shadow-2xs"
                        : "border-[#E2E8F0] bg-white text-[#475569] hover:border-[#CBD5E1] hover:bg-[#F8FAFC]"
                    }`}
                  >
                    <Icon className="h-3 w-3 shrink-0" />
                    <span>{VENDOR_CATEGORY_LABELS[cat]}</span>
                    {selCount > 0 ? (
                      <span
                        className={`rounded-full px-1.5 text-[10px] font-bold tabular-nums ${
                          isActive
                            ? "bg-white/20 text-white"
                            : "bg-[#EFF6FF] text-[#1D4ED8]"
                        }`}
                      >
                        {selCount}
                      </span>
                    ) : (
                      <span
                        className={`text-[10px] tabular-nums ${
                          isActive ? "text-blue-100" : "text-[#94A3B8]"
                        }`}
                      >
                        {totalCountByCategory[cat]}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Grouped Vendor Directory */}
            <div className="space-y-4 max-h-[410px] overflow-y-auto pr-0.5">
              {groupedVendors.map(({ category, items }) => {
                const Icon = CATEGORY_ICONS[category];
                return (
                  <div key={category} className="space-y-2">
                    <div className="flex items-center justify-between px-0.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
                        <Icon className="h-3.5 w-3.5 text-[#2563EB]" />
                        <span>{VENDOR_CATEGORY_LABELS[category]}</span>
                      </div>
                      <span className="text-[11px] text-[#94A3B8] tabular-nums">
                        {selectedCountByCategory[category]}/{totalCountByCategory[category]}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {items.map((vendor) => renderVendorCard(vendor))}
                    </div>
                  </div>
                );
              })}

              {groupedVendors.length === 0 && (
                <div className="rounded-xl border border-dashed border-[#CBD5E1] py-6 text-center space-y-2">
                  <p className="text-xs text-[#64748B]">Không tìm thấy dịch vụ phù hợp.</p>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setCvName(vendorSearch.trim());
                      setCustomModalOpen(true);
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Thêm &ldquo;{vendorSearch.trim() || "dịch vụ mới"}&rdquo;</span>
                  </Button>
                </div>
              )}
            </div>

            {/* Compact Legal Inspector Card */}
            {inspectedVendor && (
              <div className="rounded-xl border border-[#DBEAFE] bg-[#F8FBFF] p-3 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-semibold text-[#1E3A8A]">
                    <Info className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                    <span>{inspectedVendor.legalEntity}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {inspectedVendor.isCustom && (
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomVendor(inspectedVendor.id)}
                        aria-label="Xóa dịch vụ tùy chỉnh"
                        className="text-[#E11D48] hover:text-[#BE123C] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setInspectedVendorId(null)}
                      aria-label="Đóng thông tin pháp nhân"
                      className="text-[#94A3B8] hover:text-[#475569] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <p className="mt-1 text-[11px] text-[#475569]">
                  {inspectedVendor.dataCenterRegion} · {inspectedVendor.receivingCountryLaw}
                </p>
              </div>
            )}
          </section>
        )}

        {/* --------------------------------------------------------------- */}
        {/* STEP 4: DPO QUALIFICATION & SECURITY CONTROLS                   */}
        {/* --------------------------------------------------------------- */}
        {activeStep === "dpo" && (
          <section aria-labelledby="sec-dpo-title" className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
                  <UserCheck className="h-4 w-4" />
                </div>
                <div>
                  <h2 id="sec-dpo-title" className="text-sm font-semibold text-[#0F172A]">
                    Nhân sự DPO & Bảo mật
                  </h2>
                  <p className="text-xs text-[#64748B]">Điều kiện NĐ 356 và biện pháp kỹ thuật</p>
                </div>
              </div>
              {evaluation.dpoStatus === "non_compliant" ? (
                <Badge tone="crimson">Chưa đạt chuẩn</Badge>
              ) : evaluation.dpoStatus === "exempt" ? (
                <Badge tone="steel">Miễn trừ SME</Badge>
              ) : (
                <Badge tone="emerald">Đạt chuẩn</Badge>
              )}
            </div>

            {/* 3 Clean Light Mode Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {[
                {
                  id: "internal_qualified" as const,
                  title: "DPO Nội bộ",
                  desc: "Cao đẳng+ · ≥ 2 năm KN",
                },
                {
                  id: "sme_exempt" as const,
                  title: "Miễn trừ SME",
                  desc: "Không nhạy cảm lớn",
                },
                {
                  id: "outsourced_vdpo" as const,
                  title: "Thuê vDPO",
                  desc: "2,5tr/tháng · Đủ chuẩn",
                },
              ].map((opt) => {
                const active = state.dpo.mode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDpoMode(opt.id)}
                    className={`rounded-xl border p-3 text-left transition-all cursor-pointer ${
                      active
                        ? "border-[#2563EB] bg-[#EFF6FF] ring-1 ring-[#2563EB]"
                        : "border-[#E2E8F0] bg-white hover:border-[#CBD5E1] hover:bg-[#F8FAFC]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`text-xs font-semibold ${
                          active ? "text-[#1D4ED8]" : "text-[#0F172A]"
                        }`}
                      >
                        {opt.title}
                      </span>
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                          active
                            ? "border-[#2563EB] bg-[#2563EB] text-white"
                            : "border-[#CBD5E1] bg-white"
                        }`}
                      >
                        {active && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                      </span>
                    </div>
                    <div className="text-[11px] mt-1 text-[#64748B]">{opt.desc}</div>
                  </button>
                );
              })}
            </div>

            {/* Status Callout */}
            <div
              className={`flex items-start gap-2.5 rounded-xl border p-3 text-xs ${
                evaluation.dpoStatus === "non_compliant"
                  ? "border-[#FECDD3] bg-[#FFF1F2] text-[#9F1239]"
                  : "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]"
              }`}
            >
              {evaluation.dpoStatus === "non_compliant" ? (
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#E11D48]" />
              ) : (
                <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-[#059669]" />
              )}
              <div className="flex-1">
                <p className="font-medium leading-relaxed">{evaluation.dpoStatusMessage}</p>
                {evaluation.dpoStatus === "non_compliant" && (
                  <button
                    type="button"
                    onClick={onJumpToMarketplace}
                    className="mt-1.5 text-[11px] font-semibold underline text-[#BE123C] hover:text-[#881337] cursor-pointer"
                  >
                    Thuê Luật sư / vDPO đạt chuẩn ngay →
                  </button>
                )}
              </div>
            </div>

            {/* Dynamic DPO Inputs */}
            {state.dpo.mode === "internal_qualified" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="dpo-name" className="block text-xs font-medium text-[#334155] mb-1">
                    Họ tên DPO
                  </label>
                  <input
                    id="dpo-name"
                    type="text"
                    value={state.dpo.fullName}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        dpo: { ...prev.dpo, fullName: e.target.value },
                      }))
                    }
                    className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs sm:text-sm text-[#0F172A] bg-white focus:border-[#2563EB]"
                  />
                </div>
                <div>
                  <label htmlFor="dpo-email" className="block text-xs font-medium text-[#334155] mb-1">
                    Email DPO
                  </label>
                  <input
                    id="dpo-email"
                    type="email"
                    value={state.dpo.email}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        dpo: { ...prev.dpo, email: e.target.value },
                      }))
                    }
                    className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs sm:text-sm text-[#0F172A] bg-white focus:border-[#2563EB]"
                  />
                </div>

                <label className="flex items-center gap-2.5 rounded-xl border border-[#E5ECF4] bg-[#F8FAFC] px-3 py-2.5 text-xs text-[#0F172A] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={state.dpo.hasCollegeDegreeOrHigher}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        dpo: { ...prev.dpo, hasCollegeDegreeOrHigher: e.target.checked },
                      }))
                    }
                    className="h-4 w-4 rounded accent-[#2563EB]"
                  />
                  <span>Bằng Cao đẳng trở lên</span>
                </label>

                <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E5ECF4] bg-[#F8FAFC] px-3 py-2">
                  <label htmlFor="dpo-exp" className="text-xs text-[#0F172A]">
                    Kinh nghiệm (năm)
                  </label>
                  <input
                    id="dpo-exp"
                    type="number"
                    min={0}
                    max={40}
                    value={state.dpo.yearsOfExperience}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        dpo: {
                          ...prev.dpo,
                          yearsOfExperience: Math.max(0, Number(e.target.value) || 0),
                        },
                      }))
                    }
                    className="w-16 rounded-lg border border-[#CBD5E1] bg-white px-2 py-1 text-right text-xs font-semibold tabular-nums"
                  />
                </div>
              </div>
            )}

            {state.dpo.mode === "sme_exempt" && (
              <label className="flex items-center gap-2.5 rounded-xl border border-[#E5ECF4] bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-[#0F172A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={state.dpo.isSmeOrStartup}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      dpo: { ...prev.dpo, isSmeOrStartup: e.target.checked },
                    }))
                  }
                  className="h-4 w-4 rounded accent-[#2563EB]"
                />
                <span>Thuộc diện SME / Startup đổi mới sáng tạo</span>
              </label>
            )}

            {/* Security Measures Checklist (Synced directly to Mẫu 02 DPIA & .DOCX) */}
            <div className="rounded-xl border border-[#E5ECF4] bg-[#F8FAFC]/70 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowSecurityMeasures((v) => !v)}
                className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-semibold text-[#334155] hover:bg-[#F1F5F9]/70 transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-[#2563EB]" />
                  <span>Biện pháp bảo mật ({state.securityMeasures.length})</span>
                </span>
                {showSecurityMeasures ? (
                  <ChevronUp className="h-4 w-4 text-[#64748B]" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-[#64748B]" />
                )}
              </button>

              {showSecurityMeasures && (
                <div className="border-t border-[#E5ECF4] bg-white p-3 space-y-2">
                  <div className="space-y-1.5 max-h-[210px] overflow-y-auto pr-0.5">
                    {DEFAULT_SECURITY_MEASURES.map((measure) => {
                      const checked = state.securityMeasures.includes(measure);
                      return (
                        <label
                          key={measure}
                          className="flex items-start gap-2 rounded-lg px-2 py-1.5 text-[11.5px] text-[#334155] hover:bg-[#F8FAFC] cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSecurityMeasure(measure)}
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded accent-[#2563EB]"
                          />
                          <span className="leading-snug">{measure}</span>
                        </label>
                      );
                    })}

                    {customMeasuresOnly.map((measure) => (
                      <div
                        key={measure}
                        className="flex items-start justify-between gap-2 rounded-lg bg-[#EFF6FF]/60 px-2 py-1.5 text-[11.5px] text-[#1E40AF]"
                      >
                        <span className="leading-snug">{measure}</span>
                        <button
                          type="button"
                          onClick={() => toggleSecurityMeasure(measure)}
                          aria-label="Xóa biện pháp"
                          className="shrink-0 text-[#64748B] hover:text-[#E11D48] cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="flex gap-1.5 pt-1 border-t border-[#F1F5F9]">
                    <input
                      type="text"
                      value={newMeasureText}
                      onChange={(e) => setNewMeasureText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddCustomMeasure();
                        }
                      }}
                      placeholder="Thêm biện pháp bảo vệ khác..."
                      className="flex-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-[#0F172A] focus:bg-white focus:border-[#2563EB]"
                    />
                    <Button size="sm" variant="secondary" onClick={handleAddCustomMeasure}>
                      <Plus className="h-3.5 w-3.5" />
                      <span>Thêm</span>
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </section>
        )}
      </div>

      {/* ================================================================= */}
      {/* STEP NAVIGATION FOOTER                                            */}
      {/* ================================================================= */}
      <div className="flex items-center justify-between border-t border-[#E5ECF4] bg-[#F8FAFC]/70 px-4 sm:px-5 py-3">
        <Button
          variant="outline"
          size="sm"
          onClick={goPrev}
          disabled={currentStepIndex === 0}
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Quay lại</span>
        </Button>

        <span className="text-[11px] font-medium text-[#64748B] tabular-nums">
          Bước {currentStepIndex + 1} / {STEP_LIST.length}
        </span>

        {currentStepIndex < STEP_LIST.length - 1 ? (
          <Button variant="primary" size="sm" onClick={goNext}>
            <span>Tiếp theo</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        ) : (
          <Button variant="emerald" size="sm" onClick={onJumpToMarketplace}>
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Thẩm định Luật sư</span>
          </Button>
        )}
      </div>

      {/* ================================================================= */}
      {/* ADD CUSTOM VENDOR MODAL                                           */}
      {/* ================================================================= */}
      <Dialog
        open={customModalOpen}
        onClose={() => setCustomModalOpen(false)}
        title="Thêm dịch vụ / hệ thống riêng"
        subtitle="Tự động đồng bộ vào Báo cáo DPIA, Hồ sơ TIA và Sơ đồ luồng"
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleAddCustomVendor} className="space-y-4">
          {/* Quick-fill VN SaaS suggestions */}
          <div>
            <div className="text-[11px] font-medium text-[#64748B] mb-1.5">
              Điền nhanh phần mềm phổ biến tại VN:
            </div>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_VN_VENDORS.map((tpl) => (
                <button
                  key={tpl.name}
                  type="button"
                  onClick={() => {
                    setCvName(tpl.name);
                    setCvCategory(tpl.category);
                    setCvLegalEntity(tpl.legalEntity);
                    setCvIsCrossBorder(tpl.isCrossBorder);
                    setCvCountry(tpl.country);
                    setCvCountryCode(tpl.countryCode);
                    setCvRegion(tpl.region);
                  }}
                  className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-medium text-[#334155] hover:border-[#93C5FD] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] transition-colors cursor-pointer"
                >
                  + {tpl.name}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="cv-name" className="block text-xs font-medium text-[#334155] mb-1">
                Tên dịch vụ <span className="text-[#E11D48]">*</span>
              </label>
              <input
                id="cv-name"
                type="text"
                required
                value={cvName}
                onChange={(e) => setCvName(e.target.value)}
                placeholder="VD: MISA AMIS, ERP nội bộ..."
                className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs sm:text-sm text-[#0F172A] focus:border-[#2563EB]"
              />
            </div>

            <div>
              <label htmlFor="cv-cat" className="block text-xs font-medium text-[#334155] mb-1">
                Phân loại
              </label>
              <select
                id="cv-cat"
                value={cvCategory}
                onChange={(e) => setCvCategory(e.target.value as VendorCategory)}
                className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs sm:text-sm text-[#0F172A] bg-white focus:border-[#2563EB]"
              >
                {VENDOR_CATEGORY_ORDER.map((cat) => (
                  <option key={cat} value={cat}>
                    {VENDOR_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="cv-entity" className="block text-xs font-medium text-[#334155] mb-1">
                Tên pháp nhân cung cấp
              </label>
              <input
                id="cv-entity"
                type="text"
                value={cvLegalEntity}
                onChange={(e) => setCvLegalEntity(e.target.value)}
                placeholder="VD: Công ty Cổ phần MISA"
                className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs sm:text-sm text-[#0F172A] focus:border-[#2563EB]"
              />
            </div>

            <div className="sm:col-span-2">
              <span className="block text-xs font-medium text-[#334155] mb-1.5">
                Nơi lưu trữ dữ liệu
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCvIsCrossBorder(false)}
                  className={`rounded-xl border px-3 py-2 text-xs font-medium transition-all cursor-pointer ${
                    !cvIsCrossBorder
                      ? "border-[#059669] bg-[#ECFDF5] text-[#065F46] font-semibold"
                      : "border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]"
                  }`}
                >
                  Nội địa Việt Nam (Không TIA)
                </button>
                <button
                  type="button"
                  onClick={() => setCvIsCrossBorder(true)}
                  className={`rounded-xl border px-3 py-2 text-xs font-medium transition-all cursor-pointer ${
                    cvIsCrossBorder
                      ? "border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8] font-semibold"
                      : "border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]"
                  }`}
                >
                  Nước ngoài (Cần hồ sơ TIA)
                </button>
              </div>
            </div>

            {cvIsCrossBorder && (
              <>
                <div>
                  <label htmlFor="cv-country" className="block text-xs font-medium text-[#334155] mb-1">
                    Quốc gia nhận dữ liệu
                  </label>
                  <input
                    id="cv-country"
                    type="text"
                    value={cvCountry}
                    onChange={(e) => {
                      setCvCountry(e.target.value);
                      const v = e.target.value.toLowerCase();
                      if (v.includes("sing")) setCvCountryCode("SG");
                      else if (v.includes("nhật") || v.includes("japan")) setCvCountryCode("JP");
                      else if (v.includes("mỹ") || v.includes("usa")) setCvCountryCode("US");
                      else if (v.includes("hàn") || v.includes("korea")) setCvCountryCode("KR");
                      else if (v.includes("đức") || v.includes("eu")) setCvCountryCode("EU");
                    }}
                    placeholder="Singapore, Nhật Bản, Hoa Kỳ..."
                    className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs text-[#0F172A]"
                  />
                </div>
                <div>
                  <label htmlFor="cv-region" className="block text-xs font-medium text-[#334155] mb-1">
                    Khu vực Data Center
                  </label>
                  <input
                    id="cv-region"
                    type="text"
                    value={cvRegion}
                    onChange={(e) => setCvRegion(e.target.value)}
                    placeholder="VD: ap-northeast-1 (Tokyo)"
                    className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs text-[#0F172A]"
                  />
                </div>
              </>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[#E5ECF4]">
            <Button variant="outline" size="sm" onClick={() => setCustomModalOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={!cvName.trim()}>
              <Plus className="h-3.5 w-3.5" />
              <span>Thêm vào Tech Stack</span>
            </Button>
          </div>
        </form>
      </Dialog>

      {/* ================================================================= */}
      {/* AUTO-DETECT TECH STACK SCANNER MODAL                              */}
      {/* ================================================================= */}
      <TechStackScannerModal
        open={scannerModalOpen}
        onClose={() => setScannerModalOpen(false)}
        existingVendorIds={state.selectedVendorIds}
        onOpenWebScanModule={onOpenWebScan}
        onApplyVendors={(ids) => {
          const addedCount = ids.filter((id) => !state.selectedVendorIds.includes(id)).length;
          onChange((prev) => ({
            ...prev,
            selectedVendorIds: Array.from(new Set([...prev.selectedVendorIds, ...ids])),
          }));
          onNotify?.(`Đã đồng bộ ${addedCount} dịch vụ từ bộ quét tự động`);
        }}
      />
    </div>
  );
}
