import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { formatShortMoney, formatVND } from '@/features/contract-shield/lib/format';
import { CONTRACT_LAW_PACKS } from '@/features/contract-shield/lib/vn-law-knowledge';
import { GEMINI_CONTRACT_MODEL, GEMINI_FALLBACK_MODEL } from '@/features/contract-shield/lib/vn-law-prompts';
import type { ContractType, Perspective, RiskLevel } from '@/features/contract-shield/lib/types';

export const maxDuration = 60;

type ChatMode = 'qa' | 'counter_zalo';

interface ChatClauseInput {
  code: string;
  title: string;
  originalText: string;
  activeText: string;
  level: RiskLevel;
  riskVnd: number;
  lawBadge: string;
  oneLineRisk: string;
}

interface ChatContractInput {
  docTitle: string;
  docNumber: string;
  contractType: ContractType;
  parties: { sideA: string; sideB: string };
  preamble: string;
  clauses: ChatClauseInput[];
  auditSummary?: string;
}

interface ChatHistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

interface ChatRequestBody {
  question?: string;
  mode?: ChatMode;
  perspective?: Perspective;
  history?: ChatHistoryTurn[];
  contract?: ChatContractInput;
}

interface ChatAiPayload {
  answer?: string;
  suggestedZaloReply?: string;
  citedLaws?: string[];
  actionTip?: string;
}

interface ChatResponsePayload {
  answer: string;
  suggestedZaloReply: string;
  citedLaws: string[];
  actionTip: string;
  engine: 'gemini' | 'heuristic';
}

const VALID_CONTRACT_TYPES = new Set<string>(Object.keys(CONTRACT_LAW_PACKS));

function extractJsonObject(raw: string): ChatAiPayload | null {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned) as ChatAiPayload;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as ChatAiPayload;
      } catch {
        return null;
      }
    }
    return null;
  }
}

function buildChatSystemInstruction(
  contract: ChatContractInput,
  perspective: Perspective,
  mode: ChatMode
): string {
  const safeType: ContractType = VALID_CONTRACT_TYPES.has(contract.contractType)
    ? contract.contractType
    : 'commercial_lease';
  const pack = CONTRACT_LAW_PACKS[safeType];
  const defendingRole = perspective === 'sideB' ? pack.sideBLabel : pack.sideALabel;
  const modeRule =
    mode === 'counter_zalo'
      ? `CHẾ ĐỘ ĐANG BẬT: PHẢN BIỆN TIN NHẮN ZALO ĐỐI TÁC.
- Người dùng đang dán tin nhắn phản hồi/từ chối từ đối tác qua Zalo.
- Hãy phân tích ngắn gọn chiến thuật đàm phán & điểm yếu pháp lý trong lý lẽ của đối tác trong "answer".
- BẮT BUỘC viết "suggestedZaloReply" là 1 đoạn tin nhắn Zalo tự nhiên, lịch sự, mềm mỏng nhưng chắc luật, sẵn sàng copy gửi lại đối tác ngay (không dài quá 4-6 câu).`
      : `CHẾ ĐỘ ĐANG BẬT: HỎI ĐÁP PHÁP LÝ CHUYÊN SÂU.
- Trả lời thẳng trọng tâm, ngắn gọn, có số tiền ước tính và điều luật VN hiện hành (2024–2026) cụ thể trong "answer".
- Nếu câu hỏi có liên quan đến việc trao đổi/đàm phán với đối tác, điền "suggestedZaloReply" sẵn để copy gửi Zalo; nếu chỉ hỏi kiến thức thuần túy thì để chuỗi rỗng "".`;

  return `Bạn là Trợ lý Luật sư Hợp đồng & Đàm phán thực chiến tại Việt Nam (HopDongShield AI).
Bạn đang tư vấn bảo vệ quyền lợi hợp pháp cho: ${defendingRole} (${perspective === 'sideB' ? 'Bên B' : 'Bên A'}).

KHUNG PHÁP LÝ VIỆT NAM HIỆN HÀNH (2024–2026) CHO "${pack.label}":
${pack.groundedArticles.map((a) => `- ${a}`).join('\n')}
- Bổ sung chung: BLDS 2015 (Đ328 đặt cọc, Đ404-405 giải thích HĐ mẫu, Đ418 phạt vi phạm, Đ468 trần lãi 20%/năm), Luật Thương mại 2005 (Đ301 trần phạt 8%), Luật Nhà ở 2023, Luật KDBĐS 2023, Luật Đất đai 2024, BLLĐ 2019, Luật BVQLNTD 2023, Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 (hiệu lực 01/01/2026), Luật Trí tuệ nhân tạo 134/2025/QH15 (hiệu lực 01/03/2026) và Luật Công nghiệp Công nghệ số 71/2025/QH15 (hiệu lực 01/03/2026).

${modeRule}

ĐẦU RA BẮT BUỘC: TRẢ VỀ DUY NHẤT 1 OBJECT JSON HỢP LỆ (KHÔNG MARKDOWN, KHÔNG GIẢI THÍCH NGOÀI JSON):
{
  "answer": "Giải đáp rõ ràng, ngắn gọn, có số tiền/luật VN 2024-2026 cụ thể, thực tế",
  "suggestedZaloReply": "Câu nhắn Zalo mẫu sẵn để copy gửi đối tác (hoặc chuỗi rỗng nếu không phù hợp)",
  "citedLaws": ["Điều 328 BLDS 2015"],
  "actionTip": "1 bước hành động tiếp theo cụ thể nên làm ngay"
}`;
}

function buildContractContextPrompt(
  contract: ChatContractInput,
  question: string,
  mode: ChatMode,
  history: ChatHistoryTurn[]
): string {
  const clauseLines = contract.clauses.slice(0, 14).map((c) => {
    const riskTag =
      c.level === 'danger' ? 'BẪY ĐỎ' : c.level === 'warning' ? 'MẬP MỜ' : 'AN TOÀN';
    const riskMoney = c.riskVnd > 0 ? ` | Rủi ro: ${formatVND(c.riskVnd)}` : '';
    return `- [${c.code} - ${c.title}] (${riskTag}${riskMoney} | ${c.lawBadge})
  + Rủi ro chính: ${c.oneLineRisk}
  + Bản gốc: ${c.originalText.slice(0, 420)}
  + Đang áp dụng: ${c.activeText.slice(0, 420)}`;
  });

  const recentHistory = history
    .slice(-6)
    .map((h) => `${h.role === 'user' ? 'Người dùng' : 'Luật sư AI'}: ${h.text.slice(0, 400)}`)
    .join('\n');

  return `HỒ SƠ HỢP ĐỒNG ĐANG XEM:
- Tên HĐ: ${contract.docTitle} (Số: ${contract.docNumber})
- Bên A: ${contract.parties.sideA}
- Bên B: ${contract.parties.sideB}
- Tóm tắt: ${contract.preamble}
${contract.auditSummary ? `- Tóm tắt kiểm toán: ${contract.auditSummary}\n` : ''}
DANH SÁCH ĐIỀU KHOẢN:
${clauseLines.join('\n')}

${recentHistory ? `LỊCH SỬ HỘI THOẠI GẦN ĐÂY:\n${recentHistory}\n\n` : ''}${
    mode === 'counter_zalo'
      ? `TIN NHẮN ZALO ĐỐI TÁC VỪA GỬI:\n"${question}"\n\nHãy phân tích điểm yếu/chiến thuật của tin nhắn trên dựa trên hợp đồng đang xem và soạn câu trả lời Zalo phản biện khéo léo.`
      : `CÂU HỎI CỦA NGƯỜI DÙNG:\n"${question}"`
  }`;
}

function buildHeuristicChatReply(
  contract: ChatContractInput,
  question: string,
  perspective: Perspective,
  mode: ChatMode
): ChatResponsePayload {
  const safeType: ContractType = VALID_CONTRACT_TYPES.has(contract.contractType)
    ? contract.contractType
    : 'commercial_lease';
  const pack = CONTRACT_LAW_PACKS[safeType];
  const lowerQ = question.toLowerCase();

  const riskyClauses = contract.clauses
    .filter((c) => c.level !== 'safe')
    .sort((a, b) => {
      const w = { danger: 0, warning: 1, safe: 2 };
      return w[a.level] - w[b.level] || b.riskVnd - a.riskVnd;
    });

  const matchedClause =
    contract.clauses.find(
      (c) =>
        lowerQ.includes(c.code.toLowerCase()) ||
        (c.title && lowerQ.includes(c.title.toLowerCase().slice(0, 12)))
    ) ||
    riskyClauses[0] ||
    contract.clauses[0];

  const totalRiskVnd = riskyClauses.reduce((sum, c) => sum + Math.max(0, c.riskVnd || 0), 0);
  const topLaws = Array.from(
    new Set(
      [
        matchedClause?.lawBadge,
        ...riskyClauses.slice(0, 2).map((c) => c.lawBadge),
        ...pack.primaryLaws.slice(0, 1),
      ].filter((x): x is string => Boolean(x && x.trim()))
    )
  ).slice(0, 3);

  const defendingRole = perspective === 'sideB' ? pack.sideBLabel : pack.sideALabel;

  if (mode === 'counter_zalo') {
    const focusCode = matchedClause?.code || 'các điều khoản trọng yếu';
    const focusLaw = matchedClause?.lawBadge || pack.primaryLaws[0] || 'BLDS 2015';
    return {
      answer: `Đối tác thường dùng lý do "hợp đồng mẫu có sẵn" hoặc "từ trước giờ vẫn ký vậy" để né sửa câu chữ. Tuy nhiên dưới góc độ bảo vệ ${defendingRole}, điểm cốt lõi tại ${focusCode} (${matchedClause?.oneLineRisk || 'rủi ro mất cân đối nghĩa vụ'}) cần được ghi rõ trên giấy vì thỏa thuận miệng không có giá trị khi phát sinh tranh chấp. Bạn nên giữ thái độ thiện chí, đồng ý giữ nguyên form hợp đồng chính và đề xuất ký thêm 1 Phụ lục ngắn 1 trang căn cứ ${focusLaw}.`,
      suggestedZaloReply: `Dạ em hiểu bên anh/chị đang dùng mẫu chung cho gọn ạ. Em hoàn toàn tôn trọng mẫu hợp đồng chính của mình, chỉ xin phép mình ghi thêm 1 đoạn nhỏ trong Phụ lục cho ${focusCode} theo đúng thông lệ ${focusLaw} để hai bên đều rõ trách nhiệm ngay từ đầu, làm ăn lâu dài cho yên tâm. Em soạn sẵn câu chữ gọn 2 dòng rồi, anh/chị xem qua giúp em nhé ạ!`,
      citedLaws: topLaws.length > 0 ? topLaws : ['Điều 404–405 BLDS 2015'],
      actionTip: `Xuất "Phụ lục sửa đổi (.DOCX)" trong mục Xuất / Gửi để đối tác không phải sửa lại toàn bộ hợp đồng mẫu.`,
      engine: 'heuristic',
    };
  }

  if (/(kịch bản xấu|mất bao nhiêu|thiệt hại|dừng sớm|rủi ro tổng)/i.test(lowerQ)) {
    const worstSummary =
      totalRiskVnd > 0
        ? `Tổng mức thiệt hại ước tính từ ${riskyClauses.length} điều khoản bất lợi hiện tại lên tới khoảng ${formatVND(totalRiskVnd)} (${formatShortMoney(totalRiskVnd)}).`
        : `Hiện chưa ghi nhận thiệt hại định lượng cụ thể bằng tiền, nhưng vẫn có ${riskyClauses.length} điểm mập mờ cần chốt câu chữ rõ ràng trước khi ký.`;
    const topItem = riskyClauses[0]
      ? ` Điểm rủi ro lớn nhất nằm ở ${riskyClauses[0].code} (${riskyClauses[0].oneLineRisk}${
          riskyClauses[0].riskVnd > 0 ? ` — ước tính ${formatShortMoney(riskyClauses[0].riskVnd)}` : ''
        }).`
      : '';

    return {
      answer: `${worstSummary}${topItem} Nếu phải dừng hợp đồng sớm do bất khả kháng hoặc lỗi không xuất phát từ phía bạn, bạn nên khóa rõ thời gian báo trước tối thiểu 30 ngày và điều kiện hoàn trả tiền cọc/đối soát công nợ để chặn kịch bản mất trắng.`,
      suggestedZaloReply: matchedClause
        ? `Anh/chị ơi, để hai bên đều yên tâm nếu chẳng may phát sinh sự cố ngoài ý muốn, em xin phép làm rõ thêm mức trần trách nhiệm và điều kiện báo trước tại ${matchedClause.code} cho minh bạch cả hai phía anh/chị nhé ạ.`
        : '',
      citedLaws: topLaws.length > 0 ? topLaws : ['Điều 328 BLDS 2015', 'Điều 418 BLDS 2015'],
      actionTip: `Mở các thẻ "Bẫy đỏ" và bấm "Áp dụng vào HĐ" để kéo tổng rủi ro về mức an toàn trước khi chốt bản cuối.`,
      engine: 'heuristic',
    };
  }

  if (/(vô hiệu|trái luật|sai luật|hợp lệ)/i.test(lowerQ)) {
    const dangerList = riskyClauses
      .filter((c) => c.level === 'danger')
      .slice(0, 3)
      .map((c) => `${c.code} (${c.lawBadge}: ${c.oneLineRisk})`);
    return {
      answer:
        dangerList.length > 0
          ? `Trong dự thảo "${contract.docTitle}", các điều khoản có dấu hiệu vượt khung hoặc dễ bị tuyên vô hiệu một phần theo pháp luật VN 2024–2026 gồm:\n• ${dangerList.join('\n• ')}\nTheo Điều 405 BLDS 2015 và Luật BVQLNTD 2023, điều khoản mẫu bất lợi một chiều hoặc vượt trần phạt/lãi suất luật định sẽ không có hiệu lực phần vượt quá, nhưng bạn vẫn nên sửa trước khi ký để tránh tốn thời gian tranh chấp.`
          : `Hợp đồng "${contract.docTitle}" hiện chưa lộ rõ điều khoản vô hiệu tuyệt đối, nhưng bạn vẫn nên kiểm tra kỹ thẩm quyền người ký, hình thức công chứng (nếu liên quan BĐS) và đối chiếu các mốc thời gian báo trước theo ${pack.primaryLaws.join(', ')}.`,
      suggestedZaloReply: matchedClause
        ? `Anh/chị ơi, em rà lại ${matchedClause.code} thấy câu chữ hiện tại hơi lệch so với quy định ${matchedClause.lawBadge} nên sau này rất dễ bị vô hiệu hoặc khó thực thi cho cả hai bên. Mình chỉnh lại nhẹ cho đúng chuẩn luật luôn nhé ạ!`
        : '',
      citedLaws: topLaws.length > 0 ? topLaws : ['Điều 405 BLDS 2015', 'Điều 418 BLDS 2015'],
      actionTip: `Kiểm tra thêm mục "Kiểm toán chuyên sâu" (Ngưỡng luật & Thẩm quyền) ngay phía trên danh sách điểm nóng.`,
      engine: 'heuristic',
    };
  }

  if (/(phụ lục|đặt cọc|cọc)/i.test(lowerQ)) {
    return {
      answer: `Để bảo vệ khoản đặt cọc theo Điều 328 BLDS 2015 trong "${contract.docTitle}", bạn nên chốt 3 ý bắt buộc trong Phụ lục: (1) Mục đích & số tiền cọc cụ thể kèm chứng từ chuyển khoản; (2) Nghĩa vụ phạt cọc đối xứng hai chiều nếu bên nào đơn phương hủy ngang; (3) Thời hạn hoàn trả 100% cọc trong vòng 05–07 ngày làm việc sau khi kết thúc/bàn giao hoặc khi có lỗi pháp lý gốc từ phía đối tác.`,
      suggestedZaloReply: `Anh/chị ơi, để khoản đặt cọc rõ ràng cho cả hai bên theo đúng Điều 328 BLDS 2015, em gửi kèm đoạn Phụ lục ngắn quy định cơ chế hoàn trả cọc trong 05 ngày làm việc khi kết thúc hợp đồng và cam kết đối xứng hai chiều. Anh/chị xem duyệt giúp em nhé ạ!`,
      citedLaws: ['Điều 328 BLDS 2015', ...topLaws.filter((l) => !l.includes('328'))].slice(0, 3),
      actionTip: `Bấm "Xuất / Gửi" → "Phụ lục sửa đổi (.DOCX)" để tải sẵn bản Word phụ lục chuẩn pháp lý gửi kèm.`,
      engine: 'heuristic',
    };
  }

  const focusInfo = matchedClause
    ? `Tại ${matchedClause.code} (${matchedClause.title}), điểm cần chú ý nhất đối với ${defendingRole} là: ${matchedClause.oneLineRisk} (tham chiếu ${matchedClause.lawBadge}${
        matchedClause.riskVnd > 0 ? `, rủi ro ước tính ${formatShortMoney(matchedClause.riskVnd)}` : ''
      }).`
    : `Hợp đồng "${contract.docTitle}" thuộc nhóm ${pack.label} (${pack.primaryLaws.join(', ')}).`;

  return {
    answer: `${focusInfo}\nKhi đàm phán, bạn nên đề nghị sửa theo hướng đối xứng nghĩa vụ hai bên, quy định rõ mốc ngày thông báo bằng văn bản và giới hạn mức phạt không vượt trần pháp luật VN. Đừng ký trước khi nhận được xác nhận câu chữ bằng văn bản hoặc Phụ lục đính kèm.`,
    suggestedZaloReply: matchedClause
      ? `Chào anh/chị, về ${matchedClause.code} trong dự thảo "${contract.docTitle}", để hai bên đều an tâm khi thực hiện lâu dài theo đúng ${matchedClause.lawBadge}, em xin phép đề xuất điều chỉnh lại câu chữ cân bằng hơn một chút. Anh/chị xem qua bản sửa em gửi nhé ạ!`
      : '',
    citedLaws: topLaws.length > 0 ? topLaws : pack.primaryLaws.slice(0, 2),
    actionTip: `Dùng nút "Copy Zalo" hoặc tạo "Link gửi đối tác" để gửi đề xuất sửa gọn gàng, lịch sự.`,
    engine: 'heuristic',
  };
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ChatRequestBody;
    const question = typeof body.question === 'string' ? body.question.trim() : '';
    const mode: ChatMode = body.mode === 'counter_zalo' ? 'counter_zalo' : 'qa';
    const perspective: Perspective = body.perspective === 'sideA' ? 'sideA' : 'sideB';
    const history = Array.isArray(body.history)
      ? body.history
          .filter(
            (h): h is ChatHistoryTurn =>
              Boolean(h) &&
              (h.role === 'user' || h.role === 'assistant') &&
              typeof h.text === 'string' &&
              h.text.trim().length > 0
          )
          .slice(-8)
      : [];

    if (!question) {
      return NextResponse.json(
        { error: 'Vui lòng nhập câu hỏi hoặc dán tin nhắn Zalo cần phân tích.' },
        { status: 400 }
      );
    }

    if (question.length > 2000) {
      return NextResponse.json(
        { error: 'Nội dung câu hỏi quá dài (tối đa 2.000 ký tự). Vui lòng rút gọn bớt.' },
        { status: 400 }
      );
    }

    if (
      !body.contract ||
      typeof body.contract.docTitle !== 'string' ||
      !Array.isArray(body.contract.clauses)
    ) {
      return NextResponse.json(
        { error: 'Thiếu dữ liệu hợp đồng đang mở để trợ lý phân tích.' },
        { status: 400 }
      );
    }

    const contract = body.contract;
    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;

    if (apiKey) {
      const ai = new GoogleGenAI({ apiKey });
      const systemInstruction = buildChatSystemInstruction(contract, perspective, mode);
      const promptText = buildContractContextPrompt(contract, question, mode, history);

      const modelsToTry: Array<{
        model: string;
        timeoutMs: number;
        thinkingLevel?: 'low';
      }> = [
        { model: GEMINI_CONTRACT_MODEL, timeoutMs: 35_000, thinkingLevel: 'low' },
        { model: GEMINI_FALLBACK_MODEL, timeoutMs: 30_000 },
      ];

      for (const attempt of modelsToTry) {
        try {
          const interaction = await ai.interactions.create(
            {
              model: attempt.model,
              system_instruction: systemInstruction,
              store: false,
              input: promptText,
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
              retries: { strategy: 'none' },
            }
          );

          const rawJson = interaction.output_text?.trim();
          if (!rawJson) continue;

          const parsed = extractJsonObject(rawJson);
          if (parsed && typeof parsed.answer === 'string' && parsed.answer.trim().length > 0) {
            const payload: ChatResponsePayload = {
              answer: parsed.answer.trim(),
              suggestedZaloReply:
                typeof parsed.suggestedZaloReply === 'string'
                  ? parsed.suggestedZaloReply.trim()
                  : '',
              citedLaws: Array.isArray(parsed.citedLaws)
                ? parsed.citedLaws
                    .filter((l): l is string => typeof l === 'string' && l.trim().length > 0)
                    .slice(0, 6)
                : [],
              actionTip:
                typeof parsed.actionTip === 'string' && parsed.actionTip.trim().length > 0
                  ? parsed.actionTip.trim()
                  : 'Xác nhận lại câu chữ đã thống nhất bằng Phụ lục hoặc tin nhắn lưu vết trước khi ký.',
              engine: 'gemini',
            };
            return NextResponse.json(payload);
          }
        } catch (err) {
          console.warn(`[API /api/chat] Gemini model ${attempt.model} failed:`, err);
        }
      }
    }

    const fallback = buildHeuristicChatReply(contract, question, perspective, mode);
    return NextResponse.json(fallback);
  } catch (err) {
    console.error('[API /api/chat] Error:', err);
    return NextResponse.json(
      { error: 'Không thể xử lý yêu cầu tư vấn lúc này. Vui lòng thử lại.' },
      { status: 400 }
    );
  }
}
