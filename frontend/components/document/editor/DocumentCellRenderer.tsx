"use client";

import React from 'react';
import { TextCell } from '../cells/TextCell';
import { MediaCell } from '../cells/MediaCell';
import type { DescItemLike, MediaItemLike, SectionType } from '../types';

export interface DocumentSection<Item> {
  id: string;
  type: SectionType;
  data: Item;
}

/** Everything a domain's scheme editor component needs — same shape a cell gets, plus the id/index. */
export interface SchemeRenderCtx<Item> {
  documentId: string;
  section: DocumentSection<Item>;
  index: number;
  isFocused: boolean;
  onExitEdit: () => void;
  updateSectionData: (id: string, partialData: Partial<Item>) => void;
  handleStatusChange: (id: string, status: { title: string; hint: string } | null) => void;
  saveField: <T>(key: string, run: (signal: AbortSignal) => Promise<T>) => Promise<T>;
  saveUpload: <T>(run: () => Promise<T>) => Promise<T>;
  allSections: DocumentSection<Item>[];
}

export interface DocumentCellRendererConfig<Item> {
  uploadMediaImage: (documentId: string, sectionIndex: number, file: File, altText?: string) => Promise<{ url: string; width: number; height: number }>;
  updateMediaVideo: (documentId: string, sectionIndex: number, videoUrl: string) => Promise<{ video_url: string }>;
  mediaAltText?: string;
  /** The one part that isn't generic — beta pins holds, topo draws numbered lines. */
  SchemeComponent: React.ComponentType<SchemeRenderCtx<Item> & Record<string, unknown>>;
  /** Extra props a domain's SchemeComponent needs beyond SchemeRenderCtx, e.g. topo's cragId. */
  schemeExtraProps?: Record<string, unknown>;
}

interface DocumentCellRendererProps<Item> extends SchemeRenderCtx<Item> {
  config: DocumentCellRendererConfig<Item>;
}

export function DocumentCellRenderer<Item extends { item_type: string }>({
  documentId,
  section,
  index,
  isFocused,
  onExitEdit,
  updateSectionData,
  handleStatusChange,
  saveField,
  saveUpload,
  allSections,
  config,
}: DocumentCellRendererProps<Item>) {
  switch (section.type) {
    case 'text':
      return (
        <div className="p-5 md:p-8 w-full flex flex-col min-h-[140px] cursor-text">
          <TextCell
            initialContent={(section.data as unknown as DescItemLike).description}
            onChange={(description) => updateSectionData(section.id, { description } as unknown as Partial<Item>)}
            isFocused={isFocused}
            onStatusChange={(status) => handleStatusChange(section.id, status)}
            allSections={allSections}
          />
        </div>
      );
    case 'media':
      return (
        <div className="w-full">
          <MediaCell
            initialData={section.data as unknown as MediaItemLike}
            onChange={(data) => updateSectionData(section.id, data as unknown as Partial<Item>)}
            isFocused={isFocused}
            onStatusChange={(status) => handleStatusChange(section.id, status)}
            onMediaUpload={async (file) => {
              try {
                const { processImage, IMAGE_LIMITS } = await import("@/lib/utils/image");
                const { maxWidth, maxAspectRatio, quality, format, cropToSquare } = IMAGE_LIMITS.MEDIA;
                const processedFile = await processImage(file, maxWidth, maxAspectRatio, quality, format, cropToSquare);
                const response = await saveUpload(() => config.uploadMediaImage(documentId, index, processedFile, config.mediaAltText));
                return { url: response.url, width: response.width, height: response.height };
              } catch (err: unknown) {
                console.error("Failed to upload media image:", err);
                throw err;
              }
            }}
            onVideoUpdate={async (url) => {
              try {
                const response = await saveUpload(() => config.updateMediaVideo(documentId, index, url));
                return { video_url: response.video_url };
              } catch (err) {
                console.error("Failed to update media video:", err);
                throw err;
              }
            }}
          />
        </div>
      );
    case 'scheme': {
      const SchemeComponent = config.SchemeComponent;
      return (
        <div className="w-full">
          <SchemeComponent
            documentId={documentId}
            section={section}
            index={index}
            isFocused={isFocused}
            onExitEdit={onExitEdit}
            updateSectionData={updateSectionData}
            handleStatusChange={handleStatusChange}
            saveField={saveField}
            saveUpload={saveUpload}
            allSections={allSections}
            {...config.schemeExtraProps}
          />
        </div>
      );
    }
    default:
      return null;
  }
}
