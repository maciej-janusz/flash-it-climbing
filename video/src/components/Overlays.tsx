import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { C } from "../brand";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/**
 * Slow-breathing ring around a control while it is in use, drawn in source pixels
 * inside the scaled page layer so it stays on its control. `t` is the current source time.
 */
export const SpotRing: React.FC<{ x: number; y: number; r: number; from: number; to: number; t: number; scale: number }> = ({
  x,
  y,
  r,
  from,
  to,
  t,
  scale,
}) => {
  const frame = useCurrentFrame();
  const alpha = Math.min(interpolate(t, [from, from + 0.4], [0, 1], clamp), interpolate(t, [to - 0.4, to], [1, 0], clamp));
  if (alpha <= 0) return null;
  const breathe = (Math.sin((frame / 30) * Math.PI) + 1) / 2; // one cycle every 2s
  const stroke = 3 / scale;
  return (
    <div
      style={{
        position: "absolute",
        left: x - r,
        top: y - r,
        width: r * 2,
        height: r * 2,
        borderRadius: "50%",
        border: `${stroke}px solid ${C.orange}`,
        opacity: alpha * (0.75 + 0.25 * breathe),
        transform: `scale(${1 + 0.06 * breathe})`,
        boxShadow: `0 0 ${18 / scale}px rgba(242,92,5,${0.35 + 0.25 * breathe})`,
      }}
    />
  );
};
