import React from "react";
import { AbsoluteFill, Audio, Easing, interpolate, Sequence, staticFile } from "remotion";
import { linearTiming, TransitionSeries } from "@remotion/transitions";
import { FPS } from "./brand";
import { Intro, Outro } from "./scenes/BrandScenes";
import { ClipScene } from "./scenes/ClipScene";
import { TitleCard } from "./scenes/TitleCard";
import { holdReveal } from "./transitions/holdReveal";
import { shotSeconds, type Line, type Step, type Tutorial as TutorialData } from "./tutorial";

const INTRO_SEC = 4;
const OUTRO_SEC = 8;
const TRANSITION_FRAMES = 26;
/** Voice starts this long after its piece begins, once the transition has settled. */
const VOICE_DELAY_FRAMES = 10;
/** Room left after a line before the next piece's transition starts. */
const VOICE_TAIL_FRAMES = 12;
/** Title cards stay up long enough to read their sentence calmly. */
const cardSeconds = (step: Step) => Math.max(2.6, 1.3 + step.card.length / 32);

type Item = { key: string; frames: number; node: React.ReactNode; voice?: string };

/**
 * Lays a tutorial out: intro, then card -> shot for every step, then outro; text and
 * recording alternate. A step's line plays from its card through its shot; if it would
 * run past the shot, the card is held longer.
 */
const layout = (video: TutorialData) => {
  const lines: Record<string, Line> = video.lines;
  const voiceFrames = (id: string) => (lines[id] ? Math.ceil(lines[id].seconds * FPS) : 0);
  // Frames a piece must last so its line (plus delay and tail) ends before the next transition.
  const neededFrames = (id: string) => (lines[id] ? voiceFrames(id) + VOICE_DELAY_FRAMES + VOICE_TAIL_FRAMES + TRANSITION_FRAMES : 0);

  const items: Item[] = [
    { key: "intro", frames: Math.max(INTRO_SEC * FPS, neededFrames("intro")), node: <Intro tagline={video.tagline} />, voice: "intro" },
    ...video.steps.flatMap((step, index): Item[] => {
      const shotFrames = Math.round(shotSeconds(step) * FPS) + 2 * TRANSITION_FRAMES;
      const baseCard = Math.round(cardSeconds(step) * FPS);
      const cardFrames = Math.max(baseCard, neededFrames(step.id) - (shotFrames - TRANSITION_FRAMES));
      return [
        {
          key: `${step.id}-card`,
          frames: cardFrames,
          node: <TitleCard step={step} index={index} total={video.steps.length} />,
          voice: step.id,
        },
        {
          key: `${step.id}-shot`,
          frames: shotFrames,
          node: <ClipScene step={step} footage={video.footage} padFrames={TRANSITION_FRAMES} />,
        },
      ];
    }),
    { key: "outro", frames: Math.max(OUTRO_SEC * FPS, neededFrames("outro")), node: <Outro headline={video.outro} />, voice: "outro" },
  ];
  // Where each piece starts in the finished video (pieces overlap by one transition).
  const starts = items.reduce<number[]>((acc, _item, i) => [...acc, i === 0 ? 0 : acc[i - 1] + items[i - 1].frames - TRANSITION_FRAMES], []);
  const total = items.reduce((n, it) => n + it.frames, 0) - TRANSITION_FRAMES * (items.length - 1);
  return { lines, voiceFrames, items, starts, total };
};

// Alternate where the hold grows from, so consecutive reveals don't feel identical.
const ORIGINS = [
  { x: 960, y: 540, spin: -28 },
  { x: 1180, y: 600, spin: 22 },
  { x: 760, y: 480, spin: -18 },
];

export const totalFrames = (video: TutorialData) => layout(video).total;

export const TutorialVideo: React.FC<{ video: TutorialData }> = ({ video }) => {
  const { lines, voiceFrames, items: ITEMS, starts: STARTS } = layout(video);
  return (
  <AbsoluteFill>
    <TransitionSeries>
      {ITEMS.flatMap((item, i) => [
        ...(i > 0
          ? [
              <TransitionSeries.Transition
                key={`t-${item.key}`}
                presentation={holdReveal(ORIGINS[i % ORIGINS.length])}
                timing={linearTiming({ durationInFrames: TRANSITION_FRAMES, easing: Easing.linear })}
              />,
            ]
          : []),
        <TransitionSeries.Sequence key={item.key} durationInFrames={item.frames}>
          {item.node}
        </TransitionSeries.Sequence>,
      ])}
    </TransitionSeries>
    {ITEMS.map((item, i) =>
      i > 0 ? (
        <Sequence key={`whoosh-${item.key}`} from={STARTS[i]} durationInFrames={Math.round(0.8 * FPS)}>
          <Audio src={staticFile("sfx/whoosh.mp3")} volume={0.35} />
        </Sequence>
      ) : null,
    )}
    <Sequence from={4} durationInFrames={Math.round(1.6 * FPS)}>
      <Audio src={staticFile("sfx/logo.mp3")} volume={0.5} />
    </Sequence>
    <Sequence from={STARTS[STARTS.length - 1] + TRANSITION_FRAMES} durationInFrames={Math.round(1.6 * FPS)}>
      <Audio src={staticFile("sfx/logo.mp3")} volume={0.5} />
    </Sequence>
    {/* Music sting under the outro so the end screen isn't silent; ducked under the voice line. */}
    <Sequence from={STARTS[STARTS.length - 1] + 6}>
      <Audio
        src={staticFile("sfx/outro.mp3")}
        volume={(f) =>
          interpolate(f, [0, 8, VOICE_DELAY_FRAMES + voiceFrames("outro"), VOICE_DELAY_FRAMES + voiceFrames("outro") + 15], [0, 0.3, 0.3, 0.55], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          })
        }
      />
    </Sequence>
    {ITEMS.map((item, i) =>
      item.voice && lines[item.voice] ? (
        <Sequence key={`voice-${item.voice}`} from={STARTS[i] + VOICE_DELAY_FRAMES} durationInFrames={voiceFrames(item.voice) + 6}>
          <Audio src={staticFile(lines[item.voice].file)} />
        </Sequence>
      ) : null,
    )}
  </AbsoluteFill>
  );
};
