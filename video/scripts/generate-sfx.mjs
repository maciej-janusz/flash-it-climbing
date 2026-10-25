#!/usr/bin/env node
// Generates the sound effects with ElevenLabs' sound-generation API (free plan:
// credit ElevenLabs in the video description, don't monetize the video).
//
//   npm run sfx            # add -- --force to regenerate all of them
//
// Writes public/sfx/<name>.mp3. Effects that already exist are skipped.

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/sfx");
const API_KEY = process.env.ELEVENLABS_API_KEY;
const FORCE = process.argv.includes("--force");

// The video picks these up by name (src/TutorialVideo.tsx, src/scenes/ClipScene.tsx).
const EFFECTS = {
  whoosh: { text: "Soft airy whoosh swipe for a video transition, clean, modern, short", seconds: 0.8 },
  click: { text: "Single soft mouse click, clean UI click, close and dry", seconds: 0.5 },
  typing: { text: "Light fast typing on a laptop keyboard, quiet, steady", seconds: 4 },
  logo: { text: "Soft warm low impact with a short shimmer, modern logo reveal, subtle", seconds: 1.6 },
  outro: {
    text: "Short uplifting outro music sting, warm modern synth chords with a light beat, positive, ends with a gentle fade out",
    seconds: 6.5,
  },
};

if (!API_KEY) {
  console.error("Set ELEVENLABS_API_KEY in video/.env (see .env.example).");
  process.exit(1);
}
mkdirSync(OUT, { recursive: true });

for (const [name, fx] of Object.entries(EFFECTS)) {
  const file = join(OUT, `${name}.mp3`);
  if (!FORCE && existsSync(file)) {
    console.log(`= ${name} (exists)`);
    continue;
  }
  console.log(`> ${name}`);
  const res = await fetch("https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128", {
    method: "POST",
    headers: { "xi-api-key": API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ text: fx.text, duration_seconds: fx.seconds, prompt_influence: 0.6 }),
  });
  if (!res.ok) throw new Error(`ElevenLabs ${res.status} for ${name}: ${await res.text()}`);
  writeFileSync(file, Buffer.from(await res.arrayBuffer()));
}
console.log("Done.");
