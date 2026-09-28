"use client";

import { topoApi } from "@/lib/api/topoApi";
import { DocumentViewer, type DocumentViewerConfig } from '@/components/document/viewer/DocumentViewer';
import { DocumentViewerCellRenderer } from '@/components/document/viewer/DocumentCellRenderer';
import { PrintDocumentLayout } from '@/components/document/export/PrintDocumentLayout';
import { PrintTopoScheme } from '@/components/document/export/PrintTopoScheme';
import { ReadOnlyTopoScheme } from './viewer/ReadOnlyTopoScheme';
import type { TopoItem, TopoScheme } from '@/types/topo';
import { useDocumentPdfExport } from '@/hooks/useDocumentPdfExport';
import { useZoomPan } from '@/hooks/useZoomPan';

// The zoom control renders as its own bar below the image inside
// ReadOnlyTopoScheme, not in the shared card header. useZoomPan is cheap to call
// even for non-scheme items (desc/media) — its listeners only attach once its
// viewportRef is actually mounted.
function TopoDocumentCell({ item, items, cragId }: { item: TopoItem; items: TopoItem[]; cragId: string }) {
  const zoomPan = useZoomPan({ singlePointerPan: true, resetKey: (item as TopoScheme).image_url });
  return (
    <DocumentViewerCellRenderer
      item={item}
      allItems={items}
      config={{
        renderScheme: (schemeItem) => (
          <ReadOnlyTopoScheme item={schemeItem as TopoScheme} cragId={cragId} zoomPan={zoomPan} />
        ),
      }}
    />
  );
}

interface TopoViewerProps {
  name: string;
  items: TopoItem[];
  cragId: string;
  topoId: string;
  authorId: string;
  authorName: string;
  authorPicture?: string;
  initialLikesCount?: number;
  initialIsLikedByMe?: boolean;
  initialCommentsCount?: number;
  updatedAt?: string;
}

export function TopoViewer({
  name,
  items,
  cragId,
  topoId,
  authorId,
  authorName,
  authorPicture,
  initialLikesCount,
  initialIsLikedByMe,
  initialCommentsCount,
  updatedAt,
}: TopoViewerProps) {
  const config: DocumentViewerConfig = {
    domain: 'topo',
    namespace: 'Topo',
    editHref: `/topo/${topoId}/edit`,
    backHref: `/crag/${cragId}`,
    backLabelKey: 'back_to_crag',
    editLabelKey: 'edit_topo',
    contextHref: `/crag/${cragId}`,
    contextLabelKey: 'view_crag',
    api: {
      getOne: topoApi.getTopo,
      like: topoApi.likeTopo,
      unlike: topoApi.unlikeTopo,
    },
  };

  const { isExporting, exportToPdf, containerRef, markSchemeReady } = useDocumentPdfExport({
    documentName: name,
    namespace: 'Topo',
    expectedSchemeReadyCount: items.filter((i) => i.item_type === 'scheme').length,
  });

  return (
    <DocumentViewer
      documentId={topoId}
      name={name}
      authorId={authorId}
      authorName={authorName}
      authorPicture={authorPicture}
      initialLikesCount={initialLikesCount}
      initialIsLikedByMe={initialIsLikedByMe}
      initialCommentsCount={initialCommentsCount}
      updatedAt={updatedAt}
      hasItems={items.length > 0}
      config={config}
      onExportPdf={exportToPdf}
      isExportingPdf={isExporting}
    >
      {items.map((item, index) => (
        <TopoDocumentCell key={index} item={item} items={items} cragId={cragId} />
      ))}

      {isExporting && (
        <div ref={containerRef} className="fixed left-[-9999px] top-0" aria-hidden>
          <PrintDocumentLayout
            items={items}
            name={name}
            authorName={authorName}
            updatedAt={updatedAt}
            namespace="Topo"
            config={{
              renderScheme: (schemeItem) => (
                <PrintTopoScheme item={schemeItem as TopoScheme} cragId={cragId} onDataLoaded={markSchemeReady} />
              ),
            }}
          />
        </div>
      )}
    </DocumentViewer>
  );
}
