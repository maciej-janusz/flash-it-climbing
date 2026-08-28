import { useCallback, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { jsPDF } from 'jspdf';
import { toCanvas } from 'html-to-image';
import { useToast } from '@/hooks/useToast';
import { getLogoPngDataUrl, sliceCanvas, slugify } from '@/lib/utils/pdfExport';

const PAGE_W_MM = 210;
const PAGE_H_MM = 297;
const MARGIN_X_MM = 15;
const MARGIN_TOP_MM = 25;
const MARGIN_BOTTOM_MM = 18;
const GAP_MM = 6;
const USABLE_W_MM = PAGE_W_MM - 2 * MARGIN_X_MM;
const USABLE_H_MM = PAGE_H_MM - MARGIN_TOP_MM - MARGIN_BOTTOM_MM;

// Footer logo is drawn at a fixed width; its height is derived from the logo's real aspect
// ratio (see getLogoPngDataUrl) so it's never stretched.
const FOOTER_LOGO_W_MM = 16;

// Bound on how long we'll wait for topo route/tag data to load into the off-screen table
// before capturing anyway (better an export with a couple of "…" cells than one that never
// finishes because a request stalled).
const SCHEME_DATA_TIMEOUT_MS = 3000;
const SCHEME_DATA_POLL_MS = 30;

// Bound on how long we'll wait for every PrintImage canvas to finish drawing (fetch + decode
// + draw, each with its own retries — see PrintImage) before capturing anyway. Every image
// in the document fetches independently and in parallel, uncached (a different URL than
// whatever the live viewer showed) and competing for the browser's limited per-host
// connections — a flat budget that's generous for one photo starves a document with several,
// which is exactly the "works sometimes" flakiness this is meant to fix. Scaled by how many
// images are actually in this document instead.
const IMAGE_READY_BASE_TIMEOUT_MS = 8000;
const IMAGE_READY_PER_IMAGE_MS = 3000;
const POLL_INTERVAL_MS = 30;

async function waitUntil(condition: () => boolean, timeoutMs: number): Promise<void> {
  const start = Date.now();
  while (!condition() && Date.now() - start < timeoutMs) {
    await wait(POLL_INTERVAL_MS);
  }
}

// html-to-image occasionally never resolves for a given element (observed in some browser/
// tab states — e.g. a backgrounded tab can starve whatever internal rendering step it's
// waiting on). Rather than let one stuck section hang the whole export forever, each
// section gets a hard budget; a section that blows it is skipped (logged, not silently
// dropped) and the rest of the document still gets exported.
const CAPTURE_TIMEOUT_MS = 20000;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Deliberately not requestAnimationFrame: rAF is throttled/paused for backgrounded or
// non-visible tabs (e.g. the user alt-tabs away right after clicking export), which would
// hang the whole export. A plain macrotask still runs after React's commit/DOM-mutation
// work either way.
function nextTick(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

// html-to-image is observed to intermittently produce a technically-successful capture
// that's actually just the plain white background — a section with a real image (scheme,
// media) rendering as an empty rectangle. Sampling a grid of pixels is cheap and catches
// this without needing to inspect what the section was supposed to contain.
function isBlankCanvas(canvas: HTMLCanvasElement): boolean {
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;
  const SAMPLE = 12;
  for (let i = 0; i < SAMPLE; i++) {
    for (let j = 0; j < SAMPLE; j++) {
      const x = Math.floor((canvas.width * (i + 0.5)) / SAMPLE);
      const y = Math.floor((canvas.height * (j + 0.5)) / SAMPLE);
      const [r, g, b, a] = ctx.getImageData(x, y, 1, 1).data;
      if (a > 0 && (r < 250 || g < 250 || b < 250)) return false;
    }
  }
  return true;
}

const CAPTURE_ATTEMPTS = 3;
const CAPTURE_RETRY_DELAY_MS = 400;

async function captureItem(el: HTMLElement): Promise<HTMLCanvasElement> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= CAPTURE_ATTEMPTS; attempt++) {
    try {
      const canvas = await Promise.race([
        toCanvas(el, { pixelRatio: 2.5, backgroundColor: '#ffffff' }),
        new Promise<HTMLCanvasElement>((_, reject) =>
          setTimeout(() => reject(new Error('Section capture timed out')), CAPTURE_TIMEOUT_MS)
        ),
      ]);
      // A blank result on the last attempt is still returned — better a section rendered
      // as blank than one missing from the PDF entirely — but earlier attempts retry.
      if (attempt < CAPTURE_ATTEMPTS && isBlankCanvas(canvas)) {
        lastError = new Error('Section rendered blank');
        await wait(CAPTURE_RETRY_DELAY_MS);
        continue;
      }
      return canvas;
    } catch (err) {
      lastError = err;
      if (attempt < CAPTURE_ATTEMPTS) await wait(CAPTURE_RETRY_DELAY_MS);
    }
  }
  throw lastError;
}

interface UseDocumentPdfExportArgs {
  documentName: string;
  /** 'BetaDocs' or 'Topo' — the i18n namespace and translations key set this document uses. */
  namespace: string;
  /** How many scheme items in the off-screen layout will call `markSchemeReady` once their
   * async data (e.g. Topo's routes table) has loaded — the export waits for that many calls
   * before capturing. Beta schemes render synchronously from item data and never call it, so
   * BetaViewer omits this (defaults to 0); TopoViewer passes its scheme item count. */
  expectedSchemeReadyCount?: number;
}

interface UseDocumentPdfExportResult {
  isExporting: boolean;
  exportToPdf: () => Promise<void>;
  containerRef: React.RefObject<HTMLDivElement | null>;
  /** Pass as the `onDataLoaded` prop to every print-mode scheme instance rendered inside the
   * off-screen container. Counts how many scheme items have real data loaded so the export
   * can wait for all of them (bounded by SCHEME_DATA_TIMEOUT_MS) instead of racing their
   * fetches. Stable across renders — safe to pass directly, no per-item wiring needed. */
  markSchemeReady: () => void;
}

/**
 * Orchestrates exporting a Beta or Topo document (as currently viewed) to a flattened,
 * paginated A4 PDF, entirely client-side. Renders nothing itself — the caller (BetaViewer /
 * TopoViewer) mounts an off-screen `<PrintDocumentLayout ref={containerRef} .../>` while
 * `isExporting` is true; this hook measures and captures it once it's ready.
 */
export function useDocumentPdfExport({
  documentName,
  namespace,
  expectedSchemeReadyCount = 0,
}: UseDocumentPdfExportArgs): UseDocumentPdfExportResult {
  const t = useTranslations(namespace);
  const toast = useToast();
  const [isExporting, setIsExporting] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const schemeReadyCountRef = useRef(0);

  const markSchemeReady = useCallback(() => {
    schemeReadyCountRef.current += 1;
  }, []);

  const waitForSchemeData = useCallback(async () => {
    if (expectedSchemeReadyCount === 0) return;
    const start = Date.now();
    while (schemeReadyCountRef.current < expectedSchemeReadyCount && Date.now() - start < SCHEME_DATA_TIMEOUT_MS) {
      await wait(SCHEME_DATA_POLL_MS);
    }
  }, [expectedSchemeReadyCount]);

  const exportToPdf = useCallback(async () => {
    if (isExporting) return;
    schemeReadyCountRef.current = 0;
    setIsExporting(true);

    try {
      // Let the off-screen PrintDocumentLayout actually mount before we touch its DOM.
      await nextTick();
      const container = containerRef.current;
      if (!container) throw new Error('PDF export container did not mount');

      await document.fonts.ready;
      // Every photo in the print layout is a PrintImage (canvas-drawn, see its own comment
      // for why) that fetches+decodes+draws asynchronously and flips `data-ready="true"` on
      // its own canvas once done — wait for all of them rather than guessing a fixed delay.
      const printImages = Array.from(container.querySelectorAll<HTMLElement>('[data-print-image]'));
      const imageReadyTimeoutMs = IMAGE_READY_BASE_TIMEOUT_MS + printImages.length * IMAGE_READY_PER_IMAGE_MS;
      await waitUntil(() => printImages.every((c) => c.dataset.ready === 'true'), imageReadyTimeoutMs);
      await waitForSchemeData();
      // One more tick plus a short buffer: ResizeObserver-driven redraws (the beta hold
      // overlay canvas) don't run synchronously with mount/image-load.
      await nextTick();
      await wait(150);

      const itemEls = Array.from(container.querySelectorAll<HTMLElement>('[data-pdf-item]'));
      if (itemEls.length === 0) throw new Error('Nothing to export');

      const doc = new jsPDF({ unit: 'mm', format: 'a4' });
      let cursorY = MARGIN_TOP_MM;
      let isFirstPage = true;
      let skippedCount = 0;

      for (const el of itemEls) {
        let canvas: HTMLCanvasElement;
        try {
          canvas = await captureItem(el);
        } catch (err) {
          console.warn('PDF export: skipped a section that failed to render', err);
          skippedCount++;
          continue;
        }

        const scaleMmPerPx = USABLE_W_MM / canvas.width;
        const itemHeightMm = canvas.height * scaleMmPerPx;

        if (itemHeightMm > USABLE_H_MM) {
          // Taller than a whole page (e.g. a big topo scheme + long routes table): slice the
          // raster instead of trying to shrink content that needs to stay legible.
          const pxPerPage = Math.floor(USABLE_H_MM / scaleMmPerPx);
          for (let sliceY = 0; sliceY < canvas.height; sliceY += pxPerPage) {
            if (!isFirstPage || sliceY > 0) {
              doc.addPage();
              cursorY = MARGIN_TOP_MM;
            }
            const sliceH = Math.min(pxPerPage, canvas.height - sliceY);
            const strip = sliceCanvas(canvas, sliceY, sliceH);
            doc.addImage(strip.toDataURL('image/jpeg', 0.92), 'JPEG', MARGIN_X_MM, cursorY, USABLE_W_MM, sliceH * scaleMmPerPx);
            isFirstPage = false;
          }
          cursorY = MARGIN_TOP_MM;
          continue;
        }

        if (!isFirstPage && cursorY + itemHeightMm > PAGE_H_MM - MARGIN_BOTTOM_MM) {
          doc.addPage();
          cursorY = MARGIN_TOP_MM;
        }
        doc.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', MARGIN_X_MM, cursorY, USABLE_W_MM, itemHeightMm);
        cursorY += itemHeightMm + GAP_MM;
        isFirstPage = false;
      }

      if (skippedCount === itemEls.length) throw new Error('Every section failed to render');

      const { dataUrl: logo, aspectRatio: logoAspectRatio } = await getLogoPngDataUrl();
      const footerLogoHeightMm = FOOTER_LOGO_W_MM / logoAspectRatio;
      const totalPages = doc.getNumberOfPages();
      for (let page = 1; page <= totalPages; page++) {
        doc.setPage(page);
        doc.addImage(logo, 'PNG', MARGIN_X_MM, 8, FOOTER_LOGO_W_MM, footerLogoHeightMm);
        doc.setFontSize(9);
        doc.setTextColor(120);
        doc.text(documentName, PAGE_W_MM - MARGIN_X_MM, 12, { align: 'right' });
        doc.text(`${page} / ${totalPages}`, PAGE_W_MM - MARGIN_X_MM, PAGE_H_MM - 8, { align: 'right' });
      }

      doc.save(`${slugify(documentName)}.pdf`);
      toast.success(t('export_pdf_success'));
    } catch (err) {
      console.error('PDF export failed:', err);
      toast.error(t('export_pdf_error'));
    } finally {
      setIsExporting(false);
    }
  }, [isExporting, documentName, t, toast, waitForSchemeData]);

  return { isExporting, exportToPdf, containerRef, markSchemeReady };
}
