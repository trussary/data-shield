import { NextResponse } from 'next/server';
import { runContractAnalysis } from '@/features/contract-shield/lib/analyze-service';
import type { ContractTypeSelection } from '@/features/contract-shield/lib/types';
import type { ImagePayload } from '@/features/contract-shield/lib/vn-law-prompts';

export const maxDuration = 300;

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      images?: ImagePayload[];
      contractType?: ContractTypeSelection;
      docTitle?: string;
      playbookRules?: string[];
    };

    const images = Array.isArray(body.images) ? body.images.slice(0, 10) : [];
    const playbookRules = Array.isArray(body.playbookRules)
      ? body.playbookRules
          .filter((r): r is string => typeof r === 'string' && r.trim().length > 0)
          .slice(0, 12)
      : undefined;
    if (images.length === 0) {
      return NextResponse.json(
        { error: 'Vui lòng chụp hoặc tải lên từ 1 đến 10 ảnh trang hợp đồng.' },
        { status: 400 }
      );
    }

    const result = await runContractAnalysis({
      images,
      contractType: body.contractType || 'auto',
      docTitle: body.docTitle || `HỢP ĐỒNG CHỤP ẢNH (${images.length} TRANG)`,
      playbookRules,
    });

    return NextResponse.json(result);
  } catch (err) {
    console.error('[API /api/ocr-and-analyze] Error:', err);
    const message =
      err instanceof Error && err.message
        ? err.message
        : 'Lỗi OCR ảnh hợp đồng. Vui lòng chụp rõ nét hơn và thử lại.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
