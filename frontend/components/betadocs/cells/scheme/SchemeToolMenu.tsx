import React from 'react';
import { CircleDot, MousePointer2, Trash2, Edit3, Square, Eraser, XCircle, Check } from 'lucide-react';
import { cn } from "@/lib/utils/utils";
import { useTranslations } from 'next-intl';

export type Mode = 'add-hold' | 'draw-line' | 'draw-rect' | 'edit-hold' | 'delete-hold' | 'erase-draw';

interface SchemeToolMenuProps {
  mode: Mode;
  setMode: (mode: Mode) => void;
  onClearAll: () => void;
  onExitEdit: () => void;
}

export function SchemeToolMenu({ mode, setMode, onClearAll, onExitEdit }: SchemeToolMenuProps) {
  const t = useTranslations('BetaDocs');
  return (
    <div className="fixed z-[var(--z-toolbar)] top-[calc(var(--header-height)+0.75rem)] inset-x-0 mx-auto w-max max-w-[calc(100vw-2rem)] md:w-max md:inset-x-auto md:mx-0 md:left-6 md:top-[calc(var(--header-height)+0.75rem)] md:translate-x-0 flex flex-row md:flex-col gap-2 bg-flash-bg-secondary/70 backdrop-blur-xl border border-white/10 rounded-[2rem] md:rounded-2xl p-2 shadow-2xl animate-fade-in overflow-x-auto md:overflow-visible items-center justify-start [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <ToolbarBtn active={mode === 'add-hold'} onClick={() => setMode('add-hold')} icon={<CircleDot />} title={t('scheme_menu_add_holds')} />
      <ToolbarBtn active={mode === 'edit-hold'} onClick={() => setMode('edit-hold')} icon={<MousePointer2 />} title={t('scheme_menu_edit')} />
      <ToolbarBtn active={mode === 'delete-hold'} onClick={() => setMode('delete-hold')} icon={<Trash2 />} title={t('scheme_menu_delete_hold')} />
      
      <div className="hidden md:block w-full h-px bg-flash-border/50 my-1"></div>
      <div className="md:hidden w-px h-full bg-flash-border/50 mx-1"></div>

      <ToolbarBtn active={mode === 'draw-line'} onClick={() => setMode('draw-line')} icon={<Edit3 />} title={t('scheme_menu_draw_line')} />
      <ToolbarBtn active={mode === 'draw-rect'} onClick={() => setMode('draw-rect')} icon={<Square />} title={t('scheme_menu_draw_rect')} />
      <ToolbarBtn active={mode === 'erase-draw'} onClick={() => setMode('erase-draw')} icon={<Eraser />} title={t('scheme_menu_eraser')} />
      
      <div className="hidden md:block w-full h-px bg-flash-border/50 my-1"></div>
      <div className="md:hidden w-px h-full bg-flash-border/50 mx-1"></div>

      <button
        onClick={onClearAll}
        title={t('scheme_menu_clear_all')}
        className="p-3 rounded-3xl md:rounded-lg transition-colors flex items-center justify-center text-red-400 hover:text-red-300 hover:bg-red-500/10"
      >
        <XCircle className="w-5 h-5" />
      </button>

      <button
        onClick={onExitEdit}
        title={t('scheme_menu_exit_edit')}
        className="p-3 rounded-3xl md:rounded-lg transition-colors flex items-center justify-center text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10"
      >
        <Check className="w-5 h-5" />
      </button>
    </div>
  );
}

function ToolbarBtn({ icon, title, active, onClick }: { icon: React.ReactNode, title: string, active: boolean, onClick: () => void }) {
  return (
    <button
      onClick={(e) => { e.preventDefault(); onClick(); }}
      title={title}
      className={cn(
        "p-3 rounded-3xl md:rounded-lg transition-colors flex items-center justify-center shrink-0",
        active ? "bg-flash-primary/20 text-flash-primary border border-flash-primary/50 shadow-[0_0_10px_rgba(242,92,5,0.2)]" : "bg-transparent border border-transparent text-flash-text-muted hover:text-white hover:bg-flash-border/50"
      )}
    >
      {React.cloneElement(icon as React.ReactElement<{className?: string}>, { className: "w-6 h-6" })}
    </button>
  );
}
