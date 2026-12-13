import { NextResponse } from 'next/server';
import { createLawyerLead } from '@/features/contract-shield/lib/supabase-store';
import { sendTelegramAlert } from '@/features/contract-shield/lib/telegram';
import { formatVND } from '@/features/contract-shield/lib/format';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      type?: 'lawyer_lead' | 'custom_alert';
      fullName?: string;
      zaloPhone?: string;
      note?: string;
      contractTitle?: string;
      estimatedRiskVnd?: number;
      message?: string;
    };

    if (body.type === 'custom_alert' && body.message) {
      const result = await sendTelegramAlert(body.message);
      return NextResponse.json({ ok: true, telegram: result });
    }

    const fullName = (body.fullName || '').trim();
    const zaloPhone = (body.zaloPhone || '').trim();

    if (!fullName || zaloPhone.length < 8) {
      return NextResponse.json(
        { error: 'Vui lòng nhập đầy đủ Họ tên và Số điện thoại Zalo hợp lệ.' },
        { status: 400 }
      );
    }

    const lead = await createLawyerLead({
      fullName,
      zaloPhone,
      note: body.note || '',
      contractTitle: body.contractTitle || 'Hợp đồng giá trị lớn',
      estimatedRiskVnd: Number(body.estimatedRiskVnd) || 0,
    });

    const tgMessage = [
      '⚖️ <b>LEAD LUẬT SƯ GIÁ TRỊ LỚN MỚI!</b>',
      `👤 Khách hàng: <b>${escapeHtml(lead.fullName)}</b>`,
      `📱 SĐT Zalo: <code>${escapeHtml(lead.zaloPhone)}</code>`,
      `📄 Hợp đồng: ${escapeHtml(lead.contractTitle)}`,
      `💸 Rủi ro ước tính: <b>${formatVND(lead.estimatedRiskVnd)}</b>`,
      lead.note ? `📝 Ghi chú: ${escapeHtml(lead.note)}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const telegram = await sendTelegramAlert(tgMessage);

    return NextResponse.json({
      ok: true,
      lead,
      telegram,
    });
  } catch (err) {
    console.error('[API /api/notify-telegram] Error:', err);
    return NextResponse.json(
      { error: 'Không gửi được yêu cầu kết nối Luật sư. Vui lòng thử lại.' },
      { status: 500 }
    );
  }
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
