"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { User, LoginRequest, RegisterRequest } from "@/types/api";
import { onUnauthorized } from "@/lib/api/api";
import { authService } from "@/lib/auth";
import { useToast } from "@/hooks/useToast";
import { useTranslations } from "next-intl";

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (credentials: LoginRequest) => Promise<void>;
  googleLogin: (redirect_page: string) => Promise<void>;
  register: (data: RegisterRequest) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  isAuthModalOpen: boolean;
  authModalMode: "login" | "register";
  openAuthModal: (mode?: "login" | "register") => void;
  closeAuthModal: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const t = useTranslations("Auth");
  const [loading, setLoading] = useState(true);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<"login" | "register">("login");
  const toast = useToast();

  const openAuthModal = useCallback((mode: "login" | "register" = "login") => {
    setAuthModalMode(mode);
    setIsAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => setIsAuthModalOpen(false), []);

  const refreshUser = async () => {
    try {
      const currentUser = await authService.getCurrentUser();
      setUser(currentUser);
    } catch (err) {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshUser();
    const unsubscribe = onUnauthorized(() => {
      refreshUser();
      openAuthModal("login");
    });
    return () => {
      unsubscribe();
    };
  }, [openAuthModal]);

  const login = async (credentials: LoginRequest) => {
    setLoading(true);
    try {
      await authService.login(credentials);
      await refreshUser();
      toast.success(t("login_success"));
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("login_error"));
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const googleLogin = async (redirect_page: string) => {
    setLoading(true);
    try {
      await authService.googleLogin(redirect_page);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("login_error"));
      setLoading(false);
      throw err;
    }
  };

  const register = async (data: RegisterRequest) => {
    setLoading(true);
    try {
      await authService.register(data);
      toast.success(t("register_success"));
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("register_error"));
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    authService.logout();
    setUser(null);
    toast.info(t("logout_success"));
  };

  return (
    <AuthContext.Provider value={{ 
      user, 
      loading, 
      login, 
      googleLogin,
      register, 
      logout, 
      refreshUser,
      isAuthModalOpen,
      authModalMode,
      openAuthModal,
      closeAuthModal
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
