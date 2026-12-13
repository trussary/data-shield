'use client';

import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  icon?: React.ReactNode;
  widthClass?: string;
  children: React.ReactNode;
}

/**
 * Responsive Drawer built on native <dialog>:
 * - On mobile (<640px): edge-to-edge full-width bottom-sheet (max 92dvh, rounded top corners)
 * - On tablet/desktop (>=640px): right-anchored side sheet
 */
export function Drawer({
  open,
  onClose,
  title,
  icon,
  widthClass = 'sm:max-w-xl',
  children,
}: DrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const pressedOutsideRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.setAttribute('closedby', 'any');
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  const isOutside = (e: React.PointerEvent<HTMLDialogElement>, dialog: HTMLDialogElement) => {
    const rect = dialog.getBoundingClientRect();
    return (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    );
  };

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={() => onClose()}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onPointerDown={(e) => {
        const dialog = dialogRef.current;
        if (dialog) pressedOutsideRef.current = isOutside(e, dialog);
      }}
      onPointerUp={(e) => {
        const dialog = dialogRef.current;
        if (dialog && pressedOutsideRef.current && isOutside(e, dialog)) onClose();
        pressedOutsideRef.current = false;
      }}
      className={`fixed inset-x-0 bottom-0 top-auto sm:inset-y-0 sm:left-auto sm:right-0 p-0 m-0 w-full max-w-none ${widthClass} max-h-[92dvh] sm:h-dvh sm:max-h-dvh rounded-t-3xl sm:rounded-none bg-white text-slate-800 border-t sm:border-t-0 sm:border-l border-stone-200 shadow-2xl`}
    >
      <div className="flex flex-col max-h-[92dvh] sm:h-full w-full">
        {/* Mobile grabber bar */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-[#FAF9F6]">
          <span className="w-10 h-1 rounded-full bg-stone-300" />
        </div>
        <div className="px-4 py-3 border-b border-stone-200/80 flex items-center justify-between gap-2 shrink-0 bg-[#FAF9F6]">
          <div className="flex items-center gap-2 min-w-0">
            {icon}
            <h1 id={titleId} className="text-sm font-extrabold text-slate-900 truncate">
              {title}
            </h1>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-stone-200/70 transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 safe-bottom">{children}</div>
      </div>
    </dialog>
  );
}
