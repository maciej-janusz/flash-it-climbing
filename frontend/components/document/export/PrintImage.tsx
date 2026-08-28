"use client";
import React, { useEffect, useRef } from 'react';

interface PrintImageProps {
  src: string;
  alt: string;
  className?: string;
  /** 'cover' crops to fill the canvas's own box (like CSS object-fit: cover); 'contain' draws
   * the whole source stretched to the box (fine when the box already matches the source's
   * aspect ratio, e.g. via a wrapper with `style={{ aspectRatio }}` sized from real data). */
  objectFit?: 'cover' | 'contain';
}

/**
 * Draws an image onto a <canvas> instead of rendering a plain <img>. Used only on the PDF
 * export path (see PrintDocumentLayout): html-to-image, the library that rasterizes each
 * section, reliably captures live canvas bitmaps (proven by the beta hold-marker overlay and
 * the topo route-line SVG, both of which always render correctly) but has been observed to
 * intermittently drop plain <img> content — for some images in a document, seemingly at
 * random, wherever its own internal per-image fetch/embed step silently fails. A canvas we've
 * already painted ourselves has nothing left for it to fetch or embed, sidestepping that
 * failure mode entirely rather than working around it.
 */
// Every export fetches every image fresh — this is a different URL than whatever the live
// viewer displayed (next/image's `/_next/image?...` route), so there's no browser cache to
// fall back on. A single fetch failure here is often just a transient blip (proxy cold
// start, a dropped connection among the several firing in parallel) rather than a real
// 404 — worth a couple of quick retries before accepting a blank canvas.
const IMAGE_LOAD_ATTEMPTS = 3;
const IMAGE_LOAD_RETRY_DELAY_MS = 600;

export function PrintImage({ src, alt, className, objectFit = 'contain' }: PrintImageProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas || !src) return;
    // useDocumentPdfExport polls for `data-ready="true"` on every `[data-print-image]`
    // canvas before capturing a section — this draw happens async (fetch + decode), so
    // without that signal the export could start rasterizing before the pixels are in.
    canvas.dataset.ready = 'false';

    const drawToCanvas = (img: HTMLImageElement) => {
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(1, Math.round(rect.width) || img.naturalWidth);
      const height = Math.max(1, Math.round(rect.height) || img.naturalHeight);
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      if (objectFit === 'cover' && img.naturalWidth && img.naturalHeight) {
        const srcRatio = img.naturalWidth / img.naturalHeight;
        const dstRatio = width / height;
        let sx = 0;
        let sy = 0;
        let sw = img.naturalWidth;
        let sh = img.naturalHeight;
        if (srcRatio > dstRatio) {
          sw = img.naturalHeight * dstRatio;
          sx = (img.naturalWidth - sw) / 2;
        } else {
          sh = img.naturalWidth / dstRatio;
          sy = (img.naturalHeight - sh) / 2;
        }
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, width, height);
      } else {
        ctx.drawImage(img, 0, 0, width, height);
      }
    };

    const attemptLoad = (attempt: number) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (cancelled) return;
        drawToCanvas(img);
        canvas.dataset.ready = 'true';
      };
      img.onerror = () => {
        if (cancelled) return;
        if (attempt < IMAGE_LOAD_ATTEMPTS) {
          setTimeout(() => {
            if (!cancelled) attemptLoad(attempt + 1);
          }, IMAGE_LOAD_RETRY_DELAY_MS);
          return;
        }
        // Out of retries — mark ready even on failure — a blank canvas beats an export
        // that waits forever for a signal that will never come because one image 404'd.
        canvas.dataset.ready = 'true';
      };
      img.src = src;
    };
    attemptLoad(1);

    return () => {
      cancelled = true;
    };
  }, [src, objectFit]);

  return <canvas ref={canvasRef} data-print-image="true" data-ready="false" role="img" aria-label={alt} className={className} />;
}
