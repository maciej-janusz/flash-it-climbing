#!/usr/bin/env node
// Generates the voiceover with ElevenLabs. The free plan is enough for this video;
// it requires crediting ElevenLabs in the video description and not monetizing it.
//
//   cp .env.example .env          # fill in the API key and voice id
//   npm run voiceover -- <video>  # e.g. topo; add --force to regenerate every line
//
// Writes public/narration/<video>/<id>.mp3 for every line in narration/<video>.json,
// and src/videos/<video>.narration.json with each line's length, which the video uses
// to place the audio and to hold a title card longer when a line needs the room.
// Lines whose text hasn't changed are skipped, so edits only cost credits for the
// lines that changed.

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const VIDEO = process.argv.slice(2).find((a) => !a.startsWith("--"));
if (!VIDEO || !existsSync(join(ROOT, `narration/${VIDEO}.json`))) {
  console.error("Usage: npm run voiceover -- <video>   (a file in narration/, e.g. topo)");
  process.exit(1);
}
const NARRATION = JSON.parse(readFileSync(join(ROOT, `narration/${VIDEO}.json`), "utf8"));
const AUDIO_DIR = join(ROOT, `public/narration/${VIDEO}`);
const MANIFEST_PATH = join(ROOT, `src/videos/${VIDEO}.narration.json`);

const API_KEY = process.env.ELEVENLABS_API_KEY;
const VOICE_ID = process.env.ELEVENLABS_VOICE_ID;
const FORCE = process.argv.includes("--force");
// Calm, explanatory delivery; a fixed seed keeps re-runs consistent.
const VOICE_SETTINGS = { stability: 0.55, similarity_boost: 0.75, style: 0.15, use_speaker_boost: true, speed: 1.0 };
const SEED = 7;

if (!API_KEY || !VOICE_ID) {
  console.error("Set ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID in video/.env (see .env.example).");
  process.exit(1);
}

mkdirSync(AUDIO_DIR, { recursive: true });
const previous = existsSync(MANIFEST_PATH) ? JSON.parse(readFileSync(MANIFEST_PATH, "utf8")) : {};
const fingerprint = (text) =>
  createHash("sha1").update(JSON.stringify([text, VOICE_ID, NARRATION.voice.model, VOICE_SETTINGS, SEED])).digest("hex");

const manifest = {};
const lines = NARRATION.lines;
for (const [i, line] of lines.entries()) {
  const hash = fingerprint(line.spoken);
  const file = `narration/${VIDEO}/${line.id}.mp3`;
  if (!FORCE && previous[line.id]?.hash === hash && existsSync(join(ROOT, "public", file))) {
    manifest[line.id] = previous[line.id];
    console.log(`= ${line.id} (unchanged)`);
    continue;
  }

  console.log(`> ${line.id}`);
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}/with-timestamps?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({
      text: line.spoken,
      model_id: NARRATION.voice.model,
      language_code: NARRATION.voice.language,
      voice_settings: VOICE_SETTINGS,
      seed: SEED,
      // Neighbouring lines keep the intonation continuous across separate requests.
      previous_text: lines[i - 1]?.spoken,
      next_text: lines[i + 1]?.spoken,
    }),
  });
  if (!res.ok) throw new Error(`ElevenLabs ${res.status} for ${line.id}: ${await res.text()}`);
  const data = await res.json();
  writeFileSync(join(ROOT, "public", file), Buffer.from(data.audio_base64, "base64"));
  const ends = data.alignment.character_end_times_seconds;
  manifest[line.id] = { file, seconds: Number((ends[ends.length - 1] ?? 0).toFixed(3)), hash };
}

writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + "\n");
const total = Object.values(manifest).reduce((n, l) => n + l.seconds, 0);
console.log(`\nDone: ${Object.keys(manifest).length} lines, ${total.toFixed(1)}s of voice.`);
