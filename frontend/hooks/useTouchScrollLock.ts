import { useEffect, RefObject } from "react";

/**
 * Blocks native touch scrolling on `ref` while `activeRef.current` is true.
 *
 * The listener stays attached for the component's lifetime and decides per-event whether
 * to preventDefault — it does NOT attach/detach based on a boolean prop. Gating attachment
 * itself on a value would only take effect after that value's state update reaches the DOM,
 * one render late; the very first `touchmove` of a drag can fire before that commit. Reading
 * a ref instead means the caller can flip `activeRef.current` synchronously inside the same
 * touchstart/pointerdown handler that starts the drag, so even that first move is caught.
 */
export function useTouchScrollLock(ref: RefObject<HTMLElement | null>, activeRef: RefObject<boolean>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const onTouchMove = (e: TouchEvent) => {
      if (activeRef.current) e.preventDefault();
    };
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    return () => el.removeEventListener("touchmove", onTouchMove);
  }, [ref, activeRef]);
}
