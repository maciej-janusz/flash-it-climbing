#!/usr/bin/env node
// Turns the raw macOS screen recording into the clip Remotion edits from:
//   - crops away the macOS menu bar and Safari chrome, keeping only the web page
//     at exactly 16:9 (2940x1654 out of the 2940x1912 Retina capture)
//   - re-encodes to H.264 with a keyframe every 0.5s so scrubbing and the many
//     cuts/speed changes seek fast
//   - drops audio (the recording has none; music is added in Remotion)
//
//   node scripts/prepare-footage.mjs "/path/to/Screen Recording.mov"

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const input = process.argv[2];
const output = join(ROOT, "public/screen.mp4");

if (!input || !existsSync(input)) {
  console.error('Usage: node scripts/prepare-footage.mjs "/path/to/Screen Recording.mov"');
  process.exit(1);
}
mkdirSync(dirname(output), { recursive: true });

// The page starts at y=228 in the capture (below Safari's tab bar); 232 skips its
// anti-aliased border. These numbers are also the origin of every camera coordinate
// in src/timeline.ts — change them together.
const CROP = "crop=2940:1654:0:232";

const res = spawnSync(
  "npx",
  ["remotion", "ffmpeg", "-y", "-i", input, "-vf", CROP, "-c:v", "libx264", "-preset", "slow", "-crf", "16",
    "-g", "30", "-pix_fmt", "yuv420p", "-an", "-movflags", "+faststart", output],
  { stdio: "inherit", cwd: ROOT },
);
process.exit(res.status ?? 1);
