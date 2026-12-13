'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';

interface ExpandableTextareaProps
  extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'rows'> {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  collapsedRows?: number;
  containerClassName?: string;
  defaultExpanded?: boolean;
}

/**
 * Compact textarea input by default, with a 1-click Expand / Collapse toggle
 * that smoothly expands the textarea height to match the full text length.
 */
export function ExpandableTextarea({
  value,
  onChange,
  collapsedRows = 5,
  className = '',
  containerClassName = '',
  defaultExpanded = false,
  ...rest
}: ExpandableTextareaProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [isOverflowing, setIsOverflowing] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;

    if (expanded) {
      el.style.height = 'auto';
      el.style.height = `${Math.max(el.scrollHeight + 4, 140)}px`;
      setIsOverflowing(true);
    } else {
      el.style.height = '';
      setIsOverflowing(el.scrollHeight > el.clientHeight + 6);
    }
  }, [value, expanded, collapsedRows]);

  const lineCount = value ? value.split('\n').length : 0;

  return (
    <div className={`space-y-1.5 ${containerClassName}`}>
      <textarea
        ref={textareaRef}
        rows={collapsedRows}
        value={value}
        onChange={onChange}
        className={`${className} ${expanded ? 'overflow-hidden resize-none' : 'resize-y'}`}
        {...rest}
      />

      {(isOverflowing || expanded || value.length > 160) && (
        <div className="flex items-center justify-between gap-2 px-0.5">
          <span className="text-[11px] text-slate-400 tabular-nums">
            {value.length.toLocaleString('vi-VN')} ký tự • {lineCount} dòng
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setExpanded((v) => !v);
            }}
            aria-expanded={expanded}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-slate-600 hover:text-slate-900 bg-stone-100 hover:bg-stone-200/80 border border-stone-200 transition cursor-pointer"
          >
            {expanded ? (
              <>
                <Minimize2 className="w-3 h-3" />
                <span>Thu gọn khung nhập</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3 h-3" />
                <span>Mở rộng toàn bộ văn bản</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
