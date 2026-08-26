"use client";

import { useState } from "react";
import { Image as ImageIcon, Loader2 } from "lucide-react";
import { BetaCard } from "./BetaCard";
import { CreateBetaButton } from "./CreateBetaButton";
import { CreateBetaEmptyState } from "./CreateBetaEmptyState";
import { betaApi } from "@/lib/api/betaApi";
import type { BetaDocument } from "@/types/betadocs";
import type { Route } from "@/types/api";
import { useTranslations } from "next-intl";

const PAGE_SIZE = 12;

interface Props {
  route: Route;
  initialBetas: BetaDocument[];
  hasMore: boolean;
}

export function BetaListSection({ route, initialBetas, hasMore: initialHasMore }: Props) {
  const [betas, setBetas] = useState(initialBetas);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loading, setLoading] = useState(false);
  const t = useTranslations("Route");

  const loadMore = async () => {
    setLoading(true);
    try {
      const nextPage = page + 1;
      const more = await betaApi.getRouteBetas(route.id, nextPage, PAGE_SIZE);
      setBetas((prev) => [...prev, ...more]);
      setPage(nextPage);
      setHasMore(more.length === PAGE_SIZE);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="pt-8 space-y-8 animate-slide-up" style={{ animationDelay: "200ms" }}>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h2 className="text-3xl md:text-4xl font-black text-white flex items-center gap-3">
            BetaDocs{" "}
            <span className="text-xs px-3 py-1 bg-flash-primary/20 text-flash-primary rounded-full uppercase tracking-widest">
              BETA
            </span>
          </h2>
          <p className="text-flash-text-muted mt-2 text-lg">{t("betadocs_subtitle")}</p>
        </div>
        <CreateBetaButton route={route} />
      </div>

      {betas.length > 0 ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {betas.map((beta) => (
              <BetaCard key={beta.id} beta={beta} />
            ))}
          </div>
          {hasMore && (
            <div className="flex justify-center pt-4">
              <button
                onClick={loadMore}
                disabled={loading}
                className="btn-secondary rounded-2xl px-8 py-3 flex items-center gap-2 disabled:opacity-60"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                {t("load_more_betas")}
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="glass-card p-12 md:p-20 rounded-[3rem] text-center border-dashed border-2 border-white/10 flex flex-col items-center justify-center bg-black/20">
          <div className="w-24 h-24 rounded-full bg-white/5 flex items-center justify-center mb-6">
            <ImageIcon aria-hidden className="w-10 h-10 text-flash-text-disabled" />
          </div>
          <h3 className="text-2xl font-black text-white mb-3">{t("no_videos_title")}</h3>
          <p className="text-flash-text-muted text-lg max-w-lg mb-8 leading-relaxed">
            {t("no_videos_desc")}
          </p>
          <CreateBetaEmptyState route={route} />
        </div>
      )}
    </div>
  );
}
