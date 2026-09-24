"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { AuthModalForm } from "./AuthModalForm";
import { GoogleLoginButton } from "./GoogleLoginButton";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: "login" | "register";
}

export function AuthModal({ isOpen, onClose, initialMode = "login" }: AuthModalProps) {
  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [isRegisteredSuccess, setIsRegisteredSuccess] = useState(false);
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const t = useTranslations('Auth');

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setIsRegisteredSuccess(false);
      setIsForgotPassword(false);
    }
  }, [isOpen, initialMode]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 flex items-center justify-center p-4 sm:p-6 overflow-y-auto" style={{ zIndex: "var(--z-modal)" }}>
      <div 
        className="fixed inset-0 bg-black/60 backdrop-blur-sm animate-fade-in"
        onClick={onClose}
      />
      
      <div className="relative w-full max-w-md glass rounded-[2.5rem] border border-white/10 shadow-2xl animate-slide-up my-8 sm:my-auto">
        <button 
          onClick={onClose}
          className="absolute top-6 right-6 p-2 text-flash-text-muted hover:text-white transition-colors"
        >
          <X className="w-6 h-6" />
        </button>

        <div className="p-8 sm:p-10">
          {!isRegisteredSuccess && (
            <header className="mb-8 text-center">
              <h2 className="text-3xl font-black text-white tracking-tighter">
                {isForgotPassword ? t('forgot_password_title') : mode === "login" ? t('login_title') : t('register_title')}
              </h2>
            </header>
          )}

          <AuthModalForm
            mode={mode}
            onClose={onClose}
            isOpen={isOpen}
            onSwitchMode={setMode}
            onRegisteredSuccessChange={setIsRegisteredSuccess}
            onForgotPasswordChange={setIsForgotPassword}
          />

          {!isRegisteredSuccess && !isForgotPassword && (
            <>
              <div className="relative my-8">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-white/5"></div>
                </div>
                <div className="relative flex justify-center text-[10px] font-black uppercase tracking-[0.3em]">
                  <span className="bg-flash-bg px-4 text-flash-text-disabled">{t('or_continue_with')}</span>
                </div>
              </div>

              <GoogleLoginButton onClose={onClose} />

              <div className="mt-8 pt-8 border-t border-white/5 text-center">
                <p className="text-flash-text-muted text-sm">
                  {mode === "login" ? t('no_account') : t('has_account')}
                  <button
                    type="button"
                    onClick={() => setMode(mode === "login" ? "register" : "login")}
                    className="ml-2 text-flash-primary font-black uppercase tracking-widest text-[10px] hover:underline"
                  >
                    {mode === "login" ? t('register_btn') : t('login_btn')}
                  </button>
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
