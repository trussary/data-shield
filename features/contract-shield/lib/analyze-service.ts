import mammoth from 'mammoth';
import type { ContractDocument, ContractType, ContractTypeSelection } from './types';
import { analyzeContractHeuristic } from './fallback-analyzer';
import { analyzeWithGemini, type ImagePayload } from './vn-law-prompts';
import { classifyContractType, CONTRACT_LAW_PACKS } from './vn-law-knowledge';
import { buildLegalAuditExtras } from './legal-validator';

/**
 * Strips repetitive Vietnamese legal headers/footers while preserving `Điều X` & table rows.
 */
export function cleanExtractedContractText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/CỘNG\s+HÒA\s+XÃ\s+HỘI\s+CHỦ\s+NGHĨA\s+VIỆT\s+NAM/gi, '')
    .replace(/Độc\s+lập\s*[-–•]\s*Tự\s+do\s*[-–•]\s*Hạnh\s+phúc/gi, '')
    .replace(/Trang\s+\d+\s*\/\s*\d+/gi, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Extracts text from an uploaded .docx, .txt, or .pdf File.
 */
export async function extractTextFromUploadedFile(file: File): Promise<{
  text: string;
  pdfBase64?: string;
  fileName: string;
}> {
  const fileName = file.name || 'hop-dong.txt';
  const lower = fileName.toLowerCase();
  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  if (lower.endsWith('.docx')) {
    const result = await mammoth.extractRawText({ buffer });
    return {
      text: cleanExtractedContractText(result.value || ''),
      fileName,
    };
  }

  if (lower.endsWith('.pdf')) {
    const latin = buffer.toString('latin1');
    const chunks = latin.match(/\(([^()]{4,240})\)/g) || [];
    const naiveText = chunks
      .map((c) => c.slice(1, -1))
      .filter((s) => /[a-zA-Z0-9]/.test(s))
      .join(' ');
    return {
      text: cleanExtractedContractText(naiveText),
      pdfBase64: buffer.toString('base64'),
      fileName,
    };
  }

  return {
    text: cleanExtractedContractText(buffer.toString('utf8')),
    fileName,
  };
}

function resolveContractType(
  selection: ContractTypeSelection | undefined,
  text?: string
): ContractType | undefined {
  if (selection && selection !== 'auto' && CONTRACT_LAW_PACKS[selection]) {
    return selection;
  }
  if (text && text.trim().length > 15) {
    return classifyContractType(text);
  }
  return undefined;
}

/**
 * Unified 5-Stage Legal Extraction Pipeline:
 * 1. Auto-classify into 1 of 14 Vietnamese contract types (when `'auto'`)
 * 2. Run Grounded Gemini (`gemini-4-hydrogen`) or Fallback 14-type Heuristic Engine
 * 3. Post-process with Deterministic Legal Math Validator, Missing-Clause Detector,
 *    Authority/Notarization Checker, and Cross-Clause Contradiction Audit!
 */
export async function runContractAnalysis(params: {
  text?: string;
  images?: ImagePayload[];
  pdfBase64?: string;
  docTitle?: string;
  contractType?: ContractTypeSelection;
  maskedMap?: Record<string, string>;
  playbookRules?: string[];
}): Promise<{
  contract: ContractDocument;
  engine: 'gemini' | 'heuristic';
  notice?: string;
}> {
  const preClassified = resolveContractType(params.contractType, params.text);
  const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY);
  let geminiFailureReason: string | null = null;

  // 1. Try Gemini first when GEMINI_API_KEY is configured
  if (hasGeminiKey) {
    try {
      const aiDoc = await analyzeWithGemini({
        text: params.text,
        images: params.images,
        pdfBase64: params.pdfBase64,
        contractType: preClassified,
        maskedMap: params.maskedMap,
        playbookRules: params.playbookRules,
      });
      if (aiDoc) {
        aiDoc.auditExtras = buildLegalAuditExtras(params.text || '', aiDoc);
        return { contract: aiDoc, engine: 'gemini' };
      }
    } catch (err) {
      geminiFailureReason = err instanceof Error ? err.message : 'Lỗi kết nối Gemini API';
      console.warn('[HopDongShield] Gemini analysis failed, falling back to heuristic engine:', err);
    }
  }

  // 2. Deterministic 14-type Heuristic Engine (real text only)
  const cleanText = params.text?.trim() || '';
  if (cleanText.length < 15) {
    if (!hasGeminiKey) {
      throw new Error(
        params.images && params.images.length > 0
          ? 'Chức năng OCR ảnh cần cấu hình GEMINI_API_KEY trên máy chủ (và khởi động lại / deploy lại). Hiện tại bạn có thể tải file .DOCX hoặc dán văn bản hợp đồng để phân tích ngay.'
          : 'PDF dạng ảnh scan cần cấu hình GEMINI_API_KEY. Vui lòng tải file .DOCX hoặc dán văn bản điều khoản.'
      );
    }
    throw new Error(
      `Gemini Vision chưa đọc được tài liệu này (${geminiFailureReason || 'không trích xuất được điều khoản'}). Vui lòng chụp ảnh rõ chữ hơn, giảm số ảnh mỗi lần gửi (1–4 trang) hoặc tải file .DOCX.`
    );
  }

  const finalType: ContractType = preClassified || classifyContractType(cleanText);
  const contract = analyzeContractHeuristic(cleanText, {
    docTitle: params.docTitle,
    contractType: finalType,
    maskedMap: params.maskedMap,
  });

  contract.auditExtras = buildLegalAuditExtras(cleanText, contract);

  const notice = hasGeminiKey
    ? `Đã phân tích nhanh bằng Bộ Luật Heuristic (${CONTRACT_LAW_PACKS[finalType].shortLabel}) do Gemini tạm bận.`
    : `Đã phân tích theo khung ${CONTRACT_LAW_PACKS[finalType].shortLabel} (thêm GEMINI_API_KEY để phân tích sâu hơn bằng Gemini AI).`;

  return { contract, engine: 'heuristic', notice };
}
