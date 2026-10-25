import React from "react";
import { AbsoluteFill, Audio, Freeze, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { C, WIDTH } from "../brand";
import { SRC_H, SRC_W } from "../footage";
import { SpotRing } from "../components/Overlays";
import type { Step } from "../tutorial";

// Always the whole page: the 2940x1654 clip scaled to fill the 16:9 frame.
const SCALE = WIDTH / SRC_W;

// Each kept segment ends just after its click, so the click sound lands this long
// (in recording seconds) before the segment's end.
const CLICK_BEFORE_END_SEC = 0.4;

/**
 * One shot: the kept segments back to back at the step's speed. The first frame is
 * held for `padFrames` while the transition reveals the shot, and the last frame is
 * held for the step's `holdEnd` plus `padFrames`, so no action happens under a transition.
 */
export const ClipScene: React.FC<{ step: Step; footage: string; padFrames: number }> = ({ step, footage, padFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { rate } = step;

  let acc = padFrames;
  const parts = step.segments.map((seg) => {
    const len = Math.round(((seg.to - seg.from) / rate) * fps);
    const part = { seg, start: acc, len };
    acc += len;
    return part;
  });
  const playFrames = acc;
  const holdFrames = Math.round((step.holdEnd ?? 0) * fps) + padFrames;
  const first = parts[0];
  const last = parts[parts.length - 1];

  const current = parts.find((p) => frame >= p.start && frame < p.start + p.len);
  const t = current ? current.seg.from + ((frame - current.start) / fps) * rate : frame < first.start ? first.seg.from : last.seg.to;

  const video = (from: number, extra: object = {}) => (
    <OffthreadVideo
      src={staticFile(footage)}
      trimBefore={Math.round(from * fps)}
      playbackRate={rate}
      muted
      style={{ position: "absolute", width: SRC_W, height: SRC_H }}
      {...extra}
    />
  );

  return (
    <AbsoluteFill style={{ background: C.ink }}>
      <div style={{ position: "absolute", width: SRC_W, height: SRC_H, transformOrigin: "0 0", transform: `scale(${SCALE})` }}>
        {padFrames > 0 && (
          <Sequence durationInFrames={padFrames} layout="none">
            <Freeze frame={0}>{video(first.seg.from)}</Freeze>
          </Sequence>
        )}
        {parts.map((p) => (
          <Sequence key={p.seg.from} from={p.start} durationInFrames={p.len} layout="none">
            {video(p.seg.from)}
          </Sequence>
        ))}
        {holdFrames > 0 && (
          <Sequence from={playFrames} durationInFrames={holdFrames} layout="none">
            <Freeze frame={0}>{video(last.seg.to - 1 / fps)}</Freeze>
          </Sequence>
        )}
        {step.spots?.map((s) => <SpotRing key={`${s.from}-${s.y}`} {...s} t={t} scale={SCALE} />)}
      </div>
      {parts.map((p, i) =>
        step.typingSegments?.includes(i) ? (
          <Sequence key={`sfx-${p.seg.from}`} from={p.start} durationInFrames={p.len}>
            <Audio src={staticFile("sfx/typing.mp3")} volume={0.25} />
          </Sequence>
        ) : (
          <Sequence
            key={`sfx-${p.seg.from}`}
            from={Math.max(p.start, p.start + p.len - Math.round((CLICK_BEFORE_END_SEC / rate) * fps))}
            durationInFrames={Math.round(0.5 * fps)}
          >
            <Audio src={staticFile("sfx/click.mp3")} volume={0.45} />
          </Sequence>
        ),
      )}
    </AbsoluteFill>
  );
};
