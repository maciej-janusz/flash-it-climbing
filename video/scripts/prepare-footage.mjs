#!/usr/bin/env node
// Turns a raw macOS screen recording into the clip Remotion edits from:
//   - crops away the macOS menu bar and Safari chrome, keeping only the web page
//     at exactly 16:9 (2940x1654 out of the 2940x1912 Retina capture)
//   - re-encodes to H.264 with a keyframe every 0.5s so scrubbing and the many
//     cuts/speed changes seek fast
//   - drops audio (the recordings have none; sound is added in Remotion)
//
//   npm run prepare-footage -- <video> "/path/to/Screen Recording.mov"
//
// <video> is one of the keys below; the clip is written to public/footage/<video>.mp4.

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

// Where the web page starts (y, in Retina pixels) in each recording. Safari's chrome
// was a different height in each one. Every coordinate in src/videos/<video>.ts is
// relative to this crop — change them together.
const PAGE_TOP = {
  beta: 232, // 2026-10-07 recording
  topo: 172, // 2026-10-11 recording
  explore: 172, // 2026-10-12 recording
};

const [video, input] = process.argv.slice(2);
if (!(video in PAGE_TOP) || !input || !existsSync(input)) {
  console.error(`Usage: npm run prepare-footage -- <${Object.keys(PAGE_TOP).join("|")}> "/path/to/Screen Recording.mov"`);
  process.exit(1);
}
const output = join(ROOT, `public/footage/${video}.mp4`);
mkdirSync(dirname(output), { recursive: true });

const res = spawnSync(
  "npx",
  ["remotion", "ffmpeg", "-y", "-i", input, "-vf", `crop=2940:1654:0:${PAGE_TOP[video]}`, "-c:v", "libx264", "-preset", "slow",
    "-crf", "16", "-g", "30", "-pix_fmt", "yuv420p", "-an", "-movflags", "+faststart", output],
  { stdio: "inherit", cwd: ROOT },
);
process.exit(res.status ?? 1);
