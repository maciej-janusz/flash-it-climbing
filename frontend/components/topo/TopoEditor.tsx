"use client";

import { topoApi } from "@/lib/api/topoApi";
import { DocumentEditor, type DocumentEditorConfig } from '@/components/document/editor/DocumentEditor';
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
    defaultItemFor: (type): TopoItem => {
      if (type === 'text') return { item_type: 'desc', ref_id: '', description: '' };
      if (type === 'media') return { item_type: 'media', ref_id: '', content: { media_type: 'image', url: '', thumbnail_url: null, width: 0, height: 0, alt_text: '' } };
      return { item_type: 'scheme', ref_id: '', image_url: '', thumbnail_url: null, width: 0, height: 0, lines: [] };
    },
    deleteDialog: {
      titleKey: 'topo_delete_title',
      messageKey: 'topo_delete_confirm',
      successKey: 'topo_deleted',
      failKey: 'topo_delete_failed',
    },
    uploadMediaImage: (documentId, sectionIndex, file) =>
      topoApi.uploadMediaImage(documentId, sectionIndex, file),
    updateMediaVideo: (documentId, sectionIndex, videoUrl) =>
      topoApi.updateMediaVideo(documentId, sectionIndex, videoUrl),
    SchemeComponent: TopoSchemeCellAdapter,
    schemeExtraProps: { cragId },
  };

  return (
    <DocumentEditor
      documentId={topoId}
      initialName={initialData.name}
      initialItems={initialData.items}
      config={config}
    />
  );
}
