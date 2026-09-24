"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { Flag, X, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useAuth } from "@/components/providers/AuthContext";
import { useToast } from "@/hooks/useToast";
import { moderationApi } from "@/lib/api/moderationApi";
import type { ReportReason, ReportTargetType } from "@/types/moderation";

const REASONS: ReportReason[] = ["spam", "inappropriate", "harassment", "misinformation", "other"];

interface ReportButtonProps {
  targetType: ReportTargetType;
  targetId: string;
  className?: string;
  iconOnly?: boolean;
}

export function ReportButton({ targetType, targetId, className, iconOnly = true }: ReportButtonProps) {
  const t = useTranslations("Moderation");
  const { user } = useAuth();
  const toast = useToast();

  const [isOpen, setIsOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>("spam");
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  if (targetType === "user" && user?.id === targetId) {
    return null;
  }

  const handleOpen = () => {
    if (!user) {
      toast.error(t("login_required"));
      return;
    }
    setIsOpen(true);
  };

  const handleClose = () => {
    setIsOpen(false);
    setReason("spam");
    setDescription("");
    setIsSubmitted(false);
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      await moderationApi.createReport({
        target_type: targetType,
        target_id: targetId,
        reason,
        description: description.trim() || undefined,
      });
      setIsSubmitted(true);
    } catch {
      toast.error(t("error"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        title={t("report_button")}
        className={
          className ??
          (iconOnly
            ? "p-2 rounded-full text-flash-text-muted hover:text-red-400 hover:bg-white/5 transition-colors"
            : "flex items-center gap-2 px-3 py-1.5 rounded-full border text-sm font-medium bg-white/5 border-white/10 text-flash-text-muted hover:text-red-400 hover:border-red-400/40 transition-all")
        }
      >
        <Flag className="w-4 h-4" />
        {!iconOnly && <span>{t("report_button")}</span>}
      </button>

      {isOpen && createPortal(
        <div
          className="fixed inset-0 flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
          style={{ zIndex: "var(--z-modal)" }}
        >
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={handleClose} />

          <div className="relative w-full max-w-md glass rounded-3xl border border-white/10 shadow-2xl p-6 sm:p-8">
            <button
              onClick={handleClose}
              className="absolute top-5 right-5 p-1 text-flash-text-muted hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            {isSubmitted ? (
              <div className="text-center space-y-4 py-4">
                <div className="w-14 h-14 bg-flash-primary/20 border border-flash-primary/40 rounded-full flex items-center justify-center mx-auto">
                  <Flag className="w-6 h-6 text-flash-primary" />
                </div>
                <h3 className="text-lg font-black text-white">{t("success_title")}</h3>
                <p className="text-sm text-flash-text-muted">{t("success_desc")}</p>
                <button
                  onClick={handleClose}
                  className="w-full py-3 bg-flash-primary hover:bg-flash-primary/90 text-white rounded-xl font-bold transition-colors"
                >
                  {t("close")}
                </button>
              </div>
            ) : (
              <>
                <h3 className="text-lg font-black text-white mb-4">{t("modal_title")}</h3>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs text-flash-text-muted mb-2">{t("reason_label")}</label>
                    <div className="space-y-2">
                      {REASONS.map((r) => (
                        <label
                          key={r}
                          className={`flex items-center gap-2 px-3 py-2 rounded-xl border cursor-pointer transition-colors ${
                            reason === r
                              ? "bg-flash-primary/10 border-flash-primary text-white"
                              : "bg-black/20 border-white/10 text-flash-text-muted hover:text-white"
                          }`}
                        >
                          <input
                            type="radio"
                            name="report-reason"
                            value={r}
                            checked={reason === r}
                            onChange={() => setReason(r)}
                            className="accent-flash-primary"
                          />
                          <span className="text-sm">{t(`reason_${r}`)}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs text-flash-text-muted mb-1">{t("description_label")}</label>
                    <textarea
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder={t("description_placeholder")}
                      rows={3}
                      maxLength={1000}
                      className="w-full bg-black/20 border border-white/10 focus:border-flash-primary rounded-xl px-4 py-2 text-white outline-none transition-colors resize-none"
                    />
                  </div>

                  <button
                    onClick={handleSubmit}
                    disabled={isSubmitting}
                    className="w-full flex items-center justify-center gap-2 py-3 bg-flash-primary hover:bg-flash-primary/90 text-white rounded-xl font-bold transition-colors disabled:opacity-50"
                  >
                    {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                    {t("submit")}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
