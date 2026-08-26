import { betaApi } from "@/lib/api/betaApi";
import React from 'react';
import { BetaItem, RouteDesc, RouteMedia, RouteScheme } from '@/types/betadocs';
import { TextCell } from './cells/TextCell';
import { SchemeCell } from './cells/SchemeCell';
import { MediaCell } from './cells/MediaCell';
import { processImage } from "@/lib/utils/image";
import { useTranslations } from 'next-intl';

interface BetaEditorCellRendererProps {
  section: { id: string; type: string; data: BetaItem };
  index: number;
  betaId: string;
  isFocused: boolean;
  updateSectionData: (id: string, partialData: Partial<BetaItem>) => void;
  handleStatusChange: (id: string, status: {title: string, hint: string} | null) => void;
  debouncedCanvasSave: (id: string, blob: Blob | null) => void;
  sectionsRef: React.MutableRefObject<{ id: string; type: string; data: BetaItem }[]>;
  withSaveState: <T>(fn: () => Promise<T>) => Promise<T>;
  allSections: { id: string; type: string; data: BetaItem }[];
}

export function BetaEditorCellRenderer({
  section,
  index,
  betaId,
  isFocused,
  updateSectionData,
  handleStatusChange,
  debouncedCanvasSave,
  sectionsRef,
  withSaveState,
  allSections
}: BetaEditorCellRendererProps) {
  const t = useTranslations("BetaDocs");

  switch (section.type) {
    case 'text':
      return (
        <div className="p-5 md:p-8 w-full flex flex-col min-h-[140px] cursor-text">
          <TextCell 
            initialContent={(section.data as RouteDesc).description} 
            onChange={(description) => updateSectionData(section.id, { description })}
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
            initialData={section.data as RouteMedia}
            onChange={(data) => updateSectionData(section.id, data)}
            isFocused={isFocused} 
            onStatusChange={(status) => handleStatusChange(section.id, status)} 
            onMediaUpload={async (file) => {
              try {
                const { IMAGE_LIMITS } = await import("@/lib/utils/image");
                const { maxWidth, maxAspectRatio, quality, format, cropToSquare } = IMAGE_LIMITS.MEDIA;
                const processedFile = await processImage(file, maxWidth, maxAspectRatio, quality, format, cropToSquare);
                const response = await betaApi.uploadBetaMediaImage(betaId, index, processedFile, t("image_upload_name"));
                return { url: response.url, width: response.width, height: response.height };
              } catch (err: unknown) {
                console.error("Failed to upload media image:", err);
                throw err;
              }
            }}
            onVideoUpdate={async (url) => {
              try {
                const response = await betaApi.updateBetaMediaVideo(betaId, index, url);
                return { video_url: response.video_url };
              } catch (err) {
                console.error("Failed to update media video:", err);
                throw err;
              }
            }}
          />
        </div>
      );
    case 'scheme':
      return (
        <div className="w-full">
          <SchemeCell 
            initialData={section.data as RouteScheme}
            onChange={(data) => updateSectionData(section.id, data)}
            isFocused={isFocused} 
            onStatusChange={(status) => handleStatusChange(section.id, status)} 
            onCanvasSaveRequest={(blob) => debouncedCanvasSave(section.id, blob)}
            onImageUpload={async (file) => {
              const { IMAGE_LIMITS } = await import("@/lib/utils/image");
              const { maxWidth, maxAspectRatio, quality, format, cropToSquare } = IMAGE_LIMITS.SCHEME;
              const processed = await processImage(file, maxWidth, maxAspectRatio, quality, format, cropToSquare);
              const sectionIndex = sectionsRef.current.findIndex(s => s.id === section.id);
              if (sectionIndex === -1) throw new Error("Section not found");
              const result = await withSaveState(() => betaApi.uploadBetaImage(betaId, sectionIndex, processed));
              return { url: result.image_url, width: result.width, height: result.height };
            }}
          />
        </div>
      );
    default:
      return null;
  }
}
