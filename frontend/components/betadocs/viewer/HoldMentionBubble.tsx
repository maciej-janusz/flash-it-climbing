import { useLayoutEffect, useRef, useState } from 'react';
import type { Hold } from '@/types/betadocs';
import type { HoldMentionSegment } from '@/lib/utils/holdMention';

// Keeps the bubble (and its arrow) from touching the image's edges.
const BUBBLE_EDGE_MARGIN = 8;
// Keeps the arrow inside the bubble's rounded corners rather than right at them.
const ARROW_EDGE_MARGIN = 14;

interface HoldMentionBubbleProps {
  hold: Hold;
  segments: HoldMentionSegment[];
  containerSize: { width: number; height: number };
  /** The viewer's current zoom scale. This element renders inside the same
   *  zoomed/panned wrapper as the hold overlay (so its left/top percentages keep
   *  tracking the hold under pan+zoom), which also means it inherits that wrapper's
   *  `scale()` — countered below so the bubble itself always renders at a constant
   *  screen size instead of growing/shrinking with the zoom level. */
  scale: number;
}

// The preview bubble shown next to a focused hold, with its own @mention text. Split
// out of ReadOnlyScheme because the positioning math (clamping to the container,
// sliding the arrow toward whichever edge the bubble got pushed against) is a
// self-contained concern that doesn't need to live inline in the parent's JSX.
export function HoldMentionBubble({ hold, segments, containerSize, scale }: HoldMentionBubbleProps) {
  const bubbleRef = useRef<HTMLDivElement>(null);
  const [bubbleHeight, setBubbleHeight] = useState(0);

  // Measure the bubble once it has real content, so its position can be clamped to the
  // container in actual pixels instead of guessing with a fixed offset.
  useLayoutEffect(() => {
    if (bubbleRef.current) setBubbleHeight(bubbleRef.current.offsetHeight);
  }, [segments]);

  // Flip to the hold's left once it sits in the right ~40% of the image, so the
  // bubble doesn't get clipped by the container edge.
  const side: 'left' | 'right' = hold.x > 0.6 ? 'left' : 'right';

  // `top` always sits exactly at the hold's own (unclamped) local Y — like `left`
  // above, this is the anchor the box gets placed at before its own transform below
  // nudges it away. Any "stay inside the image" correction happens entirely in that
  // transform, in real screen pixels, instead of being baked into `top` here: `top`
  // lives in the ancestor's local/unscaled space, so a correction baked in here would
  // get multiplied by the current zoom `scale` right along with everything else —
  // turning an 8px edge margin into an ever-growing on-screen gap the more you zoom in
  // (the bug this whole file exists to avoid; see the comment below).
  const holdYPx = hold.y * containerSize.height;

  // Desired vertical placement, in real screen pixels: centered on the hold, then
  // clamped so the (constant-size, see below) bubble doesn't overhang the image's own
  // top/bottom edge. Both sides of this comparison are screen pixels — the image's
  // current screen height (`containerSize.height * scale`) against `bubbleHeight`,
  // which is already screen-constant — so the correction this produces is too, and the
  // arrow stays the same visual distance from the hold at any zoom level instead of
  // drifting further away as you zoom in (what a local/unscaled clamp would do).
  const imageScreenHeight = containerSize.height * scale;
  const desiredScreenTop = holdYPx * scale - bubbleHeight / 2;
  let screenCorrectionY = 0;
  if (imageScreenHeight > 0 && bubbleHeight > 0) {
    const minScreenTop = BUBBLE_EDGE_MARGIN;
    const maxScreenTop = imageScreenHeight - bubbleHeight - BUBBLE_EDGE_MARGIN;
    const clampedScreenTop = Math.min(Math.max(desiredScreenTop, minScreenTop), Math.max(minScreenTop, maxScreenTop));
    screenCorrectionY = clampedScreenTop - desiredScreenTop;
  }
  // The arrow slides opposite the correction so it keeps pointing at the hold's actual
  // height once the box itself has been nudged up or down to stay on-screen.
  const arrowTopPx = Math.min(
    Math.max(bubbleHeight / 2 - screenCorrectionY, ARROW_EDGE_MARGIN),
    Math.max(ARROW_EDGE_MARGIN, bubbleHeight - ARROW_EDGE_MARGIN)
  );

  // The gap has to clear the hold's own drawn radius (which varies a lot between
  // holds), or the arrow ends up overlapping the marker instead of pointing at it.
  // Deliberately NOT scaled by the current zoom: the hold's on-screen radius does grow
  // as you zoom in, but chasing that would make the desired screen gap keep growing
  // too, i.e. the bubble visibly drifting away from the hold the more you zoom.
  // Clearing the hold's base (unzoomed) radius is enough margin at every zoom level in
  // practice, and keeps this a genuinely fixed screen distance.
  const holdRadiusPx = hold.size * containerSize.width;
  const screenGap = Math.max(18, holdRadiusPx + 14);

  // Counter-scale so the bubble renders at a constant screen size regardless of the
  // ancestor's zoom: `scale()` shrinks/grows this element back down to size 1 once the
  // ancestor's own scale multiplies it back out. The horizontal gap and the vertical
  // edge correction are both expressed in real screen pixels above, then divided by
  // `scale` here (mirroring `scale(invScale)`) so the ancestor's multiplication hands
  // them straight back — landing at exactly that many screen pixels regardless of zoom.
  // transformOrigin sits at the box's own edge nearest the hold — (0,0) is where `left`/
  // `top` placed it, i.e. exactly at the hold — so scaling the box never moves that
  // point; only the translate below does, by a fixed screen amount.
  const invScale = scale > 0 ? 1 / scale : 1;
  const localGap = scale > 0 ? screenGap / scale : screenGap;
  // `top` placed the box's top edge (not center) at the hold, so on top of any clamp
  // correction this also carries the constant -bubbleHeight/2 shift that centers the
  // box on the hold in the first place.
  const screenTranslateY = screenCorrectionY - bubbleHeight / 2;
  const localTranslateY = scale > 0 ? screenTranslateY / scale : screenTranslateY;

  return (
    <div
      ref={bubbleRef}
      className="absolute z-10 w-max max-w-[180px] whitespace-normal break-words rounded-2xl bg-neutral-600/95 px-3 py-2 text-xs leading-snug text-white shadow-lg pointer-events-none"
      style={{
        left: `${hold.x * 100}%`,
        top: containerSize.height > 0 ? `${holdYPx}px` : `${hold.y * 100}%`,
        transformOrigin: side === 'right' ? '0 0' : '100% 0',
        transform:
          side === 'right'
            ? `translate(${localGap}px, ${localTranslateY}px) scale(${invScale})`
            : `translate(calc(-100% - ${localGap}px), ${localTranslateY}px) scale(${invScale})`,
      }}
    >
      {segments.map((seg, i) => {
        if (seg.type === 'mention') {
          return (
            <span
              key={i}
              className="mx-0.5 inline-block rounded bg-flash-primary px-1 py-0.5 align-middle text-[10px] font-bold uppercase leading-none text-black"
            >
              {seg.label}
            </span>
          );
        }
        if (seg.type === 'hashtag') {
          return (
            <span key={i} className="font-bold text-flash-primary">
              #{seg.label}
            </span>
          );
        }
        return <span key={i}>{seg.value}</span>;
      })}
      <div
        className="absolute h-1.5 w-1.5 rotate-45 bg-neutral-600/95"
        style={{ top: arrowTopPx - 3, ...(side === 'right' ? { left: -2 } : { right: -2 }) }}
      />
    </div>
  );
}
