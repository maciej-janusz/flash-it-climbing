"use client";

import { useState } from "react";
import { Image as ImageIcon } from "lucide-react";
import { BetaCard } from "./BetaCard";
import { betaApi } from "@/lib/api/betaApi";
import { DocumentList, type DocumentListConfig } from "@/components/document/DocumentList";
import type { BetaDocument } from "@/types/betadocs";
import type { Route } from "@/types/api";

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

  const config: DocumentListConfig = {
    namespace: 'Route',
    title: 'BetaDocs',
    badgeLabel: 'BETA',
    subtitleKey: 'betadocs_subtitle',
    emptyIcon: ImageIcon,
    emptyTitleKey: 'no_videos_title',
    emptyDescKey: 'no_videos_desc',
    createLabelKey: 'add_betadocs',
    creatingLabelKey: 'add_betadocs',
    createFirstLabelKey: 'be_pioneer',
    createErrorKey: 'create_error',
    parentId: route.id,
    createDocument: betaApi.createBeta,
    editHref: (id, returnTo) => `/beta/${id}/edit?returnTo=${encodeURIComponent(returnTo)}`,
    guestButton: { labelKey: 'login_btn' },
  };

  return (
    <DocumentList
      itemCount={betas.length}
      hasMore={hasMore}
      loading={loading}
      onLoadMore={loadMore}
      loadMoreLabelKey="load_more_betas"
      config={config}
    >
      {betas.map((beta) => (
        <BetaCard key={beta.id} beta={beta} />
      ))}
    </DocumentList>
  );
}
