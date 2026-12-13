'use client';

import React from 'react';

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  activeColorClass?: string;
}

export function Switch({
  checked,
  onChange,
  label,
  activeColorClass = 'bg-emerald-600',
}: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-2 cursor-pointer"
    >
      <span
        className={`w-9 h-5 rounded-full p-0.5 flex items-center transition-colors ${
          checked ? `${activeColorClass} justify-end` : 'bg-stone-300 justify-start'
        }`}
      >
        <span className="w-4 h-4 rounded-full bg-white block shadow-sm" />
      </span>
      {label && <span className="text-xs font-semibold text-slate-700">{label}</span>}
    </button>
  );
}
