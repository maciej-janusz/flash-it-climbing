"use client";

import React, { useEffect } from "react";
import { useAuth } from "@/components/providers/AuthContext";
import { VerificationRequiredView } from "./VerificationRequiredView";
import { useRouter, usePathname } from "@/i18n/routing";
import { useTranslations } from "next-intl";

interface ProtectedRouteProps {
  children: React.ReactNode;
}

export function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { user, loading, openAuthModal } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const t = useTranslations("Auth");

  useEffect(() => {
    if (!loading && !user) {
      openAuthModal("login");
    }
  }, [user, loading, openAuthModal]);

  useEffect(() => {
    if (!loading && user && !user.is_verified) {
      router.push(`/verify-required?next=${encodeURIComponent(pathname)}`);
    }
  }, [user, loading, pathname, router]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <div className="w-10 h-10 border-4 border-flash-primary border-t-transparent rounded-full animate-spin" />
        <p className="text-flash-text-muted font-bold animate-pulse">{t("verifying_auth")}</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center space-y-6">
        <div className="p-6 rounded-full bg-flash-primary/10 text-flash-primary">
          <svg className="w-12 h-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
        </div>
        <div>
          <h2 className="text-2xl font-black text-white mb-2">{t("page_requires_login")}</h2>
          <p className="text-flash-text-muted">{t("login_required_desc")}</p>
        </div>
        <button
          onClick={() => openAuthModal("login")}
          className="btn-primary rounded-2xl px-8 py-3 shadow-lg shadow-flash-primary/20"
        >
          {t("login_now")}
        </button>
      </div>
    );
  }

  if (!user.is_verified) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <div className="w-10 h-10 border-4 border-flash-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return <>{children}</>;
}
