# Flash It — tutorial videos

YouTube tutorials (1920×1080) for Flash It, edited in [Remotion](https://www.remotion.dev):

| Composition | Video | Length |
|---|---|---|
| `BetaTutorial` | How to add a beta | ~1:23 |
| `TopoTutorial` | How to add a topo | ~1:20 |
| `ExploreTutorial` | How to explore crags, topos and betas | ~1:00 |

Title cards and the screen recording alternate, joined by a "hold" transition; a
voiceover and sound effects run on top.

Everything here is separate from the app: CI and the Docker images only build `backend/` and `frontend/`.

## Setup

```bash
cd video
npm install
```

Rendering uses the locally installed Google Chrome (the Chrome Headless Shell that
Remotion downloads crashes on recent macOS). Point `REMOTION_BROWSER` at another Chrome
binary if yours lives elsewhere — see `remotion.config.ts`.

### Footage (not in git)

Each video is cut from one screen recording, cropped to the web page. The clips are
hundreds of MB, so they aren't committed; recreate them from the original `.mov` files:

```bash
npm run prepare-footage -- beta "/path/to/Screen Recording 2026-10-07 at 14.14.11.mov"
npm run prepare-footage -- topo "/path/to/Screen Recording 2026-10-11 at 21.01.55.mov"
npm run prepare-footage -- explore "/path/to/Screen Recording 2026-10-12 at 12.35.45.mov"
```

This writes `public/footage/<video>.mp4`. All cut points and pointer positions in
`src/videos/<video>.ts` are in seconds / pixels of that file — a different recording
needs new values (and its page offset in `scripts/prepare-footage.mjs`).

## Working on the edit

```bash
npm run studio                                                   # live preview with a timeline
npm run preview -- TopoTutorial out/preview.mp4                  # quick 960×540 render
npm run render -- TopoTutorial out/flash-it-topo-tutorial.mp4    # final 1920×1080 render
```

To review only the shots of some steps (no cards, no audio), render `Fragments`; an
empty `ids` list means every step:

```bash
npx remotion render Fragments out/fragments.mp4 --scale=0.5 --props='{"video":"topo","ids":["04-add-routes"]}'
```

| File | What it controls |
|---|---|
| `src/videos/<video>.ts` | One video: steps (card text, kept segments, speed, pointer rings), tagline, outro |
| `src/videos/index.ts` | The list of videos |
| `src/TutorialVideo.tsx` | Order and timing of intro, cards, shots, outro; transitions; audio placement |
| `src/scenes/` | Intro/outro, title cards, the recording shots |
| `src/transitions/holdReveal.tsx` | The hold-shaped transition |
| `narration/<video>.json` | Voiceover lines |

## Voiceover and sound effects

Generated with [ElevenLabs](https://elevenlabs.io). The resulting mp3 files are
committed (`public/narration/<video>/`, `public/sfx/`, plus
`src/videos/<video>.narration.json`), so rendering doesn't need an API key. Regenerate
only when the lines or effects change:

```bash
cp .env.example .env         # add ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID
npm run voiceover -- topo    # lines from narration/topo.json; unchanged lines are skipped
npm run sfx                  # effects defined in scripts/generate-sfx.mjs; existing files are skipped
```

On the free plan only ElevenLabs' default voices work through the API (the current one
is "Brian", `nPczCjzI2devNBz1zQrb`), and published videos must credit ElevenLabs and
must not be monetized — put this in the YouTube description:

> Voiceover and sound effects generated with ElevenLabs (elevenlabs.io)
