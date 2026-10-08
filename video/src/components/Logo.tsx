import React from "react";
import { C } from "../brand";
import { LOGO_FLASH, LOGO_HOLD, LOGO_IT } from "../logoPaths";

/**
 * The Flash It wordmark with each part independently animatable:
 * `flash` (0–1 reveal from the left), `hold` (0–1 scale-in), `it` (0–1 fade/drop-in).
 */
export const Logo: React.FC<{ width: number; flash?: number; hold?: number; it?: number }> = ({
  width,
  flash = 1,
  hold = 1,
  it = 1,
}) => (
  <svg viewBox="10 14 180 72" width={width} height={(width * 72) / 180} style={{ overflow: "visible" }}>
    <defs>
      <clipPath id="flash-reveal">
        <rect x={10} y={0} width={140 * flash} height={100} />
      </clipPath>
    </defs>
    <path d={LOGO_FLASH} fill={C.orange} clipPath="url(#flash-reveal)" />
    <g transform={`translate(161.75 50) scale(${hold}) rotate(${(1 - hold) * -14}) translate(-161.75 -50)`}>
      <path d={LOGO_HOLD} fill={C.chalk} stroke={C.chalk} />
    </g>
    <g opacity={it} transform={`translate(0 ${(1 - it) * -8})`}>
      <path d={LOGO_IT} fill={C.orange} />
    </g>
  </svg>
);
