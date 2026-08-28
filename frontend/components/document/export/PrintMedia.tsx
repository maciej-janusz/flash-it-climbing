import { MediaItemLike } from '@/components/document/types';
import { useTranslations } from 'next-intl';
import { toExportableImageUrl } from '@/lib/utils/pdfExport';
import { PrintImage } from './PrintImage';

interface PrintMediaProps {
  item: MediaItemLike;
  /** 'BetaDocs' or 'Topo' — whichever namespace the caller's document belongs to, so the
   * video notice is translated from the right message bundle. */
  namespace: string;
}

/**
 * Print/PDF-export equivalent of ReadOnlyMedia. Forked rather than reused because a video
 * can't flatten to a static raster (the live viewer embeds a YouTube iframe / <video>
 * player) — here it renders as a short notice plus its plain URL instead. Images go through
 * PrintImage (canvas-drawn, see its own comment for why) rather than next/image or <img>.
 */
export function PrintMedia({ item, namespace }: PrintMediaProps) {
  const { content } = item;
  const t = useTranslations(namespace);

  const hasImage = content.media_type === 'image' && typeof content.url === 'string' && content.url.trim() !== '' && content.url !== 'string';

  if (hasImage) {
    return (
      <div
        className="w-full overflow-hidden"
        style={{ aspectRatio: content.width && content.height ? `${content.width} / ${content.height}` : undefined }}
      >
        <PrintImage src={toExportableImageUrl(content.url)} alt={content.alt_text || 'Media'} className="w-full h-full block" />
      </div>
    );
  }

  if (content.media_type === 'video') {
    return (
      <div className="w-full p-5 md:p-8">
        <p className="text-xs italic text-gray-500 mb-1">{t('export_pdf_video_notice')}</p>
        <p className="text-sm font-medium text-blue-700 break-all">{content.video_url}</p>
      </div>
    );
  }

  return (
    <div className="p-5 md:p-8 flex items-center justify-center min-h-[140px]">
      <span className="italic text-gray-400">{t('no_photo')}</span>
    </div>
  );
}
