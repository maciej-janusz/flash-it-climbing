"use client";

import { useState } from "react";
import { Loader2, Send } from "lucide-react";
import { useTranslations } from "next-intl";
import { useAuth } from "@/components/providers/AuthContext";
import { useToast } from "@/hooks/useToast";
import { betaApi } from "@/lib/api/betaApi";
import { topoApi } from "@/lib/api/topoApi";
import type { CommentOut } from "@/types/comments";

const MAX_LENGTH = 2000;

interface CommentFormProps {
  domain: "beta" | "topo";
  targetId: string;
  parentCommentId?: string;
  onSubmitted: (comment: CommentOut) => void;
  onCancel?: () => void;
  autoFocus?: boolean;
}

export function CommentForm({ domain, targetId, parentCommentId, onSubmitted, onCancel, autoFocus }: CommentFormProps) {
  const { user, openAuthModal } = useAuth();
  const toast = useToast();
  const t = useTranslations("Comments");
  const [content, setContent] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const api = domain === "beta" ? betaApi : topoApi;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed || isSubmitting) return;

    setIsSubmitting(true);
    try {
      const comment = await api.createComment(targetId, trimmed, parentCommentId);
      setContent("");
      onSubmitted(comment);
      onCancel?.();
    } catch {
      toast.error(t("post_error"));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!user) {
    return (
      <button
        type="button"
        onClick={() => openAuthModal?.("login")}
        className="w-full text-left px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-flash-text-muted hover:text-white hover:border-white/30 transition-colors text-sm"
      >
        {t("login_required")}
      </button>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2">
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder={t("placeholder")}
        maxLength={MAX_LENGTH}
        rows={parentCommentId ? 2 : 3}
        autoFocus={autoFocus}
        className="w-full bg-black/20 border border-white/10 focus:border-flash-primary rounded-xl px-4 py-2 text-white outline-none transition-colors resize-none text-sm"
      />
      <div className="flex items-center justify-end gap-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-1.5 rounded-full text-sm font-medium text-flash-text-muted hover:text-white transition-colors"
          >
            {t("cancel")}
          </button>
        )}
        <button
          type="submit"
          disabled={isSubmitting || !content.trim()}
          className="flex items-center gap-2 px-4 py-1.5 bg-flash-primary hover:bg-flash-primary/90 text-white rounded-full font-bold text-sm transition-colors disabled:opacity-50"
        >
          {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          {t("submit")}
        </button>
      </div>
    </form>
  );
}
