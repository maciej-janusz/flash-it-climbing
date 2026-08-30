"use client";

import { betaApi } from "@/lib/api/betaApi";
import { DocumentViewer, type DocumentViewerConfig } from '@/components/document/viewer/DocumentViewer';
import { DocumentViewerCellRenderer } from '@/components/document/viewer/DocumentCellRenderer';
import { PrintDocumentLayout } from '@/components/document/export/PrintDocumentLayout';
import { PrintScheme } from '@/components/document/export/PrintScheme';
import { ReadOnlyScheme } from './viewer/ReadOnlyScheme';
import type { BetaItem, RouteScheme } from '@/types/betadocs';
import { useDocumentPdfExport } from '@/hooks/useDocumentPdfExport';

interface BetaViewerProps {
  name: string;
  items: BetaItem[];
  routeId: string;
  betaId: string;
  authorId: string;
  authorName: string;
  authorPicture?: string;
  initialLikesCount?: number;
  initialIsLikedByMe?: boolean;
  initialCommentsCount?: number;
  updatedAt?: string;
}

export function BetaViewer({
  name,
  items,
  routeId,
  betaId,
  authorId,
  authorName,
  authorPicture,
  initialLikesCount,
  initialIsLikedByMe,
  initialCommentsCount,
  updatedAt,
}: BetaViewerProps) {
  const config: DocumentViewerConfig = {
    domain: 'beta',
    namespace: 'BetaDocs',
    editHref: `/beta/${betaId}/edit`,
    backHref: `/route/${routeId}`,
    backLabelKey: 'back_to_route',
    editLabelKey: 'edit_beta',
    contextHref: `/route/${routeId}`,
    contextLabelKey: 'view_route',
    api: {
      getOne: betaApi.getBeta,
      like: betaApi.likeBeta,
      unlike: betaApi.unlikeBeta,
    },
  };

  const { isExporting, exportToPdf, containerRef } = useDocumentPdfExport({
    documentName: name,
    namespace: 'BetaDocs',
  });

  return (
    <DocumentViewer
      documentId={betaId}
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
        <DocumentViewerCellRenderer
          key={index}
          item={item}
          config={{ renderScheme: (schemeItem) => <ReadOnlyScheme item={schemeItem as RouteScheme} /> }}
        />
      ))}

      {isExporting && (
        <div ref={containerRef} className="fixed left-[-9999px] top-0" aria-hidden>
          <PrintDocumentLayout
            items={items}
            name={name}
            authorName={authorName}
            updatedAt={updatedAt}
            namespace="BetaDocs"
            config={{ renderScheme: (schemeItem) => <PrintScheme item={schemeItem as RouteScheme} /> }}
          />
        </div>
      )}
    </DocumentViewer>
  );
}
