import { NextResponse } from 'next/server';
import { extractTextFromUploadedFile } from '@/features/contract-shield/lib/analyze-service';

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Vui lòng chọn file .DOCX, .PDF hoặc .TXT.' }, { status: 400 });
    }
    const extracted = await extractTextFromUploadedFile(file);
    return NextResponse.json({
      text: extracted.text,
      fileName: extracted.fileName,
    });
  } catch (err) {
    console.error('[API /api/extract-text] Error:', err);
    return NextResponse.json({ error: 'Không đọc được nội dung file.' }, { status: 500 });
  }
}
