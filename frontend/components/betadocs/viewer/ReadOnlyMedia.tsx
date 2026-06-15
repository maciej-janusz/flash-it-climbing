import React from 'react';
import { RouteMedia } from '@/types/betadocs';

export function ReadOnlyMedia({ item }: { item: RouteMedia }) {
  return (
    <div className="w-full">
      {item.content.media_type === 'image' ? (
        <div className="overflow-hidden">
          <img src={(item.content as any).url} alt={(item.content as any).alt_text || 'Media'} className="w-full h-auto" />
        </div>
      ) : (
        <div className="aspect-video bg-black/50 overflow-hidden flex items-center justify-center">
          {(item.content as any).video_url?.includes('youtube') || (item.content as any).video_url?.includes('youtu.be') ? (
            <iframe 
              src={(item.content as any).video_url.replace('watch?v=', 'embed/').replace('youtu.be/', 'youtube.com/embed/')} 
              className="w-full h-full border-0"
              allowFullScreen
            />
          ) : (
            <video src={(item.content as any).video_url} controls className="w-full h-full" />
          )}
        </div>
      )}
    </div>
  );
}
