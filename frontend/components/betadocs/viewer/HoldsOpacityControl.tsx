import { useCallback, useRef } from 'react';
import { useTranslations } from 'next-intl';

interface HoldsOpacityControlProps {
  value: number; // 0..1
  onChange: (value: number) => void;
}

// A plain two-tone progress-style slider — a lighter fill grows across a darker
// track as the value increases. Dragging anywhere across it maps pointer x straight
// to the value.
export function HoldsOpacityControl({ value, onChange }: HoldsOpacityControlProps) {
  const t = useTranslations('BetaDocs');
  const ref = useRef<HTMLDivElement>(null);
  const activePointerId = useRef<number | null>(null);

  const updateFromClientX = useCallback((clientX: number) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = rect.width > 0 ? (clientX - rect.left) / rect.width : 0;
    onChange(Math.min(1, Math.max(0, ratio)));
  }, [onChange]);

  // Pointer capture (rather than window-level listeners) guarantees move/up/cancel
  // all land on this element no matter where the pointer travels, and that they fire
  // at all — a window listener cleaned up only on "pointerup" leaks permanently the
  // moment a drag ends via "pointercancel" instead (routine on touch, e.g. when the
  // gesture gets reinterpreted as a page scroll), leaving it reacting to every later
  // touch-move anywhere on the page, including ordinary scrolling.
  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    // A second finger landing mid-drag would otherwise overwrite the first pointer's
    // move/up/cancel handlers, so its eventual "end" event nulls them out from under
    // the still-active first pointer instead of the (ignored) second one.
    if (activePointerId.current !== null) return;

    e.stopPropagation();
    const el = e.currentTarget;
    activePointerId.current = e.pointerId;
    // The initial tap must register even if capture itself fails — pointer capture is
    // best-effort reliability for the drag continuing smoothly off-element, not a
    // precondition for the tap. Some mobile browsers (Safari's Pointer Events support
    // in particular has had rough edges) can reject setPointerCapture in edge cases;
    // an uncaught throw here would abort the handler before the value ever updates.
    updateFromClientX(e.clientX);
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // Drag-tracking below still works via the DOM's normal event targeting.
    }

    const handleMove = (ev: PointerEvent) => updateFromClientX(ev.clientX);
    const handleEnd = (ev: PointerEvent) => {
      try {
        el.releasePointerCapture(ev.pointerId);
      } catch {
        // Never captured (setPointerCapture above failed) — nothing to release.
      }
      el.onpointermove = null;
      el.onpointerup = null;
      el.onpointercancel = null;
      activePointerId.current = null;
    };
    el.onpointermove = handleMove;
    el.onpointerup = handleEnd;
    el.onpointercancel = handleEnd;
  }, [updateFromClientX]);

  return (
    <div
      ref={ref}
      onPointerDown={handlePointerDown}
      onClick={e => e.stopPropagation()}
      className="relative h-9 w-40 shrink-0 cursor-ew-resize touch-none select-none overflow-hidden rounded-lg border border-white/10 bg-white/5"
    >
      <div
        className="absolute inset-y-0 left-0 bg-white/15"
        style={{ width: `${value * 100}%` }}
      />
      <span className="pointer-events-none relative z-10 flex h-full items-center justify-center px-4 text-[11px] font-bold uppercase tracking-wider text-white">
        {t('holds_opacity')} {Math.round(value * 100)}%
      </span>
    </div>
  );
}
