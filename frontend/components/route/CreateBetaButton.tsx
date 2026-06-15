"use client";

import { Plus, Loader2 } from "lucide-react";
import { useAuth } from "@/components/providers/AuthContext";
import { useCreateBeta } from "@/hooks/useCreateBeta";
import type { Route } from "@/types/api";
import { useTranslations } from "next-intl";

export function CreateBetaButton({ route, betasNames }: { route: Route; betasNames: string[] }) {
  const { user, openAuthModal } = useAuth();
  const { handleCreateBeta, creating } = useCreateBeta({ route, betasNames });
  const t = useTranslations('Route');

  if (user) {
    return (
      <button 
        onClick={handleCreateBeta} 
        disabled={creating} 
        className="px-8 py-4 bg-gradient-to-r from-flash-primary to-flash-accent hover:from-flash-primary-hover hover:to-flash-primary text-black font-extrabold rounded-2xl transition-all duration-300 shadow-[0_0_40px_-10px_rgba(242,92,5,0.6)] hover:shadow-[0_0_60px_-10px_rgba(242,92,5,0.8)] active:scale-95 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {creating ? <Loader2 className="w-5 h-5 animate-spin" /> : <Plus className="w-5 h-5" />} 
        {t('add_betadocs')}
      </button>
    );
  }

  return (
    <button 
      onClick={() => openAuthModal("login")} 
      className="px-8 py-4 bg-white/5 border border-white/10 hover:bg-white/10 text-white font-bold rounded-2xl transition-all duration-300 shadow-lg active:scale-95 flex items-center justify-center gap-2"
    >
      {t('login_to_add')}
    </button>
  );
}
