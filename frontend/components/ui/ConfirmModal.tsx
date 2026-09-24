"use client";

import { createPortal } from "react-dom";
import { Button } from "./Button";

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  isOpen,
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 flex items-center justify-center p-4 sm:p-6" style={{ zIndex: "var(--z-modal)" }}>
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm animate-fade-in"
        onClick={onCancel}
      />

      <div className="relative w-full max-w-sm glass rounded-[2rem] border border-white/10 shadow-2xl animate-slide-up p-8">
        <h2 className="text-xl font-black text-white tracking-tight mb-3">{title}</h2>
        <p className="text-sm text-flash-text-muted leading-relaxed mb-8">{message}</p>

        <div className="flex gap-3">
          <Button variant="outline" size="md" onClick={onCancel} className="flex-1">
            {cancelLabel}
          </Button>
          <Button variant="danger" size="md" onClick={onConfirm} className="flex-1">
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>,
    document.body
  );
}
