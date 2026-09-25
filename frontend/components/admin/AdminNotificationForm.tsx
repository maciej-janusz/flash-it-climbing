"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, Mail } from "lucide-react";
import { adminApi } from "@/lib/api/adminApi";
import { useToast } from "@/hooks/useToast";
import { translateErrorCode } from "@/lib/api/errorCodes";
import { ConfirmModal } from "@/components/ui/ConfirmModal";

export function AdminNotificationForm() {
  const t = useTranslations("Admin");
  const tErrors = useTranslations("Errors");
  const toast = useToast();

  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const canSubmit = subject.trim().length > 0 && body.trim().length > 0;

  const handleSend = async () => {
    setShowConfirm(false);
    setSubmitting(true);
    try {
      const result = await adminApi.sendNotificationEmail(subject.trim(), body.trim());
      toast.success(t("notifications_success", { count: result.recipients }));
      setSubject("");
      setBody("");
    } catch (err: unknown) {
      const code = err instanceof Error ? err.message : undefined;
      toast.error(translateErrorCode(code, tErrors, t("notifications_error")));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="rounded-2xl border border-white/10 bg-white/5 p-6 max-w-2xl">
      <p className="text-sm text-flash-text-muted mb-6">{t("notifications_intro")}</p>

      <label htmlFor="notification-subject" className="block text-sm font-bold text-white mb-2">
        {t("notifications_subject_label")}
      </label>
      <input
        id="notification-subject"
        type="text"
        value={subject}
        onChange={(e) => setSubject(e.target.value)}
        disabled={submitting}
        placeholder={t("notifications_subject_placeholder")}
        maxLength={200}
        className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder:text-flash-text-disabled outline-none transition-all focus:ring-2 focus:ring-flash-primary/40 focus:border-flash-primary/40 disabled:opacity-50 mb-5"
      />

      <label htmlFor="notification-body" className="block text-sm font-bold text-white mb-2">
        {t("notifications_body_label")}
      </label>
      <textarea
        id="notification-body"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        disabled={submitting}
        spellCheck={false}
        rows={12}
        placeholder={t("notifications_body_placeholder")}
        className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 font-mono text-xs leading-relaxed text-white placeholder:text-flash-text-disabled outline-none transition-all focus:ring-2 focus:ring-flash-primary/40 focus:border-flash-primary/40 disabled:opacity-50"
      />

      <button
        onClick={() => setShowConfirm(true)}
        disabled={!canSubmit || submitting}
        className="btn-primary w-full mt-5 px-6 py-3 rounded-xl flex items-center justify-center gap-2"
      >
        {submitting ? (
          <Loader2 className="w-5 h-5 animate-spin" />
        ) : (
          <>
            <Mail className="w-4 h-4" />
            {t("notifications_submit")}
          </>
        )}
      </button>

      <ConfirmModal
        isOpen={showConfirm}
        title={t("notifications_confirm_title")}
        message={t("notifications_confirm_message")}
        confirmLabel={t("notifications_confirm_send")}
        cancelLabel={t("cancel")}
        onConfirm={handleSend}
        onCancel={() => setShowConfirm(false)}
      />
    </section>
  );
}
