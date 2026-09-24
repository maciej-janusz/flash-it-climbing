import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';

interface UseZoomPanOptions {
  minScale?: number;
  maxScale?: number;
  /** Viewer: true — a single pointer/mouse drags to pan once zoomed (read-only, no
   *  competing gesture). Editor: false — a single pointer stays reserved for the
   *  active edit tool; only a two-finger drag pans. */
  singlePointerPan: boolean;
  /** Reset zoom/pan back to identity whenever this changes (e.g. the scheme's image
   *  URL) — covers in-place image replacement, which doesn't remount the component. */
  resetKey: unknown;
}

export interface UseZoomPanResult {
  scale: number;
  /** Apply to whichever node the coordinate math in the caller's own pointer
   *  handlers reads getBoundingClientRect() from or above — see per-component notes
   *  at each call site. transformOrigin is '0 0' so the anchor math below lines up. */
  transformStyle: CSSProperties;
  /** Apply to the new outer, never-transformed wrapper that hosts the gesture
   *  listeners — disables the browser's own pinch-zoom so our pointer handling owns
   *  it, without blocking single-finger scroll/pan on descendants. */
  viewportStyle: CSSProperties;
  isZoomed: boolean;
  isMaxZoom: boolean;
  reset: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  panBy: (dx: number, dy: number) => void;
  /** A callback ref, not a RefObject — some callers (the editors) only mount the
   *  node this attaches to once an image exists, which happens after the initial
   *  render; a plain useRef's `.current` wouldn't tell the hook's effects to
   *  re-attach once that node shows up. Spread directly onto the wrapper's `ref`
   *  prop, same as a RefObject would be. */
  viewportRef: (node: HTMLDivElement | null) => void;
  /** The currently attached viewport node (or null before/after mount) — for
   *  consumers that need direct DOM access (e.g. a click-outside check) instead of
   *  the `ref` callback above. */
  viewportEl: HTMLDivElement | null;
}

interface Point {
  x: number;
  y: number;
}

interface Transform {
  scale: number;
  tx: number;
  ty: number;
}

// Safari's non-standard pinch gesture events — not declared in the TS DOM lib.
interface SafariGestureEvent extends Event {
  scale: number;
  clientX: number;
  clientY: number;
}

const TAP_MOVE_THRESHOLD_PX = 6;
const WHEEL_FACTOR_CLAMP = { min: 0.85, max: 1.15 };
// Per-pixel zoom rate for Ctrl+wheel (Chrome/Firefox trackpad pinch sends small
// deltas, so a gentle base made pinching feel sluggish).
const WHEEL_ZOOM_BASE = 1.01;
// Safari pinch: e.scale is raised to this power so the image zooms faster than the
// fingers spread, matching the Chrome/Firefox pinch feel.
const PINCH_SENSITIVITY = 2;
// +/- buttons step the zoom level by fixed 25% increments (100 → 125 → 150 ...).
const BUTTON_ZOOM_STEP = 0.25;

// Safari (desktop and iPadOS) never reports a trackpad pinch as a `wheel` event
// with ctrlKey=true the way Chrome/Firefox do — it dispatches its own non-standard
// `gesturestart`/`gesturechange`/`gestureend` events instead. `'ongesturestart' in
// window` is the standard feature-detect for this (true only in WebKit).
const supportsGestureEvents = typeof window !== 'undefined' && 'ongesturestart' in window;

// Browsers don't say whether a wheel event came from a trackpad or a mouse wheel,
// so this follows the classification MapLibre/Mapbox GL ship: a mouse wheel on
// macOS (Chrome and Safari alike) reports deltaY in exact multiples of this step,
// Windows reports multiples of 100 or 120, and Firefox reports line units
// (deltaMode 1). Anything else — fractional/irregular pixel deltas, or any
// horizontal component — is a trackpad. (The common `wheelDeltaY === -3 * deltaY`
// test can't be used: WebKit reports that same ratio for both devices.)
const MAC_MOUSE_WHEEL_STEP = 4.000244140625;
// A wheel event arriving within this long of the previous one belongs to the same
// gesture — its classification is decided by the gesture's first event and kept,
// so a trackpad stream can't flip to "mouse" mid-swipe when a delta happens to
// land on one of the step multiples above (and momentum events stay included).
const WHEEL_GESTURE_GAP_MS = 250;

function isMultipleOf(value: number, step: number) {
  const ratio = Math.abs(value) / step;
  return Math.abs(ratio - Math.round(ratio)) < 1e-6;
}

function looksLikeMouseWheel(e: WheelEvent) {
  if (e.deltaMode !== 0) return true;
  if (e.deltaX !== 0) return false;
  if (e.deltaY === 0) return false;
  return isMultipleOf(e.deltaY, MAC_MOUSE_WHEEL_STEP) || isMultipleOf(e.deltaY, 100) || isMultipleOf(e.deltaY, 120);
}

function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/**
 * Shared pinch/wheel zoom + pan for SchemeCell (BetaDocs holds, Topo route lines),
 * in both the read-only viewer and the editor. Implemented purely as a CSS
 * translate+scale transform on top of the existing image/canvas/svg stack, so the
 * existing normalized-coordinate hit-test math in SchemeCanvas.tsx and
 * TopoVectorCanvas.tsx (which reads getBoundingClientRect()) keeps working
 * unmodified — that rect already reflects whatever transform is applied to an
 * ancestor, as long as the transform lands on the right node (see call sites).
 *
 * Desktop zoom is Ctrl/Cmd+scroll only — trackpad pinch is reported by the browser
 * as a wheel event with ctrlKey=true, so it's covered for free. A mouse wheel always
 * scrolls the page; a trackpad two-finger swipe pans the image only while zoomed in
 * and scrolls the page otherwise (mouse vs trackpad is a delta heuristic, see
 * looksLikeMouseWheel).
 */
export function useZoomPan({
  minScale = 1,
  maxScale = 4,
  singlePointerPan,
  resetKey,
}: UseZoomPanOptions): UseZoomPanResult {
  // Internal node storage plus a reactive twin: some callers only mount the ref'd
  // element once an image exists (after the first render), so a plain useRef alone
  // wouldn't cause the effects below — which capture the element once and attach
  // listeners to it — to ever re-run once that element actually shows up. Routing
  // attachment through setState via the ref callback below fixes that.
  const viewportNodeRef = useRef<HTMLDivElement | null>(null);
  const [viewportEl, setViewportEl] = useState<HTMLDivElement | null>(null);
  const viewportRef = useCallback((node: HTMLDivElement | null) => {
    viewportNodeRef.current = node;
    setViewportEl(node);
  }, []);

  const [transform, setTransform] = useState<Transform>({ scale: minScale, tx: 0, ty: 0 });
  // Imperative gesture handlers run between renders and would otherwise close over a
  // stale `transform` — this ref is kept in sync and read from inside them instead.
  const transformRef = useRef(transform);
  transformRef.current = transform;

  const activePointers = useRef(new Map<number, Point>());
  const pinchState = useRef<{ initialDistance: number; initialMidpoint: Point; baseScale: number; baseTx: number; baseTy: number } | null>(null);
  const panState = useRef<{ pointerId: number; startX: number; startY: number; baseTx: number; baseTy: number; moved: boolean } | null>(null);
  // Middle-mouse-button drag-to-pan — independent of singlePointerPan (works in the
  // editor too, since the middle button is never claimed by any edit tool) and of
  // the current zoom level (panning at scale===minScale is just a no-op, clamp()
  // pins tx/ty back to 0 either way).
  const middlePanState = useRef<{ pointerId: number; startX: number; startY: number; baseTx: number; baseTy: number } | null>(null);
  // Safari's pinch gesture: baseline scale/translate captured at gesturestart,
  // scaled by the event's own relative `e.scale` on every gesturechange.
  const safariGestureState = useRef<{ baseScale: number; baseTx: number; baseTy: number } | null>(null);
  // The in-progress wheel gesture's device classification (see looksLikeMouseWheel).
  const wheelGesture = useRef<{ isTrackpad: boolean; lastTime: number } | null>(null);
  // A drag that actually panned still ends in a native 'click' on pointerup (browsers
  // dispatch it independently of stopPropagation on the pointer events) — this flags
  // that click to be swallowed so it doesn't also register as e.g. a hold tap.
  const suppressNextClick = useRef(false);
  // When the last finger of a pinch lifted — any click right after that belongs to the
  // pinch (e.g. a stray tap on the Topo canvas adding a point) and is swallowed.
  const pinchEndedAt = useRef(0);
  // Pointers whose pointerdown reached the edit handlers before a second finger turned
  // the gesture into a pinch. Their pointerup/cancel is still let through so whatever
  // they started (e.g. a Topo point drag with pointer capture) gets properly ended.
  const leadPointers = useRef(new Set<number>());
  // Once a second finger lands, every pointer event for the rest of that gesture
  // (including the remaining single finger after one lifts) stays intercepted until
  // all fingers are up — avoids an ambiguous handoff back into single-pointer edit
  // handlers mid-gesture.
  const gestureLocked = useRef(false);

  const clamp = useCallback((next: Transform): Transform => {
    const scale = Math.min(maxScale, Math.max(minScale, next.scale));
    const el = viewportNodeRef.current;
    if (!el || scale <= minScale + 0.001) {
      return { scale, tx: 0, ty: 0 };
    }
    // offsetWidth/Height is the untransformed layout size (transform only affects
    // paint), which is what the pan-clamp bounds need regardless of current scale.
    const width = el.offsetWidth;
    const height = el.offsetHeight;
    const minTx = width - width * scale;
    const minTy = height - height * scale;
    return {
      scale,
      tx: Math.min(0, Math.max(minTx, next.tx)),
      ty: Math.min(0, Math.max(minTy, next.ty)),
    };
  }, [minScale, maxScale]);

  const applyTransform = useCallback((next: Transform) => {
    const clamped = clamp(next);
    transformRef.current = clamped;
    setTransform(clamped);
  }, [clamp]);

  // Zoom anchored so the content point under (clientX, clientY) stays under it.
  const zoomAt = useCallback((clientX: number, clientY: number, scaleMultiplier: number) => {
    const el = viewportNodeRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cur = transformRef.current;
    const anchorX = clientX - rect.left;
    const anchorY = clientY - rect.top;
    const contentX = (anchorX - cur.tx) / cur.scale;
    const contentY = (anchorY - cur.ty) / cur.scale;
    // Clamp the scale before deriving the translate: past the limit the scale stops,
    // and the anchor math must stop with it or the image drifts toward the cursor.
    const nextScale = Math.min(maxScale, Math.max(minScale, cur.scale * scaleMultiplier));
    applyTransform({
      scale: nextScale,
      tx: anchorX - contentX * nextScale,
      ty: anchorY - contentY * nextScale,
    });
  }, [applyTransform, minScale, maxScale]);

  useEffect(() => {
    const el = viewportNodeRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      // Ctrl+scroll zooms (Chrome/Firefox also report a trackpad pinch this way;
      // Safari's pinch is handled by the gesture-event effect below).
      if (e.ctrlKey) {
        e.preventDefault();
        let deltaY = e.deltaY;
        if (e.deltaMode === 1) deltaY *= 16; // DOM_DELTA_LINE
        else if (e.deltaMode === 2) deltaY *= el.offsetHeight; // DOM_DELTA_PAGE
        const factor = Math.min(WHEEL_FACTOR_CLAMP.max, Math.max(WHEEL_FACTOR_CLAMP.min, Math.pow(WHEEL_ZOOM_BASE, -deltaY)));
        zoomAt(e.clientX, e.clientY, factor);
        return;
      }

      const now = e.timeStamp;
      const prev = wheelGesture.current;
      const gesture = prev && now - prev.lastTime <= WHEEL_GESTURE_GAP_MS
        ? prev
        : { isTrackpad: !looksLikeMouseWheel(e), lastTime: now };
      gesture.lastTime = now;
      wheelGesture.current = gesture;

      // A mouse wheel always scrolls the page (the mouse pans with a middle-button
      // drag instead), and so does a trackpad at 100% — only a trackpad two-finger
      // swipe over a zoomed-in scheme pans the image.
      if (!gesture.isTrackpad || transformRef.current.scale <= minScale + 0.01) return;
      e.preventDefault();
      const cur = transformRef.current;
      applyTransform({ scale: cur.scale, tx: cur.tx - e.deltaX, ty: cur.ty - e.deltaY });
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomAt, applyTransform, minScale, viewportEl]);

  // Safari-only: real pinch-to-zoom. `gesturestart`/`gesturechange`/`gestureend`
  // are non-standard WebKit events (not in the TS DOM lib, hence the local type and
  // the `as EventListener` casts below), the only way this browser reports an
  // actual pinch — see the supportsGestureEvents comment near the top of the file.
  useEffect(() => {
    if (!supportsGestureEvents) return;
    const el = viewportNodeRef.current;
    if (!el) return;

    const onGestureStart = (e: SafariGestureEvent) => {
      e.preventDefault();
      const cur = transformRef.current;
      safariGestureState.current = { baseScale: cur.scale, baseTx: cur.tx, baseTy: cur.ty };
    };

    const onGestureChange = (e: SafariGestureEvent) => {
      e.preventDefault();
      const state = safariGestureState.current;
      if (!state) return;
      const rect = el.getBoundingClientRect();
      const anchorX = e.clientX - rect.left;
      const anchorY = e.clientY - rect.top;
      const nextScale = Math.min(maxScale, Math.max(minScale, state.baseScale * Math.pow(e.scale, PINCH_SENSITIVITY)));
      const contentX = (anchorX - state.baseTx) / state.baseScale;
      const contentY = (anchorY - state.baseTy) / state.baseScale;
      applyTransform({
        scale: nextScale,
        tx: anchorX - contentX * nextScale,
        ty: anchorY - contentY * nextScale,
      });
    };

    const onGestureEnd = (e: SafariGestureEvent) => {
      e.preventDefault();
      safariGestureState.current = null;
    };

    el.addEventListener('gesturestart', onGestureStart as EventListener);
    el.addEventListener('gesturechange', onGestureChange as EventListener);
    el.addEventListener('gestureend', onGestureEnd as EventListener);
    return () => {
      el.removeEventListener('gesturestart', onGestureStart as EventListener);
      el.removeEventListener('gesturechange', onGestureChange as EventListener);
      el.removeEventListener('gestureend', onGestureEnd as EventListener);
    };
  }, [applyTransform, minScale, maxScale, viewportEl]);

  // Native, capture-phase listeners directly on the viewport DOM node run before the
  // event can descend any further toward SchemeCanvas's/TopoVectorCanvas's own
  // (bubble-phase) handlers — stopPropagation() here fully suppresses it for them.
  useEffect(() => {
    const el = viewportNodeRef.current;
    if (!el) return;

    const onPointerDown = (e: PointerEvent) => {
      // Middle-mouse-button drag: independent of everything else below — it's never
      // claimed by an edit tool, so it doesn't need the gesture-lock/pointer-count
      // bookkeeping those use. preventDefault stops the browser's own native
      // middle-click autoscroll mode from kicking in at the same time.
      if (e.button === 1) {
        e.preventDefault();
        e.stopPropagation();
        middlePanState.current = {
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          baseTx: transformRef.current.tx,
          baseTy: transformRef.current.ty,
        };
        try {
          el.setPointerCapture(e.pointerId);
        } catch {
          // Drag still works via normal event targeting even if capture fails.
        }
        return;
      }

      activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activePointers.current.size === 2) {
        gestureLocked.current = true;
        e.stopPropagation();
        panState.current = null;
        const [a, b] = Array.from(activePointers.current.values());
        pinchState.current = {
          initialDistance: distance(a, b),
          initialMidpoint: midpoint(a, b),
          baseScale: transformRef.current.scale,
          baseTx: transformRef.current.tx,
          baseTy: transformRef.current.ty,
        };
        return;
      }

      if (gestureLocked.current) {
        e.stopPropagation();
        return;
      }

      leadPointers.current.add(e.pointerId);

      if (singlePointerPan && transformRef.current.scale > minScale + 0.01) {
        panState.current = {
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          baseTx: transformRef.current.tx,
          baseTy: transformRef.current.ty,
          moved: false,
        };
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (middlePanState.current && middlePanState.current.pointerId === e.pointerId) {
        e.stopPropagation();
        const dx = e.clientX - middlePanState.current.startX;
        const dy = e.clientY - middlePanState.current.startY;
        applyTransform({ scale: transformRef.current.scale, tx: middlePanState.current.baseTx + dx, ty: middlePanState.current.baseTy + dy });
        return;
      }

      if (activePointers.current.has(e.pointerId)) {
        activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      if (gestureLocked.current) {
        e.stopPropagation();
        if (activePointers.current.size >= 2 && pinchState.current) {
          const [a, b] = Array.from(activePointers.current.values());
          const dist = distance(a, b);
          const mid = midpoint(a, b);
          const { initialDistance, initialMidpoint, baseScale, baseTx, baseTy } = pinchState.current;
          const rect = el.getBoundingClientRect();
          const nextScale = baseScale * (dist / initialDistance);
          const anchorX = initialMidpoint.x - rect.left;
          const anchorY = initialMidpoint.y - rect.top;
          const contentX = (anchorX - baseTx) / baseScale;
          const contentY = (anchorY - baseTy) / baseScale;
          applyTransform({
            scale: nextScale,
            tx: anchorX - contentX * nextScale + (mid.x - initialMidpoint.x),
            ty: anchorY - contentY * nextScale + (mid.y - initialMidpoint.y),
          });
        }
        return;
      }

      if (panState.current && panState.current.pointerId === e.pointerId) {
        const dx = e.clientX - panState.current.startX;
        const dy = e.clientY - panState.current.startY;
        if (!panState.current.moved && Math.hypot(dx, dy) > TAP_MOVE_THRESHOLD_PX) {
          panState.current.moved = true;
        }
        if (panState.current.moved) {
          suppressNextClick.current = true;
          e.stopPropagation();
          applyTransform({ scale: transformRef.current.scale, tx: panState.current.baseTx + dx, ty: panState.current.baseTy + dy });
        }
      }
    };

    const onPointerEnd = (e: PointerEvent) => {
      if (middlePanState.current && middlePanState.current.pointerId === e.pointerId) {
        e.stopPropagation();
        try {
          el.releasePointerCapture(e.pointerId);
        } catch {
          // Never captured — nothing to release.
        }
        middlePanState.current = null;
        return;
      }

      activePointers.current.delete(e.pointerId);
      const wasLead = leadPointers.current.delete(e.pointerId);

      if (gestureLocked.current) {
        if (!wasLead) e.stopPropagation();
        if (activePointers.current.size < 2) pinchState.current = null;
        if (activePointers.current.size === 0) {
          gestureLocked.current = false;
          pinchEndedAt.current = performance.now();
        }
        return;
      }

      if (panState.current && panState.current.pointerId === e.pointerId) {
        if (panState.current.moved) e.stopPropagation();
        panState.current = null;
      }
    };

    const onClickCapture = (e: MouseEvent) => {
      if (performance.now() - pinchEndedAt.current < 400) {
        e.stopPropagation();
        e.preventDefault();
        return;
      }
      if (!suppressNextClick.current) return;
      suppressNextClick.current = false;
      e.stopPropagation();
      e.preventDefault();
    };

    el.addEventListener('pointerdown', onPointerDown, { capture: true });
    el.addEventListener('pointermove', onPointerMove, { capture: true });
    el.addEventListener('pointerup', onPointerEnd, { capture: true });
    el.addEventListener('pointercancel', onPointerEnd, { capture: true });
    el.addEventListener('click', onClickCapture, { capture: true });
    return () => {
      el.removeEventListener('pointerdown', onPointerDown, { capture: true });
      el.removeEventListener('pointermove', onPointerMove, { capture: true });
      el.removeEventListener('pointerup', onPointerEnd, { capture: true });
      el.removeEventListener('pointercancel', onPointerEnd, { capture: true });
      el.removeEventListener('click', onClickCapture, { capture: true });
    };
  }, [applyTransform, singlePointerPan, minScale, viewportEl]);

  const reset = useCallback(() => {
    activePointers.current.clear();
    leadPointers.current.clear();
    pinchState.current = null;
    panState.current = null;
    middlePanState.current = null;
    safariGestureState.current = null;
    wheelGesture.current = null;
    gestureLocked.current = false;
    applyTransform({ scale: minScale, tx: 0, ty: 0 });
  }, [applyTransform, minScale]);

  useEffect(() => {
    reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);

  // Steps to the next 25% mark in the given direction, so a pinch-zoomed 137%
  // goes to 150% / 125% rather than 162% / 112%.
  const stepZoom = useCallback((direction: 1 | -1) => {
    const el = viewportNodeRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cur = transformRef.current.scale;
    const steps = cur / BUTTON_ZOOM_STEP;
    const target = (direction > 0 ? Math.floor(steps + 1e-6) + 1 : Math.ceil(steps - 1e-6) - 1) * BUTTON_ZOOM_STEP;
    zoomAt(rect.left + rect.width / 2, rect.top + rect.height / 2, target / cur);
  }, [zoomAt]);

  const zoomIn = useCallback(() => stepZoom(1), [stepZoom]);
  const zoomOut = useCallback(() => stepZoom(-1), [stepZoom]);

  // For on-screen directional pan buttons — dx/dy in screen px, same sign convention
  // as the transform's own translateX/Y (positive dx shifts content right).
  const panBy = useCallback((dx: number, dy: number) => {
    const cur = transformRef.current;
    applyTransform({ scale: cur.scale, tx: cur.tx + dx, ty: cur.ty + dy });
  }, [applyTransform]);

  return {
    scale: transform.scale,
    transformStyle: {
      transform: `translate(${transform.tx}px, ${transform.ty}px) scale(${transform.scale})`,
      transformOrigin: '0 0',
      willChange: transform.scale > minScale + 0.001 ? 'transform' : undefined,
    },
    // No overscroll-behavior here: the viewport is overflow:hidden, which WebKit
    // treats as a link in the scroll chain, so `contain` there stops every wheel
    // scroll over the scheme from ever reaching the page in Safari (Chrome skips
    // non-user-scrollable containers, which is why it only broke there).
    viewportStyle: {
      touchAction: 'pan-x pan-y',
    },
    isZoomed: transform.scale > minScale + 0.01,
    isMaxZoom: transform.scale >= maxScale - 0.01,
    reset,
    zoomIn,
    zoomOut,
    panBy,
    viewportRef,
    viewportEl,
  };
}
