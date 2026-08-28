"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { BetaCard } from "@/components/betadocs/BetaCard";
import { TopoCard } from "@/components/topo/TopoCard";
import { betaApi } from "@/lib/api/betaApi";
import { topoApi } from "@/lib/api/topoApi";
import type { AnyDoc } from "./tabs/types";

const PAGE_SIZE = 20;

interface PublicDocsSectionProps {
  userId: string;
  docType: "beta" | "topo";
  initialDocs: AnyDoc[];
  loadMoreLabel: string;
  loadingLabel: string;
}

export function PublicDocsSection({ userId, docType, initialDocs, loadMoreLabel, loadingLabel }: PublicDocsSectionProps) {
  const [docs, setDocs] = useState(initialDocs);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(initialDocs.length >= PAGE_SIZE);
  const [loading, setLoading] = useState(false);

  const loadMore = async () => {
    if (loading || !hasMore) return;
    setLoading(true);
    try {
      const nextPage = page + 1;
      const next = docType === "beta"
        ? await betaApi.getUserBetas(userId, nextPage, PAGE_SIZE)
        : await topoApi.getUserTopos(userId, nextPage, PAGE_SIZE);

      setDocs((prev) => [...prev, ...next]);
      setPage(nextPage);
      if (next.length < PAGE_SIZE) setHasMore(false);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
        {docs.map((doc) => (
          // Narrow on the document itself rather than the docType prop: the prop only
          // says which endpoint to page from, and cannot vouch for what is in the list.
          "crag_id" in doc ? (
            <TopoCard key={doc.id} topo={doc} />
          ) : (
            <BetaCard key={doc.id} beta={doc} />
          )
        ))}
      </div>
      {hasMore && (
        <div className="flex justify-center pt-6">
          <button
            onClick={loadMore}
            disabled={loading}
            className="px-8 py-3 bg-white/10 hover:bg-white/20 text-white font-bold rounded-2xl transition-all disabled:opacity-50 flex items-center gap-2"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-flash-primary" />
                <span>{loadingLabel}</span>
              </>
            ) : (
              <span>{loadMoreLabel}</span>
            )}
          </button>
        </div>
      )}
    </>
  );
}
