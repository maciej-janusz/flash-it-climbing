"use client";

import { useState } from "react";
import { Map as MapIcon } from "lucide-react";
import { TopoDocument } from "@/types/topo";
import { TopoCard } from "./TopoCard";
import { topoApi } from "@/lib/api/topoApi";
import { DocumentList, type DocumentListConfig } from "@/components/document/DocumentList";

const PAGE_SIZE = 12;

type TopoListProps = {
  topos: TopoDocument[];
  cragId: string;
  hasMore: boolean;
};

export function TopoList({ topos: initialTopos, cragId, hasMore: initialHasMore }: TopoListProps) {
  const [topos, setTopos] = useState(initialTopos);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loading, setLoading] = useState(false);

  const loadMore = async () => {
    setLoading(true);
    try {
      const nextPage = page + 1;
      const more = await topoApi.getCragTopos(cragId, nextPage, PAGE_SIZE);
      setTopos((prev) => [...prev, ...more]);
      setPage(nextPage);
      setHasMore(more.length === PAGE_SIZE);
    } finally {
      setLoading(false);
    }
  };

  const config: DocumentListConfig = {
    namespace: 'Crag',
    title: 'Topo Guides',
    badgeLabel: 'TOPO',
    subtitleKey: 'topos_subtitle',
    emptyIcon: MapIcon,
    emptyTitleKey: 'no_topos_yet',
    emptyDescKey: 'no_topos_desc',
    createLabelKey: 'create_topo',
    creatingLabelKey: 'creating',
    createFirstLabelKey: 'create_first',
    createErrorKey: 'create_error',
    parentId: cragId,
    createDocument: topoApi.createTopo,
    editHref: (id, returnTo) => `/topo/${id}/edit?returnTo=${encodeURIComponent(returnTo)}`,
  };

  return (
    <DocumentList
      itemCount={topos.length}
      hasMore={hasMore}
      loading={loading}
      onLoadMore={loadMore}
      loadMoreLabelKey="load_more_topos"
      config={config}
    >
      {topos.map((topo) => (
        <TopoCard key={topo.id} topo={topo} />
      ))}
    </DocumentList>
  );
}
