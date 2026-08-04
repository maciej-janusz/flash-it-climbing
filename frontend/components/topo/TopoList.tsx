"use client";

import { TopoDocument } from "@/types/topo";
import { TopoCard } from "./TopoCard";
import { Plus, Map as MapIcon, Image as ImageIcon, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter, usePathname } from "@/i18n/routing";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/components/providers/AuthContext";
import { topoApi } from "@/lib/api/topoApi";
import { useState } from "react";
import { showToast } from "@/components/ui/Toast";

type TopoListProps = {
  topos: TopoDocument[];
  cragId: string;
};

export function TopoList({ topos, cragId }: TopoListProps) {
  const t = useTranslations("Crag");
  const router = useRouter();
  const { user, openAuthModal } = useAuth();
  const [isCreating, setIsCreating] = useState(false);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentUrl = `${pathname}${searchParams.toString() ? `?${searchParams.toString()}` : ''}`;

  const handleCreateTopo = async () => {
    if (!user) {
      openAuthModal("login");
      return;
    }
    
    if (!user.is_verified) {
      router.push(`/verify-required?next=${encodeURIComponent(pathname)}`);
      return;
    }
    
    setIsCreating(true);
    const result = await topoApi.createTopo(cragId);
    if (result.success && result.id) {
      router.push(`/topo/${result.id}/edit?returnTo=${encodeURIComponent(currentUrl)}`);
    } else {
      showToast(t("create_error"), "error");
      setIsCreating(false);
    }
  };

  return (
    <div className="pt-8 space-y-8 animate-slide-up" style={{ animationDelay: "200ms" }}>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h2 className="text-3xl md:text-4xl font-black text-white flex items-center gap-3">
            Topo Guides <span className="text-xs px-3 py-1 bg-flash-primary/20 text-flash-primary rounded-full uppercase tracking-widest">TOPO</span>
          </h2>
          <p className="text-flash-text-muted mt-2 text-lg">{t('topos_subtitle') || "Odkrywaj i udostępniaj interaktywne schematy skał."}</p>
        </div>
        <button
          onClick={handleCreateTopo}
          disabled={isCreating}
          className="px-8 py-4 bg-gradient-to-r from-flash-primary to-flash-accent hover:from-flash-primary-hover hover:to-flash-primary text-black font-extrabold rounded-2xl transition-all duration-300 shadow-[0_0_40px_-10px_rgba(242,92,5,0.6)] hover:shadow-[0_0_60px_-10px_rgba(242,92,5,0.8)] active:scale-95 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isCreating ? <Loader2 className="w-5 h-5 animate-spin" /> : <Plus className="w-5 h-5" />}
          {isCreating ? t("creating") : t("create_topo")}
        </button>
      </div>

      {topos.length === 0 ? (
        <div className="glass-card p-12 md:p-20 rounded-[3rem] text-center border-dashed border-2 border-white/10 flex flex-col items-center justify-center bg-black/20">
          <div className="w-24 h-24 rounded-full bg-white/5 flex items-center justify-center mb-6">
            <MapIcon className="w-10 h-10 text-flash-text-disabled" />
          </div>
          <h3 className="text-2xl font-black text-white mb-3">{t("no_topos_yet")}</h3>
          <p className="text-flash-text-muted text-lg max-w-lg mb-8 leading-relaxed">
            {t("no_topos_desc")}
          </p>
          <button
            onClick={handleCreateTopo}
            disabled={isCreating}
            className="text-flash-primary font-bold hover:underline underline-offset-4 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isCreating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            {t("create_first")}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {topos.map((topo) => (
            <TopoCard key={topo.id} topo={topo as any} />
          ))}
        </div>
      )}
    </div>
  );
}
