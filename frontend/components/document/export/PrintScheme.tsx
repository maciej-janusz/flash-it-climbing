"use client";
import React, { useCallback, useEffect, useRef } from 'react';
import { RouteScheme } from '@/types/betadocs';
import { renderHoldsOnCanvas } from '@/lib/utils/canvas';
import { useTranslations } from 'next-intl';
import { toExportableImageUrl } from '@/lib/utils/pdfExport';
import { PrintImage } from './PrintImage';

// Schemes predating the width/height fields store 0.
const FALLBACK_WIDTH = 1200;
const FALLBACK_HEIGHT = 900;

/**
 * Print/PDF-export equivalent of ReadOnlyScheme (beta hold diagrams) — a dedicated component
 * rather than a `printMode` branch on the live viewer, same as PrintMedia vs. ReadOnlyMedia.
 * The live cell components have no reason to know a PDF export exists; this one owns that
 * concern entirely, given just the item data. See PrintImage's own comment for why the base
 * photo is canvas-drawn instead of a plain <img>/next/image.
 */
export function PrintScheme({ item }: { item: RouteScheme }) {
  const t = useTranslations('BetaDocs');
  const sizeRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Holds are drawn in the image's rendered pixel space, so the overlay has to be redrawn
  // whenever that box changes size. The sizing box has an explicit aspect-ratio from the
  // item's own width/height, so it's stable immediately without waiting on the photo to load.
  const drawHolds = useCallback(() => {
    const sizingEl = sizeRef.current;
    const canvas = canvasRef.current;
    if (!sizingEl || !canvas || !item.holds?.length) return;

    const width = sizingEl.clientWidth;
    const height = sizingEl.clientHeight;
    if (!width || !height) return;

    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (ctx) renderHoldsOnCanvas(ctx, item.holds, width, height, null);
  }, [item.holds]);

  useEffect(() => {
    const sizingEl = sizeRef.current;
    if (!sizingEl) return;

    drawHolds();
    const observer = new ResizeObserver(drawHolds);
    observer.observe(sizingEl);
    return () => observer.disconnect();
  }, [drawHolds]);

  if (!item.image_url) {
    return (
      <div data-pdf-item className="border border-gray-300 rounded-xl overflow-hidden bg-white p-8 text-center text-gray-400">
        {t('no_scheme_image')}
      </div>
    );
  }

  const aspectRatio = `${item.width || FALLBACK_WIDTH} / ${item.height || FALLBACK_HEIGHT}`;

  return (
    <div data-pdf-item className="border border-gray-300 rounded-xl overflow-hidden bg-white">
      <div ref={sizeRef} style={{ aspectRatio }} className="relative w-full overflow-hidden bg-white">
        <PrintImage src={toExportableImageUrl(item.image_url)} alt={t('scheme_alt')} className="absolute inset-0 w-full h-full block" />
        {item.canvas_url && (
          <PrintImage
            src={toExportableImageUrl(item.canvas_url)}
            alt={t('drawings_alt')}
            objectFit="cover"
            className="absolute inset-0 w-full h-full pointer-events-none"
          />
        )}
        <canvas ref={canvasRef} className="absolute top-0 left-0 w-full h-full pointer-events-none" />
      </div>
    </div>
  );
}
