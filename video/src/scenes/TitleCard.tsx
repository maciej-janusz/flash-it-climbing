import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FONT } from "../brand";
import type { Step } from "../tutorial";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

// Progress as a route: one hold per step, climbing from bottom to top on the right.
const ROUTE_X = [1500, 1600, 1470, 1590, 1480, 1610, 1500, 1580];
const ROUTE_TOP = 150;
const ROUTE_BOTTOM = 930;
const nodeY = (i: number, total: number) => ROUTE_BOTTOM - ((ROUTE_BOTTOM - ROUTE_TOP) * i) / (total - 1);

const RouteProgress: React.FC<{ index: number; total: number }> = ({ index, total }) => {
  const frame = useCurrentFrame();
  // The line climbs from the previous hold to this step's hold while the card is up.
  const climb = interpolate(frame, [8, 38], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const reached = index - 1 + climb;
  const pts = Array.from({ length: total }, (_, i) => [ROUTE_X[i % ROUTE_X.length], nodeY(i, total)] as const);

  const drawn: string[] = [];
  for (let i = 0; i < pts.length; i++) {
    if (i <= Math.floor(reached)) drawn.push(`${pts[i][0]} ${pts[i][1]}`);
  }
  const k = Math.floor(reached);
  if (k >= 0 && k < pts.length - 1) {
    const f = reached - k;
    drawn.push(`${pts[k][0] + (pts[k + 1][0] - pts[k][0]) * f} ${pts[k][1] + (pts[k + 1][1] - pts[k][1]) * f}`);
  }

  return (
    <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
      <path d={"M" + pts.map((p) => p.join(" ")).join(" L")} fill="none" stroke={C.rope} strokeWidth={3} strokeDasharray="2 10" strokeLinecap="round" />
      {drawn.length > 1 && (
        <path d={"M" + drawn.join(" L")} fill="none" stroke={C.orange} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />
      )}
      {pts.map(([x, y], i) => {
        const done = i < index;
        const current = i === index;
        const pop = current ? interpolate(climb, [0.85, 1], [0, 1], clamp) : 0;
        return (
          <g key={i}>
            {current && <circle cx={x} cy={y} r={34 * pop} fill={C.orange} fillOpacity={0.18} />}
            <circle
              cx={x}
              cy={y}
              r={current ? 9 + 7 * pop : 9}
              fill={done || (current && pop > 0.5) ? C.orange : C.ink}
              stroke={done || current ? C.orange : C.rope}
              strokeWidth={3}
            />
          </g>
        );
      })}
    </svg>
  );
};

/** Text-only card that introduces a step; the recording follows on its own. */
export const TitleCard: React.FC<{ step: Step; index: number; total: number }> = ({ step, index, total }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const rise = (delay: number) => {
    const v = spring({ frame: frame - delay, fps, config: { damping: 200 } });
    return { opacity: v, transform: `translateY(${interpolate(v, [0, 1], [26, 0])}px)` };
  };

  return (
    <AbsoluteFill style={{ background: C.ink }}>
      <AbsoluteFill style={{ background: "radial-gradient(55% 75% at 80% 50%, rgba(242,92,5,0.10), rgba(5,5,5,0) 70%)" }} />
      <RouteProgress index={index} total={total} />
      <div style={{ position: "absolute", left: 160, top: 0, bottom: 0, width: 1100, display: "flex", flexDirection: "column", justifyContent: "center", gap: 26 }}>
        <div style={{ ...rise(4), fontFamily: FONT.data, fontWeight: 600, fontSize: 28, letterSpacing: 4, color: C.ember }}>
          STEP {String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
        </div>
        <div style={{ ...rise(8), fontFamily: FONT.display, fontWeight: 800, fontSize: 112, lineHeight: 1, letterSpacing: -3, color: C.chalk }}>
          {step.title}
        </div>
        <div style={{ ...rise(14), fontFamily: FONT.display, fontWeight: 400, fontSize: 42, lineHeight: 1.35, color: C.stone, maxWidth: 1000 }}>
          {step.card}
        </div>
      </div>
    </AbsoluteFill>
  );
};
