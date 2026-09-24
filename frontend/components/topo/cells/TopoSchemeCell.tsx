"use client";

import { useState, useEffect, useRef } from "react";
import { Undo2 } from "lucide-react";
import { TopoPoint, TopoScheme } from "@/types/topo";
import { TopoRouteTable } from "./scheme/TopoRouteTable";
import { TopoVectorCanvas, TopoVectorCanvasHandle } from "./scheme/TopoVectorCanvas";
import { topoApi } from "@/lib/api/topoApi";
import { showToast } from "@/components/ui/Toast";
import { useTranslations } from "next-intl";
import { useFileDrop } from "@/hooks/useFileDrop";
import { useDebouncedCallback } from "@/hooks/useDebouncedCallback";
import { SchemeImageUpload } from "@/components/ui/SchemeImageUpload";
import { useZoomPan } from "@/hooks/useZoomPan";
import { ZoomControl } from "@/components/betadocs/viewer/ZoomControl";

type TopoSchemeCellProps = {
  topoId: string;
  sectionIndex: number;
  cragId: string;
  initialScheme: TopoScheme;
  onChange?: (scheme: TopoScheme) => void;
  saveField: <T>(key: string, run: (signal: AbortSignal) => Promise<T>) => Promise<T>;
  saveUpload: <T>(run: () => Promise<T>) => Promise<T>;
};

export function TopoSchemeCell({ topoId, sectionIndex, cragId, initialScheme, onChange, saveField, saveUpload }: TopoSchemeCellProps) {
  const t = useTranslations("Topo");
  const [scheme, setScheme] = useState<TopoScheme>(initialScheme);
  const [isUploading, setIsUploading] = useState(false);
  const [activeRouteId, setActiveRouteId] = useState<string | null>(null);

  const isFirstRender = useRef(true);
  const onChangeRef = useRef(onChange);
  const vectorCanvasRef = useRef<TopoVectorCanvasHandle>(null);
  // Single pointer stays reserved for point placement/dragging — zoom/pan only
  // responds to a two-finger touch gesture or Ctrl/Cmd+scroll.
  const zoomPan = useZoomPan({ singlePointerPan: false, resetKey: scheme.image_url });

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
      const { processImage, IMAGE_LIMITS } = await import("@/lib/utils/image");
      const { maxWidth, maxAspectRatio, quality, format, cropToSquare } = IMAGE_LIMITS.SCHEME;
      const processedFile = await processImage(file, maxWidth, maxAspectRatio, quality, format, cropToSquare);

      // The API endpoint returns { image_url, width, height }
      const response = await saveUpload(() => topoApi.uploadSchemeImage(topoId, sectionIndex, processedFile));
      updateSchemeState(prev => ({
        ...prev,
        image_url: response.image_url,
        width: response.width,
        height: response.height
      }));
    } catch (err: unknown) {
      if (err instanceof Error && err.message === "ERR_ASPECT_RATIO") {
        showToast(t("err_aspect_ratio"), "error");
      } else {
        showToast(t("scheme_err_upload"), "error");
      }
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
      const { processImage, IMAGE_LIMITS } = await import("@/lib/utils/image");
      const { maxWidth, maxAspectRatio, quality, format, cropToSquare } = IMAGE_LIMITS.SCHEME;
      const processedFile = await processImage(file, maxWidth, maxAspectRatio, quality, format, cropToSquare);

      const response = await saveUpload(() => topoApi.uploadSchemeImage(topoId, sectionIndex, processedFile));
      updateSchemeState(prev => ({
        ...prev,
        image_url: response.image_url,
        width: response.width,
        height: response.height
      }));
    } catch (err: unknown) {
      if (err instanceof Error && err.message === "ERR_ASPECT_RATIO") {
        showToast(t("err_aspect_ratio"), "error");
      } else {
        showToast(t("scheme_err_upload"), "error");
      }
    } finally {
      setIsUploading(false);
    }
  });

  // Debounced so a quick run of point edits coalesces into one request instead of one per
  // drag-end/click; saveField's own keyed coalescing (same key for the whole section's
  // lines) already guarantees correctness even without this, this just cuts request volume.
  const debouncedSaveLines = useDebouncedCallback((newLines: TopoScheme['lines'], previousScheme: TopoScheme) => {
    saveField(`lines:${sectionIndex}`, signal => topoApi.updateSchemeLines(topoId, sectionIndex, newLines, signal))
      .catch(() => {
        // No local toast here: saveField already surfaces this failure via the shared
        // save-error toast + header badge, so a second one here would just duplicate it.
        updateSchemeState(previousScheme); // Rollback on error
      });
  }, 1000);

  const handleUpdateLine = (lineId: string, newPoints: TopoPoint[]) => {
    const lineIndex = scheme.lines.findIndex(l => l.id === lineId);
    if (lineIndex === -1) return;

    const newLines = [...scheme.lines];
    newLines[lineIndex] = { ...newLines[lineIndex], points: newPoints };

    const previousScheme = scheme; // Save for rollback
    updateSchemeState(prev => ({ ...prev, lines: newLines }));

    debouncedSaveLines(newLines, previousScheme);
  };

  return (
    <div className="w-full flex flex-col relative group/scheme">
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
          <div className="flex flex-col w-full">
            
            {/* Top Toolbar (Above Image) */}
            {activeRouteId && (
              <div className="w-full bg-flash-primary/10 border border-flash-primary/30 rounded-xl p-3 flex flex-col sm:flex-row justify-between items-center gap-4 mb-2 animate-in fade-in zoom-in-95">
                <div className="flex items-center gap-3 font-bold text-flash-text lg:text-white">
                  <span className="w-3 h-3 rounded-full bg-flash-primary animate-pulse shadow-[0_0_8px_rgba(242,92,5,0.8)] shrink-0" />
                  <span className="text-sm md:text-base leading-tight">
                    {t.rich("scheme_draw_hint", {
                      br: () => <br className="sm:hidden" />,
                      primary: (chunks) => <span className="text-flash-primary ml-1">{chunks}</span>
                    })}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => vectorCanvasRef.current?.undoLastPoint()}
                    className="btn-secondary flex items-center gap-1.5 px-4 py-2 rounded-lg uppercase tracking-wider text-xs"
                  >
                    <Undo2 className="w-3.5 h-3.5" /> {t("scheme_undo_point")}
                  </button>
                  <button
                    onClick={() => setActiveRouteId(null)}
                    className="btn-primary px-5 py-2 rounded-lg shadow-[0_0_15px_rgba(242,92,5,0.3)] uppercase tracking-wider text-xs"
                  >
                    {t("scheme_finish_drawing")}
                  </button>
                </div>
              </div>
            )}

            <div className="relative w-full flex justify-center">
              <div
                ref={zoomPan.viewportRef}
                className="relative w-full overflow-hidden bg-flash-bg-secondary/20 select-none"
                style={{
                  aspectRatio: scheme.width && scheme.height ? `${scheme.width} / ${scheme.height}` : 'auto',
                  ...zoomPan.viewportStyle,
                }}
              >
                <div className="absolute inset-0" style={zoomPan.transformStyle}>
                  <img
                    src={scheme.image_url}
                    alt="Topo Scheme"
                    className="w-full h-full object-cover pointer-events-none block"
                  />

                  <TopoVectorCanvas
                    ref={vectorCanvasRef}
                    scheme={scheme}
                    activeRouteId={activeRouteId}
                    onUpdateLine={handleUpdateLine}
                    onFinishDrawing={() => setActiveRouteId(null)}
                  />
                </div>
              </div>
            </div>

            <ZoomControl zoomPan={zoomPan} />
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
