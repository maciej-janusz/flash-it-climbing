"use client";

import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { VerificationRequiredView } from "@/components/auth/VerificationRequiredView";
import { useAuth } from "@/components/providers/AuthContext";
import { useRouter } from "@/i18n/routing";

export default function VerifyRequiredPage() {
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next");
  const { user, loading, refreshUser } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (nextUrl) {
      localStorage.setItem("post_verify_redirect", nextUrl);
    }
  }, [nextUrl]);

  useEffect(() => {
    if (!loading && user?.is_verified) {
      const redirect = localStorage.getItem("post_verify_redirect") || "/profile";
      localStorage.removeItem("post_verify_redirect");
      router.push(redirect);
    }
  }, [user, loading, router]);

  // User may verify from a link opened in another tab/device — poll so this
  // screen picks up the activation without requiring a manual refresh.
  useEffect(() => {
    if (loading || user?.is_verified) return;

    const interval = setInterval(() => {
      refreshUser();
    }, 30000);

    return () => clearInterval(interval);
  }, [loading, user?.is_verified, refreshUser]);

  if (loading || (user && user.is_verified)) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <div className="w-10 h-10 border-4 border-flash-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4">
      <div className="max-w-md w-full">
        <VerificationRequiredView />
      </div>
    </div>
  );
}
