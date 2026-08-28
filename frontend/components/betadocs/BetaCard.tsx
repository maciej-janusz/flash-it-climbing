"use client";

import { Video } from "lucide-react";
import { betaApi } from "@/lib/api/betaApi";
import { DocumentCard } from "@/components/document/DocumentCard";
import type { BetaDocument } from "@/types/betadocs";

export function BetaCard({ beta }: { beta: BetaDocument }) {
  return (
    <DocumentCard
      data={beta}
      config={{
        namespace: 'Route',
        badgeLabel: 'BETA',
        badgeClassName: 'bg-flash-primary text-black',
        fallbackIcon: Video,
        viewHref: (id, returnTo) => `/beta/${id}?returnTo=${encodeURIComponent(returnTo)}`,
        editHref: (id, returnTo) => `/beta/${id}/edit?returnTo=${encodeURIComponent(returnTo)}`,
        deleteDocument: betaApi.deleteBeta,
        deleteTitleKey: 'delete_beta_title',
        deleteConfirmKey: 'beta_delete_confirm',
        cancelLabelKey: 'cancel',
      }}
    />
  );
}
