import { ComplianceEvaluation, DossierState } from "./types";
import { DATA_CATEGORIES } from "./vendor-legal-db";
import { formatVnDateFull, getAllVendors, getTodayVnDate } from "./compliance-engine";

// ============================================================================
// Pure TypeScript Uncompressed ZIP Writer (Zero external dependencies)
// Produces genuine, standards-compliant OOXML .docx files opened cleanly by
// Microsoft Word, Google Docs, and LibreOffice without security warnings.
// ============================================================================

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

interface ZipEntry {
  name: string;
  data: Uint8Array;
}

function createZipBlob(entries: ZipEntry[], mimeType: string): Blob {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const data = entry.data;
    const crc = crc32(data);

    // Local file header (30 bytes + filename)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true); // version needed
    lv.setUint16(6, 0x0800, true); // UTF-8 flag
    lv.setUint16(8, 0, true); // compression method: store
    lv.setUint16(10, 0, true); // mod time
    lv.setUint16(12, 0x5421, true); // mod date
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, data);

    // Central directory header (46 bytes + filename)
    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + data.length;
  }

  const centralSize = centralParts.reduce((acc, part) => acc + part.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const blobParts: BlobPart[] = [
    ...localParts.map((u) => new Uint8Array(u)),
    ...centralParts.map((u) => new Uint8Array(u)),
    new Uint8Array(eocd),
  ];

  return new Blob(blobParts, { type: mimeType });
}

// ============================================================================
// WordprocessingML XML Helpers
// ============================================================================

function xmlEscape(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wParagraph(
  text: string,
  opts?: {
    bold?: boolean;
    italic?: boolean;
    align?: "left" | "center" | "right" | "both";
    sizeHalfPt?: number;
    spaceBefore?: number;
    spaceAfter?: number;
    pageBreakBefore?: boolean;
    color?: string;
  }
): string {
  const jc = opts?.align ? `<w:jc w:val="${opts.align}"/>` : `<w:jc w:val="both"/>`;
  const spacing = `<w:spacing w:before="${opts?.spaceBefore ?? 60}" w:after="${opts?.spaceAfter ?? 80}" w:line="276" w:lineRule="auto"/>`;
  const pb = opts?.pageBreakBefore ? "<w:pageBreakBefore/>" : "";
  const bold = opts?.bold ? "<w:b/>" : "";
  const italic = opts?.italic ? "<w:i/>" : "";
  const size = opts?.sizeHalfPt ?? 26; // 13pt Times New Roman per Nghị định 30/2020/NĐ-CP
  const color = opts?.color ? `<w:color w:val="${opts.color}"/>` : "";

  return `<w:p>
    <w:pPr>${pb}${jc}${spacing}</w:pPr>
    <w:r>
      <w:rPr>
        <w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>
        ${bold}${italic}${color}
        <w:sz w:val="${size}"/><w:szCs w:val="${size}"/>
      </w:rPr>
      <w:t xml:space="preserve">${xmlEscape(text)}</w:t>
    </w:r>
  </w:p>`;
}

function wHeaderBanner(companyName: string, docNumber: string, dateFull: string): string {
  return `<w:tbl>
    <w:tblPr>
      <w:tblW w:w="9638" w:type="dxa"/>
      <w:tblBorders>
        <w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/><w:right w:val="none"/>
        <w:insideH w:val="none"/><w:insideV w:val="none"/>
      </w:tblBorders>
    </w:tblPr>
    <w:tr>
      <w:tc>
        <w:tcPr><w:tcW w:w="4200" w:type="dxa"/></w:tcPr>
        ${wParagraph(companyName.toUpperCase(), { bold: true, align: "center", sizeHalfPt: 24, spaceBefore: 0, spaceAfter: 40 })}
        ${wParagraph(`Số: ${docNumber}`, { align: "center", sizeHalfPt: 24, spaceBefore: 0, spaceAfter: 40 })}
      </w:tc>
      <w:tc>
        <w:tcPr><w:tcW w:w="5438" w:type="dxa"/></w:tcPr>
        ${wParagraph("CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM", { bold: true, align: "center", sizeHalfPt: 24, spaceBefore: 0, spaceAfter: 20 })}
        ${wParagraph("Độc lập - Tự do - Hạnh phúc", { bold: true, align: "center", sizeHalfPt: 26, spaceBefore: 0, spaceAfter: 20 })}
        ${wParagraph("——————————————", { align: "center", sizeHalfPt: 20, spaceBefore: 0, spaceAfter: 40 })}
        ${wParagraph(`Việt Nam, ${dateFull}`, { italic: true, align: "center", sizeHalfPt: 24, spaceBefore: 0, spaceAfter: 40 })}
      </w:tc>
    </w:tr>
  </w:tbl>`;
}

function wTable(headers: string[], rows: string[][]): string {
  const colWidth = Math.floor(9638 / headers.length);
  const headerCells = headers
    .map(
      (h) => `<w:tc>
        <w:tcPr>
          <w:tcW w:w="${colWidth}" w:type="dxa"/>
          <w:shd w:val="clear" w:color="auto" w:fill="F1F5F9"/>
        </w:tcPr>
        ${wParagraph(h, { bold: true, align: "center", sizeHalfPt: 22, spaceBefore: 40, spaceAfter: 40 })}
      </w:tc>`
    )
    .join("");

  const bodyRows = rows
    .map(
      (row) =>
        `<w:tr>${row
          .map(
            (cell) => `<w:tc>
              <w:tcPr><w:tcW w:w="${colWidth}" w:type="dxa"/></w:tcPr>
              ${wParagraph(cell, { align: "left", sizeHalfPt: 22, spaceBefore: 40, spaceAfter: 40 })}
            </w:tc>`
          )
          .join("")}</w:tr>`
    )
    .join("");

  return `<w:tbl>
    <w:tblPr>
      <w:tblW w:w="9638" w:type="dxa"/>
      <w:tblBorders>
        <w:top w:val="single" w:sz="4" w:space="0" w:color="334155"/>
        <w:left w:val="single" w:sz="4" w:space="0" w:color="334155"/>
        <w:bottom w:val="single" w:sz="4" w:space="0" w:color="334155"/>
        <w:right w:val="single" w:sz="4" w:space="0" w:color="334155"/>
        <w:insideH w:val="single" w:sz="4" w:space="0" w:color="94A3B8"/>
        <w:insideV w:val="single" w:sz="4" w:space="0" w:color="94A3B8"/>
      </w:tblBorders>
    </w:tblPr>
    <w:tr>${headerCells}</w:tr>
    ${bodyRows}
  </w:tbl>`;
}

function wSignatureBlock(title: string, signerName: string): string {
  return `<w:tbl>
    <w:tblPr>
      <w:tblW w:w="9638" w:type="dxa"/>
      <w:tblBorders>
        <w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/><w:right w:val="none"/>
        <w:insideH w:val="none"/><w:insideV w:val="none"/>
      </w:tblBorders>
    </w:tblPr>
    <w:tr>
      <w:tc>
        <w:tcPr><w:tcW w:w="4819" w:type="dxa"/></w:tcPr>
        ${wParagraph("Nơi nhận:", { bold: true, italic: true, align: "left", sizeHalfPt: 22 })}
        ${wParagraph("- Cục An ninh mạng và phòng, chống tội phạm sử dụng công nghệ cao (A05) - Bộ Công an;", { align: "left", sizeHalfPt: 20, spaceBefore: 0, spaceAfter: 20 })}
        ${wParagraph("- Lưu: Văn thư, Bộ phận Bảo vệ DLCN (DPO).", { align: "left", sizeHalfPt: 20, spaceBefore: 0, spaceAfter: 20 })}
      </w:tc>
      <w:tc>
        <w:tcPr><w:tcW w:w="4819" w:type="dxa"/></w:tcPr>
        ${wParagraph("ĐẠI DIỆN THEO PHÁP LUẬT", { bold: true, align: "center", sizeHalfPt: 24, spaceBefore: 40, spaceAfter: 20 })}
        ${wParagraph(title.toUpperCase(), { bold: true, align: "center", sizeHalfPt: 22, spaceBefore: 0, spaceAfter: 20 })}
        ${wParagraph("(Ký, ghi rõ họ tên và đóng dấu)", { italic: true, align: "center", sizeHalfPt: 22, spaceBefore: 0, spaceAfter: 600 })}
        ${wParagraph(signerName || "[CHƯA NHẬP NGƯỜI ĐẠI DIỆN]", { bold: true, align: "center", sizeHalfPt: 24, spaceBefore: 120, spaceAfter: 40 })}
      </w:tc>
    </w:tr>
  </w:tbl>`;
}

export function buildDocxBlob(state: DossierState, evaluation: ComplianceEvaluation): Blob {
  const todayFull = formatVnDateFull(getTodayVnDate());
  const selectedData = DATA_CATEGORIES.filter((d) => state.selectedDataCategoryIds.includes(d.id));
  const basicData = selectedData.filter((d) => d.classification === "basic");
  const sensitiveData = selectedData.filter((d) => d.classification === "sensitive");
  const selectedVendors = getAllVendors(state).filter((v) => state.selectedVendorIds.includes(v.id));
  const crossBorderVendors = evaluation.crossBorderVendors;

  const roleLabel =
    state.company.processingRole === "controller"
      ? "Bên Kiểm soát dữ liệu cá nhân"
      : state.company.processingRole === "controller_processor"
      ? "Bên Kiểm soát và Xử lý dữ liệu cá nhân"
      : "Bên Xử lý dữ liệu cá nhân";

  const bodyParts: string[] = [];

  // ---------------------------------------------------------------------------
  // MẪU 01 — TỜ KHAI THÔNG BÁO GỬI CỤC A05
  // ---------------------------------------------------------------------------
  bodyParts.push(
    wHeaderBanner(state.company.companyName || "[TÊN DOANH NGHIỆP]", "01/2026/TB-DLCN", todayFull),
    wParagraph("THÔNG BÁO GỬI HỒ SƠ ĐÁNH GIÁ TÁC ĐỘNG XỬ LÝ DỮ LIỆU CÁ NHÂN", {
      bold: true,
      align: "center",
      sizeHalfPt: 28,
      spaceBefore: 200,
      spaceAfter: 40,
    }),
    wParagraph("(Theo Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 và Nghị định 356/2025/NĐ-CP)", {
      italic: true,
      align: "center",
      sizeHalfPt: 24,
      spaceBefore: 0,
      spaceAfter: 160,
    }),
    wParagraph("Kính gửi: Cục An ninh mạng và phòng, chống tội phạm sử dụng công nghệ cao (A05) - Bộ Công an.", {
      bold: true,
      align: "center",
      sizeHalfPt: 26,
      spaceBefore: 80,
      spaceAfter: 160,
    }),
    wParagraph(`1. Tên cơ quan, tổ chức, doanh nghiệp: ${state.company.companyName || "[THIẾU THÔNG TIN]"}`),
    wParagraph(`2. Mã số doanh nghiệp / Mã số thuế: ${state.company.taxCode || "[THIẾU MST]"}`),
    wParagraph(`3. Địa chỉ trụ sở chính: ${state.company.businessAddress || "[THIẾU ĐỊA CHỈ]"}`),
    wParagraph(`4. Ngành nghề kinh doanh chính: ${state.company.industry}`),
    wParagraph(`5. Vai trò xử lý dữ liệu cá nhân: ${roleLabel}`),
    wParagraph(
      `6. Người đại diện theo pháp luật: ${state.company.legalRepName || "[THIẾU]"} — Chức vụ: ${state.company.legalRepTitle}`
    ),
    wParagraph(
      `7. Thông tin liên hệ chính thức: Email ${state.company.contactEmail || "[THIẾU]"} | Điện thoại: ${state.company.contactPhone || "[THIẾU]"}`
    ),
    wParagraph(
      `8. Ngày bắt đầu xử lý dữ liệu cá nhân: ${state.company.processingStartDate} (Hạn chót nộp 60 ngày: ${evaluation.deadlineDateFormatted}).`
    ),
    wParagraph(
      `Doanh nghiệp trân trọng gửi kèm: (i) Báo cáo Đánh giá tác động xử lý dữ liệu cá nhân (DPIA); ${
        evaluation.requiresTia
          ? `(ii) Hồ sơ Đánh giá tác động chuyển dữ liệu cá nhân ra nước ngoài (TIA - ${crossBorderVendors.length} đơn vị nhận); `
          : ""
      }(iii) Quyết định bổ nhiệm/ủy quyền Nhân sự Bảo vệ dữ liệu cá nhân (DPO) và các phụ lục kỹ thuật kèm theo. Doanh nghiệp cam kết chịu trách nhiệm trước pháp luật về tính chính xác, trung thực của hồ sơ.`
    ),
    wSignatureBlock(state.company.legalRepTitle, state.company.legalRepName)
  );

  // ---------------------------------------------------------------------------
  // MẪU 02 — BÁO CÁO ĐÁNH GIÁ TÁC ĐỘNG XỬ LÝ DLCN (DPIA)
  // ---------------------------------------------------------------------------
  bodyParts.push(
    wParagraph("", { pageBreakBefore: true }),
    wHeaderBanner(state.company.companyName || "[TÊN DOANH NGHIỆP]", "02/2026/DPIA", todayFull),
    wParagraph("BÁO CÁO ĐÁNH GIÁ TÁC ĐỘNG XỬ LÝ DỮ LIỆU CÁ NHÂN (DPIA)", {
      bold: true,
      align: "center",
      sizeHalfPt: 28,
      spaceBefore: 200,
      spaceAfter: 120,
    }),
    wParagraph("I. MỤC ĐÍCH, PHẠM VI VÀ QUY MÔ XỬ LÝ", { bold: true, sizeHalfPt: 26, spaceBefore: 120 }),
    wParagraph(`- Mục đích xử lý: ${state.company.processingPurpose}`),
    wParagraph(
      `- Số lượng chủ thể dữ liệu dự kiến: ${state.company.estimatedDataSubjects.toLocaleString("vi-VN")} cá nhân.`
    ),
    wParagraph(`- Thời hạn lưu trữ dữ liệu: ${state.company.retentionPeriod}.`),
    wParagraph("II. PHÂN LOẠI DỮ LIỆU CÁ NHÂN XỬ LÝ (ĐIỀU 2 LUẬT 91/2025/QH15)", {
      bold: true,
      sizeHalfPt: 26,
      spaceBefore: 120,
    }),
    wTable(
      ["Phân loại", "Danh mục dữ liệu cá nhân", "Căn cứ pháp lý"],
      selectedData.length > 0
        ? selectedData.map((d) => [
            d.classification === "sensitive" ? "DLCN Nhạy cảm" : "DLCN Cơ bản",
            d.label,
            d.legalBasisRef,
          ])
        : [["Chưa khai báo", "Vui lòng chọn danh mục dữ liệu", "Điều 2 Luật 91/2025/QH15"]]
    ),
    wParagraph(
      `Tổng hợp: ${basicData.length} nhóm Dữ liệu cá nhân cơ bản và ${sensitiveData.length} nhóm Dữ liệu cá nhân nhạy cảm.`,
      { italic: true, spaceBefore: 80 }
    ),
    wParagraph("III. DANH SÁCH HỆ THỐNG VÀ BÊN XỬ LÝ DỮ LIỆU LIÊN QUAN", {
      bold: true,
      sizeHalfPt: 26,
      spaceBefore: 120,
    }),
    wTable(
      ["Hệ thống / Đối tác", "Pháp nhân cung cấp", "Khu vực lưu trữ", "Phân loại"],
      selectedVendors.length > 0
        ? selectedVendors.map((v) => [
            v.name,
            v.legalEntity,
            v.dataCenterRegion,
            v.isCrossBorder ? `Xuyên biên giới (${v.country})` : "Nội địa Việt Nam",
          ])
        : [["Chưa khai báo", "-", "-", "-"]]
    ),
    wParagraph("IV. ĐÁNH GIÁ RỦI RO VÀ BIỆN PHÁP BẢO VỆ DỮ LIỆU CÁ NHÂN", {
      bold: true,
      sizeHalfPt: 26,
      spaceBefore: 120,
    }),
    ...state.securityMeasures.map((m, idx) => wParagraph(`${idx + 1}. ${m}`)),
    wSignatureBlock(state.company.legalRepTitle, state.company.legalRepName)
  );

  // ---------------------------------------------------------------------------
  // MẪU 03 — HỒ SƠ CHUYỂN DỮ LIỆU CÁ NHÂN XUYÊN BIÊN GIỚI (TIA)
  // ---------------------------------------------------------------------------
  bodyParts.push(
    wParagraph("", { pageBreakBefore: true }),
    wHeaderBanner(state.company.companyName || "[TÊN DOANH NGHIỆP]", "03/2026/TIA", todayFull),
    wParagraph("HỒ SƠ ĐÁNH GIÁ TÁC ĐỘNG CHUYỂN DỮ LIỆU CÁ NHÂN RA NƯỚC NGOÀI (TIA)", {
      bold: true,
      align: "center",
      sizeHalfPt: 28,
      spaceBefore: 200,
      spaceAfter: 80,
    }),
    wParagraph("(Lập theo Điều 25 Luật 91/2025/QH15, Nghị định 356/2025/NĐ-CP và cảnh báo chế tài NĐ 330/2026/NĐ-CP)", {
      italic: true,
      align: "center",
      sizeHalfPt: 22,
      spaceBefore: 0,
      spaceAfter: 120,
    }),
    wParagraph(
      evaluation.requiresTia
        ? `Doanh nghiệp hiện thực hiện chuyển dữ liệu cá nhân ra ngoài lãnh thổ nước Cộng hòa xã hội chủ nghĩa Việt Nam tới ${crossBorderVendors.length} pháp nhân nước ngoài cung cấp hạ tầng đám mây, phân tích và AI:`
        : "Tại thời điểm lập hồ sơ, doanh nghiệp lưu trữ và xử lý 100% dữ liệu cá nhân trong lãnh thổ Việt Nam, không phát sinh hoạt động chuyển dữ liệu cá nhân xuyên biên giới."
    ),
    ...(evaluation.requiresTia
      ? [
          wTable(
            ["Bên nhận dữ liệu & Địa chỉ pháp nhân", "Quốc gia & Luật áp dụng", "Cơ chế chuyển & Biện pháp bảo vệ"],
            crossBorderVendors.map((v) => [
              `${v.name}\n${v.legalEntity}\nĐịa chỉ: ${v.entityAddress}`,
              `${v.country} (${v.dataCenterRegion})\nLuật: ${v.receivingCountryLaw}`,
              `${v.transferMechanism}\nChứng chỉ: ${v.certifications.join(", ")}\nBảo mật: ${v.safeguards}`,
            ])
          ),
          wParagraph(
            "Cam kết ràng buộc: Doanh nghiệp đã ký kết Phụ lục Xử lý Dữ liệu (DPA) và Điều khoản Hợp đồng Tiêu chuẩn (SCC/MCC) quy định rõ trách nhiệm bảo mật, giới hạn mục đích sử dụng và nghĩa vụ xóa/trả lại dữ liệu khi chấm dứt hợp đồng.",
            { spaceBefore: 120 }
          ),
        ]
      : []),
    wSignatureBlock(state.company.legalRepTitle, state.company.legalRepName)
  );

  // ---------------------------------------------------------------------------
  // MẪU 04 — QUYẾT ĐỊNH BỔ NHIỆM NHÂN SỰ BẢO VỆ DLCN (DPO)
  // ---------------------------------------------------------------------------
  bodyParts.push(
    wParagraph("", { pageBreakBefore: true }),
    wHeaderBanner(
      state.company.companyName || "[TÊN DOANH NGHIỆP]",
      state.dpo.decisionNumber || "04/2026/QĐ-DPO",
      todayFull
    ),
    wParagraph("QUYẾT ĐỊNH", { bold: true, align: "center", sizeHalfPt: 28, spaceBefore: 200, spaceAfter: 40 }),
    wParagraph(
      state.dpo.mode === "sme_exempt"
        ? "Về việc xác nhận diện miễn trừ tạm thời và cử đầu mối phụ trách Bảo vệ dữ liệu cá nhân"
        : "Về việc bổ nhiệm / ủy quyền Nhân sự Bảo vệ Dữ liệu Cá nhân (DPO)",
      { bold: true, align: "center", sizeHalfPt: 26, spaceBefore: 0, spaceAfter: 160 }
    ),
    wParagraph("Căn cứ Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15;", { italic: true }),
    wParagraph("Căn cứ Nghị định 356/2025/NĐ-CP của Chính phủ quy định chi tiết một số điều của Luật Bảo vệ DLCN;", {
      italic: true,
    }),
    wParagraph("QUYẾT ĐỊNH:", { bold: true, align: "center", sizeHalfPt: 26, spaceBefore: 120, spaceAfter: 100 }),
    wParagraph(
      state.dpo.mode === "sme_exempt"
        ? `Điều 1. Xác nhận ${state.company.companyName} thuộc diện doanh nghiệp nhỏ/vừa hoặc khởi nghiệp đổi mới sáng tạo không xử lý dữ liệu nhạy cảm quy mô lớn theo Nghị định 356/2025/NĐ-CP; cử ông/bà ${state.company.legalRepName || state.dpo.fullName || "[CHƯA NHẬP]"} làm đầu mối liên hệ chính thức với Cục A05.`
        : `Điều 1. Bổ nhiệm / Ủy quyền ông/bà: ${state.dpo.fullName || "[CHƯA NHẬP TÊN DPO]"} giữ chức danh: ${state.dpo.title} (Email: ${state.dpo.email || "[THIẾU]"} | SĐT: ${state.dpo.phone || "[THIẾU]"}) đảm nhiệm vai trò Nhân sự Bảo vệ Dữ liệu Cá nhân (DPO).`
    ),
    wParagraph(
      `Điều 2. Tiêu chuẩn năng lực: ${evaluation.dpoStatusMessage}`
    ),
    wParagraph(
      "Điều 3. Nhân sự DPO có trách nhiệm giám sát tuân thủ Luật 91/2025/QH15, duy trì và cập nhật Hồ sơ DPIA/TIA, đào tạo nội bộ và là đầu mối trực tiếp làm việc, báo cáo sự cố 72 giờ với Cục An ninh mạng và phòng, chống tội phạm sử dụng công nghệ cao (A05) - Bộ Công an."
    ),
    wSignatureBlock(state.company.legalRepTitle, state.company.legalRepName)
  );

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${bodyParts.join("\n")}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1701" w:header="720" w:footer="720" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const docRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>`;

  const encoder = new TextEncoder();
  return createZipBlob(
    [
      { name: "[Content_Types].xml", data: encoder.encode(contentTypesXml) },
      { name: "_rels/.rels", data: encoder.encode(relsXml) },
      { name: "word/_rels/document.xml.rels", data: encoder.encode(docRelsXml) },
      { name: "word/document.xml", data: encoder.encode(documentXml) },
    ],
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  );
}

export function downloadDossierDocx(state: DossierState, evaluation: ComplianceEvaluation): void {
  const blob = buildDocxBlob(state, evaluation);
  const safeTax = (state.company.taxCode || "DPIA").replace(/[^0-9A-Za-z_-]/g, "");
  const fileName = `DataShield_VN_A05_${safeTax}_2026.docx`;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// ============================================================================
// Print-Ready Official Vietnamese A4 PDF Generator (Decree 30/2020/NĐ-CP)
// ============================================================================

function htmlEscape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function exportDossierPrintA4(state: DossierState, evaluation: ComplianceEvaluation): boolean {
  const printWindow = window.open("", "_blank", "width=920,height=1100");
  if (!printWindow) {
    return false;
  }

  const todayFull = formatVnDateFull(getTodayVnDate());
  const selectedData = DATA_CATEGORIES.filter((d) => state.selectedDataCategoryIds.includes(d.id));
  const selectedVendors = getAllVendors(state).filter((v) => state.selectedVendorIds.includes(v.id));
  const crossBorderVendors = evaluation.crossBorderVendors;

  const headerHtml = (docCode: string) => `
    <table class="banner-table">
      <tr>
        <td style="width:43%;text-align:center;vertical-align:top;">
          <div style="font-weight:700;text-transform:uppercase;font-size:12pt;">${htmlEscape(
            state.company.companyName || "[TÊN DOANH NGHIỆP]"
          )}</div>
          <div style="margin-top:4px;font-size:12pt;">Số: ${htmlEscape(docCode)}</div>
        </td>
        <td style="width:57%;text-align:center;vertical-align:top;">
          <div style="font-weight:700;font-size:12pt;">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
          <div style="font-weight:700;font-size:13pt;margin-top:2px;">Độc lập - Tự do - Hạnh phúc</div>
          <div style="width:160px;height:1px;background:#0f172a;margin:4px auto 6px;"></div>
          <div style="font-style:italic;font-size:12pt;">Việt Nam, ${htmlEscape(todayFull)}</div>
        </td>
      </tr>
    </table>
  `;

  const signatureHtml = `
    <table class="sig-table">
      <tr>
        <td style="width:50%;vertical-align:top;font-size:11pt;">
          <strong><em>Nơi nhận:</em></strong><br/>
          - Cục An ninh mạng và phòng, chống tội phạm sử dụng công nghệ cao (A05) - Bộ Công an;<br/>
          - Lưu: Văn thư, Nhân sự DPO.
        </td>
        <td style="width:50%;text-align:center;vertical-align:top;">
          <div style="font-weight:700;">ĐẠI DIỆN THEO PHÁP LUẬT</div>
          <div style="font-weight:700;text-transform:uppercase;font-size:11.5pt;">${htmlEscape(
            state.company.legalRepTitle
          )}</div>
          <div style="font-style:italic;font-size:11.5pt;">(Ký, ghi rõ họ tên và đóng dấu)</div>
          <div style="height:76px;"></div>
          <div style="font-weight:700;">${htmlEscape(state.company.legalRepName || "[CHƯA NHẬP]")}</div>
        </td>
      </tr>
    </table>
  `;

  const html = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>Bộ Hồ Sơ A05 DPIA & TIA — ${htmlEscape(state.company.companyName)}</title>
  <style>
    @page { size: A4 portrait; margin: 20mm 20mm 20mm 28mm; }
    body {
      font-family: "Times New Roman", "Noto Serif", Georgia, serif;
      font-size: 13pt;
      line-height: 1.45;
      color: #0f172a;
      margin: 0;
      padding: 0;
      background: #ffffff;
    }
    .page-section {
      page-break-after: always;
      padding-bottom: 12mm;
    }
    .page-section:last-child {
      page-break-after: auto;
    }
    .banner-table, .sig-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 14px;
    }
    .sig-table { margin-top: 24px; }
    h1 {
      font-size: 14.5pt;
      text-align: center;
      text-transform: uppercase;
      margin: 14px 0 4px;
    }
    .subtitle {
      text-align: center;
      font-style: italic;
      font-size: 12pt;
      margin-bottom: 14px;
    }
    h2 {
      font-size: 13pt;
      margin: 14px 0 6px;
      text-transform: uppercase;
    }
    p { margin: 5px 0; text-align: justify; }
    table.data-table {
      width: 100%;
      border-collapse: collapse;
      margin: 10px 0 14px;
      font-size: 11.5pt;
    }
    table.data-table th, table.data-table td {
      border: 1px solid #334155;
      padding: 6px 8px;
      vertical-align: top;
      text-align: left;
    }
    table.data-table th {
      background: #f1f5f9;
      text-align: center;
      font-weight: 700;
    }
    .no-print {
      background: #0f172a;
      color: #fff;
      padding: 10px 20px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-family: system-ui, sans-serif;
      font-size: 13px;
    }
    .no-print button {
      background: #047857;
      color: #fff;
      border: none;
      padding: 8px 14px;
      border-radius: 6px;
      font-weight: 600;
      cursor: pointer;
    }
    @media print {
      .no-print { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="no-print">
    <span><strong>DataShield VN</strong> — Bản in chuẩn khổ A4 (Nghị định 30/2020/NĐ-CP · 4 biểu mẫu A05)</span>
    <button onclick="window.print()">In / Lưu PDF A4</button>
  </div>

  <div class="page-section">
    ${headerHtml("01/2026/TB-DLCN")}
    <h1>Thông báo gửi Hồ sơ Đánh giá tác động xử lý dữ liệu cá nhân</h1>
    <div class="subtitle">(Theo Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 và Nghị định 356/2025/NĐ-CP)</div>
    <p style="text-align:center;font-weight:700;margin-bottom:14px;">Kính gửi: Cục An ninh mạng và phòng, chống tội phạm sử dụng công nghệ cao (A05) - Bộ Công an</p>
    <p><strong>1. Tên doanh nghiệp / tổ chức:</strong> ${htmlEscape(state.company.companyName)}</p>
    <p><strong>2. Mã số thuế / ĐKKD:</strong> ${htmlEscape(state.company.taxCode)}</p>
    <p><strong>3. Địa chỉ trụ sở chính:</strong> ${htmlEscape(state.company.businessAddress)}</p>
    <p><strong>4. Lĩnh vực hoạt động:</strong> ${htmlEscape(state.company.industry)}</p>
    <p><strong>5. Người đại diện theo pháp luật:</strong> ${htmlEscape(state.company.legalRepName)} (${htmlEscape(state.company.legalRepTitle)})</p>
    <p><strong>6. Thông tin liên hệ chính thức:</strong> ${htmlEscape(state.company.contactEmail)} · ${htmlEscape(state.company.contactPhone)}</p>
    <p><strong>7. Thời điểm bắt đầu xử lý DLCN:</strong> ${htmlEscape(state.company.processingStartDate)} (Hạn chót nộp 60 ngày: ${htmlEscape(evaluation.deadlineDateFormatted)})</p>
    <p><strong>8. Thành phần hồ sơ gửi kèm:</strong> Báo cáo DPIA (Mẫu 02), ${
      evaluation.requiresTia ? `Hồ sơ Chuyển dữ liệu xuyên biên giới TIA cho ${crossBorderVendors.length} pháp nhân nước ngoài (Mẫu 03), ` : ""
    }Quyết định bổ nhiệm/ủy quyền Nhân sự DPO (Mẫu 04) và sơ đồ luồng dữ liệu kỹ thuật.</p>
    ${signatureHtml}
  </div>

  <div class="page-section">
    ${headerHtml("02/2026/DPIA")}
    <h1>Báo cáo Đánh giá tác động xử lý dữ liệu cá nhân (DPIA)</h1>
    <div class="subtitle">Cơ sở pháp lý: Luật 91/2025/QH15 & Nghị định 356/2025/NĐ-CP</div>
    <h2>I. Mục đích, Quy mô & Thời hạn lưu trữ</h2>
    <p><strong>Mục đích xử lý:</strong> ${htmlEscape(state.company.processingPurpose)}</p>
    <p><strong>Quy mô chủ thể dữ liệu:</strong> Khoảng ${state.company.estimatedDataSubjects.toLocaleString("vi-VN")} cá nhân · <strong>Thời hạn lưu trữ:</strong> ${htmlEscape(state.company.retentionPeriod)}.</p>
    <h2>II. Phân loại Dữ liệu Cá nhân xử lý</h2>
    <table class="data-table">
      <thead><tr><th>Phân loại</th><th>Danh mục dữ liệu</th><th>Căn cứ pháp lý</th></tr></thead>
      <tbody>
        ${selectedData
          .map(
            (d) => `<tr>
              <td><strong>${d.classification === "sensitive" ? "DLCN Nhạy cảm" : "DLCN Cơ bản"}</strong></td>
              <td>${htmlEscape(d.label)}</td>
              <td>${htmlEscape(d.legalBasisRef)}</td>
            </tr>`
          )
          .join("")}
      </tbody>
    </table>
    <h2>III. Hệ thống xử lý & Biện pháp bảo vệ</h2>
    <table class="data-table">
      <thead><tr><th>Nhà cung cấp / Hệ thống</th><th>Pháp nhân</th><th>Khu vực dữ liệu</th><th>Phạm vi</th></tr></thead>
      <tbody>
        ${selectedVendors
          .map(
            (v) => `<tr>
              <td><strong>${htmlEscape(v.name)}</strong></td>
              <td>${htmlEscape(v.legalEntity)}</td>
              <td>${htmlEscape(v.dataCenterRegion)}</td>
              <td>${v.isCrossBorder ? `Xuyên biên giới (${htmlEscape(v.country)})` : "Nội địa VN"}</td>
            </tr>`
          )
          .join("")}
      </tbody>
    </table>
    <p><strong>Biện pháp kỹ thuật và tổ chức áp dụng:</strong></p>
    ${state.securityMeasures.map((m, i) => `<p>${i + 1}. ${htmlEscape(m)}</p>`).join("")}
    ${signatureHtml}
  </div>

  <div class="page-section">
    ${headerHtml("03/2026/TIA")}
    <h1>Hồ sơ Đánh giá tác động chuyển dữ liệu cá nhân ra nước ngoài (TIA)</h1>
    <div class="subtitle">Theo Điều 25 Luật 91/2025/QH15 & Cảnh báo chế tài phạt tới 5% doanh thu theo NĐ 330/2026/NĐ-CP</div>
    ${
      evaluation.requiresTia
        ? `<p>Doanh nghiệp thực hiện chuyển dữ liệu cá nhân xuyên biên giới sang <strong>${crossBorderVendors.length} pháp nhân nước ngoài</strong> phục vụ vận hành hệ thống công nghệ thông tin:</p>
          <table class="data-table">
            <thead><tr><th>Bên nhận & Địa chỉ pháp nhân</th><th>Quốc gia & Luật sở tại</th><th>Cơ chế chuyển & Biện pháp bảo vệ</th></tr></thead>
            <tbody>
              ${crossBorderVendors
                .map(
                  (v) => `<tr>
                    <td><strong>${htmlEscape(v.name)}</strong><br/>${htmlEscape(v.legalEntity)}<br/><em>${htmlEscape(v.entityAddress)}</em></td>
                    <td><strong>${htmlEscape(v.country)}</strong><br/>${htmlEscape(v.dataCenterRegion)}<br/>Luật: ${htmlEscape(v.receivingCountryLaw)}</td>
                    <td><strong>${htmlEscape(v.transferMechanism)}</strong><br/>Chứng chỉ: ${htmlEscape(v.certifications.join(", "))}<br/>${htmlEscape(v.safeguards)}</td>
                  </tr>`
                )
                .join("")}
            </tbody>
          </table>`
        : `<p>Doanh nghiệp hiện chỉ sử dụng hạ tầng lưu trữ nội địa tại Việt Nam, không phát sinh hoạt động chuyển dữ liệu cá nhân ra nước ngoài.</p>`
    }
    ${signatureHtml}
  </div>

  <div class="page-section">
    ${headerHtml(state.dpo.decisionNumber || "04/2026/QĐ-DPO")}
    <h1>Quyết định</h1>
    <div class="subtitle"><strong>${
      state.dpo.mode === "sme_exempt"
        ? "Về việc xác nhận diện miễn trừ tạm thời và cử đầu mối phụ trách Bảo vệ dữ liệu cá nhân"
        : "Về việc bổ nhiệm / ủy quyền Nhân sự Bảo vệ Dữ liệu Cá nhân (DPO)"
    }</strong></div>
    <p><em>Căn cứ Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15;</em></p>
    <p><em>Căn cứ Nghị định 356/2025/NĐ-CP của Chính phủ quy định chi tiết thi hành Luật Bảo vệ DLCN;</em></p>
    <p style="text-align:center;font-weight:700;margin:14px 0;">QUYẾT ĐỊNH:</p>
    <p><strong>Điều 1.</strong> ${
      state.dpo.mode === "sme_exempt"
        ? `Xác nhận doanh nghiệp thuộc diện miễn trừ bổ nhiệm DPO tạm thời theo NĐ 356/2025/NĐ-CP và phân công ông/bà ${htmlEscape(
            state.company.legalRepName || state.dpo.fullName || "[CHƯA NHẬP]"
          )} làm đầu mối liên hệ Cục A05.`
        : `Bổ nhiệm/ủy quyền ông/bà <strong>${htmlEscape(state.dpo.fullName)}</strong> giữ chức danh <strong>${htmlEscape(
            state.dpo.title
          )}</strong> (Email: ${htmlEscape(state.dpo.email)} · SĐT: ${htmlEscape(state.dpo.phone)}) thực hiện nhiệm vụ Nhân sự Bảo vệ Dữ liệu Cá nhân (DPO).`
    }</p>
    <p><strong>Điều 2.</strong> Đánh giá tiêu chuẩn năng lực: ${htmlEscape(evaluation.dpoStatusMessage)}</p>
    <p><strong>Điều 3.</strong> Nhân sự DPO chịu trách nhiệm giám sát tuân thủ, lưu trữ và cập nhật Hồ sơ DPIA/TIA, xử lý yêu cầu của chủ thể dữ liệu và báo cáo Cục A05 - Bộ Công an khi có sự cố trong vòng 72 giờ.</p>
    ${signatureHtml}
  </div>
</body>
</html>`;

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.focus();
  setTimeout(() => {
    try {
      printWindow.print();
    } catch {
      // User can click the print button in the opened tab
    }
  }, 350);
  return true;
}
