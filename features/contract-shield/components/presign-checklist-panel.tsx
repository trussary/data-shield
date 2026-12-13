'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Download,
} from 'lucide-react';
import {
  buildIcsCalendarContent,
  buildPresignChecklist,
  generateContractMilestones,
  type ContractMilestone,
} from '@/features/contract-shield/lib/presign-checklist';
import type { ContractDocument } from '@/features/contract-shield/lib/types';

const PRESIGN_CHECKS_STORAGE_KEY = 'hds_presign_checks_v1';

interface PresignChecklistPanelProps {
  contract: ContractDocument;
  onNotify: (msg: string) => void;
}

type PanelTab = 'checklist' | 'milestones';

function getTodayIsoLocal(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatViDate(dateIso: string): string {
  const parts = dateIso.split('-');
  if (parts.length !== 3) return dateIso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function categoryStyle(category: ContractMilestone['category']): { label: string; cls: string } {
  switch (category) {
    case 'handover':
      return {
        label: 'Bàn giao',
        cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      };
    case 'probation':
      return {
        label: 'Thử việc',
        cls: 'bg-sky-50 text-sky-700 border-sky-200',
      };
    case 'notice':
      return {
        label: 'Báo trước',
        cls: 'bg-rose-50 text-rose-700 border-rose-200',
      };
    default:
      return {
        label: 'Thanh lý / Cọc',
        cls: 'bg-amber-50 text-amber-800 border-amber-200',
      };
  }
}

export function PresignChecklistPanel({ contract, onNotify }: PresignChecklistPanelProps) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<PanelTab>('checklist');
  const [checkedByContract, setCheckedByContract] = useState<
    Record<string, Record<string, boolean>>
  >({});
  const [startDateIso, setStartDateIso] = useState<string>(() => getTodayIsoLocal());
  const [durationMonths, setDurationMonths] = useState<number>(12);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(PRESIGN_CHECKS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, Record<string, boolean>>;
        if (parsed && typeof parsed === 'object') {
          setCheckedByContract(parsed);
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const checklist = useMemo(() => buildPresignChecklist(contract), [contract]);
  const currentChecks = useMemo(
    () => checkedByContract[contract.id] || {},
    [checkedByContract, contract.id]
  );
  const checkedCount = useMemo(
    () => checklist.filter((item) => Boolean(currentChecks[item.id])).length,
    [checklist, currentChecks]
  );

  const milestones = useMemo(
    () => generateContractMilestones(contract, startDateIso, durationMonths),
    [contract, startDateIso, durationMonths]
  );

  const handleToggleItem = (itemId: string) => {
    setCheckedByContract((prev) => {
      const docChecks = { ...(prev[contract.id] || {}) };
      docChecks[itemId] = !docChecks[itemId];
      const next = { ...prev, [contract.id]: docChecks };
      try {
        localStorage.setItem(PRESIGN_CHECKS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleDownloadIcs = () => {
    const ics = buildIcsCalendarContent(contract, milestones);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `LichNhacPhapLy_${contract.id}.ics`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`Đã tải lịch nhắc ${milestones.length} mốc pháp lý (.ICS) ✓`);
  };

  return (
    <section className="rounded-2xl border border-stone-200 bg-white shadow-sm overflow-hidden">
      {/* CALM COLLAPSIBLE HEADER */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full px-3.5 py-3 flex flex-wrap items-center justify-between gap-2 bg-[#FAF9F6] hover:bg-stone-100/80 transition cursor-pointer text-left"
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <ClipboardCheck className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-slate-900 truncate">
              Checklist tiền ký &amp; Lịch nhắc .ICS
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              Kiểm tra giấy tờ gốc trước khi đặt bút &amp; tự nhắc hạn báo trước
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 ml-auto">
          <span
            className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold border tabular-nums ${
              checkedCount === checklist.length && checklist.length > 0
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-sky-50 text-sky-800 border-sky-200'
            }`}
          >
            Đã kiểm tra {checkedCount}/{checklist.length}
          </span>
          <span className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg text-[11px] font-bold bg-white border border-stone-200 text-slate-700">
            <span>{open ? 'Thu gọn' : 'Mở xem'}</span>
            {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </span>
        </div>
      </button>

      {open && (
        <div className="p-3.5 sm:p-4 border-t border-stone-200 space-y-3.5">
          {/* Sub-tabs */}
          <div className="inline-flex bg-stone-100 p-0.5 rounded-xl border border-stone-200 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setTab('checklist')}
              className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                tab === 'checklist'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ClipboardCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>Checklist trước khi ký ({checkedCount}/{checklist.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('milestones')}
              className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                tab === 'milestones'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarClock className="w-3.5 h-3.5 text-sky-600" />
              <span>Lịch nhắc mốc (.ICS)</span>
            </button>
          </div>

          {/* TAB 1: PRE-SIGN CHECKLIST */}
          {tab === 'checklist' && (
            <div className="space-y-2">
              {checklist.map((item) => {
                const checked = Boolean(currentChecks[item.id]);
                return (
                  <div
                    key={item.id}
                    role="checkbox"
                    tabIndex={0}
                    aria-checked={checked}
                    onClick={() => handleToggleItem(item.id)}
                    onKeyDown={(e) => {
                      if (e.key === ' ' || e.key === 'Enter') {
                        e.preventDefault();
                        handleToggleItem(item.id);
                      }
                    }}
                    className={`flex items-start gap-2.5 rounded-xl border p-3 transition cursor-pointer ${
                      checked
                        ? 'bg-emerald-50/50 border-emerald-200'
                        : 'bg-[#FAF9F6] hover:bg-white border-stone-200'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition ${
                        checked
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-white border-stone-300 text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </span>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold border ${
                            item.priority === 'critical'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {item.priority === 'critical' ? 'Bắt buộc' : 'Khuyên làm'}
                        </span>
                        <span
                          className={`text-xs font-extrabold leading-snug ${
                            checked ? 'line-through text-slate-500' : 'text-slate-900'
                          }`}
                        >
                          {item.title}
                        </span>
                        {item.lawBadge && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-white border border-stone-200 text-sky-800">
                            ⚖️ {item.lawBadge}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">{item.detail}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 2: MILESTONES & .ICS EXPORT */}
          {tab === 'milestones' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-[#FAF9F6] border border-stone-200 rounded-xl p-3">
                <div>
                  <label
                    htmlFor={`ics-start-${contract.id}`}
                    className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1"
                  >
                    Ngày ký / hiệu lực
                  </label>
                  <input
                    id={`ics-start-${contract.id}`}
                    type="date"
                    value={startDateIso}
                    onChange={(e) => setStartDateIso(e.target.value || getTodayIsoLocal())}
                    className="w-full bg-white border border-stone-300 rounded-lg px-2.5 py-1.5 text-base sm:text-xs font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor={`ics-duration-${contract.id}`}
                      className="text-[11px] font-bold uppercase tracking-wider text-slate-500"
                    >
                      Thời hạn (tháng)
                    </label>
                    <div className="flex items-center gap-1">
                      {[6, 12, 24, 36].map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setDurationMonths(m)}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold border transition cursor-pointer ${
                            durationMonths === m
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-600 border-stone-200 hover:border-stone-400'
                          }`}
                        >
                          {m}T
                        </button>
                      ))}
                    </div>
                  </div>
                  <input
                    id={`ics-duration-${contract.id}`}
                    type="number"
                    min={1}
                    max={120}
                    value={durationMonths}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val)) {
                        setDurationMonths(Math.max(1, Math.min(120, Math.round(val))));
                      }
                    }}
                    className="w-full bg-white border border-stone-300 rounded-lg px-2.5 py-1.5 text-base sm:text-xs font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-2">
                {milestones.map((ms) => {
                  const cat = categoryStyle(ms.category);
                  return (
                    <div
                      key={ms.id}
                      className="rounded-xl bg-white border border-stone-200 px-3 py-2.5 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold border ${cat.cls}`}
                          >
                            {cat.label}
                          </span>
                          <span className="text-xs font-extrabold text-slate-900">{ms.title}</span>
                        </div>
                        <p className="text-[11px] text-slate-600 leading-relaxed">
                          {ms.description}
                        </p>
                      </div>
                      <span className="px-2 py-1 rounded-lg text-[11px] font-extrabold bg-[#FAF9F6] border border-stone-200 text-slate-800 shrink-0 tabular-nums">
                        {formatViDate(ms.dateIso)}
                      </span>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleDownloadIcs}
                className="w-full py-2.5 px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
              >
                <Download className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Tải file lịch (.ICS) cho iPhone / Google Calendar</span>
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
