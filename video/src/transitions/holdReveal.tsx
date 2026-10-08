import React, { useId } from "react";
import { AbsoluteFill, Easing, interpolate } from "remotion";
import type { TransitionPresentation, TransitionPresentationComponentProps } from "@remotion/transitions";
import { C, HEIGHT, WIDTH } from "../brand";
import { LOGO_HOLD } from "../logoPaths";

// The hold from the logo (a chalky, drop-like blob) grows out of the frame to reveal
// the next shot, with a thin orange rim on its edge. The outgoing shot eases back and
// dims underneath it.

type Props = { x?: number; y?: number; spin?: number };

// Centre of the hold in logo space, and the scale at which it covers a 1920x1080 frame
// from any origin on screen (the hold is ~48 units wide).
const HOLD_CX = 161.75;
const HOLD_CY = 50;
const COVER_SCALE = 95;

const HoldReveal: React.FC<TransitionPresentationComponentProps<Props>> = ({
  children,
  presentationDirection,
  presentationProgress,
  passedProps,
}) => {
  const id = useId().replace(/:/g, "");
  const p = presentationProgress;

  if (presentationDirection === "exiting") {
    return (
      <AbsoluteFill style={{ transform: `scale(${1 - 0.05 * p})`, filter: `brightness(${1 - 0.55 * p})` }}>{children}</AbsoluteFill>
    );
  }

  const { x = WIDTH / 2, y = HEIGHT / 2, spin = -28 } = passedProps;
  const eased = Easing.inOut(Easing.cubic)(p);
  // Grow slowly at first so the hold shape reads, then sweep across the frame.
  const scale = interpolate(eased, [0, 0.35, 1], [0.01, 6, COVER_SCALE]);
  const rotate = spin * (1 - eased);
  const transform = `translate(${x} ${y}) rotate(${rotate}) scale(${scale}) translate(${-HOLD_CX} ${-HOLD_CY})`;
  const rim = interpolate(p, [0, 0.15, 0.7, 1], [0, 1, 0.6, 0]);

  return (
    <AbsoluteFill>
      <svg width={0} height={0} style={{ position: "absolute" }}>
        <defs>
          <clipPath id={`hold-${id}`} clipPathUnits="userSpaceOnUse">
            <path d={LOGO_HOLD} transform={transform} />
          </clipPath>
        </defs>
      </svg>
      <AbsoluteFill style={{ clipPath: `url(#hold-${id})` }}>{children}</AbsoluteFill>
      <svg width={WIDTH} height={HEIGHT} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        <path d={LOGO_HOLD} transform={transform} fill="none" stroke={C.orange} strokeWidth={5 / scale} opacity={rim} />
      </svg>
    </AbsoluteFill>
  );
};

export const holdReveal = (props: Props = {}): TransitionPresentation<Props> => ({ component: HoldReveal, props });
