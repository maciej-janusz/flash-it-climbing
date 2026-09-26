"use client";

import { betaApi } from "@/lib/api/betaApi";
import { SchemeCell } from './cells/SchemeCell';
import { useDebouncedCallback } from '@/hooks/useDebouncedCallback';
import type { SchemeRenderCtx } from '@/components/document/editor/DocumentCellRenderer';
import type { BetaItem, RouteScheme } from '@/types/betadocs';

// The one part of a beta section that isn't a generic document field: a saved-drawing
// canvas layer, uploaded as a blob and patched back into local state on success. Every
// other field (name, text, holds, section CRUD) goes through DocumentEditor's generic
// save pipeline; this one needs its own debounce + response handling, which is why it
// lives in a real component (so it can call its own hook) instead of a plain callback.
export function BetaSchemeCell({
  documentId,
  section,
  isFocused,
  onExitEdit,
  updateSectionData,
  handleStatusChange,
  saveField,
  saveUpload,
}: SchemeRenderCtx<BetaItem>) {
  const debouncedCanvasSave = useDebouncedCallback((blob: Blob | null) => {
    saveField(`canvas:${section.id}`, async (signal) => {
      const response = await betaApi.uploadBetaCanvas(documentId, section.id, blob, signal);
      if (response && response.canvas_url !== undefined) {
        updateSectionData(section.id, { canvas_url: response.canvas_url } as Partial<BetaItem>);
      }
      return response;
    }).catch(console.error);
  }, 1000);

  return (
    <SchemeCell
      initialData={section.data as RouteScheme}
      onChange={(data) => updateSectionData(section.id, data as Partial<BetaItem>)}
      isFocused={isFocused}
      onExitEdit={onExitEdit}
      onStatusChange={(status) => handleStatusChange(section.id, status)}
      onCanvasSaveRequest={(blob) => debouncedCanvasSave(blob)}
      onImageUpload={async (file) => {
        const { processImage, IMAGE_LIMITS } = await import("@/lib/utils/image");
        const { maxWidth, maxAspectRatio, quality, format, cropToSquare } = IMAGE_LIMITS.SCHEME;
        const processed = await processImage(file, maxWidth, maxAspectRatio, quality, format, cropToSquare);
        const result = await saveUpload(() => betaApi.uploadBetaImage(documentId, section.id, processed));
        return { url: result.image_url, width: result.width, height: result.height };
      }}
    />
  );
}
