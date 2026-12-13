import React from 'react';

type BadgeTone = 'danger' | 'warning' | 'safe' | 'info' | 'neutral';

const TONE_MAP: Record<BadgeTone, string> = {
  danger: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
  warning: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  safe: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  info: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
  neutral: 'bg-slate-800/80 text-slate-300 border-slate-700',
};

export function Badge({
  tone = 'neutral',
  className = '',
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-extrabold border ${TONE_MAP[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
