import React from 'react';
import { RouteMedia } from '@/types/betadocs';
import Image from "next/image";

export function ReadOnlyMedia({ item }: { item: RouteMedia }) {
  const { content } = item;

  return (
    <div className="w-full">
      {content.media_type === 'image' && typeof content.url === 'string' && content.url.trim() !== '' && content.url !== 'string' ? (
        <div className="overflow-hidden">
          <Image 
            src={content.url} 
            alt={content.alt_text || 'Media'} 
            width={content.width || 1200}
            height={content.height || 800}
            className="w-full h-auto" 
          />
        </div>
      ) : content.media_type === 'video' ? (
        <div className="aspect-video bg-black/50 overflow-hidden flex items-center justify-center">
          {content.video_url?.includes('youtube') || content.video_url?.includes('youtu.be') ? (
            <iframe 
              src={content.video_url.replace('watch?v=', 'embed/').replace('youtu.be/', 'youtube.com/embed/')} 
              className="w-full h-full border-0"
              allowFullScreen
            />
          ) : (
            <video src={content.video_url} controls className="w-full h-full" />
          )}
        </div>
      ) : null}
    </div>
  );
}
