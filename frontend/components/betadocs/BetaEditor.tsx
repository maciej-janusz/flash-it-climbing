"use client";

import { betaApi } from "@/lib/api/betaApi";
import { useTranslations } from "next-intl";
import { DocumentEditor, type DocumentEditorConfig, type DistributiveOmit } from '@/components/document/editor/DocumentEditor';
import { BetaSchemeCell } from './BetaSchemeCell';
import type { BetaDocument, BetaItem, RouteScheme } from '@/types/betadocs';

export function BetaEditor({ initialData }: { initialData: BetaDocument }) {
  const betaId = initialData.id;
  const t = useTranslations('BetaDocs');

  const config: DocumentEditorConfig<BetaItem> = {
    namespace: 'BetaDocs',
    viewHref: `/beta/${betaId}`,
    unauthorizedRedirect: `/beta/${betaId}`,
    deletedRedirect: '/profile',
    authorId: initialData.author_id,
    api: {
      updateName: betaApi.updateBetaName,
      addSection: betaApi.addBetaSection,
      deleteSection: betaApi.deleteBetaSection,
      reorderSection: betaApi.reorderBetaSection,
      updateText: betaApi.updateBetaText,
      deleteDocument: betaApi.deleteBeta,
    },
    defaultItemFor: (type): DistributiveOmit<BetaItem, 'id'> => {
      if (type === 'text') return { item_type: 'desc', description: '' };
      if (type === 'media') return { item_type: 'media', content: { media_type: 'image', url: '', thumbnail_url: null, width: 0, height: 0, alt_text: '' } };
      return { item_type: 'scheme', image_url: '', height: 0, width: 0, holds: [], canvas_url: null };
    },
    extraFieldSavers: [
      {
        key: 'holds',
        matches: (partial) => 'holds' in partial && (partial as Partial<RouteScheme>).holds !== undefined,
        save: (documentId, itemId, partial, signal) =>
          betaApi.updateBetaHolds(documentId, itemId, (partial as Partial<RouteScheme>).holds!, signal),
      },
    ],
    deleteDialog: {
      titleKey: 'beta_delete_title',
      messageKey: 'beta_delete_confirm',
      successKey: 'beta_deleted',
      failKey: 'beta_delete_failed',
    },
    uploadMediaImage: (documentId, itemId, file, altText) =>
      betaApi.uploadBetaMediaImage(documentId, itemId, file, altText),
    updateMediaVideo: (documentId, itemId, videoUrl) =>
      betaApi.updateBetaMediaVideo(documentId, itemId, videoUrl),
    mediaAltText: t('image_upload_name'),
    SchemeComponent: BetaSchemeCell,
  };

  return (
    <DocumentEditor
      documentId={betaId}
      initialName={initialData.name}
      initialItems={initialData.items}
      initialVersion={initialData.version}
      config={config}
    />
  );
}
