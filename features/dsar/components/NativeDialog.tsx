"use client";

import React, { useEffect, useRef } from "react";

interface NativeDialogProps {
  open: boolean;
  onClose: () => void;
  labelledBy: string;
  sheetOnMobile?: boolean;
  className?: string;
  children: React.ReactNode;
}

/**
 * Accessible modal dialog built on the native HTML <dialog> element (Modern Web Guidance):
 * - Uses showModal() for top-layer rendering, inert page, focus trap, and Esc/back dismissal
 * - Uses closedby="any" declaratively with pointerdown/pointerup bounds fallback for Safari
 * - Omits redundant role="dialog" and aria-modal
 */
export function NativeDialog({
  open,
  onClose,
  labelledBy,
  sheetOnMobile = true,
  className = "",
  children,
}: NativeDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Fallback light-dismiss for browsers without HTMLDialogElement.prototype.closedBy (e.g. Safari)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if ("closedBy" in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };

    let pressedOutside = false;
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = "";
      onClose();
    };

    dialog.addEventListener("close", handleClose);
    return () => {
      dialog.removeEventListener("close", handleClose);
    };
  }, [onClose]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={labelledBy}
      {...({ closedby: "any" } as Record<string, string>)}
      className={`${sheetOnMobile ? "dsar-sheet" : ""} ${className}`.trim()}
    >
      {open ? children : null}
    </dialog>
  );
}
