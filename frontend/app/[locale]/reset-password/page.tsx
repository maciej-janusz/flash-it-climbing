"use client";
import { authApi } from "@/lib/api/authApi";
import { translateAuthError } from "@/lib/api/authErrorCodes";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";

export default function ResetPasswordPage() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const t = useTranslations("Auth");
  const router = useRouter();

  const [password, setPassword] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [status, setStatus] = useState<"form" | "success" | "error">("form");
  const [errorCode, setErrorCode] = useState<string | null>(null);

  const isPasswordValid = (pass: string) =>
    pass.length >= 8 && /[A-Z]/.test(pass) && /[a-z]/.test(pass) && /\d/.test(pass);

  const handleSubmit = async () => {
    if (!token || !isPasswordValid(password)) return;
    setIsPending(true);
    try {
      await authApi.resetPassword(token, password);
      setStatus("success");
    } catch (err: unknown) {
      setErrorCode(err instanceof Error ? err.message : null);
      setStatus("error");
    } finally {
      setIsPending(false);
    }
  };

  if (!token) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
        <h1 className="text-3xl font-bold mb-4">{t("reset_password_title")}</h1>
        <div className="text-red-500">
          <p>{t("reset_password_invalid")}</p>
          <button
            onClick={() => router.push("/")}
            className="w-full bg-flash-primary text-white py-3 rounded-xl font-bold hover:bg-flash-primary/90 transition-colors mt-4"
          >
            {t("go_home")}
          </button>
        </div>
      </div>
    );
  }

  if (status === "success") {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
        <h1 className="text-3xl font-bold mb-4">{t("reset_password_title")}</h1>
        <div className="text-green-500 space-y-4">
          <p>{t("reset_password_success")}</p>
          <button
            onClick={() => router.push("/")}
            className="w-full bg-flash-primary text-white py-3 rounded-xl font-bold hover:bg-flash-primary/90 transition-colors"
          >
            {t("go_home")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] px-4">
      <div className="w-full max-w-sm">
        <h1 className="text-3xl font-bold mb-6 text-center">{t("reset_password_title")}</h1>
        <form action={() => handleSubmit()} className="space-y-4">
          <div className="space-y-1">
            <Input
              required
              type="password"
              label={t("new_password_label")}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (status === "error") setStatus("form");
              }}
              placeholder={t("password_placeholder")}
            />
            {password && (
              <div className="flex flex-wrap gap-x-3 gap-y-1 ml-1 mt-1">
                <span className={`text-[10px] ${password.length >= 8 ? "text-green-400" : "text-flash-text-muted"}`}>
                  • {t("min_8_chars")}
                </span>
                <span className={`text-[10px] ${/[A-Z]/.test(password) ? "text-green-400" : "text-flash-text-muted"}`}>
                  • {t("uppercase_letter")}
                </span>
                <span className={`text-[10px] ${/[a-z]/.test(password) ? "text-green-400" : "text-flash-text-muted"}`}>
                  • {t("lowercase_letter")}
                </span>
                <span className={`text-[10px] ${/\d/.test(password) ? "text-green-400" : "text-flash-text-muted"}`}>
                  • {t("digit")}
                </span>
              </div>
            )}
          </div>

          {status === "error" && (
            <p className="text-red-500 text-sm">{translateAuthError(errorCode ?? undefined, t, "reset_password_error")}</p>
          )}

          <Button
            type="submit"
            loading={isPending}
            disabled={!isPasswordValid(password) || isPending}
            className="w-full py-4 disabled:opacity-50 disabled:cursor-not-allowed font-black uppercase tracking-wider"
          >
            {t("reset_password_submit")}
          </Button>
        </form>
      </div>
    </div>
  );
}
