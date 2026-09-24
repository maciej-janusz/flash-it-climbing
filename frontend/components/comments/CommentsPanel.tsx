"use client";

import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { CommentSection } from "./CommentSection";

interface CommentsPanelProps {
  isOpen: boolean;
  onClose: () => void;
  domain: "beta" | "topo";
  targetId: string;
  onCountChange?: (count: number) => void;
}

export function CommentsPanel({ isOpen, onClose, domain, targetId, onCountChange }: CommentsPanelProps) {
  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-x-0 bottom-0 z-[var(--z-overlay)] bg-flash-bg overflow-y-auto animate-fade-in" style={{ top: "var(--header-height)" }}>
      <button
        onClick={onClose}
        className="fixed top-6 right-6 z-10 p-2 bg-white/5 hover:bg-white/10 rounded-full text-flash-text-muted hover:text-white transition-colors"
      >
        <X className="w-6 h-6" />
      </button>
      <div className="max-w-4xl mx-auto pt-8 pb-12 px-4 md:px-0">
        <CommentSection domain={domain} targetId={targetId} onCountChange={onCountChange} />
      </div>
    </div>,
    document.body
  );
}
