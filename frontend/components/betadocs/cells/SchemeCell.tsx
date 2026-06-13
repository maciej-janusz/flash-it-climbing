"use client";

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { 
  Upload, MousePointer2, Eraser, Edit3, 
  Trash2, Square, CircleDot, Repeat, XCircle
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

import { RouteScheme, Hold as BackendHold, HoldType } from '@/types/betadocs';

type Mode = 'add-hold' | 'draw-line' | 'draw-rect' | 'edit-hold' | 'delete-hold' | 'erase-draw';

interface Point { x: number; y: number }

interface SchemeCellProps {
  isFocused: boolean;
  onStatusChange?: (status: {title: string, hint: string} | null) => void;
  initialData?: RouteScheme;
  onChange?: (data: RouteScheme) => void;
}

interface Stroke {
  id: string;
  points: Point[];
  color: string;
  width: number;
}

interface Rect {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  width: number;
}

const generateId = () => Math.random().toString(36).substring(2, 9);

const COLORS: Record<HoldType, string> = {
  left: '#F25C05', // Ciemny pomarańcz
  right: '#FB923C', // Jasny pomarańcz
  foot: '#EAB308', // Żółty stopień
};

export function SchemeCell({ isFocused, onStatusChange, initialData, onChange }: SchemeCellProps) {
  const [bgImage, setBgImage] = useState<string | null>(initialData?.image_url || null);
  
  // Toolbar State
  const [mode, setMode] = useState<Mode>('add-hold');
  const [currentHoldType, setCurrentHoldType] = useState<HoldType>('left');
  const [autoSwap, setAutoSwap] = useState(true);
  const [radius, setRadius] = useState(15);
  
  const [drawColor, setDrawColor] = useState<string>('#FFFFFF');
  const [drawSize, setDrawSize] = useState<number>(3);
  const [eraserSize, setEraserSize] = useState<number>(20);

  // Scheme Data State
  const [holds, setHolds] = useState<BackendHold[]>(initialData?.holds || []);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [rects, setRects] = useState<Rect[]>([]);
  const [eraserStrokes, setEraserStrokes] = useState<Stroke[]>([]);

  // Canvas Refs
  const containerRef = useRef<HTMLDivElement>(null);
  const bgRef = useRef<HTMLImageElement>(null);
  const holdsCanvasRef = useRef<HTMLCanvasElement>(null);
  const drawCanvasRef = useRef<HTMLCanvasElement>(null);
  
  // Interaction State
  const [isDrawing, setIsDrawing] = useState(false);
  const [isDraggingReal, setIsDraggingReal] = useState(false);
  const [currentStroke, setCurrentStroke] = useState<Point[]>([]);
  const [currentRect, setCurrentRect] = useState<{startX: number, startY: number, endX: number, endY: number} | null>(null);
  
  const [draggedHoldId, setDraggedHoldId] = useState<string | null>(null);
  const [selectedHoldId, setSelectedHoldId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState<{x: number, y: number} | null>(null);
  const [dragStartPos, setDragStartPos] = useState<{x: number, y: number} | null>(null);
  const [mounted, setMounted] = useState(false);

  const emitChange = (newHolds: BackendHold[]) => {
    if (onChange) {
      onChange({
        item_type: 'scheme',
        image_url: bgImage || '',
        holds: newHolds,
        height: 0,
        width: 0,
        canvas_url: null
      });
    }
  };

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setBgImage(url);
      if (onChange) {
        onChange({
          item_type: 'scheme',
          image_url: url,
          height: 0,
          width: 0,
          holds: holds,
          canvas_url: null
        });
      }
    }
  };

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

    ctx.globalCompositeOperation = 'source-over';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    strokes.forEach(stroke => {
      if (stroke.points.length < 2) return;
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.width;
      ctx.beginPath();
      ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
      for (let i = 1; i < stroke.points.length; i++) {
        ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
      }
      ctx.stroke();
    });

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

    rects.forEach(r => {
      ctx.fillStyle = hexToRgba(r.color, 0.3);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.width;
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeRect(r.x, r.y, r.w, r.h);
    });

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

    // ERASING
    ctx.globalCompositeOperation = 'destination-out';
    eraserStrokes.forEach(stroke => {
      if (stroke.points.length < 2) return;
      ctx.lineWidth = stroke.width;
      ctx.strokeStyle = 'rgba(0,0,0,1)';
      ctx.beginPath();
      ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
      for (let i = 1; i < stroke.points.length; i++) {
        ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
      }
      ctx.stroke();
    });

    if (mode === 'erase-draw' && currentStroke.length > 1) {
      ctx.lineWidth = eraserSize;
      ctx.strokeStyle = 'rgba(0,0,0,1)';
      ctx.beginPath();
      ctx.moveTo(currentStroke[0].x, currentStroke[0].y);
      for (let i = 1; i < currentStroke.length; i++) {
        ctx.lineTo(currentStroke[i].x, currentStroke[i].y);
      }
      ctx.stroke();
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

      ctx.beginPath();
      ctx.arc(pxX, pxY, pxRadius, 0, Math.PI * 2);
      
      ctx.lineWidth = isSelected ? 10 : 8;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(pxX, pxY, pxRadius, 0, Math.PI * 2);
      ctx.lineWidth = isSelected ? 6 : 4;
      
      if (isSelected) {
        ctx.shadowColor = COLORS[h.type];
        ctx.shadowBlur = 15;
      } else {
        ctx.shadowColor = 'rgba(255, 255, 255, 0.6)';
        ctx.shadowBlur = 6;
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
      
      ctx.lineWidth = 4;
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
    if (!isDrawing || !holdsCanvasRef.current) return;
    const canvas = holdsCanvasRef.current;
    const pos = getPointerPos(e);

    if (mode === 'draw-line' || mode === 'erase-draw') {
      setCurrentStroke(prev => [...prev, pos]);
    }
    else if (mode === 'draw-rect' && currentRect) {
      setCurrentRect({ ...currentRect, endX: pos.x, endY: pos.y });
    }
    else if (mode === 'edit-hold' && draggedHoldId && dragStartPos && dragOffset) {
      const h = holds.find(ho => ho.id === draggedHoldId);
      if (h) {
        const holdPxX = h.x * canvas.width;
        const holdPxY = h.y * canvas.height;
        if (Math.abs(pos.x - holdPxX) > 3 || Math.abs(pos.y - holdPxY) > 3) {
          setIsDraggingReal(true);
        }
      }
      
      if (isDraggingReal) {
        const newHolds = holds.map(h => {
          if (h.id === draggedHoldId && dragOffset && dragStartPos) {
            const dx = pos.x - dragStartPos.x;
            const dy = pos.y - dragStartPos.y;
            return { ...h, x: (dragOffset.x + dx) / canvas.width, y: (dragOffset.y + dy) / canvas.height };
          }
          return h;
        });
        setHolds(newHolds);
        emitChange(newHolds);
      }
    }
  };

  const handlePointerUp = () => {
    if (!isDrawing) return;

    if (mode === 'draw-line' && currentStroke.length > 1) {
      setStrokes(prev => [...prev, { id: generateId(), points: currentStroke, color: drawColor, width: drawSize }]);
      setCurrentStroke([]);
    }
    else if (mode === 'erase-draw' && currentStroke.length > 1) {
      setEraserStrokes(prev => [...prev, { id: generateId(), points: currentStroke, color: 'erase', width: eraserSize }]);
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
          width: drawSize
        }]);
      }
      setCurrentRect(null);
    }
    else if (mode === 'edit-hold') {
      setDraggedHoldId(null);
    }

    setIsDrawing(false);
  };

  const getModeInfo = () => {
    switch(mode) {
      case 'add-hold': return { title: 'Dodawanie Chwytów', hint: 'Kliknij na zdjęcie, aby dodać' };
      case 'draw-line': return { title: 'Rysowanie Linii', hint: 'Przeciągnij myszą, aby narysować' };
      case 'draw-rect': return { title: 'Rysowanie Stref', hint: 'Przeciągnij, aby stworzyć strefę' };
      case 'edit-hold': return { title: 'Edycja', hint: 'Przesuń chwyt lub kliknij, by edytować' };
      case 'delete-hold': return { title: 'Usuwanie Chwytów', hint: 'Kliknij na chwyt, aby usunąć' };
      case 'erase-draw': return { title: 'Gumka', hint: 'Przeciągnij po rysunkach, aby zmazać' };
      default: return { title: '', hint: '' };
    }
  };
  const modeInfo = getModeInfo();

  useEffect(() => {
    if (onStatusChange) {
      if (isFocused && bgImage) {
        onStatusChange(modeInfo);
      } else if (isFocused && !bgImage) {
        onStatusChange({ title: 'Wgrywanie Zdjęcia', hint: 'Wybierz plik ze schematem' });
      } else {
        onStatusChange(null);
      }
    }
  }, [mode, isFocused, bgImage]); // Intentionally omitting modeInfo and onStatusChange to prevent loops

  // Update selected hold attributes
  const updateSelectedHold = (updates: Partial<BackendHold>) => {
    if (!selectedHoldId) return;
    const newHolds = holds.map(h => h.id === selectedHoldId ? { ...h, ...updates } : h);
    setHolds(newHolds);
    emitChange(newHolds);
  };

  // Move selected hold order (swap with nearest of same category: hand <-> hand, foot <-> foot)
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

    if (targetIdx === -1) return; // Cannot move further in this direction

    const newHolds = [...holds];
    [newHolds[idx], newHolds[targetIdx]] = [newHolds[targetIdx], newHolds[idx]];
    
    setHolds(newHolds);
    emitChange(newHolds);
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const preventDefault = (e: TouchEvent) => e.preventDefault();
    el.addEventListener('touchmove', preventDefault, { passive: false });
    return () => el.removeEventListener('touchmove', preventDefault);
  }, [bgImage]);


  return (
    <div className="w-full flex flex-col relative group/scheme">
      
      {/* PORTALLED MENUBARS TO GUARANTEE FIXED POSITION */}
      {mounted && bgImage && isFocused && createPortal(
        <div className="scheme-menu">
          {/* Menu 1 (Left / Bottom) - Tool Selection */}
          <div className="fixed z-[9999] bottom-4 left-1/2 -translate-x-1/2 md:bottom-auto md:left-6 md:top-24 md:translate-x-0 md:translate-y-0 flex flex-row md:flex-col gap-2 bg-flash-bg-secondary/95 backdrop-blur-md border border-flash-border rounded-xl p-2 shadow-flash-card animate-fade-in w-max overflow-x-auto md:overflow-visible">
            <ToolbarBtn active={mode === 'add-hold'} onClick={() => setMode('add-hold')} icon={<CircleDot />} title="Dodaj chwyty" />
            <ToolbarBtn active={mode === 'edit-hold'} onClick={() => setMode('edit-hold')} icon={<MousePointer2 />} title="Edytuj (Przesuń/Właściwości)" />
            <ToolbarBtn active={mode === 'delete-hold'} onClick={() => setMode('delete-hold')} icon={<Trash2 />} title="Usuń chwyt" />
            
            <div className="hidden md:block w-full h-px bg-flash-border/50 my-1"></div>
            <div className="md:hidden w-px h-full bg-flash-border/50 mx-1"></div>

            <ToolbarBtn active={mode === 'draw-line'} onClick={() => setMode('draw-line')} icon={<Edit3 />} title="Rysuj linię" />
            <ToolbarBtn active={mode === 'draw-rect'} onClick={() => setMode('draw-rect')} icon={<Square />} title="Rysuj strefę" />
            <ToolbarBtn active={mode === 'erase-draw'} onClick={() => setMode('erase-draw')} icon={<Eraser />} title="Gumka do rysunków" />
            
            <div className="hidden md:block w-full h-px bg-flash-border/50 my-1"></div>
            <div className="md:hidden w-px h-full bg-flash-border/50 mx-1"></div>

            <button 
              onClick={() => { 
                if (window.confirm("Czy na pewno chcesz usunąć wszystko ze schematu? Tej operacji nie można cofnąć.")) {
                  setStrokes([]); setRects([]); setHolds([]); setEraserStrokes([]); setSelectedHoldId(null); 
                  emitChange([]);
                }
              }} 
              title="Wyczyść całkowicie wszystko"
              className="p-3 rounded-lg transition-colors flex items-center justify-center text-red-400 hover:text-red-300 hover:bg-red-500/10"
            >
              <XCircle className="w-5 h-5" />
            </button>
          </div>

          {/* Menu 2 (Right / Top) - Options (Slim version) */}
          <div className="fixed z-[9999] top-4 left-1/2 -translate-x-1/2 md:left-auto md:right-6 md:top-24 md:translate-x-0 md:translate-y-0 flex flex-row md:flex-col gap-3 bg-flash-bg-secondary/95 backdrop-blur-md border border-flash-border rounded-xl p-2 shadow-flash-card animate-fade-in w-max overflow-x-auto md:overflow-visible items-center">
            
            {/* Contextual Options for Add Hold */}
            {mode === 'add-hold' && (
              <>
                <button 
                  onClick={() => setCurrentHoldType('left')} 
                  title="Lewa ręka"
                  className={cn("w-8 h-8 rounded-full border-2 flex items-center justify-center font-bold text-xs transition-all", currentHoldType === 'left' ? "border-flash-primary text-flash-primary shadow-flash-glow scale-110" : "border-flash-border text-flash-text-muted hover:border-flash-primary/50")}
                >
                  L
                </button>
                <button 
                  onClick={() => setCurrentHoldType('right')} 
                  title="Prawa ręka"
                  className={cn("w-8 h-8 rounded-full border-2 flex items-center justify-center font-bold text-xs transition-all", currentHoldType === 'right' ? "border-[#FB923C] text-[#FB923C] shadow-[0_0_10px_rgba(251,146,60,0.3)] scale-110" : "border-flash-border text-flash-text-muted hover:border-[#FB923C]/50")}
                >
                  P
                </button>
                <button 
                  onClick={() => setCurrentHoldType('foot')} 
                  title="Stopień"
                  className={cn("w-8 h-8 rounded-full border-2 flex items-center justify-center font-bold text-xs transition-all", currentHoldType === 'foot' ? "border-yellow-500 text-yellow-500 shadow-[0_0_10px_rgba(234,179,8,0.3)] scale-110" : "border-flash-border text-flash-text-muted hover:border-yellow-500/50")}
                >
                  S
                </button>

                <div className="hidden md:block w-full h-px bg-flash-border/50 my-1"></div>
                <div className="md:hidden w-px h-full bg-flash-border/50 mx-1"></div>

                <button
                  onClick={() => setAutoSwap(!autoSwap)}
                  title={autoSwap ? "Auto-zmiana wł." : "Auto-zmiana wył."}
                  className={cn("p-2 rounded-lg transition-colors flex items-center justify-center", autoSwap ? "text-flash-primary bg-flash-primary/10" : "text-flash-text-muted hover:text-white")}
                >
                  <Repeat className="w-5 h-5" />
                </button>

                <div className="hidden md:block w-full h-px bg-flash-border/50 my-1"></div>
                <div className="md:hidden w-px h-full bg-flash-border/50 mx-1"></div>

                <div className="flex md:flex-col items-center gap-2 group relative" title="Rozmiar chwytu">
                  <span className="text-[10px] text-flash-text-muted uppercase font-bold">{radius}px</span>
                  <input 
                    type="range" min="10" max="300" value={radius} 
                    onChange={e => setRadius(Number(e.target.value))} 
                    className="accent-flash-primary md:h-24 md:w-2"
                    style={{ writingMode: 'vertical-lr', WebkitAppearance: 'slider-vertical' } as React.CSSProperties}
                  />
                </div>
              </>
            )}

            {/* Contextual Options for Edit Hold */}
            {mode === 'edit-hold' && (
              <>
                {selectedHoldId ? (() => {
                  const sHold = holds.find(h => h.id === selectedHoldId);
                  if (!sHold) return null;
                  return (
                    <>
                      <button 
                        onClick={() => updateSelectedHold({ type: 'left' })} 
                        className={cn("w-8 h-8 rounded-full border-2 flex items-center justify-center font-bold text-xs transition-all", sHold.type === 'left' ? "border-flash-primary text-flash-primary shadow-flash-glow scale-110" : "border-flash-border text-flash-text-muted hover:border-flash-primary/50")}
                      >L</button>
                      <button 
                        onClick={() => updateSelectedHold({ type: 'right' })} 
                        className={cn("w-8 h-8 rounded-full border-2 flex items-center justify-center font-bold text-xs transition-all", sHold.type === 'right' ? "border-[#FB923C] text-[#FB923C] shadow-[0_0_10px_rgba(251,146,60,0.3)] scale-110" : "border-flash-border text-flash-text-muted hover:border-[#FB923C]/50")}
                      >P</button>
                      <button 
                        onClick={() => updateSelectedHold({ type: 'foot' })} 
                        className={cn("w-8 h-8 rounded-full border-2 flex items-center justify-center font-bold text-xs transition-all", sHold.type === 'foot' ? "border-yellow-500 text-yellow-500 shadow-[0_0_10px_rgba(234,179,8,0.3)] scale-110" : "border-flash-border text-flash-text-muted hover:border-yellow-500/50")}
                      >S</button>
                      
                      <div className="hidden md:block w-full h-px bg-flash-border/50 my-1"></div>
                      <div className="md:hidden w-px h-full bg-flash-border/50 mx-1"></div>

                      <div className="flex flex-col gap-1 items-center" title="Zmień numer chwytu">
                        <button onClick={() => moveHoldOrder(-1)} className="p-1 rounded text-flash-text-muted hover:text-white hover:bg-flash-bg transition-colors font-bold text-lg leading-none">
                          -
                        </button>
                        <span className="text-[10px] font-bold text-flash-text-muted uppercase text-center leading-none">Num</span>
                        <button onClick={() => moveHoldOrder(1)} className="p-1 rounded text-flash-text-muted hover:text-white hover:bg-flash-bg transition-colors font-bold text-lg leading-none">
                          +
                        </button>
                      </div>
                      
                      <div className="hidden md:block w-full h-px bg-flash-border/50 my-1"></div>
                      <div className="md:hidden w-px h-full bg-flash-border/50 mx-1"></div>
                      
                      <div className="flex md:flex-col items-center gap-2 group relative" title="Rozmiar chwytu">
                        <span className="text-[10px] text-flash-text-muted uppercase font-bold">{Math.round(sHold.size * (holdsCanvasRef.current?.width || 800))}px</span>
                        <input 
                          type="range" min="10" max="300" value={sHold.size * (holdsCanvasRef.current?.width || 800)} 
                          onChange={e => {
                            if (holdsCanvasRef.current) {
                              updateSelectedHold({ size: Number(e.target.value) / holdsCanvasRef.current.width })
                            }
                          }} 
                          className="accent-flash-primary md:h-24 md:w-2"
                          style={{ writingMode: 'vertical-lr', WebkitAppearance: 'slider-vertical' } as React.CSSProperties}
                        />
                      </div>
                    </>
                  );
                })() : (
                  <div className="p-2 flex items-center justify-center text-flash-text-muted">
                    <MousePointer2 className="w-5 h-5 opacity-50" />
                  </div>
                )}
              </>
            )}

            {/* Contextual Options for Drawing */}
            {(mode === 'draw-line' || mode === 'draw-rect') && (
              <>
                <div className="relative group rounded-full overflow-hidden w-8 h-8 border-2 border-flash-border hover:border-white transition-colors cursor-pointer" title="Wybierz kolor">
                  <input 
                    type="color" 
                    value={drawColor}
                    onChange={e => setDrawColor(e.target.value)}
                    className="absolute -top-2 -left-2 w-12 h-12 cursor-pointer appearance-none border-0 p-0 bg-transparent"
                  />
                </div>

                <div className="hidden md:block w-full h-px bg-flash-border/50 my-1"></div>
                <div className="md:hidden w-px h-full bg-flash-border/50 mx-1"></div>

                <div className="flex md:flex-col items-center gap-2" title="Grubość pędzla">
                  <span className="text-[10px] text-flash-text-muted uppercase font-bold">{drawSize}px</span>
                  <input 
                    type="range" min="1" max="100" value={drawSize} 
                    onChange={e => setDrawSize(Number(e.target.value))} 
                    className="accent-flash-primary md:h-24 md:w-2"
                    style={{ writingMode: 'vertical-lr', WebkitAppearance: 'slider-vertical' } as React.CSSProperties}
                  />
                </div>
              </>
            )}

            {/* Contextual Options for Erasing Drawings */}
            {mode === 'erase-draw' && (
              <>
                <div className="flex md:flex-col items-center gap-2" title="Grubość gumki">
                  <span className="text-[10px] text-flash-text-muted uppercase font-bold">{eraserSize}px</span>
                  <input 
                    type="range" min="5" max="300" value={eraserSize} 
                    onChange={e => setEraserSize(Number(e.target.value))} 
                    className="accent-flash-primary md:h-24 md:w-2"
                    style={{ writingMode: 'vertical-lr', WebkitAppearance: 'slider-vertical' } as React.CSSProperties}
                  />
                </div>
              </>
            )}

            {/* Empty state for layout consistency */}
            {mode === 'delete-hold' && (
               <div className="p-2 flex items-center justify-center text-flash-text-muted">
                 <Trash2 className="w-5 h-5 opacity-50" />
               </div>
            )}
          </div>
        </div>,
        document.body
      )}

      {/* CONTENT AREA */}
      <div 
        ref={containerRef}
        className={cn(
          "relative w-full rounded-xl overflow-hidden bg-flash-bg-secondary/30",
          !bgImage ? "border-2 border-dashed border-flash-border min-h-[400px] flex items-center justify-center w-full" : "h-fit"
        )}
        style={{ touchAction: 'none' }}
        onMouseDown={handlePointerDown}
        onMouseMove={handlePointerMove}
        onMouseUp={handlePointerUp}
        onMouseLeave={handlePointerUp}
        onTouchStart={handlePointerDown}
        onTouchMove={handlePointerMove}
        onTouchEnd={handlePointerUp}
      >
        {!bgImage ? (
          <label className="flex flex-col items-center gap-3 cursor-pointer p-8 hover:bg-flash-bg-secondary/50 transition-colors rounded-xl w-full h-full justify-center">
            <div className="p-4 bg-flash-bg-secondary rounded-full">
              <Upload className="w-8 h-8 text-flash-primary" />
            </div>
            <div className="text-center">
              <p className="font-semibold text-flash-text">Wgraj zdjęcie balda</p>
              <p className="text-sm text-flash-text-muted mt-1">Kliknij, aby wybrać plik</p>
            </div>
            <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
          </label>
        ) : (
          <>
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
                  
                  // Adjust default tools sizes based on image size to feel normal
                  const scale = nw / 800; // Assuming 800px was our baseline
                  setRadius(Math.round(15 * scale));
                  setDrawSize(Math.round(3 * scale));
                  setEraserSize(Math.round(20 * scale));
                  
                  renderDrawings();
                  renderHolds();
                }
                setHolds([...holds]);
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
          </>
        )}
      </div>

    </div>
  );
}

function ToolbarBtn({ icon, title, active, onClick }: { icon: React.ReactNode, title: string, active: boolean, onClick: () => void }) {
  return (
    <button
      onClick={(e) => { e.preventDefault(); onClick(); }}
      title={title}
      className={cn(
        "p-3 rounded-lg transition-colors flex items-center justify-center shrink-0",
        active ? "bg-flash-primary/20 text-flash-primary border border-flash-primary/50 shadow-[0_0_10px_rgba(242,92,5,0.2)]" : "bg-transparent border border-transparent text-flash-text-muted hover:text-white hover:bg-flash-border/50"
      )}
    >
      {React.cloneElement(icon as React.ReactElement<{className?: string}>, { className: "w-6 h-6" })}
    </button>
  );
}
