'use client';

import React, { useEffect, useRef, useState } from 'react';

interface SafetyGaugeProps {
  targetScore: number;
}

export function SafetyGauge({ targetScore }: SafetyGaugeProps) {
  const [score, setScore] = useState(targetScore);
  const currentRef = useRef(targetScore);

  useEffect(() => {
    let raf = 0;
    const start = currentRef.current;
    const delta = targetScore - start;
    if (delta === 0) return;
    const t0 = performance.now();
    const duration = 500;

    const tick = (now: number) => {
      const p = Math.min((now - t0) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      const next = Math.round(start + delta * eased);
      currentRef.current = next;
      setScore(next);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [targetScore]);

  const r = 21;
  const c = 2 * Math.PI * r;
  const offset = c - (score / 100) * c;

  const tone =
    score < 50
      ? {
          color: '#e11d48',
          track: '#ffe4e6',
          chip: 'bg-rose-50 text-rose-700 border-rose-200',
          text: 'RỦI RO CAO',
        }
      : score < 80
      ? {
          color: '#d97706',
          track: '#fef3c7',
          chip: 'bg-amber-50 text-amber-800 border-amber-200',
          text: 'CẦN SỬA',
        }
      : {
          color: '#059669',
          track: '#d1fae5',
          chip: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          text: 'AN TOÀN',
        };

  return (
    <div className="flex items-center gap-2.5 bg-white border border-stone-200/90 rounded-xl px-3 py-1.5 shadow-sm">
      <div className="relative w-11 h-11 flex items-center justify-center shrink-0">
        <svg className="w-11 h-11 -rotate-90" viewBox="0 0 52 52" aria-hidden="true">
          <circle cx="26" cy="26" r={r} fill="none" stroke={tone.track} strokeWidth="5" />
          <circle
            cx="26"
            cy="26"
            r={r}
            fill="none"
            stroke={tone.color}
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={offset}
            style={{ transition: 'stroke-dashoffset 0.5s ease, stroke 0.3s ease' }}
          />
        </svg>
        <span className="absolute text-sm font-extrabold text-slate-900 tabular-nums">
          {score}
        </span>
      </div>
      <div>
        <div className="text-[10px] uppercase tracking-wider text-slate-500 font-bold">
          Điểm an toàn
        </div>
        <span
          className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-extrabold border ${tone.chip}`}
        >
          {tone.text}
        </span>
      </div>
    </div>
  );
}
