'use client';

import React from 'react';
import { Clock, FileText, Lock, Trash2, Unlock } from 'lucide-react';
import { Drawer } from './ui/drawer';
import { CONTRACT_TYPE_LABELS, formatShortMoney } from '@/features/contract-shield/lib/format';
import type { HistoryEntry } from '@/features/contract-shield/lib/types';

interface HistoryDrawerProps {
  open: boolean;
  onClose: () => void;
  entries: HistoryEntry[];
  onSelectEntry: (entry: HistoryEntry) => void;
  onDeleteEntry: (id: string) => void;
}

export function HistoryDrawer({
  open,
  onClose,
  entries,
  onSelectEntry,
  onDeleteEntry,
}: HistoryDrawerProps) {
  return (
    <Drawer
      open={open}
      onClose={onClose}
      widthClass="sm:max-w-md"
      title={`Lịch sử hợp đồng đã quét (${entries.length})`}
      icon={<Clock className="w-4 h-4 text-sky-600 shrink-0" />}
    >
      {entries.length === 0 ? (
        <div className="text-center py-12 space-y-2">
          <FileText className="w-8 h-8 text-stone-400 mx-auto" />
          <p className="text-sm font-bold text-slate-700">
            Chưa có hợp đồng tự tải lên nào được lưu.
          </p>
          <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
            Mọi báo cáo bạn quét hoặc đã mở khóa sẽ tự động lưu ngay trên trình duyệt để không bị mất khi tải lại trang.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="rounded-2xl bg-[#FAF9F6] border border-stone-200 hover:border-stone-300 p-3.5 space-y-2.5 transition"
            >
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onSelectEntry(entry);
                    onClose();
                  }}
                  className="text-left min-w-0 flex-1 cursor-pointer"
                >
                  <div className="text-sm font-extrabold text-slate-900 truncate">
                    {entry.docTitle}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-1.5">
                    <span>{CONTRACT_TYPE_LABELS[entry.contractType]}</span>
                    <span>•</span>
                    <span>{new Date(entry.savedAt).toLocaleString('vi-VN')}</span>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteEntry(entry.id)}
                  aria-label="Xóa mục lịch sử"
                  className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-stone-200/80">
                <div className="flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded-md text-xs font-extrabold bg-white border border-stone-200 text-slate-800">
                    {entry.score}/100
                  </span>
                  <span className="px-2 py-0.5 rounded-md text-xs font-extrabold bg-rose-50 text-rose-700 border border-rose-200">
                    -{formatShortMoney(entry.totalRiskVnd)}
                  </span>
                </div>
                {entry.isUnlocked ? (
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-700">
                    <Unlock className="w-3.5 h-3.5" />
                    Đã mở khóa
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700">
                    <Lock className="w-3.5 h-3.5" />
                    Free Top 2
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </Drawer>
  );
}
