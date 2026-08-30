"use client";
import { authApi } from "@/lib/api/authApi";

import { useState } from "react";
import { useToast } from "@/hooks/useToast";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/components/providers/AuthContext";
import { useTranslations } from "next-intl";

export function VerificationRequiredView() {
  const { user, refreshUser } = useAuth();
  const [resending, setResending] = useState(false);
  const toast = useToast();
  const t = useTranslations("Auth");
  const tProfileSetup = useTranslations("ProfileSetup");

  const handleResend = async () => {
    if (!user?.email) return;
    setResending(true);
    try {
      const { is_verified, is_active } = await authApi.resendVerificationEmail();
      if (is_verified) {
        // Account was already verified (e.g. confirmed in another tab) -- refresh
        // the session so the redirect effect on the verify-required page fires.
        await refreshUser();
        return;
      }
      if (!is_active) {
        toast.error(t("email_resend_inactive"));
        return;
      }
      toast.success(t("email_resent"));
    } catch {
      toast.error(t("email_resend_error"));
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center py-20 text-center space-y-6">
      <div className="p-6 rounded-full bg-flash-primary/10 text-flash-primary">
        <svg className="w-12 h-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
        </svg>
      </div>
      <div>
        <h2 className="text-2xl font-black text-white mb-2">{tProfileSetup("verify_email_title")}</h2>
        <p className="text-flash-text-muted max-w-sm">{t("verify_email_notice", { email: user?.email || '' })}</p>
      </div>
      <button
        onClick={handleResend}
        disabled={resending}
        className="btn-secondary px-8 py-3 rounded-2xl flex items-center justify-center gap-2"
      >
        {resending ? <Loader2 className="w-5 h-5 animate-spin" /> : t("resend_email_btn")}
      </button>
    </div>
  );
}
