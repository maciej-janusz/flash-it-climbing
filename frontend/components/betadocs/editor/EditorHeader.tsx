import React from 'react';
import { Edit2, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface EditorHeaderProps {
  documentName: string;
  handleNameChange: (name: string) => void;
  setIsEditingName: (isEditing: boolean) => void;
  saveState: 'idle' | 'saving' | 'saved' | 'error';
  retryFailedTasks: () => void;
}

export function EditorHeader({
  documentName,
  handleNameChange,
  setIsEditingName,
  saveState,
  retryFailedTasks
}: EditorHeaderProps) {
  return (
    <div className="doc-title mb-8 md:mb-12 border-b border-flash-border pb-6 px-4 md:px-0">
      <div className="flex items-center gap-4 py-8">
        <div className="flex items-center justify-center w-12 h-12 bg-flash-primary/10 rounded-xl border border-flash-primary/20 shrink-0">
          <Edit2 className="w-6 h-6 text-flash-primary" />
        </div>
        <div className="flex-1 relative">
          <input 
            type="text" 
            value={documentName}
            onChange={(e) => handleNameChange(e.target.value)}
            onBlur={() => setIsEditingName(false)}
            onKeyDown={(e) => e.key === 'Enter' && setIsEditingName(false)}
            className="text-2xl md:text-4xl font-light tracking-tight bg-transparent border border-transparent hover:border-flash-border focus:border-flash-primary rounded-md px-3 py-1 outline-none text-flash-text w-full transition-all"
            placeholder="Nazwa dokumentu..."
          />
        </div>
        
        {/* Save Status Indicator */}
        <div className="flex items-center gap-2 shrink-0">
          <div className={cn(
            "flex items-center gap-2 px-3 py-1.5 rounded-full text-xs md:text-sm font-medium transition-all duration-300",
            saveState === 'idle' ? "opacity-0 invisible" : "opacity-100 visible",
            saveState === 'saving' ? "bg-flash-primary/10 text-flash-primary border border-flash-primary/20" : "",
            saveState === 'saved' ? "bg-green-500/10 text-green-500 border border-green-500/20" : "",
            saveState === 'error' ? "bg-red-500/10 text-red-500 border border-red-500/20" : ""
          )}>
            {saveState === 'saving' && <Loader2 className="w-3.5 h-3.5 md:w-4 md:h-4 animate-spin" />}
            {saveState === 'saved' && <CheckCircle2 className="w-3.5 h-3.5 md:w-4 md:h-4" />}
            {saveState === 'error' && (
              <button 
                onClick={retryFailedTasks}
                className="flex items-center gap-1.5 hover:bg-red-500/20 px-2 py-1 -mx-2 -my-1 rounded-md transition-colors"
                title="Kliknij, aby spróbować ponownie"
              >
                <AlertCircle className="w-3.5 h-3.5 md:w-4 md:h-4" />
                <span className="hidden md:inline">Błąd zapisu. Ponów</span>
              </button>
            )}
            {saveState !== 'error' && (
              <span className="hidden md:inline">
                {saveState === 'saving' && "Zapisywanie..."}
                {saveState === 'saved' && "Zapisano zmiany"}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
