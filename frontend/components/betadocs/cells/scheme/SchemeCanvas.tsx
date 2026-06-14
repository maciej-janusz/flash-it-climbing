import React, { useRef, useState, useEffect, useCallback } from 'react';
import { RouteScheme, Hold as BackendHold, HoldType } from '@/types/betadocs';
import { Mode } from './SchemeToolMenu';
import { cn } from '@/lib/utils';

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
  setRadius: React.Dispatch<React.SetStateAction<number>>;
  drawColor: string;
  drawSize: number;
  setDrawSize: React.Dispatch<React.SetStateAction<number>>;
  eraserSize: number;
  setEraserSize: React.Dispatch<React.SetStateAction<number>>;
  selectedHoldId: string | null;
  setSelectedHoldId: React.Dispatch<React.SetStateAction<string | null>>;
  onCanvasInit: (width: number, height: number) => void;
  emitChange: (holds: BackendHold[]) => void;
  isFocused: boolean;
  containerRef: React.RefObject<HTMLDivElement | null>;
}

const generateId = () => Math.random().toString(36).substring(2, 9);

const COLORS: Record<HoldType, string> = {
  left: '#F25C05', // Ciemny pomarańcz
  right: '#FB923C', // Jasny pomarańcz
  foot: '#EAB308', // Żółty stopień
};

export function SchemeCanvas({
  bgImage, holds, setHolds, strokes, setStrokes, rects, setRects, eraserStrokes, setEraserStrokes,
  mode, currentHoldType, setCurrentHoldType, autoSwap, radius, setRadius, drawColor, drawSize, setDrawSize,
  eraserSize, setEraserSize, selectedHoldId, setSelectedHoldId, onCanvasInit, emitChange, isFocused, containerRef
}: SchemeCanvasProps) {

  // Canvas Refs
  const bgRef = useRef<HTMLImageElement>(null);
  const holdsCanvasRef = useRef<HTMLCanvasElement>(null);
  const drawCanvasRef = useRef<HTMLCanvasElement>(null);
  
  // Interaction State
  const [isDrawing, setIsDrawing] = useState(false);
  const [isDraggingReal, setIsDraggingReal] = useState(false);
  const [currentStroke, setCurrentStroke] = useState<Point[]>([]);
  const [currentRect, setCurrentRect] = useState<{startX: number, startY: number, endX: number, endY: number} | null>(null);
  const [draggedHoldId, setDraggedHoldId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState<{x: number, y: number} | null>(null);
  const [dragStartPos, setDragStartPos] = useState<{x: number, y: number} | null>(null);
  const [hoverPos, setHoverPos] = useState<Point | null>(null);

  const hexToRgba = (hex: string, alpha: number) => {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  };

  // --- RENDERING LOGIC ---
  const renderDrawings = useCallback(() => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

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

  }, [strokes, currentStroke, rects, currentRect, drawColor, drawSize, mode, eraserStrokes, eraserSize]);

  const renderHolds = useCallback(() => {
    if (!holdsCanvasRef.current) return;
    const canvas = holdsCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    let handCounter = 0;
    let footCounter = 0;
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

    holds.forEach(h => {
      const isSelected = h.id === selectedHoldId;
      const pxX = h.x * canvas.width;
      const pxY = h.y * canvas.height;
      const pxRadius = h.size * canvas.width;
      
      const scaleRatio = pxRadius / 20;

      ctx.beginPath();
      ctx.arc(pxX, pxY, pxRadius, 0, Math.PI * 2);
      
      ctx.lineWidth = Math.max(2, (isSelected ? 14 : 10) * scaleRatio);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(pxX, pxY, pxRadius, 0, Math.PI * 2);
      ctx.lineWidth = Math.max(1.5, (isSelected ? 10 : 6) * scaleRatio);
      
      if (isSelected) {
        ctx.shadowColor = COLORS[h.type];
        ctx.shadowBlur = 15 * scaleRatio;
      } else {
        ctx.shadowColor = 'rgba(255, 255, 255, 0.6)';
        ctx.shadowBlur = 6 * scaleRatio;
      }

      ctx.strokeStyle = COLORS[h.type] || '#FFFFFF';
      ctx.stroke();

      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;

      let label = '';
      if (h.type === 'foot') {
        label = alphabet[footCounter % 26];
        footCounter++;
      } else {
        label = (handCounter + 1).toString();
        handCounter++;
      }

      ctx.font = `bold ${Math.max(10, pxRadius * 0.9)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      
      ctx.lineWidth = Math.max(1, pxRadius * 0.15);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.strokeText(label, pxX, pxY);

      ctx.fillStyle = COLORS[h.type];
      ctx.fillText(label, pxX, pxY);
    });
  }, [holds, mode, selectedHoldId]);

  useEffect(() => {
    renderDrawings();
  }, [renderDrawings]);

  useEffect(() => {
    renderHolds();
  }, [renderHolds]);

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

  const handlePointerDown = (e: React.MouseEvent | React.TouchEvent) => {
    if (!bgImage || !holdsCanvasRef.current) return;
    const canvas = holdsCanvasRef.current;
    
    if (!isFocused) return;

    const pos = getPointerPos(e);

    if (mode === 'add-hold') {
      const holdX = pos.x / canvas.width;
      const holdY = pos.y / canvas.height;
      const holdSize = radius / canvas.width;

      const newHold: BackendHold = {
        id: generateId(),
        x: holdX,
        y: holdY,
        size: holdSize,
        angle: 0,
        type: currentHoldType
      };
      
      const newHolds = [...holds, newHold];
      setHolds(newHolds);
      emitChange(newHolds);

      if (autoSwap && currentHoldType !== 'foot') {
        setCurrentHoldType(prev => prev === 'left' ? 'right' : 'left');
      }
    } 
    else if (mode === 'draw-line' || mode === 'erase-draw') {
      setIsDrawing(true);
      setCurrentStroke([pos]);
    }
    else if (mode === 'draw-rect') {
      setIsDrawing(true);
      setCurrentRect({ startX: pos.x, startY: pos.y, endX: pos.x, endY: pos.y });
    }
    else if (mode === 'edit-hold') {
      let holdToSelect: string | null = null;
      let minDist = Infinity;
      
      holds.forEach(h => {
        const pxX = h.x * canvas.width;
        const pxY = h.y * canvas.height;
        const pxRadius = h.size * canvas.width;
        const dist = Math.sqrt(Math.pow(pos.x - pxX, 2) + Math.pow(pos.y - pxY, 2));
        if (dist <= pxRadius + 10 && dist < minDist) {
          minDist = dist;
          holdToSelect = h.id;
        }
      });

      if (holdToSelect) {
        setDraggedHoldId(holdToSelect);
        setSelectedHoldId(holdToSelect);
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
      let holdToDelete: string | null = null;
      let minDist = Infinity;

      holds.forEach(h => {
        const pxX = h.x * canvas.width;
        const pxY = h.y * canvas.height;
        const pxRadius = h.size * canvas.width;
        const dist = Math.sqrt(Math.pow(pos.x - pxX, 2) + Math.pow(pos.y - pxY, 2));
        if (dist <= pxRadius + 5 && dist < minDist) {
          minDist = dist;
          holdToDelete = h.id;
        }
      });

      if (holdToDelete) {
        const newHolds = holds.filter(h => h.id !== holdToDelete);
        setHolds(newHolds);
        emitChange(newHolds);
      }
    }
  };

  const handlePointerMove = (e: React.MouseEvent | React.TouchEvent) => {
    const pos = getPointerPos(e);
    setHoverPos(pos);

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
            return { ...h, x: (dragOffset.x + dx) / canvas.width, y: (dragOffset.y + dy) / canvas.height };
          }
          return h;
        }));
      }
    }
  };

  const handlePointerUp = () => {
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

    setIsDrawing(false);
    setIsDraggingReal(false);
  };

  const handlePointerLeave = () => {
    setHoverPos(null);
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
            backgroundColor: hexToRgba(COLORS[currentHoldType], 0.6),
            borderColor: COLORS[currentHoldType]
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
      style={{ touchAction: 'none' }}
      onMouseDown={handlePointerDown}
      onMouseMove={handlePointerMove}
      onMouseUp={handlePointerUp}
      onMouseLeave={handlePointerLeave}
      onTouchStart={handlePointerDown}
      onTouchMove={handlePointerMove}
      onTouchEnd={handlePointerUp}
    >
      {renderPreview()}
      <img 
        ref={bgRef}
        src={bgImage} 
        alt="Scheme Background" 
        className="w-full h-auto block select-none pointer-events-none rounded-xl"
        onLoad={(e) => {
          const img = e.target as HTMLImageElement;
          const nw = img.naturalWidth;
          const nh = img.naturalHeight;
          
          if (drawCanvasRef.current && holdsCanvasRef.current) {
            drawCanvasRef.current.width = nw;
            drawCanvasRef.current.height = nh;
            holdsCanvasRef.current.width = nw;
            holdsCanvasRef.current.height = nh;
            onCanvasInit(nw, nh);
            
            // Re-render
            renderDrawings();
            renderHolds();
          }
        }}
      />
      
      <canvas 
        ref={drawCanvasRef}
        className="absolute top-0 left-0 w-full h-full pointer-events-none rounded-xl"
      />
      
      <canvas 
        ref={holdsCanvasRef}
        className="absolute top-0 left-0 w-full h-full pointer-events-none rounded-xl"
      />
    </div>
  );
}
