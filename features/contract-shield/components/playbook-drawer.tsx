'use client';

import React, { useState } from 'react';
import {
  BookOpenCheck,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Drawer } from './ui/drawer';
import { Switch } from './ui/switch';
import type { PlaybookCategory, PlaybookRule } from '@/features/contract-shield/lib/playbook';

interface PlaybookDrawerProps {
  open: boolean;
  onClose: () => void;
  rules: PlaybookRule[];
  onChangeRules: (next: PlaybookRule[]) => void;
  onResetDefaults: () => void;
}

const CATEGORY_LABELS: Record<PlaybookCategory, { label: string; cls: string }> = {
  finance: {
    label: 'Tài chính & Cọc',
    cls: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  termination: {
    label: 'Chấm dứt HĐ',
    cls: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  ip_data: {
    label: 'Bản quyền & Dữ liệu',
    cls: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  custom: {
    label: 'Tự tạo',
    cls: 'bg-stone-100 text-slate-700 border-stone-200',
  },
};

export function PlaybookDrawer({
  open,
  onClose,
  rules,
  onChangeRules,
  onResetDefaults,
}: PlaybookDrawerProps) {
  const [newTitle, setNewTitle] = useState('');
  const [newRuleText, setNewRuleText] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const activeCount = rules.filter((r) => r.enabled).length;
  const presetRules = rules.filter((r) => r.isPreset);
  const customRules = rules.filter((r) => !r.isPreset);

  const handleToggleRule = (id: string, enabled: boolean) => {
    onChangeRules(rules.map((r) => (r.id === id ? { ...r, enabled } : r)));
  };

  const handleDeleteRule = (id: string) => {
    onChangeRules(rules.filter((r) => r.id !== id));
  };

  const handleAddCustomRule = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    const ruleText = newRuleText.trim();
    if (title.length < 3 || ruleText.length < 8) {
      setFormError('Vui lòng nhập tên ngắn (≥ 3 ký tự) và nội dung nguyên tắc (≥ 8 ký tự).');
      return;
    }
    const created: PlaybookRule = {
      id: `pb-custom-${Date.now()}`,
      title,
      ruleText,
      category: 'custom',
      enabled: true,
      isPreset: false,
    };
    onChangeRules([created, ...rules]);
    setNewTitle('');
    setNewRuleText('');
    setFormError(null);
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      widthClass="sm:max-w-md"
      title={`My Playbook (${activeCount} nguyên tắc bật)`}
      icon={<BookOpenCheck className="w-4 h-4 text-emerald-600 shrink-0" />}
    >
      <div className="space-y-5">
        {/* Intro callout */}
        <div className="rounded-2xl bg-emerald-50/75 border border-emerald-200 p-3.5 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-950">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Bộ nguyên tắc bảo vệ cá nhân / doanh nghiệp</span>
          </div>
          <p className="text-xs text-emerald-900/85 leading-relaxed">
            Các nguyên tắc đang bật sẽ được tự động đối chiếu trực tiếp trên hợp đồng đang mở và gửi kèm cho Gemini AI mỗi khi bạn quét hợp đồng mới.
          </p>
        </div>

        {/* Add Custom Rule Form */}
        <form
          onSubmit={handleAddCustomRule}
          className="rounded-2xl bg-[#FAF9F6] border border-stone-200 p-3.5 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
              Thêm nguyên tắc riêng của bạn
            </span>
          </div>

          <input
            type="text"
            value={newTitle}
            onChange={(e) => {
              setNewTitle(e.target.value);
              if (formError) setFormError(null);
            }}
            placeholder="VD: Không ký độc quyền quá 12 tháng"
            className="w-full rounded-xl bg-white border border-stone-300 focus:border-emerald-600 focus:outline-none px-3 py-2 text-base sm:text-xs text-slate-900"
          />
          <textarea
            rows={2}
            value={newRuleText}
            onChange={(e) => {
              setNewRuleText(e.target.value);
              if (formError) setFormError(null);
            }}
            placeholder="Mô tả điều kiện bắt buộc cần AI cảnh báo nếu hợp đồng vi phạm..."
            className="w-full rounded-xl bg-white border border-stone-300 focus:border-emerald-600 focus:outline-none px-3 py-2 text-base sm:text-xs text-slate-900 leading-relaxed"
          />

          {formError && (
            <p className="text-[11px] font-semibold text-rose-600">{formError}</p>
          )}

          <button
            type="submit"
            className="w-full py-2 px-3 rounded-xl text-xs font-extrabold bg-slate-900 hover:bg-slate-800 text-white inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Lưu vào My Playbook</span>
          </button>
        </form>

        {/* Custom Rules List */}
        {customRules.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              Nguyên tắc tự tạo ({customRules.length})
            </h2>
            <div className="space-y-2">
              {customRules.map((rule) => (
                <div
                  key={rule.id}
                  className={`rounded-2xl border p-3 transition ${
                    rule.enabled
                      ? 'bg-white border-emerald-200 shadow-sm'
                      : 'bg-[#FAF9F6] border-stone-200 opacity-75'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-extrabold text-slate-900">
                          {rule.title}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                            CATEGORY_LABELS[rule.category].cls
                          }`}
                        >
                          {CATEGORY_LABELS[rule.category].label}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">{rule.ruleText}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Switch
                        checked={rule.enabled}
                        onChange={(v) => handleToggleRule(rule.id, v)}
                      />
                      <button
                        type="button"
                        onClick={() => handleDeleteRule(rule.id)}
                        aria-label={`Xóa nguyên tắc ${rule.title}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Preset Rules List */}
        <section className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              Bộ nguyên tắc chuẩn VN ({presetRules.length})
            </h2>
            <button
              type="button"
              onClick={onResetDefaults}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Khôi phục mặc định</span>
            </button>
          </div>

          <div className="space-y-2">
            {presetRules.map((rule) => (
              <div
                key={rule.id}
                className={`rounded-2xl border p-3 transition ${
                  rule.enabled
                    ? 'bg-white border-emerald-200 shadow-sm'
                    : 'bg-[#FAF9F6] border-stone-200 opacity-80'
                }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-extrabold text-slate-900">{rule.title}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                          CATEGORY_LABELS[rule.category].cls
                        }`}
                      >
                        {CATEGORY_LABELS[rule.category].label}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{rule.ruleText}</p>
                  </div>
                  <div className="shrink-0 pt-0.5">
                    <Switch
                      checked={rule.enabled}
                      onChange={(v) => handleToggleRule(rule.id, v)}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </Drawer>
  );
}
