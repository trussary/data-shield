import Link from 'next/link';
import { loadShareSnapshot } from '@/features/contract-shield/lib/supabase-store';
import { ShareViewClient } from '@/features/contract-shield/components/share-view-client';

export const dynamic = 'force-dynamic';

export default async function SharePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const snapshot = await loadShareSnapshot(decodeURIComponent(id));

  if (!snapshot) {
    return (
      <div className="min-h-screen bg-[#F6F5F0] text-slate-800 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl bg-white border border-stone-200 p-6 text-center space-y-3 shadow-sm">
          <h1 className="text-lg font-extrabold text-slate-900">
            Liên kết đề xuất không tồn tại hoặc đã hết hạn
          </h1>
          <p className="text-xs text-slate-500">
            Vui lòng nhờ đối tác tạo lại liên kết chia sẻ mới từ trạm HopDongShield AI.
          </p>
          <Link
            href="/"
            className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            Quay về HopDongShield AI
          </Link>
        </div>
      </div>
    );
  }

  return <ShareViewClient snapshot={snapshot} />;
}
