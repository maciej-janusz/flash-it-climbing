"use client";

import { useState, useEffect, useRef } from "react";
import { TopoPoint, TopoScheme } from "@/types/topo";
import { TopoRouteTable } from "./scheme/TopoRouteTable";
import { TopoVectorCanvas } from "./scheme/TopoVectorCanvas";
import { topoApi } from "@/lib/topoApi";
import { showToast } from "@/components/ui/Toast";
import { useTranslations } from "next-intl";
import { UploadCloud, Image as ImageIcon, Loader2, Layers, Plus } from "lucide-react";
import { useFileDrop } from "@/hooks/useFileDrop";
import { SchemeImageUpload } from "@/components/ui/SchemeImageUpload";

type TopoSchemeCellProps = {
  topoId: string;
  sectionIndex: number;
  cragId: string;
  initialScheme: TopoScheme;
  onChange?: (scheme: TopoScheme) => void;
};

export function TopoSchemeCell({ topoId, sectionIndex, cragId, initialScheme, onChange }: TopoSchemeCellProps) {
  const t = useTranslations("Topo");
  const [scheme, setScheme] = useState<TopoScheme>(initialScheme);
  const [isUploading, setIsUploading] = useState(false);
  const [activeRouteId, setActiveRouteId] = useState<string | null>(null);

  const isFirstRender = useRef(true);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    onChangeRef.current?.(scheme);
  }, [scheme]);

  const updateSchemeState = (updated: TopoScheme | ((prev: TopoScheme) => TopoScheme)) => {
    setScheme(updated);
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Relaxed check: some browsers/OS fail to set file.type correctly.
    if (!file.type.startsWith("image/") && !file.name.match(/\.(jpe?g|png|webp|heic|gif|svg)$/i)) {
      showToast(t("scheme_err_upload"), "error");
      return;
    }

    setIsUploading(true);
    try {
      const { processImage, IMAGE_LIMITS } = await import("@/lib/image");
      const { maxWidth, maxAspectRatio, quality, format, cropToSquare } = IMAGE_LIMITS.SCHEME;
      const processedFile = await processImage(file, maxWidth, maxAspectRatio, quality, format, cropToSquare);

      // The API endpoint returns { image_url, width, height }
      const response = await topoApi.uploadSchemeImage(topoId, sectionIndex, processedFile);
      updateSchemeState(prev => ({
        ...prev,
        image_url: response.image_url,
        width: response.width,
        height: response.height
      }));
    } catch (err) {
      showToast(t("scheme_err_upload"), "error");
    } finally {
      setIsUploading(false);
    }
  };

  const { isDragging, handleDragOver, handleDragLeave, handleDrop } = useFileDrop(async (file) => {
    if (!file.type.startsWith("image/") && !file.name.match(/\.(jpe?g|png|webp|heic|gif|svg)$/i)) {
      showToast(t("scheme_err_upload"), "error");
      return;
    }

    setIsUploading(true);
    try {
      const { processImage, IMAGE_LIMITS } = await import("@/lib/image");
      const { maxWidth, maxAspectRatio, quality, format, cropToSquare } = IMAGE_LIMITS.SCHEME;
      const processedFile = await processImage(file, maxWidth, maxAspectRatio, quality, format, cropToSquare);

      const response = await topoApi.uploadSchemeImage(topoId, sectionIndex, processedFile);
      updateSchemeState(prev => ({
        ...prev,
        image_url: response.image_url,
        width: response.width,
        height: response.height
      }));
    } catch (err) {
      showToast(t("scheme_err_upload"), "error");
    } finally {
      setIsUploading(false);
    }
  });

  const handleUpdateLine = async (lineId: string, newPoints: TopoPoint[]) => {
    const lineIndex = scheme.lines.findIndex(l => l.id === lineId);
    if (lineIndex === -1) return;

    const newLines = [...scheme.lines];
    newLines[lineIndex] = { ...newLines[lineIndex], points: newPoints };
    
    updateSchemeState(prev => ({ ...prev, lines: newLines }));

    try {
      await topoApi.updateSchemeLines(topoId, sectionIndex, newLines);
    } catch {
      showToast(t("scheme_err_save_line"), "error");
    }
  };

  return (
    <div className="w-full flex flex-col gap-4 relative group/scheme">
      {/* 1. Vector Workspace / Image Uploader */}
      <div className="w-full bg-transparent relative flex flex-col group">
        {!scheme.image_url ? (
          <SchemeImageUpload
            isUploading={isUploading}
            isDragging={isDragging}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onUploadImage={handleUploadImage}
            title={t("scheme_upload_title")}
            hint={t("scheme_upload_hint")}
            btnText={t("scheme_upload_btn")}
            processingText={t("scheme_processing")}
          />
        ) : (
          <div className="flex flex-col gap-3 w-full md:p-2">
            
            {/* Top Toolbar (Above Image) */}
            <div className="flex justify-between items-center gap-2 mb-1 min-h-[32px] w-full flex-wrap">
              {activeRouteId ? (
                <div className="w-full bg-flash-primary/10 border border-flash-primary/30 rounded-xl p-3 flex flex-col sm:flex-row justify-between items-center gap-4 animate-in fade-in zoom-in-95">
                  <div className="flex items-center gap-3 font-bold text-flash-text lg:text-white">
                    <span className="w-3 h-3 rounded-full bg-flash-primary animate-pulse shadow-[0_0_8px_rgba(242,92,5,0.8)] shrink-0" />
                    <span className="text-sm md:text-base leading-tight">
                      {t.rich("scheme_draw_hint", {
                        br: () => <br className="sm:hidden" />,
                        primary: (chunks) => <span className="text-flash-primary ml-1">{chunks}</span>
                      })}
                    </span>
                  </div>
                  <button 
                    onClick={() => setActiveRouteId(null)}
                    className="btn-primary px-5 py-2 rounded-lg shadow-[0_0_15px_rgba(242,92,5,0.3)] uppercase tracking-wider text-xs"
                  >
                    {t("scheme_finish_drawing")?.length > 0 && t("scheme_finish_drawing") !== "scheme_finish_drawing"
                      ? t("scheme_finish_drawing")
                      : "Zakończ"}
                  </button>
                </div>
              ) : (
                <div className="w-full flex justify-end">
                  <label className="px-3 py-1.5 text-xs font-bold text-flash-text-muted bg-flash-bg-secondary border border-flash-border hover:text-white hover:border-flash-primary rounded-lg transition-colors cursor-pointer">
                    {t("scheme_change_image")}
                    <input type="file" accept="image/*" className="hidden" onChange={handleUploadImage} />
                  </label>
                </div>
              )}
            </div>

            <div className="relative w-full flex justify-center">
              <div 
                className="relative w-full rounded-none md:rounded-xl overflow-hidden bg-flash-bg-secondary/20 md:border border-flash-border/50 select-none shadow-md"
                style={{ 
                  aspectRatio: scheme.width && scheme.height ? `${scheme.width} / ${scheme.height}` : 'auto',
                  maxHeight: '80vh',
                  maxWidth: scheme.width && scheme.height ? `calc(80vh * (${scheme.width} / ${scheme.height}))` : '100%'
                }}
              >
                <img 
                  src={scheme.image_url} 
                  alt="Topo Scheme" 
                  className="w-full h-full object-cover pointer-events-none block"
                />
                
                <TopoVectorCanvas 
                  scheme={scheme} 
                  activeRouteId={activeRouteId} 
                  onUpdateLine={handleUpdateLine}
                  onFinishDrawing={() => setActiveRouteId(null)}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {scheme.image_url && (
        <TopoRouteTable 
          cragId={cragId}
          scheme={scheme}
          activeRouteId={activeRouteId}
          onSelectRoute={setActiveRouteId}
          onSchemeUpdated={updateSchemeState}
          topoId={topoId}
          sectionIndex={sectionIndex}
        />
      )}
    </div>
  );
}
