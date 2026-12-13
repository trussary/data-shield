"use client";

import React, { useState } from "react";
import { ComplianceEvaluation, DossierState, VendorLegalRecord } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Building2, Globe2, MapPin, ShieldCheck, Server } from "lucide-react";

interface DataFlowDiagramProps {
  state: DossierState;
  evaluation: ComplianceEvaluation;
}

export function DataFlowDiagram({ state, evaluation }: DataFlowDiagramProps) {
  const [selectedVendorId, setSelectedVendorId] = useState<string | null>(null);

  const crossBorder = evaluation.crossBorderVendors;
  const domestic = evaluation.domesticVendors;
  const allVendors = [...crossBorder, ...domestic];

  const activeVendor: VendorLegalRecord | undefined =
    allVendors.find((v) => v.id === selectedVendorId) ?? crossBorder[0] ?? domestic[0];

  // Dynamic SVG geometry so every selected vendor renders cleanly without overlap
  const maxNodesRight = Math.max(allVendors.length, 2);
  const rowHeight = 56;
  const topPadding = 54;
  const bottomPadding = 32;
  const svgHeight = Math.max(360, topPadding + maxNodesRight * rowHeight + bottomPadding);
  const centerY = svgHeight / 2;

  const userX = 24;
  const userW = 148;
  const userH = 92;
  const userY = centerY - userH / 2;

  const appX = 236;
  const appW = 166;
  const appH = 112;
  const appY = centerY - appH / 2;

  const vendorX = 486;
  const vendorW = 248;
  const vendorH = 44;

  // Position vendors cleanly stacked with a visual separator gap between Cross-Border & Domestic
  const positionedVendors = allVendors.map((vendor, index) => {
    const extraGap =
      !vendor.isCrossBorder && crossBorder.length > 0 ? 18 : 0;
    const y = topPadding + index * rowHeight + extraGap;
    return { vendor, y };
  });

  const finalSvgHeight =
    positionedVendors.length > 0
      ? Math.max(svgHeight, positionedVendors[positionedVendors.length - 1].y + vendorH + 34)
      : svgHeight;

  return (
    <div className="flex flex-col gap-3">
      {/* Top NĐ 330/2026 Alert Strip */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-xs ${
          evaluation.requiresTia
            ? "border-[#FECDD3] bg-[#FFF1F2] text-[#9F1239]"
            : "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]"
        }`}
      >
        <div className="flex items-center gap-2 font-medium">
          {evaluation.requiresTia ? (
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#E11D48]" />
          ) : (
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#059669]" />
          )}
          <span>{evaluation.fineExposureNote}</span>
        </div>
        <div className="flex items-center gap-1.5 tabular-nums">
          <Badge tone="steel">{crossBorder.length} Quốc tế</Badge>
          <Badge tone="emerald">{domestic.length} Nội địa</Badge>
        </div>
      </div>

      {/* Interactive SVG Canvas */}
      <div className="rounded-2xl border border-[#E5ECF4] bg-white overflow-hidden shadow-2xs">
        <div className="flex items-center justify-between border-b border-[#E5ECF4] bg-[#F8FAFC] px-4 py-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
            <Globe2 className="h-3.5 w-3.5 text-[#2563EB]" />
            <span>Sơ đồ luồng dữ liệu & biên giới TIA</span>
          </div>
          <div className="hidden sm:flex items-center gap-3 text-[11px] text-[#475569]">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-full bg-[#059669]" />
              Nội địa VN
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-full bg-[#2563EB]" />
              Xuyên biên giới
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-full bg-[#E11D48]" />
              Rủi ro cao
            </span>
          </div>
        </div>

        <div className="w-full overflow-x-auto bg-[#FCFDFE] p-2">
          <svg
            viewBox={`0 0 760 ${finalSvgHeight}`}
            className="w-full h-auto min-w-[640px]"
            role="img"
            aria-label="Sơ đồ luồng chuyển dữ liệu cá nhân xuyên biên giới"
          >
            <defs>
              <pattern id="subtleGrid" width="24" height="24" patternUnits="userSpaceOnUse">
                <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#F1F5F9" strokeWidth="1" />
              </pattern>
              <marker
                id="arrow-steel"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#0369A1" />
              </marker>
              <marker
                id="arrow-crimson"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#B91C1C" />
              </marker>
              <marker
                id="arrow-emerald"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#047857" />
              </marker>
            </defs>

            {/* Grid backdrop */}
            <rect x="0" y="0" width="760" height={finalSvgHeight} fill="url(#subtleGrid)" />

            {/* Vietnam Territory Box */}
            <rect
              x="12"
              y="14"
              width="414"
              height={finalSvgHeight - 28}
              rx="8"
              fill="#F8FAFC"
              fillOpacity="0.65"
              stroke="#CBD5E1"
              strokeDasharray="4 4"
            />
            <text x="24" y="34" fontSize="10.5" fontWeight="700" fill="#475569" letterSpacing="0.04em">
              LÃNH THỔ VIỆT NAM (PHẠM VI LUẬT 91/2025/QH15)
            </text>

            {/* Border Line (Ranh giới quốc gia) */}
            <line
              x1="444"
              y1="14"
              x2="444"
              y2={finalSvgHeight - 14}
              stroke="#B91C1C"
              strokeWidth="1.5"
              strokeDasharray="5 4"
            />
            <rect x="404" y="10" width="82" height="19" rx="3" fill="#FEF2F2" stroke="#FECACA" />
            <text
              x="445"
              y="23"
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="700"
              fill="#B91C1C"
            >
              BIÊN GIỚI TIA
            </text>

            {/* Foreign / Downstream Zone Header */}
            <text x="492" y="34" fontSize="10.5" fontWeight="700" fill="#0369A1" letterSpacing="0.04em">
              BÊN XỬ LÝ & HẠ TẦNG CLOUD / SAAS ({allVendors.length})
            </text>

            {/* Link: Users VN -> App Server */}
            <path
              d={`M ${userX + userW} ${centerY} L ${appX - 6} ${centerY}`}
              fill="none"
              stroke="#047857"
              strokeWidth="2"
              markerEnd="url(#arrow-emerald)"
            />
            <rect
              x={userX + userW + 8}
              y={centerY - 19}
              width="48"
              height="16"
              rx="3"
              fill="#ECFDF5"
              stroke="#A7F3D0"
            />
            <text
              x={userX + userW + 32}
              y={centerY - 8}
              textAnchor="middle"
              fontSize="9"
              fontWeight="600"
              fill="#047857"
            >
              TLS 1.3
            </text>

            {/* Links: App Server -> Each Vendor */}
            {positionedVendors.map(({ vendor, y }) => {
              const targetY = y + vendorH / 2;
              const startX = appX + appW;
              const startY = centerY;
              const ctrl1X = startX + 42;
              const ctrl2X = vendorX - 42;
              const isHighCross = vendor.isCrossBorder && vendor.riskLevel === "high";
              const strokeColor = !vendor.isCrossBorder
                ? "#047857"
                : isHighCross
                ? "#B91C1C"
                : "#0369A1";
              const marker = !vendor.isCrossBorder
                ? "url(#arrow-emerald)"
                : isHighCross
                ? "url(#arrow-crimson)"
                : "url(#arrow-steel)";
              const isSelected = activeVendor?.id === vendor.id;

              return (
                <g key={`link-${vendor.id}`}>
                  <path
                    d={`M ${startX} ${startY} C ${ctrl1X} ${startY}, ${ctrl2X} ${targetY}, ${vendorX - 6} ${targetY}`}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={isSelected ? "2.6" : "1.7"}
                    opacity={isSelected ? 1 : 0.78}
                    className={vendor.isCrossBorder ? "svg-flow-animated" : ""}
                    markerEnd={marker}
                  />
                  {vendor.isCrossBorder && (
                    <g>
                      <circle cx="444" cy={(startY + targetY) / 2} r="3.5" fill={strokeColor} />
                    </g>
                  )}
                </g>
              );
            })}

            {/* Node 1: Data Subjects VN */}
            <g>
              <rect
                x={userX}
                y={userY}
                width={userW}
                height={userH}
                rx="8"
                fill="#FFFFFF"
                stroke="#2563EB"
                strokeWidth="1.4"
              />
              <rect x={userX} y={userY} width={userW} height="22" rx="7" fill="#2563EB" />
              <text x={userX + 10} y={userY + 14.5} fontSize="10" fontWeight="600" fill="#FFFFFF">
                CHỦ THỂ DỮ LIỆU VN
              </text>
              <text x={userX + 10} y={userY + 42} fontSize="15" fontWeight="700" fill="#0F172A">
                {state.company.estimatedDataSubjects.toLocaleString("vi-VN")}
              </text>
              <text x={userX + 10} y={userY + 57} fontSize="10" fill="#475569">
                cá nhân / khách hàng
              </text>
              <text
                x={userX + 10}
                y={userY + 78}
                fontSize="9.5"
                fontWeight="600"
                fill={evaluation.hasSensitiveData ? "#B91C1C" : "#047857"}
              >
                {evaluation.basicDataCount} Cơ bản · {evaluation.sensitiveDataCount} Nhạy cảm
              </text>
            </g>

            {/* Node 2: App Server / Controller */}
            <g>
              <rect
                x={appX}
                y={appY}
                width={appW}
                height={appH}
                rx="8"
                fill="#FFFFFF"
                stroke="#0369A1"
                strokeWidth="1.6"
              />
              <rect x={appX} y={appY} width={appW} height="24" rx="7" fill="#0369A1" />
              <text x={appX + 10} y={appY + 15.5} fontSize="10" fontWeight="600" fill="#FFFFFF">
                BÊN KIỂM SOÁT / APP SERVER
              </text>
              <text x={appX + 10} y={appY + 44} fontSize="11" fontWeight="700" fill="#0F172A">
                {state.company.companyName.slice(0, 22)}
                {state.company.companyName.length > 22 ? "…" : ""}
              </text>
              <text x={appX + 10} y={appY + 61} fontSize="10" fill="#475569">
                MST: {state.company.taxCode || "Chưa nhập"}
              </text>
              <text x={appX + 10} y={appY + 80} fontSize="9.5" fill="#334155">
                Cơ chế: RBAC · AES-256
              </text>
              <text x={appX + 10} y={appY + 97} fontSize="9.5" fontWeight="600" fill="#0369A1">
                Hạn A05: {evaluation.deadlineDateFormatted}
              </text>
            </g>

            {/* Node 3+: Selected Vendors */}
            {positionedVendors.map(({ vendor, y }) => {
              const isSelected = activeVendor?.id === vendor.id;
              const isHighCross = vendor.isCrossBorder && vendor.riskLevel === "high";
              const borderCol = isSelected
                ? "#0F172A"
                : !vendor.isCrossBorder
                ? "#047857"
                : isHighCross
                ? "#B91C1C"
                : "#0369A1";
              const badgeFill = !vendor.isCrossBorder
                ? "#ECFDF5"
                : isHighCross
                ? "#FEF2F2"
                : "#F0F9FF";
              const badgeText = !vendor.isCrossBorder
                ? "#047857"
                : isHighCross
                ? "#B91C1C"
                : "#0369A1";

              return (
                <g
                  key={vendor.id}
                  onClick={() => setSelectedVendorId(vendor.id)}
                  style={{ cursor: "pointer" }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedVendorId(vendor.id);
                    }
                  }}
                  aria-label={`Xem chi tiết pháp nhân ${vendor.name}`}
                >
                  <rect
                    x={vendorX}
                    y={y}
                    width={vendorW}
                    height={vendorH}
                    rx="6"
                    fill={isSelected ? "#F8FAFC" : "#FFFFFF"}
                    stroke={borderCol}
                    strokeWidth={isSelected ? "2" : "1.2"}
                  />
                  {/* Left accent bar */}
                  <rect x={vendorX} y={y} width="5" height={vendorH} rx="2" fill={borderCol} />
                  <text x={vendorX + 13} y={y + 18} fontSize="11.5" fontWeight="700" fill="#0F172A">
                    {vendor.name}
                  </text>
                  <text x={vendorX + 13} y={y + 34} fontSize="9.5" fill="#475569">
                    {vendor.dataCenterRegion.slice(0, 32)}
                    {vendor.dataCenterRegion.length > 32 ? "…" : ""}
                  </text>
                  <rect
                    x={vendorX + vendorW - 58}
                    y={y + 10}
                    width="50"
                    height="22"
                    rx="4"
                    fill={badgeFill}
                  />
                  <text
                    x={vendorX + vendorW - 33}
                    y={y + 24.5}
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight="700"
                    fill={badgeText}
                  >
                    {vendor.isCrossBorder ? `${vendor.countryCode} · TIA` : "VN"}
                  </text>
                </g>
              );
            })}

            {allVendors.length === 0 && (
              <g>
                <rect
                  x={vendorX}
                  y={centerY - 30}
                  width={vendorW}
                  height="60"
                  rx="6"
                  fill="#FEF2F2"
                  stroke="#FECACA"
                  strokeDasharray="4 4"
                />
                <text
                  x={vendorX + vendorW / 2}
                  y={centerY + 4}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="600"
                  fill="#B91C1C"
                >
                  Chưa chọn nhà cung cấp hạ tầng
                </text>
              </g>
            )}
          </svg>
        </div>
      </div>

      {/* Selected Node Legal Detail Inspector */}
      {activeVendor && (
        <div className="rounded-2xl border border-[#E5ECF4] bg-white p-3.5 shadow-2xs">
          <div className="flex flex-wrap items-start justify-between gap-2 pb-2.5 border-b border-[#F1F5F9]">
            <div className="flex items-center gap-2">
              <Server className="h-4 w-4 text-[#0369A1]" />
              <div>
                <h4 className="text-xs font-bold text-[#0F172A]">{activeVendor.name}</h4>
                <p className="text-[11px] text-[#475569]">{activeVendor.legalEntity}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {activeVendor.isCrossBorder ? (
                <Badge tone={activeVendor.riskLevel === "high" ? "crimson" : "steel"}>
                  Xuyên biên giới · {activeVendor.country}
                </Badge>
              ) : (
                <Badge tone="emerald">Nội địa Việt Nam</Badge>
              )}
              {activeVendor.certifications.slice(0, 2).map((cert) => (
                <Badge key={cert} tone="slate">
                  {cert}
                </Badge>
              ))}
            </div>
          </div>

          <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
            <div className="flex items-start gap-1.5">
              <Building2 className="h-3.5 w-3.5 shrink-0 text-[#64748B] mt-0.5" />
              <div>
                <span className="font-semibold text-[#334155]">Trụ sở pháp nhân: </span>
                <span className="text-[#475569]">{activeVendor.entityAddress}</span>
              </div>
            </div>
            <div className="flex items-start gap-1.5">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#64748B] mt-0.5" />
              <div>
                <span className="font-semibold text-[#334155]">Luật nước nhận: </span>
                <span className="text-[#475569]">{activeVendor.receivingCountryLaw}</span>
              </div>
            </div>
            <div className="sm:col-span-2 rounded bg-[#F8FAFC] border border-[#E2E8F0] px-2.5 py-2 text-[#334155]">
              <span className="font-semibold text-[#0F172A]">Biện pháp bảo vệ & Cơ chế TIA: </span>
              {activeVendor.transferMechanism}. {activeVendor.safeguards}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
