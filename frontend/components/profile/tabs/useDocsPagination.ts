import { useState, useEffect, useCallback, useRef } from "react";
import type { BetaDocument } from "@/types/betadocs";
import type { TopoDocument } from "@/types/topo";
import { DocWithType, getTimestamp } from "./types";

const PAGE_SIZE = 20;

export function useDocsPagination(fetchFn: (page: number, size: number) => Promise<[BetaDocument[], TopoDocument[]]>, active: boolean) {
  const [docs, setDocs] = useState<DocWithType[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loaded, setLoaded] = useState(false);
  
  const fetchedRef = useRef(false);

  useEffect(() => {
    if (active && !fetchedRef.current) {
      fetchedRef.current = true;
      const fetchInitial = async () => {
        setLoading(true);
        try {
          const [betas, topos] = await fetchFn(1, PAGE_SIZE);
          const betasWithType: DocWithType[] = betas.map((b) => ({ ...b, docType: 'beta' as const }));
          const toposWithType: DocWithType[] = topos.map((t) => ({ ...t, docType: 'topo' as const }));
          const merged = [...betasWithType, ...toposWithType].sort((a, b) => getTimestamp(b) - getTimestamp(a));
          setDocs(merged);
          setLoaded(true);
          if (betas.length < PAGE_SIZE && topos.length < PAGE_SIZE) setHasMore(false);
        } catch (err) {
          console.error(err);
          fetchedRef.current = false; // allow retry on error
        } finally {
          setLoading(false);
        }
      };
      fetchInitial();
    }
  }, [active, fetchFn]);

  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const [betas, topos] = await fetchFn(nextPage, PAGE_SIZE);
      const betasWithType: DocWithType[] = betas.map((b) => ({ ...b, docType: 'beta' as const }));
      const toposWithType: DocWithType[] = topos.map((t) => ({ ...t, docType: 'topo' as const }));
      const newMerged = [...betasWithType, ...toposWithType].sort((a, b) => getTimestamp(b) - getTimestamp(a));

      if (newMerged.length === 0) {
        setHasMore(false);
      } else {
        setDocs((prev) => [...prev, ...newMerged]);
        setPage(nextPage);
        if (betas.length < PAGE_SIZE && topos.length < PAGE_SIZE) setHasMore(false);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingMore(false);
    }
  }, [fetchFn, loadingMore, hasMore, page]);

  return { docs, loaded, loading, hasMore, loadingMore, loadMore };
}
