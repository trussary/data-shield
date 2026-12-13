"use client";

import React, { useState } from "react";
import { ComplianceEvaluation, DossierState } from "@/lib/types";
import { DATA_CATEGORIES } from "@/lib/vendor-legal-db";
import { formatVnDateFull, getAllVendors, getTodayVnDate } from "@/lib/compliance-engine";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  FileCheck2,
  FileDown,
  Lock,
  Printer,
  ShieldCheck,
  UserCheck,
} from "lucide-react";

type DocTab = "mau01" | "mau02" | "mau03" | "mau04";

interface DossierPreviewA4Props {
  state: DossierState;
  evaluation: ComplianceEvaluation;
  paywallLocked: boolean;
  lawyerApprovedBy: string | null;
  onExportDocx: () => void;
  onExportPdf: () => void;
  onOpenPaywall: () => void;
  onEscalateToExpert: () => void;
}

export function DossierPreviewA4({
  state,
  evaluation,
  paywallLocked,
  lawyerApprovedBy,
  onExportDocx,
  onExportPdf,
  onOpenPaywall,
  onEscalateToExpert,
}: DossierPreviewA4Props) {
  const [activeDoc, setActiveDoc] = useState<DocTab>("mau01");

  const todayFull = formatVnDateFull(getTodayVnDate());
  const selectedData = DATA_CATEGORIES.filter((d) => state.selectedDataCategoryIds.includes(d.id));
  const selectedVendors = getAllVendors(state).filter((v) => state.selectedVendorIds.includes(v.id));
  const crossBorderVendors = evaluation.crossBorderVendors;

  const missingSpan = (text: string) => (
    <span className="inline-block rounded bg-[#FEF2F2] px-1.5 py-0.5 font-sans text-[11px] font-bold text-[#B91C1C] border border-[#FECACA]">
      {text}
    </span>
  );

  const renderOfficialHeader = (docCode: string) => (
    <div className="grid grid-cols-12 gap-3 pb-4 mb-4 border-b border-[#0F172A]/15 text-[12px] sm:text-[13px] leading-snug">
      <div className="col-span-5 text-center">
        <div className="font-bold uppercase tracking-tight text-[#0F172A]">
          {state.company.companyName.trim().length >= 5
            ? state.company.companyName
            : missingSpan("[THIẾU TÊN DOANH NGHIỆP]")}
        </div>
        <div className="mt-1 text-[12px]">Số: {docCode}</div>
      </div>
      <div className="col-span-7 text-center">
        <div className="font-bold uppercase tracking-tight text-[#0F172A]">
          CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
        </div>
        <div className="font-bold text-[#0F172A]">Độc lập - Tự do - Hạnh phúc</div>
        <div className="mx-auto my-1 h-[1px] w-32 bg-[#0F172A]" />
        <div className="italic text-[12px] text-[#334155]">Việt Nam, {todayFull}</div>
      </div>
    </div>
  );

  const renderSignature = () => (
    <div className="mt-8 grid grid-cols-12 gap-4 pt-3 text-[12px]">
      <div className="col-span-6 text-[11px] text-[#334155] leading-relaxed">
        <div className="font-bold italic text-[#0F172A]">Nơi nhận:</div>
        <div>- Cục An ninh mạng và phòng, chống tội phạm sử dụng công nghệ cao (A05) - Bộ Công an;</div>
        <div>- Lưu: Văn thư, Bộ phận Bảo vệ DLCN (DPO).</div>
      </div>
      <div className="col-span-6 text-center">
        <div className="font-bold uppercase text-[#0F172A]">ĐẠI DIỆN THEO PHÁP LUẬT</div>
        <div className="font-bold uppercase text-[11.5px] text-[#0F172A]">
          {state.company.legalRepTitle}
        </div>
        <div className="italic text-[11px] text-[#475569]">(Ký, ghi rõ họ tên và đóng dấu)</div>
        <div className="my-5 flex items-center justify-center">
          {lawyerApprovedBy ? (
            <div className="inline-flex items-center gap-1.5 rounded border border-[#047857] bg-[#ECFDF5]/80 px-2.5 py-1 font-sans text-[10px] font-semibold text-[#047857]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Đã thẩm định pháp lý: {lawyerApprovedBy}
            </div>
          ) : (
            <div className="h-10" />
          )}
        </div>
        <div className="font-bold text-[#0F172A]">
          {state.company.legalRepName.trim().length >= 3
            ? state.company.legalRepName
            : missingSpan("[THIẾU NGƯỜI ĐẠI DIỆN]")}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-3">
      {/* Document Sub-tabs + Export Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E5ECF4] bg-white p-2 shadow-2xs">
        <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="4 Biểu mẫu A05">
          {[
            { id: "mau01" as const, label: "Mẫu 01 · Tờ khai" },
            { id: "mau02" as const, label: "Mẫu 02 · DPIA" },
            {
              id: "mau03" as const,
              label: `Mẫu 03 · TIA (${crossBorderVendors.length})`,
              highlight: evaluation.requiresTia,
            },
            { id: "mau04" as const, label: "Mẫu 04 · DPO" },
          ].map((tab) => {
            const active = activeDoc === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveDoc(tab.id)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                  active
                    ? "bg-[#EFF6FF] text-[#1D4ED8] font-semibold ring-1 ring-[#BFDBFE]"
                    : "text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant="outline"
            onClick={paywallLocked ? onOpenPaywall : onExportPdf}
          >
            {paywallLocked ? <Lock className="h-3.5 w-3.5 text-[#E11D48]" /> : <Printer className="h-3.5 w-3.5" />}
            <span>In A4</span>
          </Button>
          <Button
            size="sm"
            variant={paywallLocked ? "crimson" : "emerald"}
            onClick={paywallLocked ? onOpenPaywall : onExportDocx}
          >
            {paywallLocked ? <Lock className="h-3.5 w-3.5" /> : <FileDown className="h-3.5 w-3.5" />}
            <span>Tải .DOCX</span>
          </Button>
        </div>
      </div>

      {/* Lawyer sign-off ribbon if verified */}
      {lawyerApprovedBy && (
        <div className="flex items-center justify-between gap-2 rounded-md border border-[#A7F3D0] bg-[#ECFDF5] px-3.5 py-2 text-xs text-[#065F46]">
          <div className="flex items-center gap-2 font-medium">
            <FileCheck2 className="h-4 w-4 text-[#047857]" />
            <span>
              Hồ sơ đã được <strong>{lawyerApprovedBy}</strong> rà soát redline & ký nháy xác nhận sẵn sàng nộp Cục A05.
            </span>
          </div>
          <Badge tone="emerald">Verified A05</Badge>
        </div>
      )}

      {/* A4 Tactile Official Paper Surface */}
      <div className="relative rounded-2xl dossier-paper px-6 py-7 sm:px-9 sm:py-9 text-[#0F172A] text-[13px] leading-[1.6] overflow-hidden">
        {/* Subtle A4 corner marker */}
        <div className="pointer-events-none absolute right-3 top-2.5 font-sans text-[10px] font-medium uppercase tracking-wider text-[#94A3B8]">
          Khổ A4 · NĐ 30/2020
        </div>

        {/* MẪU 01: TỜ KHAI THÔNG BÁO */}
        {activeDoc === "mau01" && (
          <div>
            {renderOfficialHeader("01/2026/TB-DLCN")}
            <h3 className="text-center text-[15px] font-bold uppercase leading-snug">
              THÔNG BÁO GỬI HỒ SƠ ĐÁNH GIÁ TÁC ĐỘNG XỬ LÝ DỮ LIỆU CÁ NHÂN
            </h3>
            <p className="text-center italic text-[12px] text-[#334155] mt-1 mb-4">
              (Ban hành kèm theo Nghị định số 356/2025/NĐ-CP quy định chi tiết Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15)
            </p>
            <p className="text-center font-bold mb-4">
              Kính gửi: Cục An ninh mạng và phòng, chống tội phạm sử dụng công nghệ cao (A05) - Bộ Công an.
            </p>

            <div className="space-y-2 text-justify">
              <p>
                <strong>1. Tên cơ quan, tổ chức, doanh nghiệp:</strong>{" "}
                {state.company.companyName.trim().length >= 5
                  ? state.company.companyName
                  : missingSpan("[THIẾU TÊN DOANH NGHIỆP]")}
              </p>
              <p>
                <strong>2. Mã số doanh nghiệp / Mã số thuế:</strong>{" "}
                {/^\d{10}(\d{3})?$/.test(state.company.taxCode.replace(/[\s-]/g, ""))
                  ? state.company.taxCode
                  : missingSpan("[THIẾU HOẶC SAI ĐỊNH DẠNG MST]")}
              </p>
              <p>
                <strong>3. Địa chỉ trụ sở chính:</strong>{" "}
                {state.company.businessAddress.trim().length >= 10
                  ? state.company.businessAddress
                  : missingSpan("[THIẾU ĐỊA CHỈ TRỤ SỞ]")}
              </p>
              <p>
                <strong>4. Lĩnh vực kinh doanh:</strong> {state.company.industry}
              </p>
              <p>
                <strong>5. Người đại diện theo pháp luật:</strong>{" "}
                {state.company.legalRepName.trim().length >= 3
                  ? `${state.company.legalRepName} — ${state.company.legalRepTitle}`
                  : missingSpan("[THIẾU NGƯỜI ĐẠI DIỆN]")}
              </p>
              <p>
                <strong>6. Thông tin liên hệ chính thức:</strong> Email:{" "}
                {state.company.contactEmail || missingSpan("[THIẾU EMAIL]")} · Điện thoại:{" "}
                {state.company.contactPhone || missingSpan("[THIẾU SĐT]")}
              </p>
              <p>
                <strong>7. Thời điểm bắt đầu xử lý DLCN:</strong> {state.company.processingStartDate} —{" "}
                <em>Hạn chót nộp hồ sơ trong vòng 60 ngày: {evaluation.deadlineDateFormatted}.</em>
              </p>
              <p>
                <strong>8. Danh mục hồ sơ đính kèm nộp Cục A05:</strong>
              </p>
              <ul className="list-disc pl-6 space-y-1">
                <li>
                  Báo cáo Đánh giá tác động xử lý dữ liệu cá nhân (DPIA — Mẫu 02) cho{" "}
                  <strong>{state.company.estimatedDataSubjects.toLocaleString("vi-VN")}</strong> chủ thể dữ liệu.
                </li>
                {evaluation.requiresTia && (
                  <li>
                    Hồ sơ Đánh giá tác động chuyển dữ liệu cá nhân ra nước ngoài (TIA — Mẫu 03) đối với{" "}
                    <strong>{crossBorderVendors.length} pháp nhân nước ngoài</strong>.
                  </li>
                )}
                <li>
                  Quyết định bổ nhiệm / ủy quyền Nhân sự Bảo vệ Dữ liệu Cá nhân (DPO — Mẫu 04) và sơ đồ luồng dữ liệu.
                </li>
              </ul>
            </div>

            {renderSignature()}
          </div>
        )}

        {/* MẪU 02: BÁO CÁO DPIA */}
        {activeDoc === "mau02" && (
          <div>
            {renderOfficialHeader("02/2026/DPIA")}
            <h3 className="text-center text-[15px] font-bold uppercase leading-snug">
              BÁO CÁO ĐÁNH GIÁ TÁC ĐỘNG XỬ LÝ DỮ LIỆU CÁ NHÂN (DPIA)
            </h3>
            <p className="text-center italic text-[12px] text-[#334155] mt-1 mb-4">
              Theo Điều 24 Luật 91/2025/QH15 & Nghị định 356/2025/NĐ-CP
            </p>

            <div className="space-y-3">
              <div>
                <h4 className="font-bold uppercase text-[13px] mb-1">
                  I. Mục đích, Quy mô & Thời hạn lưu trữ dữ liệu
                </h4>
                <p className="text-justify">
                  <strong>Mục đích xử lý:</strong> {state.company.processingPurpose}
                </p>
                <p className="mt-1">
                  <strong>Quy mô ước tính:</strong>{" "}
                  {state.company.estimatedDataSubjects.toLocaleString("vi-VN")} cá nhân ·{" "}
                  <strong>Thời hạn lưu trữ:</strong> {state.company.retentionPeriod}.
                </p>
              </div>

              <div>
                <h4 className="font-bold uppercase text-[13px] mb-1.5">
                  II. Phân loại Dữ liệu Cá nhân xử lý ({evaluation.basicDataCount} Cơ bản ·{" "}
                  {evaluation.sensitiveDataCount} Nhạy cảm)
                </h4>
                {selectedData.length === 0 ? (
                  <div>{missingSpan("[THIẾU BẮT BUỘC: CHƯA CHỌN DANH MỤC DỮ LIỆU]")}</div>
                ) : (
                  <table className="w-full border-collapse border border-[#334155] text-[11.5px]">
                    <thead>
                      <tr className="bg-[#F1F5F9]">
                        <th className="border border-[#334155] px-2 py-1.5 text-left w-[22%]">Phân loại</th>
                        <th className="border border-[#334155] px-2 py-1.5 text-left">Danh mục dữ liệu</th>
                        <th className="border border-[#334155] px-2 py-1.5 text-left w-[30%]">Căn cứ pháp lý</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedData.map((d) => (
                        <tr key={d.id}>
                          <td
                            className={`border border-[#334155] px-2 py-1.5 font-bold ${
                              d.classification === "sensitive" ? "text-[#B91C1C]" : "text-[#0F172A]"
                            }`}
                          >
                            {d.classification === "sensitive" ? "DLCN Nhạy cảm" : "DLCN Cơ bản"}
                          </td>
                          <td className="border border-[#334155] px-2 py-1.5">{d.label}</td>
                          <td className="border border-[#334155] px-2 py-1.5">{d.legalBasisRef}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              <div className={paywallLocked ? "blur-[4px] select-none pointer-events-none" : ""}>
                <h4 className="font-bold uppercase text-[13px] mb-1.5">
                  III. Hạ tầng lưu trữ & Bên xử lý dữ liệu liên quan ({selectedVendors.length})
                </h4>
                <table className="w-full border-collapse border border-[#334155] text-[11.5px]">
                  <thead>
                    <tr className="bg-[#F1F5F9]">
                      <th className="border border-[#334155] px-2 py-1.5 text-left">Hệ thống</th>
                      <th className="border border-[#334155] px-2 py-1.5 text-left">Pháp nhân</th>
                      <th className="border border-[#334155] px-2 py-1.5 text-left">Khu vực lưu trữ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedVendors.map((v) => (
                      <tr key={v.id}>
                        <td className="border border-[#334155] px-2 py-1.5 font-bold">{v.name}</td>
                        <td className="border border-[#334155] px-2 py-1.5">{v.legalEntity}</td>
                        <td className="border border-[#334155] px-2 py-1.5">{v.dataCenterRegion}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <h4 className="font-bold uppercase text-[13px] mt-3 mb-1">
                  IV. Biện pháp kỹ thuật & tổ chức bảo vệ DLCN
                </h4>
                <ol className="list-decimal pl-5 space-y-1 text-[12px]">
                  {state.securityMeasures.map((m, idx) => (
                    <li key={idx}>{m}</li>
                  ))}
                </ol>
              </div>
            </div>

            {renderSignature()}
          </div>
        )}

        {/* MẪU 03: HỒ SƠ TIA */}
        {activeDoc === "mau03" && (
          <div>
            {renderOfficialHeader("03/2026/TIA")}
            <h3 className="text-center text-[15px] font-bold uppercase leading-snug">
              HỒ SƠ ĐÁNH GIÁ TÁC ĐỘNG CHUYỂN DỮ LIỆU CÁ NHÂN RA NƯỚC NGOÀI (TIA)
            </h3>
            <p className="text-center italic text-[12px] text-[#334155] mt-1 mb-4">
              Theo Điều 25 Luật 91/2025/QH15 · Cảnh báo mức phạt tối đa 5% doanh thu theo NĐ 330/2026/NĐ-CP
            </p>

            {!evaluation.requiresTia ? (
              <div className="rounded border border-[#A7F3D0] bg-[#ECFDF5] p-4 font-sans text-xs text-[#065F46]">
                Doanh nghiệp hiện chỉ sử dụng hạ tầng lưu trữ nội địa tại Việt Nam ({evaluation.domesticVendors.length} đơn vị). Không phát sinh nghĩa vụ lập Hồ sơ chuyển dữ liệu xuyên biên giới (TIA).
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-justify">
                  Bên chuyển dữ liệu (<strong>{state.company.companyName}</strong>) thực hiện chuyển dữ liệu cá nhân ra ngoài lãnh thổ Việt Nam cho{" "}
                  <strong>{crossBorderVendors.length} pháp nhân nước ngoài</strong> phục vụ vận hành hệ thống phần mềm và lưu trữ đám mây:
                </p>

                <div className={paywallLocked ? "blur-[4px] select-none pointer-events-none" : ""}>
                  <table className="w-full border-collapse border border-[#334155] text-[11px] leading-relaxed">
                    <thead>
                      <tr className="bg-[#F1F5F9]">
                        <th className="border border-[#334155] px-2 py-1.5 text-left w-[30%]">
                          Bên nhận & Trụ sở pháp nhân
                        </th>
                        <th className="border border-[#334155] px-2 py-1.5 text-left w-[28%]">
                          Quốc gia & Luật sở tại
                        </th>
                        <th className="border border-[#334155] px-2 py-1.5 text-left">
                          Cơ chế chuyển (SCC/DPA) & Biện pháp bảo vệ
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {crossBorderVendors.map((v) => (
                        <tr key={v.id}>
                          <td className="border border-[#334155] px-2 py-1.5 align-top">
                            <div className="font-bold text-[#0F172A]">{v.name}</div>
                            <div>{v.legalEntity}</div>
                            <div className="italic text-[#475569] mt-0.5">{v.entityAddress}</div>
                          </td>
                          <td className="border border-[#334155] px-2 py-1.5 align-top">
                            <div className="font-bold text-[#0369A1]">{v.country}</div>
                            <div>{v.dataCenterRegion}</div>
                            <div className="mt-0.5">{v.receivingCountryLaw}</div>
                          </td>
                          <td className="border border-[#334155] px-2 py-1.5 align-top">
                            <div className="font-bold">{v.transferMechanism}</div>
                            <div className="mt-0.5">{v.safeguards}</div>
                            <div className="mt-1 text-[10.5px] font-bold text-[#047857]">
                              Chứng chỉ: {v.certifications.join(" · ")}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <p className="text-justify text-[12px]">
                  <strong>Cam kết ràng buộc pháp lý:</strong> Bên chuyển dữ liệu và các Bên nhận dữ liệu nước ngoài chịu trách nhiệm bồi thường thiệt hại phát sinh nếu làm lộ lọt dữ liệu cá nhân công dân Việt Nam và cam kết xóa toàn bộ bản sao khi chấm dứt dịch vụ.
                </p>
              </div>
            )}

            {renderSignature()}
          </div>
        )}

        {/* MẪU 04: QUYẾT ĐỊNH BỔ NHIỆM DPO */}
        {activeDoc === "mau04" && (
          <div>
            {renderOfficialHeader(state.dpo.decisionNumber || "04/2026/QĐ-DPO")}
            <h3 className="text-center text-[15px] font-bold uppercase">QUYẾT ĐỊNH</h3>
            <p className="text-center font-bold text-[13px] mt-0.5 mb-4">
              {state.dpo.mode === "sme_exempt"
                ? "Về việc xác nhận diện miễn trừ tạm thời và cử đầu mối phụ trách Bảo vệ dữ liệu cá nhân"
                : "Về việc bổ nhiệm / ủy quyền Nhân sự Bảo vệ Dữ liệu Cá nhân (DPO)"}
            </p>

            <div className="space-y-2 text-justify">
              <p className="italic">Căn cứ Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15;</p>
              <p className="italic">
                Căn cứ Nghị định 356/2025/NĐ-CP của Chính phủ quy định chi tiết một số điều của Luật Bảo vệ dữ liệu cá nhân;
              </p>
              <p className="text-center font-bold uppercase py-2">QUYẾT ĐỊNH:</p>
              <p>
                <strong>Điều 1.</strong>{" "}
                {state.dpo.mode === "sme_exempt" ? (
                  <>
                    Xác nhận <strong>{state.company.companyName}</strong> áp dụng diện miễn trừ tạm thời bổ nhiệm DPO chuyên trách và phân công ông/bà{" "}
                    <strong>{state.company.legalRepName}</strong> làm đầu mối liên hệ với Cục A05.
                  </>
                ) : (
                  <>
                    Bổ nhiệm / Ủy quyền ông/bà{" "}
                    <strong>
                      {state.dpo.fullName.trim().length >= 3
                        ? state.dpo.fullName
                        : missingSpan("[THIẾU TÊN NHÂN SỰ DPO]")}
                    </strong>{" "}
                    giữ chức danh <strong>{state.dpo.title}</strong> (Email:{" "}
                    {state.dpo.email || missingSpan("[THIẾU EMAIL DPO]")} · SĐT:{" "}
                    {state.dpo.phone || "[Chưa nhập]"}) đảm nhiệm vai trò Nhân sự Bảo vệ Dữ liệu Cá nhân (DPO).
                  </>
                )}
              </p>
              <p>
                <strong>Điều 2. Tiêu chuẩn năng lực theo Điều 13 NĐ 356/2025/NĐ-CP:</strong>{" "}
                {evaluation.dpoStatus === "non_compliant"
                  ? missingSpan(evaluation.dpoStatusMessage)
                  : evaluation.dpoStatusMessage}
              </p>
              <p>
                <strong>Điều 3. Quyền hạn và nghĩa vụ:</strong> Nhân sự DPO được bảo đảm tính độc lập chuyên môn, trực tiếp rà soát Hồ sơ DPIA/TIA, đào tạo nhân sự nội bộ và là đầu mối báo cáo sự cố vi phạm dữ liệu trong thời hạn 72 giờ tới Cục A05 - Bộ Công an.
              </p>
            </div>

            {renderSignature()}
          </div>
        )}

        {/* CUSTOMER PAYWALL OVERLAY (When toggled ON in top bar) */}
        {paywallLocked && (activeDoc === "mau02" || activeDoc === "mau03") && (
          <div className="absolute inset-x-0 bottom-0 top-[44%] flex items-center justify-center bg-gradient-to-t from-[#FCFBF9] via-[#FCFBF9]/95 to-[#FCFBF9]/40 p-6">
            <div className="w-full max-w-md rounded-lg border border-[#CBD5E1] bg-white p-5 text-center shadow-xl font-sans">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]">
                <Lock className="h-5 w-5" />
              </div>
              <h4 className="mt-3 text-sm font-bold text-[#0F172A]">
                Mở khóa Trọn bộ 4 Biểu mẫu A05 (.DOCX & PDF A4)
              </h4>
              <p className="mt-1 text-xs text-[#475569]">
                Bao gồm bảng ánh xạ pháp nhân nước ngoài, phụ lục SCC/DPA chi tiết và sơ đồ luồng dữ liệu chuẩn nộp Cục A05.
              </p>
              <div className="mt-4 flex flex-col sm:flex-row items-center justify-center gap-2">
                <Button variant="primary" size="md" onClick={onOpenPaywall} className="w-full sm:w-auto">
                  Mở khóa 1.990.000đ (VietQR)
                </Button>
                <Button variant="outline" size="md" onClick={onEscalateToExpert} className="w-full sm:w-auto">
                  <UserCheck className="h-3.5 w-3.5" />
                  Thẩm định Luật sư (4,99tr)
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
