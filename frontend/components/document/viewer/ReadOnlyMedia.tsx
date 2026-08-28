import React from 'react';
import { MediaItemLike } from '@/components/document/types';
import Image from "next/image";
import { useTranslations } from 'next-intl';

export function ReadOnlyMedia({ item }: { item: MediaItemLike }) {
  const { content } = item;
  const t = useTranslations('BetaDocs');

  const hasImage = content.media_type === 'image' && typeof content.url === 'string' && content.url.trim() !== '' && content.url !== 'string';
  const hasVideo = content.media_type === 'video' && typeof content.video_url === 'string' && content.video_url.trim() !== '';

  return (
    <div className="w-full">
      {hasImage ? (
        <div className="overflow-hidden">
          <Image
            src={content.url}
            alt={content.alt_text || 'Media'}
            width={content.width || 1200}
            height={content.height || 800}
            sizes="(min-width: 896px) 896px, 100vw"
            className="w-full h-auto"
          />
        </div>
      ) : hasVideo ? (
        <div className="aspect-video bg-black/50 overflow-hidden flex items-center justify-center">
          {content.video_url!.includes('youtube') || content.video_url!.includes('youtu.be') ? (
            <iframe
              src={content.video_url!.replace('watch?v=', 'embed/').replace('youtu.be/', 'youtube.com/embed/')}
              className="w-full h-full border-0"
              allowFullScreen
            />
          ) : (
            <video src={content.video_url} controls className="w-full h-full" />
          )}
        </div>
      ) : content.media_type === 'video' ? (
        <div className="p-5 md:p-8 flex items-center justify-center min-h-[140px]">
          <span className="italic opacity-50 text-flash-text-muted">{t('no_video')}</span>
        </div>
      ) : (
        <div className="p-5 md:p-8 flex items-center justify-center min-h-[140px]">
          <span className="italic opacity-50 text-flash-text-muted">{t('no_photo')}</span>
        </div>
      )}
    </div>
  );
}
