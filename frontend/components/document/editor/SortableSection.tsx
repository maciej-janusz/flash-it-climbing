import React from 'react';
import { GripVertical, Trash2, Type, Image as ImageIcon, Map } from 'lucide-react';
import { cn } from "@/lib/utils/utils";
import { SectionType } from '@/components/document/types';
import { useTranslations } from 'next-intl';

interface SortableSectionProps {
  namespace?: string;
  sectionId: string;
  sectionType: SectionType;
  index: number;
  isFocused: boolean;
  isDragging: boolean;
  isOver: boolean;
  refId?: string;
  cellStatus: { title: string; hint: string } | null;
  onFocus: () => void;
  onPointerDown: (e: React.PointerEvent, index: number) => void;
  onPointerMove: (e: React.PointerEvent) => void;
  onPointerUp: (e: React.PointerEvent) => void;
  onPointerCancel: (e: React.PointerEvent) => void;
  onRemove: (e: React.MouseEvent, id: string) => void;
  children: React.ReactNode;
}

export const SortableSection = React.memo(function SortableSection({
  namespace = 'BetaDocs',
  sectionId,
  sectionType,
  index,
  isFocused,
  isDragging,
  isOver,
  refId,
  cellStatus,
  onFocus,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onRemove,
  children
}: SortableSectionProps) {
  const t = useTranslations(namespace);
  return (
    <div
      onClick={onFocus}
      data-drop-index={index}
      className={cn(
        "beta-cell relative md:rounded-2xl border-y md:border-x md:border-y transition-all duration-300 flex flex-col overflow-hidden",
        isFocused ? "border-flash-primary bg-flash-bg-secondary shadow-flash-glow z-10" : "border-flash-border/50 bg-flash-bg-secondary/30 hover:border-flash-border",
        isDragging && "opacity-40 scale-[0.98] shadow-2xl",
        isOver && "border-flash-primary -translate-y-1 shadow-[0_-4px_0_0_rgba(242,92,5,0.5)]"
      )}
    >
      {/* Unified Toolbar (Always visible) */}
      <div className="flex justify-between items-center px-4 py-2.5 bg-flash-bg-secondary border-b border-flash-border/50">
        <div className="flex items-center gap-3">
          <div
            onPointerDown={(e) => onPointerDown(e, index)}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerCancel}
            style={{ touchAction: 'none' }}
            className="cursor-grab active:cursor-grabbing text-flash-text-muted hover:text-white p-1 -ml-1 rounded transition-colors"
            title={t('move_section')}
          >
            <GripVertical size={18} />
          </div>
          
          {/* DYNAMIC STATUS HERE */}
          {isFocused && cellStatus ? (
            <div className="flex items-center gap-3 animate-fade-in pl-1">
               <div className="flex items-center gap-2">
                 <div className="w-2 h-2 rounded-full bg-flash-primary animate-pulse shadow-[0_0_8px_rgba(242,92,5,0.8)]"></div>
                 <span className="text-[11px] font-bold text-flash-text uppercase tracking-wider whitespace-nowrap">{cellStatus.title}</span>
               </div>
               <span className="text-[10px] font-medium text-flash-text-muted mt-0.5 hidden min-[400px]:block truncate max-w-[150px] md:max-w-none">
                 {cellStatus.hint}
               </span>
            </div>
          ) : (
            <span className="text-[11px] font-bold text-flash-text-muted uppercase tracking-wider flex items-center gap-2 opacity-50 pl-1">
              {sectionType === 'text' && <Type size={14} className="text-emerald-500" />}
              {sectionType === 'scheme' && <Map size={14} className="text-flash-primary" />}
              {sectionType === 'media' && <ImageIcon size={14} className="text-purple-500" />}
              {refId && <span className="ml-1 bg-flash-bg/50 px-1.5 py-0.5 rounded border border-flash-border/30">{refId}</span>}
            </span>
          )}
        </div>
        <button 
          onClick={(e) => onRemove(e, sectionId)} 
          className="text-flash-text-muted hover:text-red-500 hover:bg-red-500/10 p-1.5 -mr-1 rounded transition-colors"
          title={t('remove_section')}
        >
          <Trash2 size={16} />
        </button>
      </div>

      {/* Cell Content */}
      <div className="w-full flex-1 flex flex-col bg-flash-bg-secondary/20">
        {children}
      </div>
    </div>
  );
}, (prevProps, nextProps) => {
  return (
    prevProps.isFocused === nextProps.isFocused &&
    prevProps.isDragging === nextProps.isDragging &&
    prevProps.isOver === nextProps.isOver &&
    prevProps.index === nextProps.index &&
    prevProps.refId === nextProps.refId &&
    prevProps.cellStatus?.title === nextProps.cellStatus?.title &&
    prevProps.cellStatus?.hint === nextProps.cellStatus?.hint
  );
});
