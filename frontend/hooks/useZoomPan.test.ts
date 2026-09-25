import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useZoomPan } from './useZoomPan';

const WIDTH = 400;
const HEIGHT = 200;

// jsdom has no layout: the viewport gets a fixed 400×200 box at the page origin, and a
// child element stands in for SchemeCanvas/TopoVectorCanvas to observe what the hook lets through.
function makeViewport() {
  const viewport = document.createElement('div');
  const child = document.createElement('div');
  viewport.appendChild(child);
  document.body.appendChild(viewport);
  Object.defineProperty(viewport, 'offsetWidth', { value: WIDTH });
  Object.defineProperty(viewport, 'offsetHeight', { value: HEIGHT });
  viewport.getBoundingClientRect = () => ({ left: 0, top: 0, width: WIDTH, height: HEIGHT, right: WIDTH, bottom: HEIGHT, x: 0, y: 0, toJSON: () => ({}) });
  viewport.setPointerCapture = vi.fn();
  viewport.releasePointerCapture = vi.fn();
  return { viewport, child };
}

function pointer(target: Element, type: string, id: number, x: number, y: number, button = 0) {
  const e = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button });
  Object.defineProperty(e, 'pointerId', { value: id });
  act(() => { target.dispatchEvent(e); });
  return e;
}

function wheel(target: Element, init: WheelEventInit) {
  const e = new WheelEvent('wheel', { bubbles: true, cancelable: true, ...init });
  act(() => { target.dispatchEvent(e); });
  return e;
}

function setup(singlePointerPan = true, resetKey: unknown = 'img-1') {
  const { viewport, child } = makeViewport();
  const hook = renderHook((props: { resetKey: unknown }) => useZoomPan({ singlePointerPan, resetKey: props.resetKey }), {
    initialProps: { resetKey },
  });
  act(() => hook.result.current.viewportRef(viewport));
  return { ...hook, viewport, child };
}

const translate = (style: React.CSSProperties) =>
  (style.transform as string).match(/translate\((-?[\d.]+)px, (-?[\d.]+)px\)/)!.slice(1).map(Number);

describe('useZoomPan', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('zoom buttons', () => {
    it('step in 25% increments anchored at the viewport centre', () => {
      const { result } = setup();

      act(() => result.current.zoomIn());

      expect(result.current.scale).toBe(1.25);
      expect(result.current.isZoomed).toBe(true);
      // The centre (200, 100) stays put: tx = 200 - 200 * 1.25.
      expect(translate(result.current.transformStyle)).toEqual([-50, -25]);

      act(() => result.current.zoomIn());
      act(() => result.current.zoomOut());
      expect(result.current.scale).toBe(1.25);
    });

    it('stop at the min and max scale', () => {
      const { result } = setup();

      act(() => result.current.zoomOut());
      expect(result.current.scale).toBe(1);
      expect(result.current.isZoomed).toBe(false);

      for (let i = 0; i < 20; i++) act(() => result.current.zoomIn());
      expect(result.current.scale).toBe(4);
      expect(result.current.isMaxZoom).toBe(true);
    });

    it('snap an in-between scale to the next 25% mark', () => {
      const { result, viewport } = setup();
      // Ctrl+wheel to an off-grid scale: 1.15 × 1.15 ≈ 1.3225.
      wheel(viewport, { ctrlKey: true, deltaY: -100, clientX: 200, clientY: 100 });
      wheel(viewport, { ctrlKey: true, deltaY: -100, clientX: 200, clientY: 100 });
      expect(result.current.scale).toBeCloseTo(1.3225);

      act(() => result.current.zoomIn());
      expect(result.current.scale).toBeCloseTo(1.5);
      act(() => result.current.zoomOut());
      act(() => result.current.zoomOut());
      expect(result.current.scale).toBeCloseTo(1);
    });
  });

  describe('pan', () => {
    it('panBy is clamped to the zoomed content bounds', () => {
      const { result } = setup();
      act(() => result.current.zoomIn());
      act(() => result.current.zoomIn());
      act(() => result.current.zoomIn());
      act(() => result.current.zoomIn()); // scale 2

      act(() => result.current.panBy(-10000, -10000));
      expect(translate(result.current.transformStyle)).toEqual([WIDTH - WIDTH * 2, HEIGHT - HEIGHT * 2]);

      act(() => result.current.panBy(10000, 10000));
      expect(translate(result.current.transformStyle)).toEqual([0, 0]);
    });

    it('panBy does nothing at 100%', () => {
      const { result } = setup();

      act(() => result.current.panBy(50, 50));

      expect(translate(result.current.transformStyle)).toEqual([0, 0]);
    });
  });

  describe('wheel', () => {
    it('ctrl+wheel zooms at the cursor, clamped per event', () => {
      const { result, viewport } = setup();

      const e = wheel(viewport, { ctrlKey: true, deltaY: -1000, clientX: 0, clientY: 0 });

      expect(e.defaultPrevented).toBe(true);
      expect(result.current.scale).toBeCloseTo(1.15); // factor clamped to 1.15
      expect(translate(result.current.transformStyle)).toEqual([0, 0]); // anchored at the top-left corner
    });

    it('a trackpad swipe pans only while zoomed in', () => {
      const { result, viewport } = setup();

      const atRest = wheel(viewport, { deltaY: 7.5, deltaX: 3 });
      expect(atRest.defaultPrevented).toBe(false); // page scrolls

      act(() => result.current.zoomIn());
      act(() => result.current.zoomIn()); // 1.5
      const before = translate(result.current.transformStyle);
      const zoomed = wheel(viewport, { deltaY: 7.5, deltaX: 3, timeStamp: 1000 } as WheelEventInit);

      expect(zoomed.defaultPrevented).toBe(true);
      expect(translate(result.current.transformStyle)).toEqual([before[0] - 3, before[1] - 7.5]);
    });

    it('a mouse wheel always scrolls the page, even when zoomed in', () => {
      const { result, viewport } = setup();
      act(() => result.current.zoomIn());

      const e = wheel(viewport, { deltaY: 100 });

      expect(e.defaultPrevented).toBe(false);
      expect(result.current.scale).toBe(1.25);
    });
  });

  describe('pointer gestures', () => {
    it('viewer: a single-pointer drag pans once zoomed and swallows the trailing click', () => {
      const { result, viewport, child } = setup(true);
      act(() => result.current.zoomIn());
      act(() => result.current.zoomIn()); // 1.5
      const [tx0, ty0] = translate(result.current.transformStyle);
      const childMoves = vi.fn();
      const childClicks = vi.fn();
      child.addEventListener('pointermove', childMoves);
      child.addEventListener('click', childClicks);

      pointer(child, 'pointerdown', 1, 100, 100);
      pointer(child, 'pointermove', 1, 80, 90);
      pointer(child, 'pointerup', 1, 80, 90);
      act(() => { child.click(); });

      expect(translate(result.current.transformStyle)).toEqual([tx0 - 20, ty0 - 10]);
      expect(childMoves).not.toHaveBeenCalled();
      expect(childClicks).not.toHaveBeenCalled();
    });

    it('viewer: a tap below the move threshold still reaches the content as a click', () => {
      const { result, child } = setup(true);
      act(() => result.current.zoomIn());
      const childClicks = vi.fn();
      child.addEventListener('click', childClicks);

      pointer(child, 'pointerdown', 1, 100, 100);
      pointer(child, 'pointermove', 1, 103, 102);
      pointer(child, 'pointerup', 1, 103, 102);
      act(() => { child.click(); });

      expect(childClicks).toHaveBeenCalledTimes(1);
    });

    it('editor: a single-pointer drag is left to the edit tool', () => {
      const { result, child } = setup(false);
      act(() => result.current.zoomIn());
      const before = translate(result.current.transformStyle);
      const childMoves = vi.fn();
      child.addEventListener('pointermove', childMoves);

      pointer(child, 'pointerdown', 1, 100, 100);
      pointer(child, 'pointermove', 1, 50, 50);

      expect(childMoves).toHaveBeenCalled();
      expect(translate(result.current.transformStyle)).toEqual(before);
    });

    it('a two-finger pinch zooms and is hidden from the content', () => {
      const { result, child } = setup(false);
      const childMoves = vi.fn();
      child.addEventListener('pointermove', childMoves);

      pointer(child, 'pointerdown', 1, 150, 100);
      pointer(child, 'pointerdown', 2, 250, 100);
      pointer(child, 'pointermove', 2, 350, 100); // distance 100 -> 200

      expect(result.current.scale).toBeCloseTo(2);
      expect(childMoves).not.toHaveBeenCalled();

      pointer(child, 'pointerup', 2, 350, 100);
      pointer(child, 'pointermove', 1, 140, 100); // remaining finger stays intercepted
      expect(childMoves).not.toHaveBeenCalled();
    });

    it('a middle-button drag pans in the editor too', () => {
      const { result, viewport } = setup(false);
      act(() => result.current.zoomIn());
      act(() => result.current.zoomIn());
      const [tx0, ty0] = translate(result.current.transformStyle);

      pointer(viewport, 'pointerdown', 9, 100, 100, 1);
      pointer(viewport, 'pointermove', 9, 90, 95);
      pointer(viewport, 'pointerup', 9, 90, 95);

      expect(translate(result.current.transformStyle)).toEqual([tx0 - 10, ty0 - 5]);
      expect(viewport.setPointerCapture).toHaveBeenCalledWith(9);
      expect(viewport.releasePointerCapture).toHaveBeenCalledWith(9);
    });
  });

  it('resets to 100% when the resetKey changes (e.g. image replaced)', () => {
    const { result, rerender } = setup(true, 'img-1');
    act(() => result.current.zoomIn());
    act(() => result.current.panBy(-20, -20));

    rerender({ resetKey: 'img-2' });

    expect(result.current.scale).toBe(1);
    expect(translate(result.current.transformStyle)).toEqual([0, 0]);
  });
});
