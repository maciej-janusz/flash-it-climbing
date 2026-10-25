import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FONT } from "../brand";
import { Logo } from "../components/Logo";
import { RouteLine } from "../components/RouteLine";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const Glow: React.FC = () => (
  <AbsoluteFill style={{ background: "radial-gradient(60% 70% at 72% 45%, rgba(242,92,5,0.16), rgba(242,92,5,0) 70%)" }} />
);

export const Intro: React.FC<{ tagline: [string, string] }> = ({ tagline }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = (delay: number) => spring({ frame: frame - delay, fps, config: { damping: 14, stiffness: 120, mass: 0.8 } });
  const smooth = (delay: number) => spring({ frame: frame - delay, fps, config: { damping: 200 } });

  return (
    <AbsoluteFill style={{ background: C.ink }}>
      <Glow />
      <RouteLine progress={interpolate(frame, [0, 1.6 * fps], [0, 1], clamp)} opacity={0.9} />
      <div style={{ position: "absolute", left: 150, top: 300, display: "flex", flexDirection: "column", gap: 36 }}>
        <Logo width={860} hold={s(6)} it={smooth(14)} flash={smooth(20)} />
        <div
          style={{
            fontFamily: FONT.display,
            fontWeight: 700,
            fontSize: 64,
            letterSpacing: -1,
            color: C.chalk,
            paddingLeft: 14,
            opacity: smooth(42),
            transform: `translateY(${interpolate(smooth(42), [0, 1], [20, 0])}px)`,
          }}
        >
          {tagline[0]} <span style={{ color: C.orange }}>{tagline[1]}</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** Ends on the CTA; the right half stays calm for YouTube end-screen elements. */
export const Outro: React.FC<{ headline: [string, string] }> = ({ headline }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const smooth = (delay: number) => spring({ frame: frame - delay, fps, config: { damping: 200 } });

  return (
    <AbsoluteFill style={{ background: C.ink }}>
      <Glow />
      <RouteLine progress={interpolate(frame, [0, 2 * fps], [0, 1], clamp)} opacity={0.35} />
      <div style={{ position: "absolute", left: 150, top: 330, display: "flex", flexDirection: "column", gap: 34 }}>
        <div style={{ opacity: smooth(0) }}>
          <Logo width={520} />
        </div>
        <div
          style={{
            fontFamily: FONT.display,
            fontWeight: 800,
            fontSize: 76,
            lineHeight: 1.05,
            letterSpacing: -2,
            color: C.chalk,
            opacity: smooth(10),
            transform: `translateY(${interpolate(smooth(10), [0, 1], [20, 0])}px)`,
          }}
        >
          {headline[0]}
          <br />
          {headline[1]}
        </div>
        <div
          style={{
            alignSelf: "flex-start",
            fontFamily: FONT.data,
            fontWeight: 600,
            fontSize: 36,
            color: C.ink,
            background: C.orange,
            padding: "12px 24px",
            borderRadius: 14,
            opacity: smooth(22),
          }}
        >
          flash-it-climbing.com
        </div>
      </div>
    </AbsoluteFill>
  );
};
