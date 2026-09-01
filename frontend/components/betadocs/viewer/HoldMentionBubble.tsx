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
}

// The preview bubble shown next to a focused hold, with its own @mention text. Split
// out of ReadOnlyScheme because the positioning math (clamping to the container,
// sliding the arrow toward whichever edge the bubble got pushed against) is a
// self-contained concern that doesn't need to live inline in the parent's JSX.
export function HoldMentionBubble({ hold, segments, containerSize }: HoldMentionBubbleProps) {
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

  // Position in real pixels (once we've measured the container/bubble) so the bubble
  // stays fully inside the image and the arrow can slide toward the top or bottom
  // edge — instead of staying pinned to the middle — to keep pointing at the hold's
  // actual position even once the bubble itself had to be clamped.
  const holdYPx = hold.y * containerSize.height;
  let bubbleTopPx = holdYPx - bubbleHeight / 2;
  let arrowTopPx = bubbleHeight / 2;
  if (containerSize.height > 0 && bubbleHeight > 0) {
    const minTop = BUBBLE_EDGE_MARGIN;
    const maxTop = containerSize.height - bubbleHeight - BUBBLE_EDGE_MARGIN;
    const clampedTop = Math.min(Math.max(bubbleTopPx, minTop), Math.max(minTop, maxTop));
    arrowTopPx = Math.min(
      Math.max(holdYPx - clampedTop, ARROW_EDGE_MARGIN),
      Math.max(ARROW_EDGE_MARGIN, bubbleHeight - ARROW_EDGE_MARGIN)
    );
    bubbleTopPx = clampedTop;
  }

  // The gap has to clear the hold's own drawn radius (which varies a lot between
  // holds), or the arrow ends up overlapping the marker instead of pointing at it.
  const holdRadiusPx = hold.size * containerSize.width;
  const gap = Math.max(18, holdRadiusPx + 14);

  return (
    <div
      ref={bubbleRef}
      className="absolute z-10 w-max max-w-[180px] whitespace-normal break-words rounded-2xl bg-neutral-600/95 px-3 py-2 text-xs leading-snug text-white shadow-lg pointer-events-none"
      style={{
        left: `${hold.x * 100}%`,
        top: containerSize.height > 0 ? `${bubbleTopPx}px` : `${hold.y * 100}%`,
        transform: side === 'right' ? `translate(${gap}px, 0)` : `translate(calc(-100% - ${gap}px), 0)`,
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
