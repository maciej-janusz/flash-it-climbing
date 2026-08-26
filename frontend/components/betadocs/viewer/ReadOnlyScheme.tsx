import React, { useCallback, useEffect, useRef } from 'react';
import Image from "next/image";
import { RouteScheme } from '@/types/betadocs';
import { renderHoldsOnCanvas } from "@/lib/utils/canvas";
import { useTranslations } from 'next-intl';

// Schemes predating the width/height fields store 0; next/image needs a positive box,
// and `h-auto` corrects the ratio as soon as the file loads.
const FALLBACK_WIDTH = 1200;
const FALLBACK_HEIGHT = 900;

// The viewer column is max-w-4xl (896px), full-bleed below that.
const SCHEME_SIZES = "(min-width: 896px) 896px, 100vw";

export function ReadOnlyScheme({ item }: { item: RouteScheme }) {
  const t = useTranslations('BetaDocs');
  const imgRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Holds are drawn in the image's rendered pixel space, so the overlay has to be
  // redrawn whenever that box changes size.
  const drawHolds = useCallback(() => {
    const img = imgRef.current;
    const canvas = canvasRef.current;
    if (!img || !canvas || !item.holds?.length) return;

    const width = img.clientWidth;
    const height = img.clientHeight;
    if (!width || !height) return;

    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (ctx) renderHoldsOnCanvas(ctx, item.holds, width, height, null);
  }, [item.holds]);

  // A ResizeObserver on the image covers every case that matters in one place: the
  // initial layout, the image finishing (possibly lazy) loading, and later viewport
  // changes. The previous version reached for the element with querySelector and keyed
  // off `complete` plus a window resize listener, which silently drew nothing whenever
  // those signals did not line up.
  useEffect(() => {
    const img = imgRef.current;
    if (!img) return;

    drawHolds();
    const observer = new ResizeObserver(drawHolds);
    observer.observe(img);
    return () => observer.disconnect();
  }, [drawHolds, item.image_url]);

  if (!item.image_url) {
    return <div className="p-8 text-center text-flash-text-muted">{t('no_scheme_image')}</div>;
  }

  return (
    <div className="relative w-full rounded-2xl overflow-hidden border border-white/10 bg-black/40">
      <Image
        ref={imgRef}
        src={item.image_url}
        alt={t('scheme_alt')}
        width={item.width || FALLBACK_WIDTH}
        height={item.height || FALLBACK_HEIGHT}
        sizes={SCHEME_SIZES}
        onLoad={drawHolds}
        className="w-full h-auto block"
      />
      {item.canvas_url && (
        <Image
          src={item.canvas_url}
          alt={t('drawings_alt')}
          fill
          sizes={SCHEME_SIZES}
          className="object-cover pointer-events-none"
        />
      )}
      <canvas
        ref={canvasRef}
        className="absolute top-0 left-0 w-full h-full pointer-events-none"
      />
    </div>
  );
}
