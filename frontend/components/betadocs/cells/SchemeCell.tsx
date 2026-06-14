"use client";

import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Upload } from 'lucide-react';
import { cn } from '@/lib/utils';
import { RouteScheme, Hold as BackendHold, HoldType } from '@/types/betadocs';
import { SchemeToolMenu, Mode } from './scheme/SchemeToolMenu';
import { SchemeOptionMenu } from './scheme/SchemeOptionMenu';
import { SchemeCanvas, Stroke, Rect } from './scheme/SchemeCanvas';

interface SchemeCellProps {
  isFocused: boolean;
  onStatusChange?: (status: {title: string, hint: string} | null) => void;
  initialData?: RouteScheme;
  onChange?: (data: RouteScheme) => void;
}

export function SchemeCell({ isFocused, onStatusChange, initialData, onChange }: SchemeCellProps) {
  const [bgImage, setBgImage] = useState<string | null>(initialData?.image_url || null);
  const [mounted, setMounted] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  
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
  const [holds, setHolds] = useState<BackendHold[]>(initialData?.holds || []);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [rects, setRects] = useState<Rect[]>([]);
  const [eraserStrokes, setEraserStrokes] = useState<Stroke[]>([]);
  const [selectedHoldId, setSelectedHoldId] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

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

  const processImageFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      alert("Proszę wybrać plik graficzny (zdjęcie).");
      return;
    }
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
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processImageFile(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processImageFile(file);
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
  }, [mode, isFocused, bgImage]);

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

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const preventDefault = (e: TouchEvent) => e.preventDefault();
    el.addEventListener('touchmove', preventDefault, { passive: false });
    return () => el.removeEventListener('touchmove', preventDefault);
  }, [bgImage]);

  return (
    <div className="w-full flex flex-col relative group/scheme">
      
      {mounted && bgImage && isFocused && createPortal(
        <div className="scheme-menu">
          <SchemeToolMenu 
            mode={mode} 
            setMode={setMode} 
            onClearAll={() => {
              if (window.confirm("Czy na pewno chcesz usunąć wszystko ze schematu? Tej operacji nie można cofnąć.")) {
                setStrokes([]); setRects([]); setHolds([]); setEraserStrokes([]); setSelectedHoldId(null); 
                emitChange([]);
              }
            }} 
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
        ref={containerRef}
        className={cn(
          "relative w-full rounded-none md:rounded-xl overflow-hidden bg-flash-bg-secondary/30 transition-all",
          !bgImage ? cn(
            "border-b-2 md:border-2 border-dashed min-h-[400px] flex items-center justify-center w-full",
            isDragging ? "border-flash-primary bg-flash-primary/5" : "border-flash-border"
          ) : "h-fit"
        )}
        onDragOver={!bgImage ? handleDragOver : undefined}
        onDragLeave={!bgImage ? handleDragLeave : undefined}
        onDrop={!bgImage ? handleDrop : undefined}
      >
        {isDragging && !bgImage && <div className="absolute inset-0 z-10" />}
        {!bgImage ? (
          <label className="flex flex-col items-center gap-3 cursor-pointer p-6 md:p-8 hover:bg-flash-bg-secondary/50 transition-colors rounded-none md:rounded-xl w-full h-full justify-center relative z-20">
            <div className="p-4 bg-flash-bg-secondary rounded-full">
              <Upload className="w-8 h-8 text-flash-primary" />
            </div>
            <div className="text-center">
              <p className="font-semibold text-flash-text">Wgraj zdjęcie balda</p>
              <p className="text-sm text-flash-text-muted">Kliknij, lub przeciągnij i upuść plik</p>
            </div>
            <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
          </label>
        ) : (
          <SchemeCanvas
            bgImage={bgImage}
            holds={holds} setHolds={setHolds}
            strokes={strokes} setStrokes={setStrokes}
            rects={rects} setRects={setRects}
            eraserStrokes={eraserStrokes} setEraserStrokes={setEraserStrokes}
            mode={mode}
            currentHoldType={currentHoldType} setCurrentHoldType={setCurrentHoldType}
            autoSwap={autoSwap}
            radius={radius} setRadius={setRadius}
            drawColor={drawColor} drawSize={drawSize} setDrawSize={setDrawSize}
            eraserSize={eraserSize} setEraserSize={setEraserSize}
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
  );
}
