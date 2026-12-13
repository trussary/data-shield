import { NextResponse } from 'next/server';
import {
  cleanExtractedContractText,
  extractTextFromUploadedFile,
  runContractAnalysis,
} from '@/features/contract-shield/lib/analyze-service';
import type { ContractTypeSelection } from '@/features/contract-shield/lib/types';
import type { ImagePayload } from '@/features/contract-shield/lib/vn-law-prompts';

export const maxDuration = 300;

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get('content-type') || '';

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const file = formData.get('file');
      const contractType = (formData.get('contractType')?.toString() ||
        'auto') as ContractTypeSelection;
      const maskedMapRaw = formData.get('maskedMap')?.toString();
      const maskedMap = maskedMapRaw ? (JSON.parse(maskedMapRaw) as Record<string, string>) : undefined;
      const playbookRulesRaw = formData.get('playbookRules')?.toString();
      let playbookRules: string[] | undefined;
      if (playbookRulesRaw) {
        try {
          const parsedRules = JSON.parse(playbookRulesRaw) as unknown;
          if (Array.isArray(parsedRules)) {
            playbookRules = parsedRules
              .filter((r): r is string => typeof r === 'string' && r.trim().length > 0)
              .slice(0, 12);
          }
        } catch {
          // Ignore invalid playbook JSON
        }
      }

      if (!(file instanceof File)) {
        return NextResponse.json(
          { error: 'Vui lòng đính kèm file .DOCX, .PDF hoặc .TXT hợp lệ.' },
          { status: 400 }
        );
      }

      const extracted = await extractTextFromUploadedFile(file);
      const result = await runContractAnalysis({
        text: extracted.text,
        pdfBase64: extracted.pdfBase64,
        docTitle: extracted.fileName.replace(/\.(docx|pdf|txt)$/i, '').toUpperCase(),
        contractType,
        maskedMap,
        playbookRules,
      });

      return NextResponse.json({
        ...result,
        extractedText: extracted.text,
      });
    }

    const body = (await request.json()) as {
      text?: string;
      images?: ImagePayload[];
      contractType?: ContractTypeSelection;
      docTitle?: string;
      maskedMap?: Record<string, string>;
      playbookRules?: string[];
    };

    const cleanedText = body.text ? cleanExtractedContractText(body.text) : '';
    const images = Array.isArray(body.images) ? body.images.slice(0, 10) : [];
    const playbookRules = Array.isArray(body.playbookRules)
      ? body.playbookRules
          .filter((r): r is string => typeof r === 'string' && r.trim().length > 0)
          .slice(0, 12)
      : undefined;

    if (!cleanedText && images.length === 0) {
      return NextResponse.json(
        { error: 'Vui lòng nhập nội dung hợp đồng hoặc tải ít nhất 1 trang ảnh.' },
        { status: 400 }
      );
    }

    const result = await runContractAnalysis({
      text: cleanedText,
      images,
      docTitle: body.docTitle,
      contractType: body.contractType || 'auto',
      maskedMap: body.maskedMap,
      playbookRules,
    });

    return NextResponse.json(result);
  } catch (err) {
    console.error('[API /api/analyze] Error:', err);
    const message =
      err instanceof Error && err.message
        ? err.message
        : 'Không thể phân tích hợp đồng lúc này. Vui lòng thử lại.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
