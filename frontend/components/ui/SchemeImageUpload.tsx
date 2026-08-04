import React from 'react';
import { Layers, Plus, Loader2 } from "lucide-react";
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
  className
}: SchemeImageUploadProps) {
  return (
    <div 
      className={cn(
        "flex flex-col items-center justify-center p-6 md:p-8 rounded-none md:rounded-xl w-full min-h-[300px] border-b-2 md:border-2 border-dashed transition-all relative overflow-hidden",
        isDragging ? "border-flash-primary bg-flash-primary/5" : "border-flash-border bg-flash-bg-secondary/30",
        className
      )}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      {isDragging && <div className="absolute inset-0 z-10" />}
      
      {isUploading ? (
        <div className="flex flex-col items-center gap-4 text-flash-primary z-20 w-full h-full justify-center min-h-[300px]">
          <Loader2 className="w-12 h-12 animate-spin" />
          <p className="font-bold animate-pulse">{processingText}</p>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center min-h-[300px] p-8 text-center bg-black/40 w-full relative z-20 h-full">
          <Layers className="w-16 h-16 text-flash-border mb-4" />
          <h3 className="font-bold text-xl mb-2">{title}</h3>
          <p className="text-sm text-flash-text-muted mb-6 max-w-sm">
            {hint}
          </p>
          <label className="btn-primary flex items-center gap-2 px-6 py-3 rounded-xl cursor-pointer shadow-[0_0_20px_rgba(242,92,5,0.2)] hover:bg-flash-primary/90 transition-colors">
            <Plus className="w-5 h-5" /> {btnText}
            <input type="file" accept="image/*" className="hidden" onChange={onUploadImage} disabled={isUploading} />
          </label>
        </div>
      )}
    </div>
  );
}
