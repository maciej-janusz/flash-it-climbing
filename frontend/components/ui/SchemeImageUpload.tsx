import React from 'react';
import { UploadCloud, Plus, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils/utils";

interface SchemeImageUploadProps {
  isUploading: boolean;
  isDragging?: boolean;
  onDragOver?: (e: React.DragEvent) => void;
  onDragLeave?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
  onUploadImage: (e: React.ChangeEvent<HTMLInputElement>) => void;
  title: string;
  hint: string;
  btnText: string;
  processingText: string;
  dragOverlayText?: string;
  className?: string;
}

export function SchemeImageUpload({
  isUploading,
  isDragging,
  onDragOver,
  onDragLeave,
  onDrop,
  onUploadImage,
  title,
  hint,
  btnText,
  processingText,
  dragOverlayText = "Upuść plik tutaj",
  className
}: SchemeImageUploadProps) {
  return (
    <div 
      className={cn(
        "group relative flex flex-col items-center justify-center p-8 rounded-2xl w-full min-h-[320px] border-2 border-dashed transition-all duration-300 overflow-hidden select-none",
        isDragging 
          ? "border-flash-primary bg-flash-primary/10 shadow-[0_0_40px_rgba(242,92,5,0.2)] scale-[0.99]" 
          : "border-white/15 hover:border-flash-primary/50 bg-black/30 hover:bg-black/40",
        className
      )}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      {isDragging && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-flash-bg/90 backdrop-blur-md animate-fade-in text-center p-6">
          <UploadCloud className="w-16 h-16 text-flash-primary animate-bounce mb-3" />
          <p className="font-black text-xl text-white tracking-wide">{dragOverlayText}</p>
        </div>
      )}
      
      {isUploading ? (
        <div className="flex flex-col items-center gap-4 text-flash-primary z-20 w-full justify-center py-12">
          <div className="relative">
            <Loader2 className="w-14 h-14 animate-spin text-flash-primary" />
            <div className="absolute inset-0 w-14 h-14 rounded-full blur-md bg-flash-primary/30" />
          </div>
          <p className="font-bold text-base tracking-wide animate-pulse text-white">{processingText}</p>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center text-center max-w-md w-full relative z-20 py-6">
          <div className="w-20 h-20 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-6 shadow-inner group-hover:border-flash-primary/40 group-hover:bg-flash-primary/10 transition-all duration-300">
            <UploadCloud className="w-10 h-10 text-flash-text-muted group-hover:text-flash-primary transition-colors" />
          </div>

          <h3 className="font-black text-2xl text-white tracking-tight mb-2">{title}</h3>
          <p className="text-sm text-flash-text-muted mb-8 leading-relaxed">
            {hint}
          </p>

          <label className="flex items-center gap-2 px-8 py-3.5 rounded-xl bg-flash-primary hover:bg-flash-primary/90 text-white font-black text-sm uppercase tracking-wider cursor-pointer shadow-[0_0_25px_rgba(242,92,5,0.3)] hover:shadow-[0_0_35px_rgba(242,92,5,0.5)] transition-all duration-300 hover:scale-105 active:scale-95">
            <Plus className="w-5 h-5" />
            <span>{btnText}</span>
            <input 
              type="file" 
              accept="image/*" 
              className="hidden" 
              onChange={onUploadImage} 
              disabled={isUploading} 
            />
          </label>
        </div>
      )}
    </div>
  );
}

