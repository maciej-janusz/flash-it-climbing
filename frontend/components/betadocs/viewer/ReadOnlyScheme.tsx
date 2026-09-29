import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from "next/image";
import { BetaItem, RouteScheme } from '@/types/betadocs';
import { renderHoldsOnCanvas } from "@/lib/utils/canvas";
import { getHoldMentionSnippet } from "@/lib/utils/holdMention";
import { HoldMentionBubble } from './HoldMentionBubble';
import { ZoomControl } from './ZoomControl';
import type { UseZoomPanResult } from '@/hooks/useZoomPan';
import { useTranslations } from 'next-intl';

// Schemes predating the width/height fields store 0; next/image needs a positive box,
// and `h-auto` corrects the ratio as soon as the file loads.
const FALLBACK_WIDTH = 1200;
const FALLBACK_HEIGHT = 900;

// The viewer column is max-w-4xl (896px), full-bleed below that.
const SCHEME_SIZES = "(min-width: 896px) 896px, 100vw";

// How far (in CSS px, beyond the hold's own radius) a tap is still counted as hitting
// the hold — mirrors the editor's edit-hold hit-test tolerance.
const HIT_TEST_PADDING = 10;

export function ReadOnlyScheme({
  item,
  items,
  holdsOpacity = 1,
  zoomPan,
}: {
  item: RouteScheme;
  items?: BetaItem[];
  holdsOpacity?: number;
  zoomPan: UseZoomPanResult;
}) {
  const t = useTranslations('BetaDocs');
  const imgRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [selectedHoldId, setSelectedHoldId] = useState<string | null>(null);
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });

  const selectedHold = item.holds?.find(h => h.id === selectedHoldId) ?? null;
  // Re-parsing every "desc" item's HTML to find the mention is real work — memoized so
  // it only reruns when the selection (or the underlying text) actually changes, not
  // on every unrelated re-render (e.g. holdsOpacity changing while dragging the slider).
  const bubbleSegments = useMemo(
    () => (selectedHold && items ? getHoldMentionSnippet(items, selectedHold.id) : null),
    [selectedHold, items]
  );

  // Holds are drawn in the image's rendered pixel space, so the overlay has to be
  // redrawn whenever that box changes size.
  const drawHolds = useCallback(() => {
    const img = imgRef.current;
    const canvas = canvasRef.current;
    if (!img || !canvas || !item.holds?.length) return;

    const width = img.clientWidth;
    const height = img.clientHeight;
    if (!width || !height) return;

    setContainerSize({ width, height });

    // The backing store is sized to the source image's own resolution (matching the
    // editor's SchemeCanvas), not the CSS display box — hold circles are drawn fine
    // regardless, since a stroked arc stays smooth even scaled up, but the hold-number
    // labels are raster text: sized to a CSS-pixel canvas, they read as flat/fixed-size
    // across different hold radii (every value under ~11px collapses to the same 10px
    // floor) and go visibly blocky under the viewer's own pinch/scroll zoom.
    //
    // The resolution comes from the scheme's own `width`/`height` (set once at upload,
    // the true source-file dimensions), not `img.naturalWidth/Height` — this element is
    // a next/image, which in production serves a responsive, re-encoded variant chosen
    // to match its CSS display size, so its `naturalWidth` reflects that smaller variant
    // rather than the source file. Reading the DB dimensions keeps the canvas at full
    // resolution (matching the editor) regardless of which image variant the browser
    // actually loaded for display.
    const nativeWidth = item.width || img.naturalWidth || width;
    const nativeHeight = item.height || img.naturalHeight || height;
    canvas.width = nativeWidth;
    canvas.height = nativeHeight;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      renderHoldsOnCanvas(ctx, item.holds, nativeWidth, nativeHeight, selectedHoldId);
    }
  }, [item.holds, item.width, item.height, selectedHoldId]);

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

  // Tapping a hold focuses it (glow, like the editor's selection state) and, if it's
  // @mentioned in the beta text, shows a preview bubble. Tapping anywhere else —
  // including outside the scheme entirely — clears the focus.
  useEffect(() => {
    if (!selectedHoldId) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (zoomPan.viewportEl?.contains(e.target as Node)) return;
      setSelectedHoldId(null);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [selectedHoldId, zoomPan.viewportEl]);

  const handleCanvasClick = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || !item.holds?.length) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    let hitHoldId: string | null = null;
    let minDist = Infinity;
    item.holds.forEach(h => {
      const pxX = h.x * rect.width;
      const pxY = h.y * rect.height;
      const pxRadius = h.size * rect.width;
      const dist = Math.hypot(x - pxX, y - pxY);
      if (dist <= pxRadius + HIT_TEST_PADDING && dist < minDist) {
        minDist = dist;
        hitHoldId = h.id;
      }
    });
    setSelectedHoldId(hitHoldId);
  }, [item.holds]);

  if (!item.image_url) {
    return <div className="p-8 text-center text-flash-text-muted">{t('no_scheme_image')}</div>;
  }

  return (
    <div className="w-full flex flex-col">
    <div ref={zoomPan.viewportRef} className="relative w-full overflow-hidden bg-black/40" style={zoomPan.viewportStyle}>
      <div style={zoomPan.transformStyle}>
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
          // Plain <img>, not next/image: this layer is mostly-transparent line art (pen
          // strokes, rectangles) — the same content class as the hold labels above, and
          // just as prone to visibly softening under WebP recompression/downscaling. It's
          // also small and already compresses well on its own, so next/image's bandwidth
          // savings here are marginal next to that risk.
          <img
            src={item.canvas_url}
            alt={t('drawings_alt')}
            className="absolute inset-0 w-full h-full object-cover pointer-events-none"
          />
        )}
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          className="absolute top-0 left-0 w-full h-full"
          style={{ opacity: holdsOpacity }}
        />
        {selectedHold && bubbleSegments && (
          <HoldMentionBubble
            hold={selectedHold}
            segments={bubbleSegments}
            containerSize={containerSize}
            scale={zoomPan.scale}
          />
        )}
      </div>
    </div>
      <ZoomControl zoomPan={zoomPan} />
    </div>
  );
}
