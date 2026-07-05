"use client";

import { TopoDocument } from "@/types/topo";
import { Plus, Map as MapIcon, Image as ImageIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import { useAuth } from "@/components/providers/AuthContext";
import { topoApi } from "@/lib/topoApi";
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

  const handleCreateTopo = async () => {
    if (!user) {
      openAuthModal("login");
      return;
    }
    
    setIsCreating(true);
    const result = await topoApi.createTopo(cragId);
    if (result.success && result.id) {
      router.push(`/topo/${result.id}/edit`);
    } else {
      showToast(t("create_error"), "error");
      setIsCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold flex items-center gap-2">
          <MapIcon className="w-5 h-5 text-flash-primary" />
          {t("topos")}
        </h2>
        <button
          onClick={handleCreateTopo}
          disabled={isCreating}
          className="flex items-center gap-2 px-4 py-2 bg-flash-primary text-black rounded-lg hover:bg-white transition-colors font-bold disabled:opacity-50 text-sm"
        >
          <Plus className="w-4 h-4" />
          {isCreating ? t("creating") : t("create_topo")}
        </button>
      </div>

      {topos.length === 0 ? (
        <div className="bg-flash-background-secondary rounded-2xl p-8 border border-flash-border/50 text-center">
          <div className="w-16 h-16 bg-flash-border/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <MapIcon className="w-8 h-8 text-flash-text-muted" />
          </div>
          <h3 className="text-xl font-bold text-white mb-2">{t("no_topos_yet")}</h3>
          <p className="text-flash-text-muted max-w-md mx-auto mb-6">
            {t("no_topos_desc")}
          </p>
          <button
            onClick={handleCreateTopo}
            disabled={isCreating}
            className="px-6 py-2 bg-flash-border/30 hover:bg-flash-border/50 text-white rounded-lg transition-colors font-semibold"
          >
            {t("create_first")}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {topos.map((topo) => (
            <div
              key={topo.id}
              onClick={() => router.push(`/topo/${topo.id}`)}
              className="group bg-flash-background-secondary rounded-xl overflow-hidden border border-flash-border/50 hover:border-flash-primary/50 transition-all cursor-pointer relative"
            >
              <div className="aspect-[4/3] bg-black/40 relative">
                {topo.thumbnail_url ? (
                  <img
                    src={topo.thumbnail_url}
                    alt={topo.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-flash-text-muted">
                    <ImageIcon className="w-8 h-8 mb-2 opacity-50" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
              </div>
              <div className="absolute bottom-0 left-0 right-0 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-bold text-white mb-1 line-clamp-1 group-hover:text-flash-primary transition-colors">
                      {topo.name}
                    </h3>
                    <div className="flex items-center gap-2 text-sm text-flash-text-muted">
                      <span className="truncate">{topo.author_name}</span>
                      <span>•</span>
                      <span>{new Date(topo.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                  
                  {/* EDIT BUTTON */}
                  {(user?.id === topo.author_id || user?.is_superuser) && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        router.push(`/topo/${topo.id}/edit`);
                      }}
                      className="p-2 bg-flash-background rounded-full border border-flash-border hover:border-flash-primary hover:text-flash-primary transition-all opacity-0 group-hover:opacity-100"
                      title="Edytuj"
                    >
                      <svg xmlns="http://www.3000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-edit-2"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
