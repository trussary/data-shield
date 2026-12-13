'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

interface ExpandableTextProps {
  children: React.ReactNode;
  collapsedLines?: 2 | 3 | 4 | 5;
  className?: string;
  buttonClassName?: string;
  defaultExpanded?: boolean;
  expandLabel?: string;
  collapseLabel?: string;
}

const CLAMP_CLASSES: Record<2 | 3 | 4 | 5, string> = {
  2: 'line-clamp-2',
  3: 'line-clamp-3',
  4: 'line-clamp-4',
  5: 'line-clamp-5',
};

/**
 * Displays text or inline JSX (clauses, messages, redline diffs) cleanly clamped
 * by default, and automatically renders a Collapse / Expand toggle whenever
 * content exceeds the collapsed line limit.
 */
export function ExpandableText({
  children,
  collapsedLines = 3,
  className = '',
  buttonClassName = '',
  defaultExpanded = false,
  expandLabel = 'Xem thêm',
  collapseLabel = 'Thu gọn',
}: ExpandableTextProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [hasOverflow, setHasOverflow] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;

    const measure = () => {
      if (expanded) return;
      setHasOverflow(el.scrollHeight > el.clientHeight + 2);
    };

    measure();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
  }, [children, expanded, collapsedLines]);

  return (
    <div>
      <div
        ref={contentRef}
        className={`${!expanded ? CLAMP_CLASSES[collapsedLines] : ''} ${className}`}
      >
        {children}
      </div>

      {(hasOverflow || expanded) && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setExpanded((v) => !v);
          }}
          aria-expanded={expanded}
          className={`mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-sky-700 hover:text-sky-900 cursor-pointer transition ${buttonClassName}`}
        >
          <span>{expanded ? collapseLabel : expandLabel}</span>
          {expanded ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
        </button>
      )}
    </div>
  );
}
