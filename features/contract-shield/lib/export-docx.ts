import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from 'docx';
import type { ClauseViewItem, ContractDocument, ContractStats, Perspective } from './types';
import { computeWordDiff } from './diff-engine';
import { formatVND } from './format';
import { unmaskSensitiveInfo } from './privacy-masker';

function restoreText(
  text: string,
  maskMap?: Record<string, string>,
  shouldRestore = true
): string {
  return shouldRestore ? unmaskSensitiveInfo(text, maskMap) : text;
}

/**
 * Generates a real Microsoft Word (.docx) file containing the clean, ready-to-sign
 * contract with all accepted (or fair-suggested) clauses cleanly merged in.
 */
export async function generatePatchedDocxBlob(params: {
  contract: ContractDocument;
  clausesView: ClauseViewItem[];
  perspective: Perspective;
  applyAllFairRewrites?: boolean;
  restorePrivacy?: boolean;
}): Promise<Blob> {
  const {
    contract,
    clausesView,
    applyAllFairRewrites = true,
    restorePrivacy = true,
  } = params;

  const maskMap = contract.maskedMap;
  const r = (s: string) => restoreText(s, maskMap, restorePrivacy);

  const children: Paragraph[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM',
          bold: true,
          size: 24,
          font: 'Times New Roman',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
      children: [
        new TextRun({
          text: 'Độc lập - Tự do - Hạnh phúc',
          bold: true,
          underline: {},
          size: 22,
          font: 'Times New Roman',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 80 },
      children: [
        new TextRun({
          text: r(contract.docTitle).toUpperCase(),
          bold: true,
          size: 28,
          font: 'Times New Roman',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 240 },
      children: [
        new TextRun({
          text: `Số: ${contract.docNumber} (Bản hoàn thiện sau rà soát công bằng)`,
          italics: true,
          size: 21,
          font: 'Times New Roman',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 100 },
      children: [
        new TextRun({
          text: r(contract.parties.sideA),
          bold: true,
          size: 22,
          font: 'Times New Roman',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 140 },
      children: [
        new TextRun({
          text: r(contract.parties.sideB),
          bold: true,
          size: 22,
          font: 'Times New Roman',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 220 },
      children: [
        new TextRun({
          text: r(contract.preamble),
          italics: true,
          size: 22,
          font: 'Times New Roman',
        }),
      ],
    }),
  ];

  for (const clause of clausesView) {
    const useFair =
      clause.isPatched || (applyAllFairRewrites && clause.p.level !== 'safe');
    const bodyText = r(
      clause.isCustomEdited
        ? clause.activeText
        : useFair
        ? clause.p.fairRewrite
        : clause.originalText
    );

    children.push(
      new Paragraph({
        spacing: { before: 160, after: 60 },
        children: [
          new TextRun({
            text: `${clause.code}: ${r(clause.title)}`,
            bold: true,
            size: 23,
            font: 'Times New Roman',
          }),
          ...(useFair
            ? [
                new TextRun({
                  text: `  [Đã chuẩn hóa theo ${clause.p.lawBadge}]`,
                  italics: true,
                  color: '047857',
                  size: 19,
                  font: 'Times New Roman',
                }),
              ]
            : []),
        ],
      }),
      new Paragraph({
        spacing: { after: 140 },
        children: [
          new TextRun({
            text: bodyText,
            size: 22,
            font: 'Times New Roman',
          }),
        ],
      })
    );
  }

  children.push(
    new Paragraph({
      spacing: { before: 320, after: 120 },
      border: {
        top: { color: 'CBD5E1', space: 8, style: BorderStyle.SINGLE, size: 6 },
      },
      children: [
        new TextRun({
          text: 'ĐẠI DIỆN BÊN A                                                       ĐẠI DIỆN BÊN B',
          bold: true,
          size: 22,
          font: 'Times New Roman',
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 120 },
      children: [
        new TextRun({
          text: '(Ký, ghi rõ họ tên)                                                  (Ký, ghi rõ họ tên)',
          italics: true,
          size: 20,
          font: 'Times New Roman',
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 360 },
      children: [
        new TextRun({
          text: 'Lưu ý: Văn bản được hỗ trợ rà soát & chuẩn hóa bởi HopDongShield AI nhằm tham khảo theo pháp luật Việt Nam hiện hành, không thay thế văn bản tư vấn pháp lý chính thức của tổ chức hành nghề luật sư.',
          italics: true,
          color: '64748B',
          size: 18,
          font: 'Times New Roman',
        }),
      ],
    })
  );

  const doc = new Document({
    sections: [{ children }],
  });

  return Packer.toBlob(doc);
}

/**
 * Generates a formal Vietnamese Legal Addendum (.docx) — "PHỤ LỤC HỢP ĐỒNG SỐ 01"
 * used when the counterparty insists on keeping their standard main contract intact
 * and only signing an attached Addendum for amended/added clauses.
 */
export async function generateAddendumDocxBlob(params: {
  contract: ContractDocument;
  clausesView: ClauseViewItem[];
  perspective: Perspective;
  restorePrivacy?: boolean;
}): Promise<Blob> {
  const { contract, clausesView, restorePrivacy = true } = params;
  const maskMap = contract.maskedMap;
  const r = (s: string) => restoreText(s, maskMap, restorePrivacy);

  const modifiedClauses = clausesView.filter(
    (c) => c.isPatched || c.isCustomEdited || c.insertedFromMissing
  );
  const selectedClauses =
    modifiedClauses.length > 0
      ? modifiedClauses
      : clausesView.filter((c) => c.p.level !== 'safe');

  const today = new Date();
  const dateLine = `Hôm nay, ngày ${String(today.getDate()).padStart(2, '0')} tháng ${String(
    today.getMonth() + 1
  ).padStart(2, '0')} năm ${today.getFullYear()}, chúng tôi gồm có:`;

  const children: Paragraph[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM',
          bold: true,
          size: 24,
          font: 'Times New Roman',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 220 },
      children: [
        new TextRun({
          text: 'Độc lập - Tự do - Hạnh phúc',
          bold: true,
          underline: {},
          size: 22,
          font: 'Times New Roman',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: 'PHỤ LỤC HỢP ĐỒNG SỐ 01',
          bold: true,
          size: 28,
          font: 'Times New Roman',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 220 },
      children: [
        new TextRun({
          text: '(V/v Sửa đổi, bổ sung một số điều khoản hợp đồng)',
          italics: true,
          size: 22,
          font: 'Times New Roman',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 80 },
      children: [
        new TextRun({
          text: `- Căn cứ Bộ luật Dân sự năm 2015 và các quy định pháp luật Việt Nam hiện hành có liên quan;`,
          italics: true,
          size: 21,
          font: 'Times New Roman',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 160 },
      children: [
        new TextRun({
          text: `- Căn cứ ${r(contract.docTitle)} số ${contract.docNumber} đã/sẽ được giao kết giữa Hai Bên (sau đây gọi là "Hợp Đồng Chính").`,
          italics: true,
          size: 21,
          font: 'Times New Roman',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 120 },
      children: [
        new TextRun({
          text: dateLine,
          size: 22,
          font: 'Times New Roman',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 90 },
      children: [
        new TextRun({
          text: r(contract.parties.sideA),
          bold: true,
          size: 22,
          font: 'Times New Roman',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 160 },
      children: [
        new TextRun({
          text: r(contract.parties.sideB),
          bold: true,
          size: 22,
          font: 'Times New Roman',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 200 },
      children: [
        new TextRun({
          text: 'Hai Bên thống nhất ký kết Phụ lục hợp đồng số 01 này để sửa đổi, bổ sung một số điều khoản của Hợp Đồng Chính với các nội dung cụ thể như sau:',
          size: 22,
          font: 'Times New Roman',
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 120, after: 100 },
      children: [
        new TextRun({
          text: 'ĐIỀU 1. NỘI DUNG SỬA ĐỔI, BỔ SUNG',
          bold: true,
          size: 23,
          font: 'Times New Roman',
        }),
      ],
    }),
  ];

  if (selectedClauses.length === 0) {
    children.push(
      new Paragraph({
        spacing: { after: 160 },
        children: [
          new TextRun({
            text: 'Hai Bên xác nhận toàn bộ các điều khoản tại Hợp Đồng Chính đã cân bằng, minh bạch và giữ nguyên hiệu lực thi hành.',
            size: 22,
            font: 'Times New Roman',
          }),
        ],
      })
    );
  } else {
    selectedClauses.forEach((clause, idx) => {
      const actionHeading = clause.insertedFromMissing
        ? `1.${idx + 1}. Bổ sung ${clause.code} (${r(clause.title)}) như sau:`
        : `1.${idx + 1}. Sửa đổi ${clause.code} (${r(clause.title)}) thành như sau:`;
      const proposedText = r(
        clause.isCustomEdited || clause.isPatched ? clause.activeText : clause.p.fairRewrite
      );

      children.push(
        new Paragraph({
          spacing: { before: 120, after: 60 },
          children: [
            new TextRun({
              text: actionHeading,
              bold: true,
              size: 22,
              font: 'Times New Roman',
            }),
          ],
        }),
        new Paragraph({
          spacing: { after: 60 },
          children: [
            new TextRun({
              text: `"${proposedText}"`,
              size: 22,
              font: 'Times New Roman',
            }),
          ],
        }),
        new Paragraph({
          spacing: { after: 140 },
          children: [
            new TextRun({
              text: `(Cơ sở tham chiếu pháp lý: ${clause.p.lawBadge})`,
              italics: true,
              color: '047857',
              size: 19,
              font: 'Times New Roman',
            }),
          ],
        })
      );
    });
  }

  children.push(
    new Paragraph({
      spacing: { before: 160, after: 100 },
      children: [
        new TextRun({
          text: 'ĐIỀU 2. HIỆU LỰC THI HÀNH',
          bold: true,
          size: 23,
          font: 'Times New Roman',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 90 },
      children: [
        new TextRun({
          text: '2.1. Phụ lục này là một bộ phận không tách rời của Hợp Đồng Chính và có hiệu lực kể từ ngày đại diện có thẩm quyền của Hai Bên ký kết.',
          size: 22,
          font: 'Times New Roman',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 90 },
      children: [
        new TextRun({
          text: '2.2. Trường hợp có bất kỳ sự khác biệt hoặc mâu thuẫn nào giữa nội dung Phụ lục này và Hợp Đồng Chính, quy định tại Phụ lục này sẽ được ưu tiên áp dụng.',
          size: 22,
          font: 'Times New Roman',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 180 },
      children: [
        new TextRun({
          text: '2.3. Các điều khoản khác của Hợp Đồng Chính không được sửa đổi, bổ sung tại Phụ lục này vẫn giữ nguyên hiệu lực thi hành. Phụ lục được lập thành 02 (hai) bản gốc có giá trị pháp lý như nhau, mỗi bên giữ 01 (một) bản.',
          size: 22,
          font: 'Times New Roman',
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 280, after: 120 },
      border: {
        top: { color: 'CBD5E1', space: 8, style: BorderStyle.SINGLE, size: 6 },
      },
      children: [
        new TextRun({
          text: 'ĐẠI DIỆN BÊN A                                                       ĐẠI DIỆN BÊN B',
          bold: true,
          size: 22,
          font: 'Times New Roman',
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 120 },
      children: [
        new TextRun({
          text: '(Ký, ghi rõ họ tên)                                                  (Ký, ghi rõ họ tên)',
          italics: true,
          size: 20,
          font: 'Times New Roman',
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 340 },
      children: [
        new TextRun({
          text: 'Lưu ý: Phụ lục được hỗ trợ dự thảo tham khảo bởi HopDongShield AI theo pháp luật Việt Nam hiện hành, không thay thế văn bản tư vấn pháp lý chính thức của tổ chức hành nghề luật sư.',
          italics: true,
          color: '64748B',
          size: 18,
          font: 'Times New Roman',
        }),
      ],
    })
  );

  const doc = new Document({
    sections: [{ children }],
  });

  return Packer.toBlob(doc);
}

/**
 * Generates a Microsoft Word (.docx) Redline Comparison file showing word-level
 * strikethrough red deletions and underlined green insertions for each clause.
 */
export async function generateRedlineDocxBlob(params: {
  contract: ContractDocument;
  clausesView: ClauseViewItem[];
  perspective: Perspective;
  restorePrivacy?: boolean;
}): Promise<Blob> {
  const { contract, clausesView, restorePrivacy = true } = params;
  const maskMap = contract.maskedMap;
  const r = (s: string) => restoreText(s, maskMap, restorePrivacy);

  const children: Paragraph[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 80 },
      children: [
        new TextRun({
          text: `BẢN ĐỐI CHIẾU REDLINE — ${r(contract.docTitle).toUpperCase()}`,
          bold: true,
          size: 26,
          font: 'Times New Roman',
          color: '0F172A',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 120 },
      children: [
        new TextRun({
          text: `Số tham chiếu: ${contract.docNumber}`,
          italics: true,
          size: 20,
          color: '475569',
          font: 'Times New Roman',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
      border: {
        bottom: { color: 'CBD5E1', space: 8, style: BorderStyle.SINGLE, size: 6 },
      },
      children: [
        new TextRun({
          text: 'Chữ đỏ gạch ngang',
          strike: true,
          color: 'BE123C',
          size: 20,
          font: 'Times New Roman',
        }),
        new TextRun({
          text: ' = Nội dung gốc đề nghị bỏ   |   ',
          size: 20,
          color: '475569',
          font: 'Times New Roman',
        }),
        new TextRun({
          text: 'Chữ xanh gạch chân',
          underline: {},
          bold: true,
          color: '047857',
          size: 20,
          font: 'Times New Roman',
        }),
        new TextRun({
          text: ' = Nội dung đề xuất sửa/bổ sung',
          size: 20,
          color: '475569',
          font: 'Times New Roman',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 80 },
      children: [
        new TextRun({
          text: r(contract.parties.sideA),
          bold: true,
          size: 21,
          font: 'Times New Roman',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 180 },
      children: [
        new TextRun({
          text: r(contract.parties.sideB),
          bold: true,
          size: 21,
          font: 'Times New Roman',
        }),
      ],
    }),
  ];

  for (const clause of clausesView) {
    const targetText = clause.isCustomEdited
      ? clause.activeText
      : clause.isPatched || clause.p.level !== 'safe'
      ? clause.p.fairRewrite
      : clause.originalText;

    const origRestored = r(clause.originalText);
    const targetRestored = r(targetText);
    const diffTokens = computeWordDiff(origRestored, targetRestored);
    const hasChanges = diffTokens.some((t) => t.type !== 'equal');

    const diffRuns: TextRun[] = diffTokens.map((tok, idx) => {
      const prefix = idx > 0 ? ' ' : '';
      if (tok.type === 'delete') {
        return new TextRun({
          text: `${prefix}${tok.value}`,
          strike: true,
          color: 'BE123C',
          size: 22,
          font: 'Times New Roman',
        });
      }
      if (tok.type === 'insert') {
        return new TextRun({
          text: `${prefix}${tok.value}`,
          underline: {},
          bold: true,
          color: '047857',
          size: 22,
          font: 'Times New Roman',
        });
      }
      return new TextRun({
        text: `${prefix}${tok.value}`,
        color: '1E293B',
        size: 22,
        font: 'Times New Roman',
      });
    });

    children.push(
      new Paragraph({
        spacing: { before: 160, after: 60 },
        children: [
          new TextRun({
            text: `${clause.code}: ${r(clause.title)}`,
            bold: true,
            size: 23,
            color: '0F172A',
            font: 'Times New Roman',
          }),
          new TextRun({
            text: hasChanges ? '  [Có đề xuất điều chỉnh]' : '  [Giữ nguyên]',
            italics: true,
            color: hasChanges ? '047857' : '64748B',
            size: 19,
            font: 'Times New Roman',
          }),
        ],
      }),
      new Paragraph({
        spacing: { after: 60 },
        children:
          diffRuns.length > 0
            ? diffRuns
            : [
                new TextRun({
                  text: targetRestored,
                  size: 22,
                  color: '1E293B',
                  font: 'Times New Roman',
                }),
              ],
      }),
      new Paragraph({
        spacing: { after: 140 },
        children: [
          new TextRun({
            text: `⚖️ Căn cứ: ${clause.p.lawBadge} — ${clause.p.oneLineRisk}`,
            italics: true,
            color: '0369A1',
            size: 19,
            font: 'Times New Roman',
          }),
        ],
      })
    );
  }

  children.push(
    new Paragraph({
      spacing: { before: 320 },
      border: {
        top: { color: 'CBD5E1', space: 8, style: BorderStyle.SINGLE, size: 6 },
      },
      children: [
        new TextRun({
          text: 'Lưu ý: Bản đối chiếu Redline được tạo tự động bởi HopDongShield AI nhằm hỗ trợ trao đổi, đàm phán tham khảo theo pháp luật Việt Nam hiện hành, không thay thế văn bản tư vấn pháp lý chính thức của tổ chức hành nghề luật sư.',
          italics: true,
          color: '64748B',
          size: 18,
          font: 'Times New Roman',
        }),
      ],
    })
  );

  const doc = new Document({
    sections: [{ children }],
  });

  return Packer.toBlob(doc);
}

/**
 * Generates clean plain-text patched contract.
 */
export function buildPatchedTxt(params: {
  contract: ContractDocument;
  clausesView: ClauseViewItem[];
  stats: ContractStats;
  restorePrivacy?: boolean;
}): string {
  const { contract, clausesView, stats, restorePrivacy = true } = params;
  const r = (s: string) => restoreText(s, contract.maskedMap, restorePrivacy);

  return [
    `HOPDONGSHIELD AI — ${r(contract.docTitle)} (${contract.docNumber})`,
    `Điểm an toàn: ${stats.score}/100 | Rủi ro còn lại: ${formatVND(stats.totalRisk)}`,
    '======================================================================',
    r(contract.parties.sideA),
    r(contract.parties.sideB),
    r(contract.preamble),
    '----------------------------------------------------------------------',
    ...clausesView.map((c) => {
      const merged = c.isCustomEdited
        ? c.activeText
        : c.isPatched || c.p.level !== 'safe'
        ? c.p.fairRewrite
        : c.originalText;
      return [
        `[${c.code} — ${r(c.title)}] ${c.p.shortTag} (${c.p.lawBadge})`,
        `• Bản sạch đề xuất ký: ${r(merged)}`,
        `• Câu nhắn Zalo (Mềm mỏng): "${c.p.zaloScripts.soft}"`,
        '',
      ].join('\n');
    }),
    '----------------------------------------------------------------------',
    'Miễn trừ trách nhiệm: Công cụ AI hỗ trợ rà soát rủi ro & gợi ý đàm phán tham khảo theo pháp luật Việt Nam hiện hành, không thay thế văn bản tư vấn pháp lý chính thức của tổ chức hành nghề luật sư.',
  ].join('\n');
}

/**
 * Generates printable Redline Comparison HTML (can be saved as .html or printed to PDF).
 */
export function buildRedlineHtml(params: {
  contract: ContractDocument;
  clausesView: ClauseViewItem[];
  stats: ContractStats;
  restorePrivacy?: boolean;
}): string {
  const { contract, clausesView, stats, restorePrivacy = true } = params;
  const r = (s: string) => escapeHtml(restoreText(s, contract.maskedMap, restorePrivacy));

  const cards = clausesView
    .map(
      (c) => `
      <div class="card">
        <div class="card-head">
          <strong>${escapeHtml(c.code)}: ${escapeHtml(c.p.shortTag)}</strong>
          <span class="badge badge-${c.level}">${escapeHtml(c.p.lawBadge)}</span>
        </div>
        <div class="risk-line">${escapeHtml(c.p.oneLineRisk)}</div>
        <div class="grid">
          <div class="old"><b>✕ Bản gốc:</b><br/>${r(c.originalText)}</div>
          <div class="new"><b>✓ Bản đã sửa / đề xuất công bằng:</b><br/>${r(
            c.isCustomEdited ? c.activeText : c.p.fairRewrite
          )}</div>
        </div>
        <div class="zalo"><b>💬 Câu nhắn Zalo (Chuyên nghiệp):</b> "${escapeHtml(c.p.zaloScripts.professional)}"</div>
      </div>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Bản Đối Chiếu Redline — ${r(contract.docTitle)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 920px; margin: 28px auto; padding: 0 20px 48px; background: #fafaf9; color: #0f172a; line-height: 1.55; }
    .top { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; border-bottom: 2px solid #0f172a; padding-bottom: 16px; margin-bottom: 20px; }
    .meta { font-size: 13px; color: #475569; margin-top: 4px; }
    .kpi { display: flex; gap: 12px; }
    .kpi-box { background: #0f172a; color: #fff; padding: 10px 14px; border-radius: 10px; font-size: 12px; }
    .kpi-box strong { display: block; font-size: 18px; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin-bottom: 14px; break-inside: avoid; }
    .card-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 6px; }
    .badge { font-size: 11px; font-weight: 700; padding: 3px 8px; border-radius: 999px; }
    .badge-danger { background: #ffe4e6; color: #be123c; }
    .badge-warning { background: #fef3c7; color: #b45309; }
    .badge-safe { background: #d1fae5; color: #047857; }
    .risk-line { font-size: 13px; color: #334155; margin-bottom: 10px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    @media (max-width: 680px) { .grid { grid-template-columns: 1fr; } }
    .old { background: #fff1f2; border-left: 3px solid #e11d48; padding: 10px 12px; border-radius: 6px; font-size: 13px; }
    .new { background: #ecfdf5; border-left: 3px solid #10b981; padding: 10px 12px; border-radius: 6px; font-size: 13px; }
    .zalo { margin-top: 10px; background: #f0f9ff; border: 1px solid #bae6fd; padding: 9px 12px; border-radius: 8px; font-size: 12.5px; color: #0369a1; }
    .print-btn { background: #0f172a; color: #fff; border: none; padding: 8px 14px; border-radius: 8px; font-weight: 700; cursor: pointer; font-size: 12px; }
    .disclaimer { margin-top: 24px; font-size: 11.5px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 12px; }
    @media print { .print-btn { display: none; } body { background: #fff; margin: 0; } }
  </style>
</head>
<body>
  <div class="top">
    <div>
      <h2 style="margin:0;">🛡️ Bản Đối Chiếu Đàm Phán — ${r(contract.docTitle)}</h2>
      <div class="meta">${r(contract.parties.sideA)} • ${r(contract.parties.sideB)}</div>
      <div style="margin-top:10px;"><button class="print-btn" onclick="window.print()">🖨️ In / Lưu PDF ngay</button></div>
    </div>
    <div class="kpi">
      <div class="kpi-box">Điểm an toàn<strong>${stats.score}/100</strong></div>
      <div class="kpi-box">Rủi ro ước tính<strong style="color:#fb7185;">${formatVND(stats.totalRisk)}</strong></div>
    </div>
  </div>
  ${cards}
  <div class="disclaimer">
    <strong>Lưu ý pháp lý:</strong> Công cụ AI hỗ trợ rà soát rủi ro & gợi ý đàm phán tham khảo theo pháp luật Việt Nam hiện hành, không thay thế văn bản tư vấn pháp lý chính thức của tổ chức hành nghề luật sư.
  </div>
</body>
</html>`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
