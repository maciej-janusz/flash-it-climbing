"use client";

import { Loader2 } from "lucide-react";
import { BetaCard } from "@/components/route/BetaCard";
import { TopoCard } from "@/components/topo/TopoCard";
import type { DocWithType } from "./types";

interface DocsTabContentProps {
  docs: DocWithType[];
  loaded: boolean;
  loading: boolean;
  hasMore: boolean;
  loadingMore: boolean;
  loadMore: () => void;
  emptyIcon: any;
  emptyTitle: string;
  emptyDesc: string;
  t: any;
}

export function DocsTabContent({ 
  docs, loaded, loading, hasMore, loadingMore, loadMore, 
  emptyIcon: EmptyIcon, emptyTitle, emptyDesc, t 
}: DocsTabContentProps) {
  if (loading && !loaded) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-flash-primary" />
      </div>
    );
  }

  if (docs.length === 0) {
    return (
      <div className="glass-card rounded-3xl p-12 flex flex-col items-center justify-center text-center">
        <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mb-4">
          <EmptyIcon className="w-8 h-8 text-white/20" />
        </div>
        <h3 className="text-xl font-bold text-white mb-2">{emptyTitle}</h3>
        <p className="text-flash-text-muted max-w-md">{emptyDesc}</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {docs.map((doc) => (
          doc.docType === 'topo' ? 
          <TopoCard key={`topo-${doc.id}`} topo={doc as any} /> :
          <BetaCard key={`beta-${doc.id}`} beta={doc as any} />
        ))}
      </div>
      {hasMore && (
        <div className="flex justify-center pt-4">
          <button
            onClick={loadMore}
            disabled={loadingMore}
            className="px-8 py-3 bg-white/10 hover:bg-white/20 text-white font-bold rounded-2xl transition-all disabled:opacity-50 flex items-center gap-2"
          >
            {loadingMore ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-flash-primary" />
                <span>{t("loading_more") || "Wczytywanie..."}</span>
              </>
            ) : (
              <span>{t("load_more") || "Wczytaj więcej"}</span>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
