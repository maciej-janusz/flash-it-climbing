"use client";

import { Plus, Loader2 } from "lucide-react";
import { useAuth } from "@/components/providers/AuthContext";
import { useCreateBeta } from "@/hooks/useCreateBeta";
import type { Route } from "@/types/api";
import { useTranslations } from "next-intl";
import { useRouter, usePathname } from "@/i18n/routing";
import { useSearchParams } from "next/navigation";

export function CreateBetaButton({ route }: { route: Route }) {
  const { user, openAuthModal } = useAuth();
  const { handleCreateBeta, creating } = useCreateBeta({ route });
  const t = useTranslations('Route');
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentUrl = `${pathname}${searchParams.toString() ? `?${searchParams.toString()}` : ''}`;

  const handleClick = () => {
    if (!user) {
      openAuthModal("login");
      return;
    }
    if (!user.is_verified) {
      router.push(`/verify-required?next=${encodeURIComponent(pathname)}`);
      return;
    }
    handleCreateBeta(currentUrl);
  };

  return (
    <button 
      onClick={handleClick} 
      disabled={creating} 
      className="px-8 py-4 bg-gradient-to-r from-flash-primary to-flash-accent hover:from-flash-primary-hover hover:to-flash-primary text-black font-extrabold rounded-2xl transition-all duration-300 shadow-[0_0_40px_-10px_rgba(242,92,5,0.6)] hover:shadow-[0_0_60px_-10px_rgba(242,92,5,0.8)] active:scale-95 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
    >
      {creating ? <Loader2 className="w-5 h-5 animate-spin" /> : <Plus className="w-5 h-5" />} 
      {t('add_betadocs')}
    </button>
  );

}
