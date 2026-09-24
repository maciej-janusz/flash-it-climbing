import React, { useRef, useState, useEffect, useCallback } from 'react';
import { Hold as BackendHold, HoldType } from '@/types/betadocs';
import { Mode } from './SchemeToolMenu';
import { useTouchScrollLock } from '@/hooks/useTouchScrollLock';

interface Point { x: number; y: number }

export interface Stroke {
  id: string;
  points: Point[];
  color: string;
  width: number;
  timestamp?: number;
}

export interface Rect {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  width: number;
  timestamp?: number;
}

interface SchemeCanvasProps {
  bgImage: string;
  savedCanvasUrl: string | null;
  holds: BackendHold[];
  setHolds: React.Dispatch<React.SetStateAction<BackendHold[]>>;
  strokes: Stroke[];
  setStrokes: React.Dispatch<React.SetStateAction<Stroke[]>>;
  rects: Rect[];
  setRects: React.Dispatch<React.SetStateAction<Rect[]>>;
  eraserStrokes: Stroke[];
  setEraserStrokes: React.Dispatch<React.SetStateAction<Stroke[]>>;
  mode: Mode;
  currentHoldType: HoldType;
  setCurrentHoldType: React.Dispatch<React.SetStateAction<HoldType>>;
  autoSwap: boolean;
  radius: number;
  drawColor: string;
  drawSize: number;
  eraserSize: number;
  selectedHoldId: string | null;
  setSelectedHoldId: React.Dispatch<React.SetStateAction<string | null>>;
  onCanvasInit: (width: number, height: number) => void;
  emitChange: (holds: BackendHold[]) => void;
  isFocused: boolean;
  containerRef: React.RefObject<HTMLDivElement | null>;
  exportCanvasRef?: React.MutableRefObject<(() => Promise<Blob | null>) | null>;
}

import { HOLD_COLORS, renderHoldsOnCanvas } from "@/lib/utils/canvas";

const generateId = () => Math.random().toString(36).substring(2, 9);
// Movement past this, between pointer-down and pointer-up, cancels a pending add-hold
// placement or delete-hold removal — it means the gesture was a scroll/swipe, not a tap.
// In screen (CSS) pixels; scaled up to canvas pixels via getScale() before comparing,
// since schemes are often rendered at a fraction of their natural resolution.
const TAP_THRESHOLD_PX = 8;

export function SchemeCanvas({
  bgImage, savedCanvasUrl, holds, setHolds, strokes, setStrokes, rects, setRects, eraserStrokes, setEraserStrokes,
  mode, currentHoldType, setCurrentHoldType, autoSwap, radius, drawColor, drawSize,
  eraserSize, selectedHoldId, setSelectedHoldId, onCanvasInit, emitChange, isFocused, containerRef, exportCanvasRef
}: SchemeCanvasProps) {

  // Canvas Refs
  const bgRef = useRef<HTMLImageElement>(null);
  const holdsCanvasRef = useRef<HTMLCanvasElement>(null);
  const drawCanvasRef = useRef<HTMLCanvasElement>(null);
  
  // Interaction State
  const [isDrawing, setIsDrawing] = useState(false);
  // Mirrors isDrawing for the touch-scroll-lock listener: set synchronously alongside
  // setIsDrawing(true) so the very first touchmove of a drag is caught, without waiting
  // on a React re-render (see useTouchScrollLock).
  const isDrawingRef = useRef(false);
  const [isDraggingReal, setIsDraggingReal] = useState(false);
  const [currentStroke, setCurrentStroke] = useState<Point[]>([]);
  const [currentRect, setCurrentRect] = useState<{startX: number, startY: number, endX: number, endY: number} | null>(null);
  const [draggedHoldId, setDraggedHoldId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState<{x: number, y: number} | null>(null);
  const [dragStartPos, setDragStartPos] = useState<{x: number, y: number} | null>(null);
  const [hoverPos, setHoverPos] = useState<Point | null>(null);
  // add-hold placement is deferred to pointer-up (see handlePointerDown/Move/Up): this
  // holds the down position while we wait to see whether the gesture stays a tap or
  // turns into a scroll/swipe. Deliberately not gated through isDrawing — add-hold must
  // keep touch-action:auto so the page can still scroll during this window.
  const [pendingAddHoldPos, setPendingAddHoldPos] = useState<Point | null>(null);
  // Same deferred-tap treatment as pendingAddHoldPos, for delete-hold: the hold under
  // the finger is only removed on pointer-up if the touch never moved past the tap
  // threshold, so starting a scroll on top of a hold doesn't delete it.
  const [pendingDeleteHoldId, setPendingDeleteHoldId] = useState<string | null>(null);
  const [pendingDeletePos, setPendingDeletePos] = useState<Point | null>(null);
  // Set once a second finger lands (pinch-zoom/pan, handled by useZoomPan) and held
  // until every finger is up, so no touch of that gesture draws or places anything.
  const multiTouchRef = useRef(false);

  // Only blocks page scroll while a hold is actually being dragged or a line/rect/erase
  // stroke is in progress — add-hold/delete-hold are single taps and must not block it.
  useTouchScrollLock(containerRef, isDrawingRef);

  // Saved Canvas Image
  const [savedCanvasImg, setSavedCanvasImg] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!savedCanvasUrl) {
      setSavedCanvasImg(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => setSavedCanvasImg(img);
    img.src = savedCanvasUrl;
  }, [savedCanvasUrl]);

  const hexToRgba = (hex: string, alpha: number) => {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  };

  const [canvasSize, setCanvasSize] = useState({ w: 0, h: 0 });

  const handleImageLoad = useCallback((img: HTMLImageElement) => {
    const nw = img.naturalWidth;
    const nh = img.naturalHeight;
    
    if (nw > 0 && nh > 0 && drawCanvasRef.current && holdsCanvasRef.current) {
      if (drawCanvasRef.current.width !== nw || drawCanvasRef.current.height !== nh) {
        drawCanvasRef.current.width = nw;
        drawCanvasRef.current.height = nh;
        holdsCanvasRef.current.width = nw;
        holdsCanvasRef.current.height = nh;
        onCanvasInit(nw, nh);
        setCanvasSize({ w: nw, h: nh });
      }
    }
  }, [onCanvasInit]);

  useEffect(() => {
    if (bgRef.current && bgRef.current.complete) {
      handleImageLoad(bgRef.current);
    }
  }, [bgImage, handleImageLoad]);

  useEffect(() => {
    if (exportCanvasRef) {
      exportCanvasRef.current = () => new Promise<Blob | null>((resolve) => {
        if (!drawCanvasRef.current) return resolve(null);
        drawCanvasRef.current.toBlob(blob => resolve(blob), 'image/webp', 0.85);
      });
    }
  }, [exportCanvasRef]);

  // --- RENDERING LOGIC ---
  const renderDrawings = useCallback(() => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (savedCanvasImg) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(savedCanvasImg, 0, 0, canvas.width, canvas.height);
    }

    const allDrawings = [
      ...strokes.map(s => ({ ...s, _type: 'stroke' })),
      ...rects.map(r => ({ ...r, _type: 'rect' })),
      ...eraserStrokes.map(e => ({ ...e, _type: 'eraser' }))
    ].sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    allDrawings.forEach(d => {
      if (d._type === 'stroke') {
        const stroke = d as Stroke;
        if (stroke.points.length < 2) return;
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = stroke.color;
        ctx.lineWidth = stroke.width;
        ctx.beginPath();
        ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
        for (let i = 1; i < stroke.points.length; i++) {
          ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
        }
        ctx.stroke();
      } else if (d._type === 'rect') {
        const r = d as Rect;
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = hexToRgba(r.color, 0.3);
        ctx.strokeStyle = r.color;
        ctx.lineWidth = r.width;
        ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.strokeRect(r.x, r.y, r.w, r.h);
      } else if (d._type === 'eraser') {
        const stroke = d as Stroke;
        if (stroke.points.length < 2) return;
        ctx.globalCompositeOperation = 'destination-out';
        ctx.lineWidth = stroke.width;
        ctx.strokeStyle = 'rgba(0,0,0,1)';
        ctx.beginPath();
        ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
        for (let i = 1; i < stroke.points.length; i++) {
          ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
        }
        ctx.stroke();
      }
    });

    ctx.globalCompositeOperation = 'source-over';

    if ((mode === 'draw-line') && currentStroke.length > 1) {
      ctx.strokeStyle = drawColor;
      ctx.lineWidth = drawSize;
      ctx.beginPath();
      ctx.moveTo(currentStroke[0].x, currentStroke[0].y);
      for (let i = 1; i < currentStroke.length; i++) {
        ctx.lineTo(currentStroke[i].x, currentStroke[i].y);
      }
      ctx.stroke();
    }

    if (mode === 'draw-rect' && currentRect) {
      const x = Math.min(currentRect.startX, currentRect.endX);
      const y = Math.min(currentRect.startY, currentRect.endY);
      const w = Math.abs(currentRect.startX - currentRect.endX);
      const h = Math.abs(currentRect.startY - currentRect.endY);
      
      ctx.fillStyle = hexToRgba(drawColor, 0.3);
      ctx.strokeStyle = drawColor;
      ctx.lineWidth = drawSize;
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x, y, w, h);
    }

    if (mode === 'erase-draw' && currentStroke.length > 1) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = eraserSize;
      ctx.strokeStyle = 'rgba(0,0,0,1)';
      ctx.beginPath();
      ctx.moveTo(currentStroke[0].x, currentStroke[0].y);
      for (let i = 1; i < currentStroke.length; i++) {
        ctx.lineTo(currentStroke[i].x, currentStroke[i].y);
      }
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
    }

    ctx.globalCompositeOperation = 'source-over';

  }, [strokes, currentStroke, rects, currentRect, drawColor, drawSize, mode, eraserStrokes, eraserSize, savedCanvasImg, holds, canvasSize]);

  const renderHolds = useCallback(() => {
    if (!holdsCanvasRef.current) return;
    const canvas = holdsCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    renderHoldsOnCanvas(ctx, holds, canvas.width, canvas.height, selectedHoldId);
  }, [holds, selectedHoldId, canvasSize]);

  useEffect(() => {
    renderDrawings();
  }, [renderDrawings]);

  useEffect(() => {
    renderHolds();
  }, [renderHolds]);

  // canvas pixels per CSS pixel — hit-test/tap-vs-swipe tolerances are authored in screen
  // pixels, but positions live in canvas space, so those tolerances must be scaled up by
  // this factor before comparison (schemes are often much higher-res than their on-screen
  // size, e.g. a 4x scale means a fixed 8-canvas-px tolerance is really under 2 screen px).
  const getScale = () => {
    if (!containerRef.current || !drawCanvasRef.current) return { scaleX: 1, scaleY: 1 };
    const rect = containerRef.current.getBoundingClientRect();
    const canvas = drawCanvasRef.current;
    return {
      scaleX: canvas.width / rect.width,
      scaleY: canvas.height / rect.height
    };
  };

  const getPointerPos = (e: React.MouseEvent | React.TouchEvent) => {
    if (!containerRef.current || !drawCanvasRef.current) return { x: 0, y: 0 };
    const rect = containerRef.current.getBoundingClientRect();
    const canvas = drawCanvasRef.current;

    let clientX, clientY;

    if ('touches' in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = (e as React.MouseEvent).clientX;
      clientY = (e as React.MouseEvent).clientY;
    }

    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY
    };
  };

  // Throws away whatever the first finger of a pinch already started — its stroke,
  // rect, pending tap, or hold drag (restored to where it was picked up).
  const cancelInteraction = () => {
    if (draggedHoldId && dragOffset && holdsCanvasRef.current) {
      const canvas = holdsCanvasRef.current;
      setHolds(prev => prev.map(h => h.id === draggedHoldId
        ? { ...h, x: dragOffset.x / canvas.width, y: dragOffset.y / canvas.height }
        : h));
    }
    setCurrentStroke([]);
    setCurrentRect(null);
    setPendingAddHoldPos(null);
    setPendingDeleteHoldId(null);
    setPendingDeletePos(null);
    setDraggedHoldId(null);
    setHoverPos(null);
    isDrawingRef.current = false;
    setIsDrawing(false);
    setIsDraggingReal(false);
  };

  // True for any touch event belonging to a multi-finger gesture; the first time a
  // second finger shows up it also cancels what the first finger started.
  const isMultiTouch = (e?: React.MouseEvent | React.TouchEvent) => {
    if (!e || !('touches' in e)) return false;
    if (e.touches.length > 1 && !multiTouchRef.current) {
      multiTouchRef.current = true;
      cancelInteraction();
    }
    return multiTouchRef.current;
  };

  const handlePointerDown = (e: React.MouseEvent | React.TouchEvent) => {
    if (isMultiTouch(e)) return;
    if (!bgImage || !holdsCanvasRef.current) return;
    const canvas = holdsCanvasRef.current;
    
    if (!isFocused) return;

    const pos = getPointerPos(e);

    if (mode === 'add-hold') {
      // Placement is deferred to pointer-up — see handlePointerMove/handlePointerUp.
      // Adding it here on pointer-DOWN would plant a hold before the browser (or our own
      // scroll-lock) has a chance to tell a tap apart from the start of a scroll/swipe.
      setPendingAddHoldPos(pos);
    }
    else if (mode === 'draw-line' || mode === 'erase-draw') {
      isDrawingRef.current = true;
      setIsDrawing(true);
      setCurrentStroke([pos]);
    }
    else if (mode === 'draw-rect') {
      isDrawingRef.current = true;
      setIsDrawing(true);
      setCurrentRect({ startX: pos.x, startY: pos.y, endX: pos.x, endY: pos.y });
    }
    else if (mode === 'edit-hold') {
      const { scaleX } = getScale();
      let holdToSelect: string | null = null;
      let minDist = Infinity;

      holds.forEach(h => {
        const pxX = h.x * canvas.width;
        const pxY = h.y * canvas.height;
        const pxRadius = h.size * canvas.width;
        const dist = Math.sqrt(Math.pow(pos.x - pxX, 2) + Math.pow(pos.y - pxY, 2));
        if (dist <= pxRadius + 10 * scaleX && dist < minDist) {
          minDist = dist;
          holdToSelect = h.id;
        }
      });

      if (holdToSelect) {
        setDraggedHoldId(holdToSelect);
        setSelectedHoldId(holdToSelect);
        isDrawingRef.current = true;
        setIsDrawing(true);
        setIsDraggingReal(false);
        const h = holds.find(ho => ho.id === holdToSelect);
        if (h) {
          setDragOffset({ x: h.x * canvas.width, y: h.y * canvas.height });
          setDragStartPos({ x: pos.x, y: pos.y });
        }
      } else {
        setSelectedHoldId(null);
        setDragOffset(null);
        setDragStartPos(null);
      }
    }
    else if (mode === 'delete-hold') {
      const { scaleX } = getScale();
      let holdToDelete: string | null = null;
      let minDist = Infinity;

      holds.forEach(h => {
        const pxX = h.x * canvas.width;
        const pxY = h.y * canvas.height;
        const pxRadius = h.size * canvas.width;
        const dist = Math.sqrt(Math.pow(pos.x - pxX, 2) + Math.pow(pos.y - pxY, 2));
        if (dist <= pxRadius + 5 * scaleX && dist < minDist) {
          minDist = dist;
          holdToDelete = h.id;
        }
      });

      if (holdToDelete) {
        // Deletion is deferred to pointer-up — see handlePointerMove/handlePointerUp.
        // Deleting here on pointer-DOWN meant a hold sitting under the starting touch of
        // a scroll gesture got removed before the page had a chance to scroll instead.
        setPendingDeleteHoldId(holdToDelete);
        setPendingDeletePos(pos);
      }
    }
  };

  const handlePointerMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (isMultiTouch(e)) return;
    const pos = getPointerPos(e);
    setHoverPos(pos);

    // Outside the isDrawing guard below: add-hold never sets isDrawing (that's what keeps
    // the page scrollable there), so its own tap-vs-swipe check has to live here instead.
    if (mode === 'add-hold' && pendingAddHoldPos) {
      const { scaleX, scaleY } = getScale();
      const dx = pos.x - pendingAddHoldPos.x;
      const dy = pos.y - pendingAddHoldPos.y;
      if (Math.abs(dx) > TAP_THRESHOLD_PX * scaleX || Math.abs(dy) > TAP_THRESHOLD_PX * scaleY) {
        setPendingAddHoldPos(null);
      }
    }

    // Same tap-vs-swipe check as add-hold above, for a pending delete-hold removal.
    if (mode === 'delete-hold' && pendingDeleteHoldId && pendingDeletePos) {
      const { scaleX, scaleY } = getScale();
      const dx = pos.x - pendingDeletePos.x;
      const dy = pos.y - pendingDeletePos.y;
      if (Math.abs(dx) > TAP_THRESHOLD_PX * scaleX || Math.abs(dy) > TAP_THRESHOLD_PX * scaleY) {
        setPendingDeleteHoldId(null);
        setPendingDeletePos(null);
      }
    }

    if (!isDrawing || !holdsCanvasRef.current) return;
    const canvas = holdsCanvasRef.current;

    if (mode === 'draw-line' || mode === 'erase-draw') {
      setCurrentStroke(prev => [...prev, pos]);
    }
    else if (mode === 'draw-rect' && currentRect) {
      setCurrentRect({ ...currentRect, endX: pos.x, endY: pos.y });
    }
    else if (mode === 'edit-hold' && draggedHoldId && dragStartPos && dragOffset) {
      const dx = pos.x - dragStartPos.x;
      const dy = pos.y - dragStartPos.y;
      
      const shouldDrag = isDraggingReal || Math.abs(dx) > 3 || Math.abs(dy) > 3;
      
      if (!isDraggingReal && shouldDrag) {
        setIsDraggingReal(true);
      }
      
      if (shouldDrag) {
        setHolds(prev => prev.map(h => {
          if (h.id === draggedHoldId) {
            return { ...h, x: (dragOffset.x + dx) / canvas.width, y: (dragOffset.y + dy) / canvas.height, timestamp: Date.now() };
          }
          return h;
        }));
      }
    }
  };

  const handlePointerUp = (e?: React.MouseEvent | React.TouchEvent) => {
    if (isMultiTouch(e)) {
      if (e && 'touches' in e && e.touches.length === 0) multiTouchRef.current = false;
      return;
    }
    // Touch has no persistent hover state once the finger lifts — without this the
    // add-hold/draw preview circle freezes at the last touchmove position, e.g. after
    // the browser takes a drag over as a page scroll and only fires touchend/touchcancel.
    if (e && 'touches' in e) {
      setHoverPos(null);
    }

    if (mode === 'add-hold' && pendingAddHoldPos) {
      // Without this, the browser replays the tap as a synthetic mousedown/mouseup
      // ~0-300ms later (since nothing in this touch's lifecycle prevents it — see
      // touchAction above), re-running this branch and adding a second hold.
      if (e && 'touches' in e) e.preventDefault();

      const canvas = holdsCanvasRef.current;
      if (canvas) {
        const newHold: BackendHold = {
          id: generateId(),
          x: pendingAddHoldPos.x / canvas.width,
          y: pendingAddHoldPos.y / canvas.height,
          size: radius / canvas.width,
          angle: 0,
          type: currentHoldType,
          timestamp: Date.now()
        };

        const newHolds = [...holds, newHold];
        setHolds(newHolds);
        emitChange(newHolds);
        setSelectedHoldId(newHold.id);

        if (autoSwap && currentHoldType !== 'foot') {
          setCurrentHoldType(prev => prev === 'left' ? 'right' : 'left');
        }
      }
      setPendingAddHoldPos(null);
    }

    if (mode === 'delete-hold' && pendingDeleteHoldId) {
      // Same reason as add-hold's preventDefault above: without it, the browser replays
      // this tap as a synthetic mousedown/mouseup and re-runs handlePointerDown — harmless
      // here since it just no-ops on an already-deleted id, but worth closing off since
      // it's the same root cause.
      if (e && 'touches' in e) e.preventDefault();
      const newHolds = holds.filter(h => h.id !== pendingDeleteHoldId);
      setHolds(newHolds);
      emitChange(newHolds);
      // Deleting the currently-focused hold would otherwise leave selectedHoldId
      // pointing at a hold that no longer exists — fall back to the new newest.
      if (selectedHoldId === pendingDeleteHoldId) {
        setSelectedHoldId(newHolds.length > 0 ? newHolds[newHolds.length - 1].id : null);
      }
      setPendingDeleteHoldId(null);
      setPendingDeletePos(null);
    }

    if (!isDrawing) return;

    if (mode === 'draw-line' && currentStroke.length > 1) {
      setStrokes(prev => [...prev, { id: generateId(), points: currentStroke, color: drawColor, width: drawSize, timestamp: Date.now() }]);
      setCurrentStroke([]);
    }
    else if (mode === 'erase-draw' && currentStroke.length > 1) {
      setEraserStrokes(prev => [...prev, { id: generateId(), points: currentStroke, color: 'erase', width: eraserSize, timestamp: Date.now() }]);
      setCurrentStroke([]);
    }
    else if (mode === 'draw-rect' && currentRect) {
      const w = Math.abs(currentRect.startX - currentRect.endX);
      const h = Math.abs(currentRect.startY - currentRect.endY);
      if (w > 5 && h > 5) {
        setRects(prev => [...prev, { 
          id: generateId(), 
          x: Math.min(currentRect.startX, currentRect.endX),
          y: Math.min(currentRect.startY, currentRect.endY),
          w, h,
          color: drawColor,
          width: drawSize,
          timestamp: Date.now()
        }]);
      }
      setCurrentRect(null);
    }
    else if (mode === 'edit-hold') {
      if (isDraggingReal) {
        // Emit the changes ONLY on pointer up to avoid lagging the entire Editor during drag
        emitChange(holds);
      }
      setDraggedHoldId(null);
    }

    isDrawingRef.current = false;
    setIsDrawing(false);
    setIsDraggingReal(false);
  };

  const handlePointerLeave = (e?: React.MouseEvent | React.TouchEvent) => {
    setHoverPos(null);
    if (multiTouchRef.current) {
      if (e && 'touches' in e && e.touches.length === 0) multiTouchRef.current = false;
      return;
    }
    handlePointerUp();
  };

  const renderPreview = () => {
    if (!hoverPos || isDrawing || !isFocused || !holdsCanvasRef.current) return null;
    const canvas = holdsCanvasRef.current;

    const left = `${(hoverPos.x / canvas.width) * 100}%`;
    const top = `${(hoverPos.y / canvas.height) * 100}%`;

    if (mode === 'add-hold') {
      const diameterPercent = ((radius * 2) / canvas.width) * 100;
      return (
        <div 
          className="absolute pointer-events-none z-50 rounded-full border-[2px] shadow-lg transition-transform duration-75"
          style={{
            left, top,
            width: `${diameterPercent}%`,
            aspectRatio: '1/1',
            transform: 'translate(-50%, -50%)',
            backgroundColor: hexToRgba(HOLD_COLORS[currentHoldType], 0.6),
            borderColor: HOLD_COLORS[currentHoldType]
          }}
        />
      );
    }
    
    if (mode === 'draw-line' || mode === 'draw-rect') {
      const diameterPercent = (drawSize / canvas.width) * 100;
      return (
        <div 
          className="absolute pointer-events-none z-50 rounded-full transition-transform duration-75"
          style={{
            left, top,
            width: `max(4px, ${diameterPercent}%)`,
            aspectRatio: '1/1',
            transform: 'translate(-50%, -50%)',
            backgroundColor: drawColor,
            boxShadow: '0 0 0 1px rgba(255,255,255,0.5)'
          }}
        />
      );
    }

    if (mode === 'erase-draw') {
      const diameterPercent = (eraserSize / canvas.width) * 100;
      return (
        <div 
          className="absolute pointer-events-none z-50 rounded-full border border-white/80 bg-white/20 backdrop-blur-sm transition-transform duration-75"
          style={{
            left, top,
            width: `${diameterPercent}%`,
            aspectRatio: '1/1',
            transform: 'translate(-50%, -50%)'
          }}
        />
      );
    }

    return null;
  };

  return (
    <div 
      className="relative w-full h-full cursor-crosshair"
      style={{ touchAction: isDrawing ? 'none' : 'auto' }}
      onMouseDown={handlePointerDown}
      onMouseMove={handlePointerMove}
      onMouseUp={handlePointerUp}
      onMouseLeave={handlePointerLeave}
      onTouchStart={handlePointerDown}
      onTouchMove={handlePointerMove}
      onTouchEnd={handlePointerUp}
      onTouchCancel={handlePointerLeave}
    >
      {renderPreview()}
      <img 
        ref={bgRef}
        src={bgImage} 
        alt="Scheme Background" 
        className="w-full h-auto block select-none pointer-events-none"
        onLoad={(e) => handleImageLoad(e.target as HTMLImageElement)}
      />
      
      <canvas 
        ref={drawCanvasRef}
        className="absolute top-0 left-0 w-full h-full pointer-events-none"
      />
      
      <canvas 
        ref={holdsCanvasRef}
        className="absolute top-0 left-0 w-full h-full pointer-events-none"
      />
    </div>
  );
}
