"use client";
import { authApi } from "@/lib/api/authApi";

import { useEffect, useState, useRef } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useAuth } from "@/components/providers/AuthContext";


export default function VerifyEmailPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, refreshUser } = useAuth();
  const token = searchParams.get("token");
  const t = useTranslations("Auth");
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");

  const verifyAttempted = useRef(false);

  useEffect(() => {
    if (!token) {
      setStatus("error");
      return;
    }

    if (verifyAttempted.current) return;
    verifyAttempted.current = true;

    const verify = async () => {
      try {
        await authApi.verifyEmail(token);
        setStatus("success");
        await refreshUser();
        setTimeout(() => {
          const redirectUrl = localStorage.getItem("post_verify_redirect");
          if (redirectUrl) {
            localStorage.removeItem("post_verify_redirect");
            router.push(redirectUrl as any);
          } else if (user && user.is_profile_completed) {
            router.push("/profile");
          } else {
            router.push("/profile-setup");
          }
        }, 2000);
      } catch (err: unknown) {
        // If the error is 400 Bad Request, it might mean the token was already used or expired.
        // If the user's account is already verified (e.g. from the first StrictMode request),
        // we can check if they are already verified and set success.
        if (user?.is_verified) {
          setStatus("success");
          setTimeout(() => {
            const redirectUrl = localStorage.getItem("post_verify_redirect");
            if (redirectUrl) {
              localStorage.removeItem("post_verify_redirect");
              router.push(redirectUrl as any);
            } else if (user.is_profile_completed) {
              router.push("/profile");
            } else {
              router.push("/profile-setup");
            }
          }, 2000);
          return;
        }
        setStatus("error");
      }
    };

    verify();
  }, [token, router, user, refreshUser]);

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
      <h1 className="text-3xl font-bold mb-4">{t("verify_email_title")}</h1>
      {status === "loading" && <p className="text-flash-text-muted">{t("verifying")}</p>}
      {status === "success" && (
        <div className="text-green-500">
          <p>{t("verify_success")}</p>
          <p className="text-sm mt-2">{t("redirecting_to_profile")}</p>
        </div>
      )}
      {status === "error" && (
        <div className="text-red-500">
          <p>{t("verify_error")}</p>
              <button 
                onClick={() => router.push("/")}
                className="w-full bg-flash-primary text-white py-3 rounded-xl font-bold hover:bg-flash-primary/90 transition-colors mt-4"
              >
                {t("go_home")}
              </button>
        </div>
      )}
    </div>
  );
}
