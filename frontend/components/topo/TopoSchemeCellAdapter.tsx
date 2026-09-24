"use client";

import { TopoSchemeCell } from './cells/TopoSchemeCell';
import type { SchemeRenderCtx } from '@/components/document/editor/DocumentCellRenderer';
import type { TopoItem, TopoScheme } from '@/types/topo';

interface TopoSchemeCellAdapterProps extends SchemeRenderCtx<TopoItem> {
  // Supplied via DocumentEditorConfig.schemeExtraProps, so it's always present at
  // runtime even though the generic ComponentType contract can't say so statically.
  cragId?: string;
}

// TopoSchemeCell already saves its own lines (via topoApi.updateSchemeLines, with its
// own optimistic update) — nothing beyond wiring documentId/cragId/section into it.
export function TopoSchemeCellAdapter({
  documentId,
  section,
  index,
  updateSectionData,
  saveField,
  saveUpload,
  cragId,
}: TopoSchemeCellAdapterProps) {
  return (
    <TopoSchemeCell
      topoId={documentId}
      sectionIndex={index}
      cragId={cragId!}
      initialScheme={section.data as TopoScheme}
      onChange={(newSchemeData) => updateSectionData(section.id, newSchemeData as Partial<TopoItem>)}
      saveField={saveField}
      saveUpload={saveUpload}
    />
  );
}
