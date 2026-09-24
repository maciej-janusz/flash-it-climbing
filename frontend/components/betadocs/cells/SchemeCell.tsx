"use client";

import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { cn } from "@/lib/utils/utils";
import { useToast } from '@/hooks/useToast';
import { useFileDrop } from '@/hooks/useFileDrop';
import { RouteScheme, Hold as BackendHold, HoldType } from '@/types/betadocs';
import { SchemeToolMenu, Mode } from './scheme/SchemeToolMenu';
import { SchemeOptionMenu } from './scheme/SchemeOptionMenu';
import { SchemeCanvas, Stroke, Rect } from './scheme/SchemeCanvas';
import { useTranslations } from "next-intl";
import { SchemeImageUpload } from '@/components/ui/SchemeImageUpload';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { translateErrorCode } from '@/lib/api/errorCodes';
import { useZoomPan } from '@/hooks/useZoomPan';
import { ZoomControl } from '@/components/betadocs/viewer/ZoomControl';

interface SchemeCellProps {
  isFocused: boolean;
  onStatusChange?: (status: {title: string, hint: string} | null) => void;
  initialData?: RouteScheme;
  onChange?: (data: Partial<RouteScheme>) => void;
  onImageUpload?: (file: File) => Promise<{url: string, width: number, height: number} | null>;
  onCanvasSaveRequest?: (blob: Blob | null) => void;
  onExitEdit?: () => void;
}

export function SchemeCell({ isFocused, onStatusChange, initialData, onChange, onImageUpload, onCanvasSaveRequest, onExitEdit }: SchemeCellProps) {
  const toast = useToast();
  const [bgImage, setBgImage] = useState<string | null>(initialData?.image_url || null);
  const [mounted, setMounted] = useState(false);
  const t = useTranslations('BetaDocs');
  const tErrors = useTranslations('Errors');

  const [isUploading, setIsUploading] = useState(false);
  const exportCanvasRef = useRef<(() => Promise<Blob | null>) | null>(null);
  
  // Toolbar State
  const [mode, setMode] = useState<Mode>('add-hold');
  const [currentHoldType, setCurrentHoldType] = useState<HoldType>('left');
  const [autoSwap, setAutoSwap] = useState(true);
  const [radius, setRadius] = useState(15);
  
  const [drawColor, setDrawColor] = useState<string>('#FFFFFF');
  const [drawSize, setDrawSize] = useState<number>(3);
  const [eraserSize, setEraserSize] = useState<number>(20);

  // Canvas State
  const [canvasWidth, setCanvasWidth] = useState(800);
  const [canvasHeight, setCanvasHeight] = useState(600);

  // Scheme Data State
  const [holds, setHolds] = useState<BackendHold[]>(() => {
    return (initialData?.holds || []).map(h => ({
      ...h,
      id: h.id || Math.random().toString(36).substring(2, 9)
    }));
  });
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [rects, setRects] = useState<Rect[]>([]);
  const [eraserStrokes, setEraserStrokes] = useState<Stroke[]>([]);
  // Starts unselected — the mode-change effect below is what latches focus onto the
  // newest hold, and only once edit-hold mode is actually entered. Pre-selecting here
  // too would draw the newest hold's glow on the canvas immediately on mount, in
  // whatever mode the editor happens to open in (always 'add-hold'), before the user
  // has done anything.
  const [selectedHoldId, setSelectedHoldId] = useState<string | null>(null);
  const [clearAllPending, setClearAllPending] = useState(false);
  // Local copy of the persisted drawing layer: initialData is an immutable prop from the
  // parent, so clearing it here (Clear All) wouldn't otherwise reach SchemeCanvas until a
  // full refetch -- leaving the old baked-in drawing visible under the (now-empty) live strokes.
  const [savedCanvasUrl, setSavedCanvasUrl] = useState<string | null>(initialData?.canvas_url || null);

  const containerRef = useRef<HTMLDivElement>(null);
  // Single pointer stays reserved for the active edit tool (add/drag hold, draw,
  // erase) — zoom/pan only responds to a two-finger touch gesture or Ctrl/Cmd+scroll.
  const zoomPan = useZoomPan({ singlePointerPan: false, resetKey: bgImage });

  useEffect(() => {
    setMounted(true);
    
    // Check if any holds were missing IDs and were generated on mount
    const hasGeneratedIds = (initialData?.holds || []).some(h => !h.id);
    if (hasGeneratedIds && holds.length > 0) {
      emitChange(holds);
    }
  }, []);

  // Entering edit-hold mode latches focus onto the newest hold, but only when nothing
  // is already selected — it fills in a starting point, it doesn't steal focus from
  // whatever the user had selected the last time this mode was active.
  useEffect(() => {
    if (mode === 'edit-hold') {
      setSelectedHoldId(prev => prev ?? (holds.length > 0 ? holds[holds.length - 1].id : null));
    }
    // Only the mode transition itself should trigger the re-latch, not every holds change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const emitChange = (newHolds: BackendHold[]) => {
    if (onChange) {
      onChange({
        holds: newHolds
      });
    }
  };

  const processImageFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.error(t('media_err_image_type'));
      return;
    }
    
    setIsUploading(true);
    try {
      if (onImageUpload) {
        const result = await onImageUpload(file);
        if (result) {
          setBgImage(result.url);
          if (onChange) {
            onChange({
              image_url: result.url,
              height: result.height,
              width: result.width,
              holds: holds,
              canvas_url: null
            });
          }
        }
      } else {
        const { processImage, IMAGE_LIMITS } = await import("@/lib/utils/image");
        const processedFile = await processImage(
          file, 
          IMAGE_LIMITS.SCHEME.maxWidth, 
          IMAGE_LIMITS.SCHEME.maxAspectRatio, 
          IMAGE_LIMITS.SCHEME.quality
        );
        const url = URL.createObjectURL(processedFile);
        setBgImage(url);
        if (onChange) {
          onChange({
            image_url: url,
            holds: holds,
            canvas_url: null
          });
        }
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.message === "ERR_ASPECT_RATIO") {
        toast.error(t('err_aspect_ratio'));
      } else {
        const code = err instanceof Error ? err.message : undefined;
        toast.error(translateErrorCode(code, tErrors, t('scheme_err_upload')));
      }
    } finally {
      setIsUploading(false);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processImageFile(file);
  };

  const { isDragging, handleDragOver, handleDragLeave, handleDrop } = useFileDrop(processImageFile);

  const getModeInfo = () => {
    switch(mode) {
      case 'add-hold': return { title: t('scheme_mode_add'), hint: t('scheme_hint_add') };
      case 'draw-line': return { title: t('scheme_mode_line'), hint: t('scheme_hint_line') };
      case 'draw-rect': return { title: t('scheme_mode_rect'), hint: t('scheme_hint_rect') };
      case 'edit-hold': return { title: t('scheme_mode_edit'), hint: t('scheme_hint_edit') };
      case 'delete-hold': return { title: t('scheme_mode_delete'), hint: t('scheme_hint_delete') };
      case 'erase-draw': return { title: t('scheme_mode_erase'), hint: t('scheme_hint_erase') };
      default: return { title: '', hint: '' };
    }
  };
  const modeInfo = getModeInfo();

  const lastStatusRef = useRef<{ title: string; hint: string } | null>(null);

  useEffect(() => {
    if (onStatusChange) {
      let newStatus = null;
      if (isFocused && bgImage) {
        newStatus = modeInfo;
      } else if (isFocused && !bgImage) {
        newStatus = { title: t('scheme_upload_title'), hint: t('scheme_upload_hint') };
      }
      
      if (
        (lastStatusRef.current === null && newStatus !== null) ||
        (lastStatusRef.current !== null && newStatus === null) ||
        (lastStatusRef.current && newStatus && 
          (lastStatusRef.current.title !== newStatus.title || lastStatusRef.current.hint !== newStatus.hint))
      ) {
        lastStatusRef.current = newStatus;
        onStatusChange(newStatus);
      }
    }
  }, [mode, isFocused, bgImage, onStatusChange, t, modeInfo.title, modeInfo.hint]);

  const onCanvasSaveRequestRef = useRef(onCanvasSaveRequest);
  const hasPendingSaveRef = useRef(false);

  useEffect(() => {
    onCanvasSaveRequestRef.current = onCanvasSaveRequest;
  }, [onCanvasSaveRequest]);

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasPendingSaveRef.current) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  const requestCanvasSave = React.useMemo(() => {
    let timeout: NodeJS.Timeout | null = null;
    const save = () => {
      timeout = null;
      if (exportCanvasRef.current && onCanvasSaveRequestRef.current) {
        exportCanvasRef.current().then(blob => {
          if (blob) onCanvasSaveRequestRef.current!(blob);
          hasPendingSaveRef.current = false;
        });
      } else {
        hasPendingSaveRef.current = false;
      }
    };
    const debounced = () => {
      hasPendingSaveRef.current = true;
      if (timeout) clearTimeout(timeout);
      timeout = setTimeout(save, 3000);
    };
    debounced.flush = () => {
      if (timeout) {
        clearTimeout(timeout);
        save();
      }
    };
    return debounced;
  }, []);

  useEffect(() => {
    if (mounted && (strokes.length > 0 || rects.length > 0 || eraserStrokes.length > 0)) {
      requestCanvasSave();
    }
  }, [strokes, rects, eraserStrokes, requestCanvasSave, mounted]);

  useEffect(() => {
    if (mounted && !isFocused) {
      requestCanvasSave.flush();
    }
  }, [isFocused, mounted, requestCanvasSave]);

  const updateSelectedHold = (updates: Partial<BackendHold>) => {
    if (!selectedHoldId) return;
    const newHolds = holds.map(h => h.id === selectedHoldId ? { ...h, ...updates } : h);
    setHolds(newHolds);
    emitChange(newHolds);
  };

  const moveHoldOrder = (direction: -1 | 1) => {
    if (!selectedHoldId) return;
    
    const idx = holds.findIndex(h => h.id === selectedHoldId);
    if (idx === -1) return;
    
    const isFoot = holds[idx].type === 'foot';
    let targetIdx = -1;
    
    if (direction === -1) {
      for (let i = idx - 1; i >= 0; i--) {
        if ((holds[i].type === 'foot') === isFoot) { targetIdx = i; break; }
      }
    } else {
      for (let i = idx + 1; i < holds.length; i++) {
        if ((holds[i].type === 'foot') === isFoot) { targetIdx = i; break; }
      }
    }

    if (targetIdx === -1) return;

    const newHolds = [...holds];
    [newHolds[idx], newHolds[targetIdx]] = [newHolds[targetIdx], newHolds[idx]];
    
    setHolds(newHolds);
    emitChange(newHolds);
  };

  const handleClearAll = () => {
    setClearAllPending(false);
    setStrokes([]); setRects([]); setHolds([]); setEraserStrokes([]); setSelectedHoldId(null);
    setSavedCanvasUrl(null);

    if (onChange && bgImage) {
      onChange({
        image_url: bgImage,
        height: canvasHeight,
        width: canvasWidth,
        holds: [],
        canvas_url: null
      });
    }
    if (onCanvasSaveRequest) {
      onCanvasSaveRequest(null);
    }
    emitChange([]);
  };

  return (
    <div className="w-full flex flex-col relative group/scheme">

      {mounted && bgImage && isFocused && createPortal(
        // React bubbles synthetic events by component tree, not DOM position -- since this
        // portal's React parent sits inside <SortableSection>, an unstopped click, pointerdown,
        // or focus event here still reaches SortableSection's own onClick={onFocus} (its whole
        // root div re-focuses the section on any click) and instantly re-focuses the section,
        // undoing whatever this toolbar's own button (e.g. exit-edit) just did.
        <div
          className="scheme-menu"
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          onFocus={(e) => e.stopPropagation()}
        >
          <SchemeToolMenu
            mode={mode}
            setMode={setMode}
            onClearAll={() => setClearAllPending(true)}
            onExitEdit={() => onExitEdit?.()}
          />

          <SchemeOptionMenu
            mode={mode}
            currentHoldType={currentHoldType}
            setCurrentHoldType={setCurrentHoldType}
            autoSwap={autoSwap}
            setAutoSwap={setAutoSwap}
            radius={radius}
            setRadius={setRadius}
            selectedHoldId={selectedHoldId}
            holds={holds}
            updateSelectedHold={updateSelectedHold}
            moveHoldOrder={moveHoldOrder}
            canvasWidth={canvasWidth}
            drawSize={drawSize}
            setDrawSize={setDrawSize}
            drawColor={drawColor}
            setDrawColor={setDrawColor}
            eraserSize={eraserSize}
            setEraserSize={setEraserSize}
          />
        </div>,
        document.body
      )}

      <div
        ref={zoomPan.viewportRef}
        className={cn(
          "relative w-full overflow-hidden bg-flash-bg-secondary/30 transition-all",
          bgImage ? "h-fit" : ""
        )}
        style={zoomPan.viewportStyle}
      >
        <div ref={containerRef} className="relative w-full" style={zoomPan.transformStyle}>
          {!bgImage ? (
            <SchemeImageUpload
              isUploading={isUploading}
              isDragging={isDragging}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onUploadImage={handleImageUpload}
              title={t('scheme_upload_title')}
              hint={t('scheme_upload_hint')}
              btnText={t('scheme_upload_btn')}
              processingText={t('scheme_processing')}
              className="min-h-[400px]"
            />
          ) : (
            <SchemeCanvas
              exportCanvasRef={exportCanvasRef}
              bgImage={bgImage!}
              savedCanvasUrl={savedCanvasUrl}
              holds={holds} setHolds={setHolds}
              strokes={strokes} setStrokes={setStrokes}
              rects={rects} setRects={setRects}
              eraserStrokes={eraserStrokes} setEraserStrokes={setEraserStrokes}
              mode={mode}
              currentHoldType={currentHoldType} setCurrentHoldType={setCurrentHoldType}
              autoSwap={autoSwap}
              radius={radius}
              drawColor={drawColor} drawSize={drawSize}
              eraserSize={eraserSize}
              selectedHoldId={selectedHoldId} setSelectedHoldId={setSelectedHoldId}
              onCanvasInit={(w, h) => {
                setCanvasWidth(w);
                setCanvasHeight(h);
                const scale = w / 800;
                setRadius(Math.round(15 * scale));
                setDrawSize(Math.round(3 * scale));
                setEraserSize(Math.round(20 * scale));
              }}
              emitChange={emitChange}
              isFocused={isFocused}
              containerRef={containerRef}
            />
          )}
        </div>
      </div>

      {bgImage && <ZoomControl zoomPan={zoomPan} />}

      <ConfirmModal
        isOpen={clearAllPending}
        title={t('scheme_clear_title')}
        message={t('scheme_clear_confirm')}
        confirmLabel={t('scheme_clear_action')}
        cancelLabel={t('confirm_cancel')}
        onConfirm={handleClearAll}
        onCancel={() => setClearAllPending(false)}
      />
    </div>
  );
}
