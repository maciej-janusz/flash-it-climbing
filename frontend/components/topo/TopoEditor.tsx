"use client";

import { topoApi } from "@/lib/api/topoApi";
import { DocumentEditor, type DocumentEditorConfig, type DistributiveOmit } from '@/components/document/editor/DocumentEditor';
import { TopoSchemeCellAdapter } from './TopoSchemeCellAdapter';
import type { TopoDocument, TopoItem } from '@/types/topo';

export function TopoEditor({ initialData }: { initialData: TopoDocument }) {
  const topoId = initialData.id;
  const cragId = initialData.crag_id;

  const config: DocumentEditorConfig<TopoItem> = {
    namespace: 'Topo',
    viewHref: `/topo/${topoId}`,
    unauthorizedRedirect: `/crag/${cragId}`,
    deletedRedirect: `/crag/${cragId}`,
    authorId: initialData.author_id,
    api: {
      updateName: topoApi.updateTopoName,
      addSection: topoApi.addTopoSection,
      deleteSection: topoApi.deleteTopoSection,
      reorderSection: topoApi.reorderTopoSection,
      updateText: topoApi.updateTopoText,
      deleteDocument: topoApi.deleteTopo,
    },
    defaultItemFor: (type): DistributiveOmit<TopoItem, 'id'> => {
      if (type === 'text') return { item_type: 'desc', description: '' };
      if (type === 'media') return { item_type: 'media', content: { media_type: 'image', url: '', thumbnail_url: null, width: 0, height: 0, alt_text: '' } };
      return { item_type: 'scheme', image_url: '', thumbnail_url: null, width: 0, height: 0, lines: [] };
    },
    deleteDialog: {
      titleKey: 'topo_delete_title',
      messageKey: 'topo_delete_confirm',
      successKey: 'topo_deleted',
      failKey: 'topo_delete_failed',
    },
    uploadMediaImage: (documentId, itemId, file) =>
      topoApi.uploadMediaImage(documentId, itemId, file),
    updateMediaVideo: (documentId, itemId, videoUrl) =>
      topoApi.updateMediaVideo(documentId, itemId, videoUrl),
    SchemeComponent: TopoSchemeCellAdapter,
    schemeExtraProps: { cragId },
  };

  return (
    <DocumentEditor
      documentId={topoId}
      initialName={initialData.name}
      initialItems={initialData.items}
      initialVersion={initialData.version}
      config={config}
    />
  );
}
