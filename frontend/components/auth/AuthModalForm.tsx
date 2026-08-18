"use client";

import { useState, useEffect, useRef, useActionState } from "react";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/components/providers/AuthContext";
import { useTranslations } from "next-intl";
import { LoginRequestSchema, RegisterRequestSchema } from "@/types/api";
import { useToast } from "@/hooks/useToast";
import { loginAction, registerAction } from "@/components/auth/actions";
import { authService } from "@/lib/auth";
import { authApi } from "@/lib/api/authApi";
import { useRouter, Link } from "@/i18n/routing";
import { Mail } from "lucide-react";

interface AuthModalFormProps {
  mode: "login" | "register";
  onClose: () => void;
  isOpen: boolean;
  onSwitchMode?: (mode: "login" | "register") => void;
  onRegisteredSuccessChange?: (isSuccess: boolean) => void;
  onForgotPasswordChange?: (isForgotPassword: boolean) => void;
}

export function AuthModalForm({
  mode,
  onClose,
  isOpen,
  onSwitchMode,
  onRegisteredSuccessChange,
  onForgotPasswordChange,
}: AuthModalFormProps) {
  const { refreshUser } = useAuth();
  const t = useTranslations("Auth");
  const toast = useToast();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [isRegisteredSuccess, setIsRegisteredSuccess] = useState(false);

  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotSubmitted, setForgotSubmitted] = useState(false);
  const [isForgotPending, setIsForgotPending] = useState(false);

  const handledRegisterStateRef = useRef<any>(null);
  const handledLoginStateRef = useRef<any>(null);

  useEffect(() => {
    if (!isOpen) {
      setEmail("");
      setPassword("");
      setFullName("");
      setIsRegisteredSuccess(false);
      setShowForgotPassword(false);
      setForgotEmail("");
      setForgotSubmitted(false);
      handledRegisterStateRef.current = null;
      handledLoginStateRef.current = null;
      onRegisteredSuccessChange?.(false);
      onForgotPasswordChange?.(false);
    }
  }, [isOpen, onRegisteredSuccessChange, onForgotPasswordChange]);

  const openForgotPassword = () => {
    setForgotEmail(email);
    setForgotSubmitted(false);
    setShowForgotPassword(true);
    onForgotPasswordChange?.(true);
  };

  const closeForgotPassword = () => {
    setShowForgotPassword(false);
    onForgotPasswordChange?.(false);
  };

  const handleForgotPasswordSubmit = async () => {
    setIsForgotPending(true);
    try {
      await authApi.forgotPassword(forgotEmail);
      setForgotSubmitted(true);
    } catch {
      toast.error(t("forgot_password_error"));
    } finally {
      setIsForgotPending(false);
    }
  };

  const isPasswordValid = (pass: string) => {
    return pass.length >= 8 && /[A-Z]/.test(pass) && /[a-z]/.test(pass) && /\d/.test(pass);
  };
  const isNameValid = (name: string) => name.trim().length >= 2;
  const isEmailValid = (emailStr: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailStr);

  const [loginState, loginFormAction, isLoginPending] = useActionState(loginAction, null);
  const [registerState, registerFormAction, isRegisterPending] = useActionState(registerAction, null);

  const isPending = isLoginPending || isRegisterPending;

  useEffect(() => {
    if (!loginState || handledLoginStateRef.current === loginState) return;
    handledLoginStateRef.current = loginState;

    if (loginState.success) {
      refreshUser().then(async () => {
        onClose();
        toast.success(t("login_success"));
        const currentUser = await authService.getCurrentUser();
        if (currentUser && !currentUser.is_profile_completed) {
          router.push("/profile-setup");
        }
      });
    } else if (!loginState.success) {
      toast.error(loginState.error || t("login_error"));
    }
  }, [loginState, refreshUser, onClose, t, toast, router]);

  useEffect(() => {
    if (!registerState || handledRegisterStateRef.current === registerState) return;
    handledRegisterStateRef.current = registerState;

    if (registerState.success) {
      setPassword("");
      setIsRegisteredSuccess(true);
      onRegisteredSuccessChange?.(true);
    } else if (!registerState.success) {
      toast.error(registerState.error || t("register_error"));
    }
  }, [registerState, t, toast, onRegisteredSuccessChange]);

  const canSubmit =
    mode === "login"
      ? isEmailValid(email) && password
      : isEmailValid(email) &&
        isPasswordValid(password) &&
        isNameValid(fullName);

  if (showForgotPassword) {
    if (forgotSubmitted) {
      return (
        <div className="text-center space-y-6 py-4 animate-fade-in">
          <div className="w-16 h-16 bg-flash-primary/20 border border-flash-primary/40 rounded-full flex items-center justify-center mx-auto shadow-[0_0_30px_-5px_rgba(242,92,5,0.4)]">
            <Mail className="w-8 h-8 text-flash-primary" />
          </div>
          <div className="space-y-2">
            <h3 className="text-xl font-black text-white">{t("forgot_password_success_title")}</h3>
            <p className="text-sm text-flash-text-muted leading-relaxed">
              {t("forgot_password_success_desc")}
            </p>
          </div>
          <Button
            type="button"
            onClick={closeForgotPassword}
            className="w-full py-4 font-black uppercase tracking-wider"
          >
            {t("back_to_login")}
          </Button>
        </div>
      );
    }

    return (
      <form
        action={() => handleForgotPasswordSubmit()}
        className="space-y-4"
      >
        <p className="text-sm text-flash-text-muted leading-relaxed">
          {t("forgot_password_desc")}
        </p>
        <div className="space-y-1">
          <Input
            required
            type="email"
            label={t("email_label")}
            value={forgotEmail}
            onChange={(e) => setForgotEmail(e.target.value)}
            placeholder={t("email_placeholder")}
            error={forgotEmail && !isEmailValid(forgotEmail) ? t("email_error") : undefined}
          />
        </div>
        <Button
          type="submit"
          loading={isForgotPending}
          disabled={!isEmailValid(forgotEmail) || isForgotPending}
          className="w-full mt-4 py-4 disabled:opacity-50 disabled:cursor-not-allowed font-black uppercase tracking-wider"
        >
          {t("forgot_password_submit")}
        </Button>
        <button
          type="button"
          onClick={closeForgotPassword}
          className="w-full text-center text-flash-text-muted text-sm hover:text-white transition-colors"
        >
          {t("back_to_login")}
        </button>
      </form>
    );
  }

  if (isRegisteredSuccess) {
    return (
      <div className="text-center space-y-6 py-4 animate-fade-in">
        <div className="w-16 h-16 bg-flash-primary/20 border border-flash-primary/40 rounded-full flex items-center justify-center mx-auto shadow-[0_0_30px_-5px_rgba(242,92,5,0.4)]">
          <Mail className="w-8 h-8 text-flash-primary" />
        </div>
        <div className="space-y-2">
          <h3 className="text-xl font-black text-white">{t("register_success_title")}</h3>
          <p className="text-sm text-flash-text-muted leading-relaxed">
            {t("register_success_desc")}
          </p>
        </div>
        <Button
          type="button"
          onClick={() => {
            setIsRegisteredSuccess(false);
            onRegisteredSuccessChange?.(false);
            onSwitchMode?.("login");
          }}
          className="w-full py-4 font-black uppercase tracking-wider"
        >
          {t("go_to_login")}
        </Button>
      </div>
    );
  }

  return (
    <form
      action={() => {
        if (mode === "login") {
          const parseRes = LoginRequestSchema.safeParse({ username: email, password });
          if (!parseRes.success) {
            toast.error(parseRes.error.errors[0].message || t("login_error"));
            return;
          }
          loginFormAction(parseRes.data);
        } else {
          const parseRes = RegisterRequestSchema.safeParse({
            email,
            password,
            full_name: fullName,
          });
          if (!parseRes.success) {
            toast.error(parseRes.error.errors[0].message || t("register_error"));
            return;
          }
          registerFormAction(parseRes.data);
        }
      }}
      className="space-y-4"
    >
      {mode === "register" && (
        <div className="space-y-1">
          <Input
            required
            label={t("full_name_label")}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder={t("full_name_placeholder")}
            error={fullName && !isNameValid(fullName) ? t("min_2_chars") : undefined}
          />
        </div>
      )}

      <div className="space-y-1">
        <Input
          required
          type="email"
          label={t("email_label")}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={t("email_placeholder")}
          error={email && !isEmailValid(email) ? t("email_error") : undefined}
        />
      </div>

      <div className="space-y-1">
        <Input
          required
          type="password"
          label={t("password_label")}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={t("password_placeholder")}
          error={mode === "register" && password && !isPasswordValid(password) ? " " : undefined}
        />
        {mode === "register" && password && (
          <div className="flex flex-wrap gap-x-3 gap-y-1 ml-1 mt-1">
            <span
              className={`text-[10px] ${
                password.length >= 8 ? "text-green-400" : "text-flash-text-muted"
              }`}
            >
              • {t("min_8_chars")}
            </span>
            <span
              className={`text-[10px] ${
                /[A-Z]/.test(password) ? "text-green-400" : "text-flash-text-muted"
              }`}
            >
              • {t("uppercase_letter")}
            </span>
            <span
              className={`text-[10px] ${
                /[a-z]/.test(password) ? "text-green-400" : "text-flash-text-muted"
              }`}
            >
              • {t("lowercase_letter")}
            </span>
            <span
              className={`text-[10px] ${
                /\d/.test(password) ? "text-green-400" : "text-flash-text-muted"
              }`}
            >
              • {t("digit")}
            </span>
          </div>
        )}
        {mode === "login" && (
          <button
            type="button"
            onClick={openForgotPassword}
            className="text-flash-primary text-xs font-bold hover:underline mt-1"
          >
            {t("forgot_password_link")}
          </button>
        )}
      </div>

      {mode === "register" && (
        <p className="text-xs text-flash-text-muted leading-relaxed">
          {t.rich("register_legal_consent", {
            terms: (chunks) => (
              <Link href="/terms-of-service" target="_blank" className="text-flash-primary hover:underline">
                {chunks}
              </Link>
            ),
            privacy: (chunks) => (
              <Link href="/privacy-policy" target="_blank" className="text-flash-primary hover:underline">
                {chunks}
              </Link>
            ),
          })}
        </p>
      )}

      <Button
        type="submit"
        loading={isPending}
        disabled={!canSubmit || isPending}
        className="w-full mt-4 py-4 disabled:opacity-50 disabled:cursor-not-allowed font-black uppercase tracking-wider"
      >
        {mode === "login" ? t("login_btn") : t("register_btn")}
      </Button>
    </form>
  );
}

