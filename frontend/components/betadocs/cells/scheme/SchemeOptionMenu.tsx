import React from 'react';
import { Repeat, MousePointer2 } from 'lucide-react';
import { cn } from "@/lib/utils/utils";
import { HoldType, Hold as BackendHold } from '@/types/betadocs';
import { Mode } from './SchemeToolMenu';
import { useTranslations } from 'next-intl';

interface SchemeOptionMenuProps {
  mode: Mode;
  currentHoldType: HoldType;
  setCurrentHoldType: (type: HoldType) => void;
  autoSwap: boolean;
  setAutoSwap: (val: boolean) => void;
  radius: number;
  setRadius: (val: number) => void;
  selectedHoldId: string | null;
  holds: BackendHold[];
  updateSelectedHold: (updates: Partial<BackendHold>) => void;
  moveHoldOrder: (dir: -1 | 1) => void;
  canvasWidth: number;
  drawSize: number;
  setDrawSize: (val: number) => void;
  drawColor: string;
  setDrawColor: (val: string) => void;
  eraserSize: number;
  setEraserSize: (val: number) => void;
}

export function SchemeOptionMenu({
  mode, currentHoldType, setCurrentHoldType, autoSwap, setAutoSwap,
  radius, setRadius, selectedHoldId, holds, updateSelectedHold,
  moveHoldOrder, canvasWidth, drawSize, setDrawSize, drawColor, setDrawColor,
  eraserSize, setEraserSize
}: SchemeOptionMenuProps) {
  const PRESET_COLORS = ['#FFFFFF', '#EF4444', '#3B82F6', '#10B981', '#F59E0B', '#A855F7'];
  const t = useTranslations('BetaDocs');

  const hasOptions = mode !== 'delete-hold';

  if (!hasOptions) {
    return null;
  }

  const getHoldLabel = (id: string) => {
    let handCounter = 0;
    let footCounter = 0;
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    for (const h of holds) {
      if (h.type === 'foot') {
        if (h.id === id) return alphabet[footCounter % 26];
        footCounter++;
      } else {
        if (h.id === id) return (handCounter + 1).toString();
        handCounter++;
      }
    }
    return '';
  };

  const canMove = (id: string, direction: -1 | 1) => {
    const idx = holds.findIndex(h => h.id === id);
    if (idx === -1) return false;
    const isFoot = holds[idx].type === 'foot';
    
    if (direction === -1) {
      for (let i = idx - 1; i >= 0; i--) {
        if ((holds[i].type === 'foot') === isFoot) return true;
      }
    } else {
      for (let i = idx + 1; i < holds.length; i++) {
        if ((holds[i].type === 'foot') === isFoot) return true;
      }
    }
    return false;
  };

  return (
    <div className="fixed z-[9999] bottom-6 inset-x-0 mx-auto w-max max-w-[calc(100vw-2rem)] h-14 md:h-auto md:w-14 md:bottom-auto md:top-24 md:inset-x-auto md:mx-0 md:right-6 md:translate-x-0 flex flex-row md:flex-col gap-2 bg-flash-bg-secondary/70 backdrop-blur-xl border border-white/10 rounded-[2rem] md:rounded-2xl p-2 shadow-2xl animate-fade-in overflow-x-auto md:overflow-visible items-center justify-start md:justify-center [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {/* Contextual Options for Add Hold */}
      {mode === 'add-hold' && (
        <>
          <button 
            onClick={() => setCurrentHoldType('left')} 
            title={t('scheme_opt_left')}
            className={cn("w-8 h-8 shrink-0 rounded-full border-2 flex items-center justify-center font-bold text-xs transition-all", currentHoldType === 'left' ? "border-flash-primary text-flash-primary shadow-flash-glow scale-110" : "border-flash-border text-flash-text-muted hover:border-flash-primary/50")}
          >L</button>
          <button 
            onClick={() => setCurrentHoldType('right')} 
            title={t('scheme_opt_right')}
            className={cn("w-8 h-8 shrink-0 rounded-full border-2 flex items-center justify-center font-bold text-xs transition-all", currentHoldType === 'right' ? "border-[#FB923C] text-[#FB923C] shadow-[0_0_10px_rgba(251,146,60,0.3)] scale-110" : "border-flash-border text-flash-text-muted hover:border-[#FB923C]/50")}
          >R</button>
          <button 
            onClick={() => setCurrentHoldType('foot')} 
            title={t('scheme_opt_foot')}
            className={cn("w-8 h-8 shrink-0 rounded-full border-2 flex items-center justify-center font-bold text-xs transition-all", currentHoldType === 'foot' ? "border-yellow-500 text-yellow-500 shadow-[0_0_10px_rgba(234,179,8,0.3)] scale-110" : "border-flash-border text-flash-text-muted hover:border-yellow-500/50")}
          >F</button>

          <div className="hidden md:block w-full h-px bg-flash-border/50 my-1"></div>
          <div className="md:hidden w-px h-full bg-flash-border/50 mx-1"></div>

          <button
            onClick={() => setAutoSwap(!autoSwap)}
            title={autoSwap ? t('scheme_opt_auto_on') : t('scheme_opt_auto_off')}
            className={cn("p-2 shrink-0 rounded-3xl md:rounded-lg transition-colors flex items-center justify-center", autoSwap ? "text-flash-primary bg-flash-primary/10" : "text-flash-text-muted hover:text-white")}
          >
            <Repeat className="w-5 h-5" />
          </button>

          <div className="hidden md:block w-full h-px bg-flash-border/50 my-1"></div>
          <div className="md:hidden w-px h-full bg-flash-border/50 mx-1"></div>

          <div className="flex md:flex-col items-center gap-2 group relative shrink-0" title={t('scheme_opt_hold_size')}>
            <span className="text-[10px] text-flash-text-muted uppercase font-bold">{radius}px</span>
            <input 
              type="range" min="10" max="300" value={radius} 
              onChange={e => setRadius(Number(e.target.value))} 
              className="accent-flash-primary hidden md:block md:h-24 md:w-2"
              style={{ writingMode: 'vertical-lr', WebkitAppearance: 'slider-vertical' } as React.CSSProperties}
            />
            <input 
              type="range" min="10" max="300" value={radius} 
              onChange={e => setRadius(Number(e.target.value))} 
              className="accent-flash-primary md:hidden w-24 h-2"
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
                  className={cn("w-8 h-8 shrink-0 rounded-full border-2 flex items-center justify-center font-bold text-xs transition-all", sHold.type === 'left' ? "border-flash-primary text-flash-primary shadow-flash-glow scale-110" : "border-flash-border text-flash-text-muted hover:border-flash-primary/50")}
                >L</button>
                <button 
                  onClick={() => updateSelectedHold({ type: 'right' })} 
                  className={cn("w-8 h-8 shrink-0 rounded-full border-2 flex items-center justify-center font-bold text-xs transition-all", sHold.type === 'right' ? "border-[#FB923C] text-[#FB923C] shadow-[0_0_10px_rgba(251,146,60,0.3)] scale-110" : "border-flash-border text-flash-text-muted hover:border-[#FB923C]/50")}
                >R</button>
                <button 
                  onClick={() => updateSelectedHold({ type: 'foot' })} 
                  className={cn("w-8 h-8 shrink-0 rounded-full border-2 flex items-center justify-center font-bold text-xs transition-all", sHold.type === 'foot' ? "border-yellow-500 text-yellow-500 shadow-[0_0_10px_rgba(234,179,8,0.3)] scale-110" : "border-flash-border text-flash-text-muted hover:border-yellow-500/50")}
                >F</button>
                
                <div className="hidden md:block w-full h-px bg-flash-border/50 my-1"></div>
                <div className="md:hidden w-px h-full bg-flash-border/50 mx-1"></div>

                <div className="flex flex-col md:flex-col gap-1 items-center shrink-0" title={t('scheme_opt_change_number')}>
                  <button 
                    onClick={() => moveHoldOrder(-1)} 
                    disabled={!canMove(selectedHoldId, -1)}
                    className={cn(
                      "p-1 rounded font-bold text-lg leading-none transition-colors",
                      canMove(selectedHoldId, -1) ? "text-flash-text-muted hover:text-white hover:bg-flash-bg" : "text-flash-text-disabled opacity-30 cursor-not-allowed"
                    )}
                  >-</button>
                  <span className="text-[10px] font-bold text-flash-text-muted uppercase text-center leading-none">
                    {getHoldLabel(selectedHoldId)}
                  </span>
                  <button 
                    onClick={() => moveHoldOrder(1)} 
                    disabled={!canMove(selectedHoldId, 1)}
                    className={cn(
                      "p-1 rounded font-bold text-lg leading-none transition-colors",
                      canMove(selectedHoldId, 1) ? "text-flash-text-muted hover:text-white hover:bg-flash-bg" : "text-flash-text-disabled opacity-30 cursor-not-allowed"
                    )}
                  >+</button>
                </div>
                
                <div className="hidden md:block w-full h-px bg-flash-border/50 my-1"></div>
                <div className="md:hidden w-px h-full bg-flash-border/50 mx-1"></div>
                
                <div className="flex md:flex-col items-center gap-2 group relative shrink-0" title={t('scheme_opt_hold_size')}>
                  <span className="text-[10px] text-flash-text-muted uppercase font-bold">{Math.round(sHold.size * (canvasWidth || 800))}px</span>
                  <input 
                    type="range" min="10" max="300" value={sHold.size * (canvasWidth || 800)} 
                    onChange={e => {
                      if (canvasWidth) {
                        updateSelectedHold({ size: Number(e.target.value) / canvasWidth })
                      }
                    }} 
                    className="accent-flash-primary hidden md:block md:h-24 md:w-2"
                    style={{ writingMode: 'vertical-lr', WebkitAppearance: 'slider-vertical' } as React.CSSProperties}
                  />
                  <input 
                    type="range" min="10" max="300" value={sHold.size * (canvasWidth || 800)} 
                    onChange={e => {
                      if (canvasWidth) {
                        updateSelectedHold({ size: Number(e.target.value) / canvasWidth })
                      }
                    }} 
                    className="accent-flash-primary md:hidden w-24 h-2"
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

      {/* Contextual Options for Draw */}
      {(mode === 'draw-line' || mode === 'draw-rect') && (
        <>
          <div className="flex items-center justify-center p-1 bg-black/20 rounded-full shrink-0" title={t('scheme_opt_change_color')}>
            <input 
              type="color" 
              value={drawColor} 
              onChange={e => setDrawColor(e.target.value)} 
              className="w-8 h-8 p-0 border-0 rounded-full overflow-hidden cursor-pointer bg-transparent"
            />
          </div>

          <div className="hidden md:block w-full h-px bg-flash-border/50 my-1"></div>
          <div className="md:hidden w-px h-full bg-flash-border/50 mx-1"></div>

          <div className="flex md:flex-col items-center gap-2 group relative shrink-0" title={t('scheme_opt_line_thickness')}>
            <span className="text-[10px] text-flash-text-muted uppercase font-bold">{drawSize}px</span>
            <input 
              type="range" min="1" max="100" value={drawSize} 
              onChange={e => setDrawSize(Number(e.target.value))} 
              className="accent-flash-primary hidden md:block md:h-24 md:w-2"
              style={{ writingMode: 'vertical-lr', WebkitAppearance: 'slider-vertical' } as React.CSSProperties}
            />
            <input 
              type="range" min="1" max="100" value={drawSize} 
              onChange={e => setDrawSize(Number(e.target.value))} 
              className="accent-flash-primary md:hidden w-24 h-2"
            />
          </div>
        </>
      )}

      {/* Contextual Options for Eraser */}
      {mode === 'erase-draw' && (
        <>
          <div className="flex md:flex-col items-center gap-2 group relative shrink-0" title={t('scheme_opt_eraser_size')}>
            <span className="text-[10px] text-flash-text-muted uppercase font-bold">{eraserSize}px</span>
            <input 
              type="range" min="5" max="300" value={eraserSize} 
              onChange={e => setEraserSize(Number(e.target.value))} 
              className="accent-flash-primary hidden md:block md:h-24 md:w-2"
              style={{ writingMode: 'vertical-lr', WebkitAppearance: 'slider-vertical' } as React.CSSProperties}
            />
            <input 
              type="range" min="5" max="300" value={eraserSize} 
              onChange={e => setEraserSize(Number(e.target.value))} 
              className="accent-flash-primary md:hidden w-24 h-2"
            />
          </div>
        </>
      )}
    </div>
  );
}
