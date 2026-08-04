"use client";

import { useState, useEffect, startTransition, useActionState } from "react";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/components/providers/AuthContext";
import { useTranslations } from "next-intl";
import { LoginRequestSchema, RegisterRequestSchema } from "@/types/api";
import { useToast } from "@/hooks/useToast";
import { loginAction, registerAction } from "@/components/auth/actions";

interface AuthModalFormProps {
  mode: "login" | "register";
  onClose: () => void;
  isOpen: boolean;
}

export function AuthModalForm({ mode, onClose, isOpen }: AuthModalFormProps) {
  const { refreshUser } = useAuth();
  const t = useTranslations('Auth');
  const toast = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");

  useEffect(() => {
    if (!isOpen) {
      setEmail("");
      setPassword("");
      setFirstName("");
      setLastName("");
    }
  }, [isOpen]);

  const isPasswordValid = (pass: string) => {
    return pass.length >= 8 && /[A-Z]/.test(pass) && /[a-z]/.test(pass) && /\d/.test(pass);
  };
  const isNameValid = (name: string) => name.trim().length >= 2;
  const isEmailValid = (emailStr: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailStr);

  const [loginState, loginFormAction, isLoginPending] = useActionState(loginAction, null);
  const [registerState, registerFormAction, isRegisterPending] = useActionState(registerAction, null);

  const isPending = isLoginPending || isRegisterPending;

  useEffect(() => {
    if (loginState?.success) {
      refreshUser().then(() => {
        onClose();
        toast.success(t('login_success'));
      });
    } else if (loginState && !loginState.success) {
      toast.error(loginState.error || t('login_error'));
    }
  }, [loginState, refreshUser, onClose, t, toast]);

  useEffect(() => {
    if (registerState?.success) {
      toast.success(t('register_success'));
      startTransition(() => {
        loginFormAction({ username: email, password }); // Auto login after register
      });
    } else if (registerState && !registerState.success) {
      toast.error(registerState.error || t('register_error'));
    }
  }, [registerState, email, password, loginFormAction, t, toast]);

  const canSubmit = mode === "login" 
    ? isEmailValid(email) && password 
    : isEmailValid(email) && isPasswordValid(password) && isNameValid(firstName) && isNameValid(lastName);

  return (
    <form action={() => {
      if (mode === "login") {
        const parseRes = LoginRequestSchema.safeParse({ username: email, password });
        if (!parseRes.success) {
          toast.error(parseRes.error.errors[0].message || t('login_error'));
          return;
        }
        loginFormAction(parseRes.data);
      } else {
        const parseRes = RegisterRequestSchema.safeParse({ email, password, first_name: firstName, last_name: lastName });
        if (!parseRes.success) {
          toast.error(parseRes.error.errors[0].message || t('register_error'));
          return;
        }
        registerFormAction(parseRes.data);
      }
    }} className="space-y-4">
      {mode === "register" && (
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <Input
              required
              label={t('first_name_label')}
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder={t('first_name_placeholder')}
              error={firstName && !isNameValid(firstName) ? t('min_2_chars') : undefined}
            />
          </div>
          <div className="space-y-1">
            <Input
              required
              label={t('last_name_label')}
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder={t('last_name_placeholder')}
              error={lastName && !isNameValid(lastName) ? t('min_2_chars') : undefined}
            />
          </div>
        </div>
      )}
      
      <div className="space-y-1">
        <Input
          required
          type="email"
          label={t('email_label')}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={t('email_placeholder')}
          error={email && !isEmailValid(email) ? t('email_error') : undefined}
        />
      </div>
      
      <div className="space-y-1">
        <Input
          required
          type="password"
          label={t('password_label')}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={t('password_placeholder')}
          error={mode === "register" && password && !isPasswordValid(password) ? " " : undefined}
        />
        {mode === "register" && password && (
          <div className="flex flex-wrap gap-x-3 gap-y-1 ml-1 mt-1">
            <span className={`text-[10px] ${password.length >= 8 ? "text-green-400" : "text-flash-text-muted"}`}>
              • {t('min_8_chars')}
            </span>
            <span className={`text-[10px] ${/[A-Z]/.test(password) ? "text-green-400" : "text-flash-text-muted"}`}>
              • {t('uppercase_letter')}
            </span>
            <span className={`text-[10px] ${/[a-z]/.test(password) ? "text-green-400" : "text-flash-text-muted"}`}>
              • {t('lowercase_letter')}
            </span>
            <span className={`text-[10px] ${/\d/.test(password) ? "text-green-400" : "text-flash-text-muted"}`}>
              • {t('digit')}
            </span>
          </div>
        )}
      </div>

      <Button 
        type="submit" 
        loading={isPending} 
        disabled={!canSubmit || isPending}
        className="w-full mt-4 py-4 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {mode === "login" ? t('login_btn') : t('register_btn')}
      </Button>
    </form>
  );
}
