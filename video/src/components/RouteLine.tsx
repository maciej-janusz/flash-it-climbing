import React from "react";
import { interpolate } from "remotion";
import { C } from "../brand";

// The brand's route-line motif: an orange line climbing upward through hold "nodes",
// ending in a ring for the anchor. `progress` (0–1) draws it bottom to top.
const POINTS: [number, number][] = [
  [1500, 1160],
  [1380, 930],
  [1460, 760],
  [1300, 610],
  [1360, 430],
  [1200, 280],
  [1270, 120],
];

export const RouteLine: React.FC<{ progress: number; opacity?: number }> = ({ progress, opacity = 1 }) => {
  const segLengths = POINTS.slice(1).map((p, i) => Math.hypot(p[0] - POINTS[i][0], p[1] - POINTS[i][1]));
  const total = segLengths.reduce((a, b) => a + b, 0);
  const drawn = total * progress;
  const d = "M" + POINTS.map((p) => p.join(" ")).join(" L");

  let along = 0;
  return (
    <svg viewBox="0 0 1920 1080" width={1920} height={1080} style={{ position: "absolute", inset: 0, opacity }}>
      <path d={d} fill="none" stroke={C.orange} strokeOpacity={0.14} strokeWidth={22} strokeLinejoin="round" strokeLinecap="round"
        strokeDasharray={total} strokeDashoffset={total - drawn} />
      <path d={d} fill="none" stroke={C.orange} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round"
        strokeDasharray={total} strokeDashoffset={total - drawn} />
      {POINTS.slice(1).map(([x, y], i) => {
        along += segLengths[i];
        const pop = interpolate(drawn, [along - 40, along + 20], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        const isAnchor = i === POINTS.length - 2;
        return isAnchor ? (
          <circle key={i} cx={x} cy={y} r={16 * pop} fill={C.ink} stroke={C.orange} strokeWidth={5} />
        ) : (
          <g key={i} opacity={pop}>
            <circle cx={x} cy={y} r={22} fill={C.orange} fillOpacity={0.18} />
            <circle cx={x} cy={y} r={8} fill={C.orange} />
          </g>
        );
      })}
    </svg>
  );
};
