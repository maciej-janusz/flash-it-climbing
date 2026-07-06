"use client";

import { useState } from "react";
import { TopoPoint, TopoScheme } from "@/types/topo";
import { TopoRouteTable } from "./TopoRouteTable";
import { TopoVectorCanvas } from "./TopoVectorCanvas";
import { topoApi } from "@/lib/topoApi";
import { showToast } from "@/components/ui/Toast";
import { useTranslations } from "next-intl";
import { UploadCloud, Image as ImageIcon, Loader2, Layers, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { useFileDrop } from "@/hooks/useFileDrop";

type TopoSchemeEditProps = {
  topoId: string;
  sectionIndex: number;
  cragId: string;
  initialScheme: TopoScheme;
};

export function TopoSchemeEdit({ topoId, sectionIndex, cragId, initialScheme }: TopoSchemeEditProps) {
  const t = useTranslations("Topo");
  const [scheme, setScheme] = useState<TopoScheme>(initialScheme);
  const [isUploading, setIsUploading] = useState(false);
  const [activeRouteId, setActiveRouteId] = useState<string | null>(null);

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
      // The API endpoint returns { image_url, width, height }
      const response = await topoApi.uploadSchemeImage(topoId, sectionIndex, file);
      setScheme(prev => ({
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
      const response = await topoApi.uploadSchemeImage(topoId, sectionIndex, file);
      setScheme(prev => ({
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
    
    setScheme(prev => ({ ...prev, lines: newLines }));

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
          <div 
            className={cn(
              "flex flex-col items-center justify-center p-6 md:p-8 rounded-none md:rounded-xl w-full min-h-[300px] border-b-2 md:border-2 border-dashed transition-all relative overflow-hidden",
              isDragging ? "border-flash-primary bg-flash-primary/5" : "border-flash-border bg-flash-bg-secondary/30"
            )}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            {isDragging && <div className="absolute inset-0 z-10" />}
            
            {isUploading ? (
              <div className="flex flex-col items-center gap-4 text-flash-primary z-20">
                <Loader2 className="w-12 h-12 animate-spin" />
                <p className="font-bold animate-pulse">{t("scheme_processing")}</p>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center min-h-[300px] p-8 text-center bg-black/40 w-full relative z-20">
                <Layers className="w-16 h-16 text-flash-border mb-4" />
                <h3 className="font-bold text-xl mb-2">{t("scheme_upload_title")}</h3>
                <p className="text-sm text-flash-text-muted mb-6 max-w-sm">
                  {t("scheme_upload_hint")}
                </p>
                <label className="btn-primary flex items-center gap-2 px-6 py-3 rounded-xl cursor-pointer shadow-[0_0_20px_rgba(242,92,5,0.2)]">
                  <Plus className="w-5 h-5" /> {t("scheme_upload_btn")}
                  <input type="file" accept="image/*" className="hidden" onChange={handleUploadImage} disabled={isUploading} />
                </label>
              </div>
            )}
          </div>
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
          onSchemeUpdated={setScheme}
          topoId={topoId}
          sectionIndex={sectionIndex}
        />
      )}
    </div>
  );
}
