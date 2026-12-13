'use client';

import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  icon?: React.ReactNode;
  maxWidthClass?: string;
  children: React.ReactNode;
}

/**
 * Calm daylight native <dialog> Modal with Esc dismissal and click-outside fallback.
 */
export function Modal({
  open,
  onClose,
  title,
  icon,
  maxWidthClass = 'max-w-lg',
  children,
}: ModalProps) {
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
      className={`p-0 bg-transparent text-slate-800 w-[calc(100%-1.25rem)] ${maxWidthClass} rounded-2xl overflow-visible m-auto`}
    >
      <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden shadow-2xl">
        <div className="px-4 py-3.5 border-b border-stone-200/80 bg-[#FAF9F6] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {icon}
            <h1 id={titleId} className="text-sm font-extrabold text-slate-900 truncate">
              {title}
            </h1>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ"
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-stone-200/70 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="max-h-[84dvh] overflow-y-auto">{children}</div>
      </div>
    </dialog>
  );
}
