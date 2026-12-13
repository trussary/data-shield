import { NextResponse } from 'next/server';
import { saveShareSnapshot } from '@/features/contract-shield/lib/supabase-store';
import type { Perspective, ShareProposalItem } from '@/features/contract-shield/lib/types';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      docTitle?: string;
      docNumber?: string;
      parties?: { sideA: string; sideB: string };
      perspective?: Perspective;
      proposals?: ShareProposalItem[];
    };

    if (!body.docTitle || !Array.isArray(body.proposals) || body.proposals.length === 0) {
      return NextResponse.json(
        { error: 'Không có đề xuất điều chỉnh nào để tạo link chia sẻ.' },
        { status: 400 }
      );
    }

    const slug = await saveShareSnapshot({
      docTitle: body.docTitle,
      docNumber: body.docNumber || 'HDS-PROPOSAL',
      parties: body.parties || { sideA: 'Bên A', sideB: 'Bên B' },
      perspective: body.perspective || 'sideB',
      createdAt: new Date().toISOString(),
      proposals: body.proposals.slice(0, 12),
    });

    return NextResponse.json({
      slug,
      path: `/share/${slug}`,
    });
  } catch (err) {
    console.error('[API /api/share] Error:', err);
    return NextResponse.json(
      { error: 'Không thể tạo liên kết đàm phán lúc này.' },
      { status: 500 }
    );
  }
}
