import { Minus, Plus, ArrowUp, ArrowDown, ArrowLeft, ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils/utils';
import type { UseZoomPanResult } from '@/hooks/useZoomPan';

interface ZoomControlProps {
  zoomPan: Pick<UseZoomPanResult, 'scale' | 'isZoomed' | 'isMaxZoom' | 'zoomIn' | 'zoomOut' | 'reset' | 'panBy'>;
  /** Which edge gets the divider border — this bar always sits directly below (or
   *  above) the scheme image, in its own dedicated row, the same way in every
   *  context (BetaDocs/Topo × viewer/editor). Defaults to 'bottom'. */
  position?: 'top' | 'bottom';
}

const PAN_STEP_PX = 60;

// Same muted-icon/brighten-on-hover treatment as the app's other icon-only
// controls (see .btn-ghost in globals.css and SchemeToolMenu's ToolbarBtn) —
// plain text-white here read as louder/brighter than every neighboring label.
const buttonClass = 'flex h-7 w-7 items-center justify-center rounded-md text-flash-text-muted hover:text-white hover:bg-white/10 transition-colors disabled:opacity-40 disabled:hover:text-flash-text-muted disabled:hover:bg-transparent';
const pillClass = 'flex h-9 shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-1';

// Ctrl/Cmd+scroll and pinch are the primary zoom triggers but neither is obvious
// from looking at the card, and once zoomed there's no gesture-free way to pan on a
// mouse-only desktop — this bar is the discoverable fallback for both.
export function ZoomControl({ zoomPan, position = 'bottom' }: ZoomControlProps) {
  return (
    <div
      className={cn(
        // bg-flash-bg-secondary, not bg-black — some hosts (e.g. the topo editor's
        // workspace wrapper) sit directly on the page's own near-black background,
        // where a black-on-black bar has no visible edge and reads as buttons
        // floating in empty space rather than a panel.
        // p-4 matches the padding rhythm of the card header sitting right below
        // this (e.g. TopoRouteTable's own header row) — a smaller value read as
        // cramped next to it.
        'flex items-center justify-center bg-flash-bg-secondary/40 px-3 py-4',
        position === 'top' ? 'border-b border-flash-border/50' : 'border-t border-flash-border/50'
      )}
      onClick={e => e.stopPropagation()}
    >
      {/* A 3-column grid, not a plain flex row — the zoom pill lives in the fixed
          center column, and the pan pills sit in the two equal (1fr) side columns.
          Because both side columns always hold the same amount of content as each
          other (either both empty at rest, or both a 2-button pill once zoomed),
          they stay the same width as one another, which keeps the center column —
          and the zoom pill inside it — from ever sliding sideways when the pan
          controls appear or disappear. A plain `justify-center` row doing this
          instead recenters the *whole* row's content each time, which visibly
          shifts the zoom pill itself. */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="flex justify-end">
          {zoomPan.isZoomed && (
            <div className={pillClass}>
              <button type="button" onClick={() => zoomPan.panBy(PAN_STEP_PX, 0)} className={buttonClass} aria-label="Pan left">
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => zoomPan.panBy(0, PAN_STEP_PX)} className={buttonClass} aria-label="Pan up">
                <ArrowUp className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        <div className={pillClass}>
          <button type="button" onClick={zoomPan.zoomOut} className={buttonClass} disabled={!zoomPan.isZoomed} aria-label="Zoom out">
            <Minus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={zoomPan.reset}
            className="min-w-[3.5rem] px-1 text-center text-[11px] font-bold uppercase tracking-wider text-flash-text-muted disabled:opacity-40"
            disabled={!zoomPan.isZoomed}
            aria-label="Reset zoom"
          >
            {Math.round(zoomPan.scale * 100)}%
          </button>
          <button type="button" onClick={zoomPan.zoomIn} className={buttonClass} disabled={zoomPan.isMaxZoom} aria-label="Zoom in">
            <Plus className="h-4 w-4" />
          </button>
        </div>

        <div className="flex justify-start">
          {zoomPan.isZoomed && (
            <div className={pillClass}>
              <button type="button" onClick={() => zoomPan.panBy(0, -PAN_STEP_PX)} className={buttonClass} aria-label="Pan down">
                <ArrowDown className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => zoomPan.panBy(-PAN_STEP_PX, 0)} className={buttonClass} aria-label="Pan right">
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
