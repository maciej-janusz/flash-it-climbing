import React from 'react';
import { topoApi } from "@/lib/api/topoApi";
import { TopoItem } from '@/types/topo';
import { TextCell } from '@/components/betadocs/cells/TextCell';
import { MediaCell } from '@/components/betadocs/cells/MediaCell';
import { TopoSchemeCell } from '@/components/topo/cells/TopoSchemeCell';

interface TopoEditorCellRendererProps {
  section: { id: string; type: string; data: TopoItem };
  index: number;
  topoId: string;
  cragId: string;
  isFocused: boolean;
  updateSectionData: (id: string, partialData: any) => void;
  handleStatusChange: (id: string, status: {title: string, hint: string} | null) => void;
  withSaveState: <T>(fn: () => Promise<T>) => Promise<T>;
  allSections: { id: string; type: string; data: TopoItem }[];
}

export function TopoEditorCellRenderer({
  section,
  index,
  topoId,
  cragId,
  isFocused,
  updateSectionData,
  handleStatusChange,
  withSaveState,
  allSections
}: TopoEditorCellRendererProps) {
  
  switch (section.type) {
    case 'text':
      return (
        <div className="p-5 md:p-8 w-full flex flex-col min-h-[140px] cursor-text">
          <TextCell 
            initialContent={(section.data as any).description} 
            onChange={(description) => updateSectionData(section.id, { description })}
            isFocused={isFocused} 
            onStatusChange={(status) => handleStatusChange(section.id, status)} 
            allSections={allSections as any}
          />
        </div>
      );
    case 'media':
      return (
        <div className="w-full">
          <MediaCell 
            initialData={{ item_type: "media", content: (section.data as any).content } as any}
            onChange={(data) => updateSectionData(section.id, { content: data.content })}
            isFocused={isFocused} 
            onStatusChange={(status) => handleStatusChange(section.id, status)} 
            onMediaUpload={async (file) => {
              try {
                const { processImage, IMAGE_LIMITS } = await import("@/lib/utils/image");
                const { maxWidth, maxAspectRatio, quality, format, cropToSquare } = IMAGE_LIMITS.MEDIA;
                const processedFile = await processImage(file, maxWidth, maxAspectRatio, quality, format, cropToSquare);
                const response = await withSaveState(() => topoApi.uploadMediaImage(topoId, index, processedFile));
                return { url: response.url, width: response.width, height: response.height };
              } catch (err: unknown) {
                console.error("Failed to upload media image:", err);
                throw err;
              }
            }}
            onVideoUpdate={async (url) => {
              try {
                const response = await withSaveState(() => topoApi.updateMediaVideo(topoId, index, url));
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
          <TopoSchemeCell 
            topoId={topoId}
            sectionIndex={index}
            cragId={cragId}
            initialScheme={section.data as any}
            onChange={(newSchemeData) => updateSectionData(section.id, newSchemeData)}
          />
        </div>
      );
    default:
      return null;
  }
}
