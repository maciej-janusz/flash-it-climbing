"use client";

import { Map } from "lucide-react";
import { topoApi } from "@/lib/api/topoApi";
import { DocumentCard } from "@/components/document/DocumentCard";
import type { TopoDocument } from "@/types/topo";

export function TopoCard({ topo }: { topo: TopoDocument }) {
  return (
    <DocumentCard
      data={topo}
      config={{
        namespace: 'Topo',
        badgeLabel: 'TOPO',
        badgeClassName: 'bg-blue-500 text-white',
        fallbackIcon: Map,
        viewHref: (id, returnTo) => `/topo/${id}?returnTo=${encodeURIComponent(returnTo)}`,
        editHref: (id, returnTo) => `/topo/${id}/edit?returnTo=${encodeURIComponent(returnTo)}`,
        deleteDocument: topoApi.deleteTopo,
        deleteTitleKey: 'delete_topo_title',
        deleteConfirmKey: 'delete_confirm',
        cancelLabelKey: 'confirm_cancel',
      }}
    />
  );
}
