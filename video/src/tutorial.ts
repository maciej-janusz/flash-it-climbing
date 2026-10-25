// Shared shape of a tutorial video. Each video lives in src/videos/<id>.ts and is
// registered in src/videos/index.ts.
//
// Every coordinate in a video's steps is in pixels of its clip,
// public/footage/<id>.mp4 (2940x1654: the web page cropped out of the Retina
// recording by scripts/prepare-footage.mjs). Every time is in seconds of that clip,
// so values can be read straight off a paused frame.

export type Segment = { from: number; to: number };
/** Pulsing ring that points at a control while it is being used. */
export type Spot = { from: number; to: number; x: number; y: number; r: number };

/**
 * One step = a title card (text only) followed by a shot of the whole page
 * (recording only, never zoomed). The two never share the screen.
 */
export type Step = {
  id: string;
  title: string;
  /** One or two short sentences for the title card. */
  card: string;
  /** Only the parts worth watching; everything between them is cut. */
  segments: Segment[];
  /** Playback speed, kept low so viewers can follow along. */
  rate: number;
  /** Seconds to hold the last frame, so a short action can settle before the cut. */
  holdEnd?: number;
  /** Segments (by index) that show typing: they get keyboard sound instead of a click. */
  typingSegments?: number[];
  spots?: Spot[];
};

/** A generated voiceover line, from src/videos/<id>.narration.json. */
export type Line = { file: string; seconds: number };

export type Tutorial = {
  id: string;
  /** File in public/, e.g. "footage/beta.mp4". */
  footage: string;
  steps: Step[];
  /** Voiceover by piece id (step ids plus "intro" and "outro"); may be empty. */
  lines: Record<string, Line>;
  /** Intro tagline: plain first half, orange second half. */
  tagline: [string, string];
  /** The two lines of the outro headline. */
  outro: [string, string];
};

export const sourceSeconds = (s: Step) => s.segments.reduce((n, seg) => n + (seg.to - seg.from), 0);
export const shotSeconds = (s: Step) => sourceSeconds(s) / s.rate + (s.holdEnd ?? 0);
