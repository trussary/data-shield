'use client';

import React from 'react';

export interface TabOption<T extends string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
  badge?: string | number;
}

export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  size = 'sm',
}: {
  options: TabOption<T>[];
  value: T;
  onChange: (next: T) => void;
  size?: 'xs' | 'sm';
}) {
  const pad = size === 'xs' ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs';

  return (
    <div
      role="tablist"
      className="inline-flex flex-wrap items-center bg-slate-900 p-0.5 rounded-lg border border-slate-800 gap-0.5"
    >
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.id)}
            className={`inline-flex items-center gap-1.5 rounded-md font-bold transition cursor-pointer ${pad} ${
              active
                ? 'bg-slate-800 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {opt.icon}
            <span>{opt.label}</span>
            {opt.badge !== undefined && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-950/70 text-slate-300">
                {opt.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
