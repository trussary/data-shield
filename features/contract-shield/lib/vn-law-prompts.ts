import { GoogleGenAI } from '@google/genai';
import type {
  ContractClause,
  ContractDocument,
  ContractType,
  PerspectiveAnalysis,
  RiskLevel,
} from './types';
import { CONTRACT_LAW_PACKS, getContractTypeLabel } from './vn-law-knowledge';
import { formatPlaybookForPrompt } from './playbook';

/**
 * Current Gemini models per official Google GenAI SDK guidelines:
 * - Primary: `gemini-4-hydrogen` (balanced frontier multimodal & legal reasoning)
 * - Fast Fallback: `gemini-3.5-flash-lite` (ultra-fast low-latency fallback)
 */
export const GEMINI_CONTRACT_MODEL = 'gemini-4-hydrogen';
export const GEMINI_FALLBACK_MODEL = 'gemini-3.5-flash-lite';

const ALL_CONTRACT_TYPES: ContractType[] = Object.keys(CONTRACT_LAW_PACKS) as ContractType[];

export function buildGroundedSystemInstruction(
  contractType?: ContractType,
  playbookRules?: string[]
): string {
  const specificPack = contractType ? CONTRACT_LAW_PACKS[contractType] : null;
  const specificBlock = specificPack
    ? `\nKHUNG PHÁP LÝ CHUYÊN NGÀNH ƯU TIÊN CHO "${specificPack.label}":\n${specificPack.groundedArticles
        .map((a) => `- ${a}`)
        .join('\n')}`
    : '';
  const playbookBlock =
    playbookRules && playbookRules.length > 0 ? formatPlaybookForPrompt(playbookRules) : '';

  return `Bạn là Luật sư thương mại, bất động sản & dân sự cấp cao tại Việt Nam (HopDongShield AI).
Nhiệm vụ: bóc tách điều khoản hợp đồng (từ văn bản, PDF hoặc ảnh chụp OCR) và soi bẫy 2 chiều theo ĐÚNG PHÁP LUẬT VIỆT NAM HIỆN HÀNH NĂM 2026 (KHÔNG trích luật cũ đã hết hiệu lực):
- Bộ luật Dân sự 2015 (Đ163, Đ328 đặt cọc, Đ404–405 giải thích HĐ mẫu, Đ418 phạt vi phạm, Đ468 trần lãi 20%/năm, Đ473–482 thuê tài sản, Đ504–512 hợp tác, Đ513–519 dịch vụ)
- Luật Thương mại 2005 (Đ301 trần phạt thương mại tối đa 8%, Đ302 bồi thường, Đ306 lãi chậm trả, Đ318 khiếu nại hàng hóa, Đ284–291 nhượng quyền)
- Luật Nhà ở 2023 số 27/2023/QH15 (Đ168 ưu tiên mua 30 ngày, Đ172 đơn phương chấm dứt báo trước tối thiểu 30 ngày, Khoản 2 Điều 173 kế thừa HĐ thuê khi bán nhà)
- Luật Kinh doanh BĐS 2023 số 29/2023/QH15 (Khoản 5 Điều 23 trần đặt cọc tối đa 5% nhà hình thành tương lai, Đ25 tiến độ thanh toán, Đ26 bảo lãnh ngân hàng)
- Luật Đất đai 2024 số 31/2024/QH15 (Khoản 3 Điều 27 bắt buộc công chứng chuyển nhượng QSDĐ, Đ45 điều kiện chuyển nhượng)
- Bộ luật Lao động 2019 (Đ17 cấm giữ bằng/cọc, Đ25 thử việc tối đa 60 ngày, Đ26 lương thử việc ≥ 85%, Đ35 báo trước 30/45 ngày, Đ62 đào tạo nghề, Đ127 cấm phạt tiền/cắt lương)
- Luật Xây dựng (Đ125 bảo hành, Đ146 trần phạt 12% vốn nhà nước) & NĐ 37/2015
- Luật Sở hữu trí tuệ 2022 (Đ39, Đ41 quyền tác giả phần mềm/thiết kế)
- Luật Bảo vệ quyền lợi người tiêu dùng 2023 (Đ24 giải thích có lợi cho NTD, Đ25 — 7 nhóm điều khoản mẫu vô hiệu tuyệt đối)
- Luật Giao dịch điện tử 2023 (Đ22–25 chữ ký số, Đ34–42 hợp đồng điện tử)
- Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 (hiệu lực 01/01/2026)
- Luật Trí tuệ nhân tạo 134/2025/QH15 (hiệu lực 01/03/2026 — phân định trách nhiệm rủi ro hệ thống AI & minh bạch dữ liệu huấn luyện)
- Luật Công nghiệp Công nghệ số 71/2025/QH15 (hiệu lực 01/03/2026 — tài sản số, sản phẩm & dịch vụ công nghệ số)
- Nghị định 17/2022/NĐ-CP (Đ12 phạt 20–30tr chủ nhà thu chênh giá điện)
${specificBlock}${playbookBlock}

ĐỊNH DẠNG ĐẦU RA BẮT BUỘC (TRẢ VỀ DUY NHẤT 1 OBJECT JSON HỢP LỆ, KHÔNG MARKDOWN):
{
  "detectedContractType": one of [${ALL_CONTRACT_TYPES.map((t) => `"${t}"`).join(', ')}],
  "docTitle": "Tên hợp đồng viết hoa",
  "docNumber": "Số hợp đồng hoặc HDS-2026",
  "parties": { "sideA": "Bên A: ...", "sideB": "Bên B: ..." },
  "preamble": "Tóm tắt ngắn 1-2 câu về tài sản, giá trị, tiền cọc, thời hạn",
  "clauses": [
    {
      "id": "c-1",
      "code": "Điều 1",
      "title": "Tên ngắn điều khoản",
      "parentArticle": "Tên điều cha nếu là khoản con (tùy chọn)",
      "originalText": "Nguyên văn điều khoản đã OCR/trích xuất chính xác",
      "perspectives": {
        "sideB": {
          "level": "danger" | "warning" | "safe",
          "riskVnd": 50000000,
          "shortTag": "Tên bẫy cực gọn 4-7 từ",
          "lawBadge": "Điều ... Luật ...",
          "lawQuote": "Tóm tắt nội dung điều luật liên quan",
          "oneLineRisk": "1 câu dễ hiểu chỉ rõ thiệt hại thực tế",
          "fairRewrite": "Câu chữ sửa lại công bằng để vá thẳng vào HĐ",
          "zaloScripts": {
            "soft": "Câu nhắn Zalo mềm mỏng thiện chí",
            "professional": "Câu nhắn Zalo chuyên nghiệp có trích luật",
            "firm": "Câu nhắn Zalo chốt dứt khoát trước khi ký"
          }
        },
        "sideA": { ...cấu trúc y hệt sideB nhưng bảo vệ Bên A... }
      }
    }
  ]
}

QUY TẮC:
1. Chỉ trích xuất tối đa 10 điều khoản cốt lõi nhất, xếp điều khoản nguy hiểm nhất cho sideB lên đầu.
2. Với OCR ảnh: đọc chính xác cả bảng tiến độ thanh toán và chữ viết tay; nếu đoạn nào quá mờ không đọc được thì ghi [MỜ/KHÓ ĐỌC], tuyệt đối không bịa nội dung.
3. "riskVnd" là số nguyên VNĐ (0 nếu safe).`;
}

export interface ImagePayload {
  base64: string;
  mimeType: string;
}

interface RawPerspective {
  level?: string;
  riskVnd?: number | string;
  shortTag?: string;
  lawBadge?: string;
  lawQuote?: string;
  oneLineRisk?: string;
  fairRewrite?: string;
  zaloScripts?: {
    soft?: string;
    professional?: string;
    firm?: string;
  };
  zaloScript?: string;
}

interface RawClause {
  id?: string;
  code?: string;
  title?: string;
  parentArticle?: string;
  originalText?: string;
  perspectives?: {
    sideB?: RawPerspective;
    sideA?: RawPerspective;
  };
}

interface GeminiContractResponse {
  detectedContractType?: string;
  docTitle?: string;
  docNumber?: string;
  parties?: { sideA?: string; sideB?: string };
  preamble?: string;
  clauses?: RawClause[];
}

function normalizeLevel(val?: string): RiskLevel {
  if (val === 'danger' || val === 'warning' || val === 'safe') return val;
  return 'warning';
}

function normalizePerspective(raw: RawPerspective | undefined, fallbackText: string): PerspectiveAnalysis {
  const level = normalizeLevel(raw?.level);
  const singleScript =
    raw?.zaloScript || 'Anh/chị ơi, mình cùng xem lại và làm rõ điều khoản này cho hài hòa hai bên nhé ạ!';
  return {
    level,
    riskVnd: level === 'safe' ? 0 : Math.max(0, Math.round(Number(raw?.riskVnd) || 0)),
    shortTag: (raw?.shortTag || 'Cần rà soát lại câu chữ').slice(0, 80),
    lawBadge: raw?.lawBadge || 'BLDS 2015',
    lawQuote: raw?.lawQuote || 'Phù hợp nguyên tắc thiện chí, trung thực và bình đẳng theo pháp luật Việt Nam.',
    oneLineRisk: raw?.oneLineRisk || 'Điều khoản cần làm rõ mốc thời gian và trách nhiệm hai bên.',
    fairRewrite: raw?.fairRewrite || fallbackText,
    zaloScripts: {
      soft: raw?.zaloScripts?.soft || singleScript,
      professional: raw?.zaloScripts?.professional || raw?.zaloScripts?.soft || singleScript,
      firm: raw?.zaloScripts?.firm || raw?.zaloScripts?.professional || singleScript,
    },
  };
}

function extractJsonObject(raw: string): GeminiContractResponse | null {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned) as GeminiContractResponse;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as GeminiContractResponse;
      } catch {
        return null;
      }
    }
    return null;
  }
}

/**
 * Calls Google GenAI SDK (`@google/genai` Interactions API) with `gemini-4-hydrogen`
 * and automatic fast fallback to `gemini-3.5-flash-lite`.
 */
export async function analyzeWithGemini(params: {
  text?: string;
  images?: ImagePayload[];
  pdfBase64?: string;
  contractType?: ContractType;
  maskedMap?: Record<string, string>;
  playbookRules?: string[];
}): Promise<ContractDocument | null> {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) return null;

  const ai = new GoogleGenAI({ apiKey });
  const typeHint = params.contractType
    ? `Loại hợp đồng gợi ý: ${getContractTypeLabel(params.contractType)}.`
    : 'Hãy tự nhận diện chính xác loại hợp đồng vào 1 trong 14 loại chuẩn.';

  const promptText = params.images?.length
    ? `${typeHint}\nHãy OCR chính xác toàn bộ ${params.images.length} trang ảnh hợp đồng đính kèm (giữ cả bảng tiến độ thanh toán và ghi chú viết tay nếu có), ghép mạch lạc Điều 1, Điều 2..., rồi trả về JSON phân tích bẫy 2 chiều đúng định dạng.`
    : params.pdfBase64
    ? `${typeHint}\nHãy trích xuất chính xác các điều khoản và bảng biểu từ file PDF hợp đồng đính kèm, rồi trả về JSON phân tích bẫy 2 chiều đúng định dạng.`
    : `${typeHint}\nHãy phân tích các điều khoản hợp đồng sau và trả về JSON đúng định dạng (giữ nguyên các token [ĐÃ ẤN DANH ...] nếu có):\n\n${params.text || ''}`;

  const inputParts: Array<
    | { type: 'text'; text: string }
    | { type: 'image'; data: string; mime_type: string }
    | { type: 'document'; data: string; mime_type: string }
  > = [{ type: 'text', text: promptText }];

  if (params.images && params.images.length > 0) {
    for (const img of params.images.slice(0, 10)) {
      inputParts.push({
        type: 'image',
        data: img.base64,
        mime_type: img.mimeType || 'image/jpeg',
      });
    }
  } else if (params.pdfBase64) {
    inputParts.push({
      type: 'document',
      data: params.pdfBase64,
      mime_type: 'application/pdf',
    });
  }

  const systemInstruction = buildGroundedSystemInstruction(
    params.contractType,
    params.playbookRules
  );
  const modelsToTry: Array<{
    model: string;
    timeoutMs: number;
    thinkingLevel?: 'minimal' | 'low';
  }> = [
    { model: GEMINI_CONTRACT_MODEL, timeoutMs: 45_000, thinkingLevel: 'low' },
    { model: GEMINI_FALLBACK_MODEL, timeoutMs: 45_000 },
  ];
  let lastError: unknown = null;
  let parsed: GeminiContractResponse | null = null;

  for (const attempt of modelsToTry) {
    try {
      const interaction = await ai.interactions.create(
        {
          model: attempt.model,
          system_instruction: systemInstruction,
          store: false,
          input: inputParts.length === 1 ? promptText : inputParts,
          ...(attempt.thinkingLevel
            ? { generation_config: { thinking_level: attempt.thinkingLevel } }
            : {}),
          response_format: {
            type: 'text',
            mime_type: 'application/json',
          },
        },
        {
          timeout_ms: attempt.timeoutMs,
          // Fail fast on 503/timeout so we immediately fall back to the fast model
          // instead of sleeping 30s on retry-after and hitting serverless timeout.
          retries: { strategy: 'none' },
        }
      );

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        lastError = new Error(`Model ${attempt.model} returned empty output`);
        continue;
      }

      const candidate = extractJsonObject(rawJson);
      if (candidate?.clauses && Array.isArray(candidate.clauses) && candidate.clauses.length > 0) {
        parsed = candidate;
        break;
      }
      lastError = new Error(`Model ${attempt.model} returned JSON without clauses`);
    } catch (err) {
      lastError = err;
      console.warn(`[HopDongShield] Gemini model ${attempt.model} failed:`, err);
    }
  }

  if (!parsed || !parsed.clauses || parsed.clauses.length === 0) {
    if (lastError) throw lastError;
    return null;
  }

  const resolvedType: ContractType =
    parsed.detectedContractType &&
    ALL_CONTRACT_TYPES.includes(parsed.detectedContractType as ContractType)
      ? (parsed.detectedContractType as ContractType)
      : params.contractType || 'commercial_lease';

  const normalizedClauses: ContractClause[] = parsed.clauses.slice(0, 12).map((c, idx) => {
    const orig = c.originalText || 'Nội dung điều khoản được trích xuất từ tài liệu.';
    return {
      id: c.id || `ai-${idx + 1}`,
      code: c.code || `Điều ${idx + 1}`,
      title: c.title || `Điều khoản #${idx + 1}`,
      parentArticle: c.parentArticle || undefined,
      originalText: orig,
      perspectives: {
        sideB: normalizePerspective(c.perspectives?.sideB, orig),
        sideA: normalizePerspective(c.perspectives?.sideA, orig),
      },
    };
  });

  const weight = { danger: 0, warning: 1, safe: 2 } as const;
  normalizedClauses.sort(
    (a, b) =>
      weight[a.perspectives.sideB.level] - weight[b.perspectives.sideB.level] ||
      b.perspectives.sideB.riskVnd - a.perspectives.sideB.riskVnd
  );

  const pack = CONTRACT_LAW_PACKS[resolvedType];

  return {
    id: `custom_${Date.now()}`,
    tabLabel: (parsed.docTitle || pack.shortLabel).slice(0, 20),
    shortDesc: `${normalizedClauses.length} điều khoản`,
    iconType: 'custom',
    source: 'custom',
    contractType: resolvedType,
    docNumber: parsed.docNumber || `HDS-${new Date().getFullYear()}/AI`,
    docTitle: parsed.docTitle || pack.label.toUpperCase(),
    parties: {
      sideA: parsed.parties?.sideA || `Bên A: ${pack.sideALabel}`,
      sideB: parsed.parties?.sideB || `Bên B: ${pack.sideBLabel}`,
    },
    preamble: parsed.preamble || `Phân tích chuyên sâu theo khung ${pack.primaryLaws.join(', ')}.`,
    clauses: normalizedClauses,
    analyzedBy: 'gemini',
    createdAt: new Date().toISOString(),
    maskedMap: params.maskedMap,
  };
}
