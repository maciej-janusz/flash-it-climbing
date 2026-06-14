"use client";

import React, { useState, useEffect } from 'react';
import { Upload, X, PlayCircle, Link as LinkIcon, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/useToast';

import { RouteMedia } from '@/types/betadocs';

interface MediaCellProps {
  isFocused: boolean;
  onStatusChange?: (status: {title: string, hint: string} | null) => void;
  initialData?: RouteMedia;
  onChange?: (data: RouteMedia) => void;
  onMediaUpload?: (file: File) => Promise<{ url: string, width: number, height: number } | null>;
  onVideoUpdate?: (url: string) => Promise<{ video_url: string } | null>;
}

function getEmbedUrl(url: string) {
  // YouTube
  const ytRegExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
  const ytMatch = url.match(ytRegExp);
  if (ytMatch && ytMatch[2].length === 11) {
    return `https://www.youtube.com/embed/${ytMatch[2]}`;
  }
  // Vimeo
  const vimeoRegExp = /(?:www\.|player\.)?vimeo.com\/(?:channels\/(?:\w+\/)?|groups\/(?:[^\/]*)\/videos\/|album\/(?:\d+)\/video\/|video\/|)(\d+)(?:[a-zA-Z0-9_\-]+)?/i;
  const vimeoMatch = url.match(vimeoRegExp);
  if (vimeoMatch && vimeoMatch[1]) {
    return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
  }
  return url; // fallback
}

export function MediaCell({ isFocused, onStatusChange, initialData, onChange, onMediaUpload, onVideoUpdate }: MediaCellProps) {
  const toast = useToast();
  const [mediaUrl, setMediaUrl] = useState<string | null>(
    initialData ? (initialData.content.media_type === 'image' ? initialData.content.url : initialData.content.video_url) : null
  );
  const [mediaType, setMediaType] = useState<'image' | 'video' | null>(
    initialData ? initialData.content.media_type : null
  );
  const [isPastingVideo, setIsPastingVideo] = useState(false);
  const [videoInput, setVideoInput] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    if (onStatusChange) {
      if (isFocused) {
        if (!mediaUrl) {
          onStatusChange({ title: 'Dodawanie Multimediów', hint: 'Wybierz zdjęcie lub wklej link do wideo' });
        } else {
          onStatusChange({ title: 'Podgląd Multimediów', hint: 'Załączony plik ' + (mediaType === 'video' ? 'wideo' : 'graficzny') });
        }
      } else {
        onStatusChange(null);
      }
    }
  }, [isFocused, mediaUrl, mediaType, onStatusChange]);

  const emitChange = (url: string, type: 'image' | 'video') => {
    if (onChange) {
      if (type === 'image') {
        onChange({
          item_type: 'media',
          content: { media_type: 'image', url, width: 0, height: 0, alt_text: '' }
        });
      } else {
        onChange({
          item_type: 'media',
          content: { media_type: 'video', video_url: url, thumbnail_url: '', duration_seconds: 0 }
        });
      }
    }
  };

  const processImageFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.error("Proszę wybrać plik graficzny (zdjęcie).");
      return;
    }

    if (onMediaUpload) {
      try {
        const result = await onMediaUpload(file);
        if (result && result.url) {
          setMediaUrl(result.url);
          setMediaType('image');
          emitChange(result.url, 'image');
        } else {
          toast.error("Wystąpił błąd podczas przesyłania zdjęcia.");
        }
      } catch (e) {
        toast.error("Wystąpił błąd podczas przesyłania zdjęcia.");
      }
    } else {
      setMediaType('image');
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          const result = event.target.result as string;
          setMediaUrl(result);
          emitChange(result, 'image');
        }
      };
      reader.readAsDataURL(file);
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

  const handleAddVideo = async () => {
    const url = videoInput.trim();
    if (!url) return;
    
    // Quick validation
    const ytRegExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
    const vimeoRegExp = /(?:www\.|player\.)?vimeo.com\/(?:channels\/(?:\w+\/)?|groups\/(?:[^\/]*)\/videos\/|album\/(?:\d+)\/video\/|video\/|)(\d+)(?:[a-zA-Z0-9_\-]+)?/i;
    
    if (!url.match(ytRegExp) && !url.match(vimeoRegExp)) {
      toast.error("Proszę podać poprawny link do filmu z serwisu YouTube lub Vimeo.");
      return;
    }

    if (onVideoUpdate) {
      try {
        const result = await onVideoUpdate(url);
        if (result && result.video_url) {
          setMediaUrl(result.video_url);
          setMediaType('video');
          setIsPastingVideo(false);
          emitChange(result.video_url, 'video');
        } else {
          toast.error("Wystąpił błąd podczas zapisywania wideo.");
        }
      } catch (e) {
        toast.error("Wystąpił błąd podczas zapisywania wideo.");
      }
    } else {
      setMediaUrl(url);
      setMediaType('video');
      setIsPastingVideo(false);
      emitChange(url, 'video');
    }
  };

  const removeMedia = () => {
    if (window.confirm("Czy na pewno chcesz usunąć to medium?")) {
      setMediaUrl(null);
      setMediaType(null);
      setVideoInput('');
    }
  };

  return (
    <div className="w-full flex flex-col relative group/media">
      {!mediaUrl ? (
        <div 
          className={cn(
            "flex flex-col items-center justify-center p-6 md:p-8 rounded-none md:rounded-xl w-full min-h-[250px] border-b-2 md:border-2 border-dashed transition-all relative overflow-hidden",
            isDragging ? "border-flash-primary bg-flash-primary/5" : "border-flash-border bg-flash-bg-secondary/30"
          )}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          {isDragging && <div className="absolute inset-0 z-10" />}
          {!isPastingVideo ? (
            <div className="flex flex-col sm:flex-row gap-4 sm:gap-8 w-full max-w-md relative z-20">
              <label className="flex-1 flex flex-col items-center justify-center gap-3 p-6 rounded-xl border border-flash-border/50 bg-flash-bg-secondary hover:bg-flash-bg-secondary/80 hover:border-flash-primary transition-all cursor-pointer">
                <div className="p-3 bg-flash-primary/10 rounded-full text-flash-primary">
                  <Upload className="w-6 h-6" />
                </div>
                <div className="text-center">
                  <p className="font-semibold text-sm">Wgraj zdjęcie</p>
                  <p className="text-xs text-flash-text-muted mt-1">Z dysku lub przeciągnij i upuść</p>
                </div>
                <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
              </label>

              <button 
                onClick={() => setIsPastingVideo(true)}
                className="flex-1 flex flex-col items-center justify-center gap-3 p-6 rounded-xl border border-flash-border/50 bg-flash-bg-secondary hover:bg-flash-bg-secondary/80 hover:border-purple-500 transition-all cursor-pointer"
              >
                <div className="p-3 bg-purple-500/10 rounded-full text-purple-500">
                  <LinkIcon className="w-6 h-6" />
                </div>
                <div className="text-center">
                  <p className="font-semibold text-sm">Link do Wideo</p>
                  <p className="text-xs text-flash-text-muted mt-1">YouTube / Vimeo</p>
                </div>
              </button>
            </div>
          ) : (
            <div className="w-full max-w-md animate-fade-in flex flex-col gap-4">
              <div className="text-center">
                <div className="inline-flex p-3 bg-purple-500/10 rounded-full text-purple-500 mb-3">
                  <PlayCircle className="w-6 h-6" />
                </div>
                <p className="font-semibold text-flash-text">Wklej link do wideo</p>
                <p className="text-xs text-flash-text-muted mt-1">Obsługiwane: YouTube, Vimeo</p>
              </div>
              
              <div className="flex gap-2">
                <input 
                  type="text" 
                  value={videoInput}
                  onChange={e => setVideoInput(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="flex-1 bg-flash-bg-secondary border border-flash-border rounded-lg px-4 py-2 text-sm text-flash-text focus:outline-none focus:border-flash-primary"
                  autoFocus
                />
                <button 
                  onClick={handleAddVideo}
                  disabled={!videoInput.trim()}
                  className="bg-flash-primary text-white px-4 py-2 rounded-lg font-medium text-sm hover:bg-[#D94A00] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  <Check className="w-4 h-4" /> Dodaj
                </button>
              </div>
              <button 
                onClick={() => setIsPastingVideo(false)}
                className="text-xs text-flash-text-muted hover:text-white transition-colors"
              >
                Anuluj
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3 w-full md:p-2">
          <div className="flex justify-end gap-2 mb-1 mr-2">
            <button 
              onClick={(e) => { 
                e.preventDefault(); 
                setMediaUrl(null); 
                setMediaType(null); 
                setVideoInput('');
                if (onChange) {
                  onChange({
                    item_type: 'media',
                    content: { media_type: 'image', url: '', width: 0, height: 0, alt_text: '' }
                  });
                }
              }}
              className="px-3 py-1.5 text-xs font-bold text-flash-text-muted bg-flash-bg-secondary border border-flash-border hover:text-white hover:border-flash-primary rounded-lg transition-colors"
            >
              Zmień plik / Wyczyść
            </button>
          </div>

          <div className="relative w-full rounded-none md:rounded-xl overflow-hidden bg-black/10 flex items-center justify-center min-h-[200px]">
            {mediaType === 'image' ? (
              <img 
                src={mediaUrl} 
                alt="Media content" 
                className="w-full h-auto max-h-[70vh] object-contain rounded-none md:rounded-xl block"
              />
            ) : (
              <iframe 
                src={getEmbedUrl(mediaUrl)} 
                className={cn("w-full aspect-video rounded-none md:rounded-xl border-0", !isFocused && "pointer-events-none")}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
                allowFullScreen
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
