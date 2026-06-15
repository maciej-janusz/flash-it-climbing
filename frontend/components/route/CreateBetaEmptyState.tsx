"use client";

import { Plus, Loader2 } from "lucide-react";
import { useAuth } from "@/components/providers/AuthContext";
import { useCreateBeta } from "@/hooks/useCreateBeta";
import type { Route } from "@/types/api";
import { useTranslations } from "next-intl";

export function CreateBetaEmptyState({ route, betasNames }: { route: Route; betasNames: string[] }) {
  const { user, openAuthModal } = useAuth();
  const { handleCreateBeta, creating } = useCreateBeta({ route, betasNames });
  const t = useTranslations('Route');

  if (user) {
    return (
      <button 
        onClick={handleCreateBeta} 
        disabled={creating} 
        className="text-flash-primary font-bold hover:underline underline-offset-4 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} 
        {t('be_pioneer')}
      </button>
    );
  }

  return (
    <button 
      onClick={() => openAuthModal("login")} 
      className="text-flash-primary font-bold hover:underline underline-offset-4"
    >
      {t('login_btn')}
    </button>
  );
}
