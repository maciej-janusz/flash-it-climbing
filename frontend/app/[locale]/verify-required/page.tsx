"use client";

import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { VerificationRequiredView } from "@/components/auth/VerificationRequiredView";
import { useAuth } from "@/components/providers/AuthContext";
import { useRouter } from "@/i18n/routing";

export default function VerifyRequiredPage() {
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next");
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (nextUrl) {
      localStorage.setItem("post_verify_redirect", nextUrl);
    }
  }, [nextUrl]);

  useEffect(() => {
    // If the user happens to verify their email in another tab, and this page is refreshed,
    // or if they are already verified, redirect them back.
    if (!loading && user?.is_verified) {
      const redirect = localStorage.getItem("post_verify_redirect") || "/profile";
      localStorage.removeItem("post_verify_redirect");
      router.push(redirect as any);
    }
  }, [user, loading, router]);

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
