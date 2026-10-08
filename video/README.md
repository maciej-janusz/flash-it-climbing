# Flash It — beta tutorial video

A ~1:20 YouTube tutorial (1920×1080) showing how to create a beta, edited in
[Remotion](https://www.remotion.dev). Title cards and the screen recording alternate,
joined by a "hold" transition; a voiceover and sound effects run on top.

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

The edit is cut from one screen recording, cropped to the web page. It is ~300 MB, so
it isn't committed; recreate it from the original `.mov`:

```bash
npm run prepare-footage -- "/path/to/Screen Recording 2026-10-07 at 14.14.11.mov"
```

This writes `public/screen.mp4`. All cut points and pointer positions in
`src/timeline.ts` are in seconds / pixels of that file — a different recording needs
new values.

## Working on the edit

```bash
npm run studio    # live preview with a timeline
npm run preview   # quick 960×540 render → out/preview.mp4
npm run render    # final 1920×1080 render → out/flash-it-beta-tutorial.mp4
```

To review only some steps, render the `Fragments` composition:

```bash
npx remotion render Fragments out/fragments.mp4 --scale=0.5 --props='{"ids":["04-add-holds","11-describe"]}'
```

| File | What it controls |
|---|---|
| `src/timeline.ts` | The steps: card text, kept segments of the recording, playback speed, pointer rings |
| `src/BetaTutorial.tsx` | Order and timing of intro, cards, shots, outro; transitions; audio placement |
| `src/scenes/` | Intro/outro, title cards, the recording shots |
| `src/transitions/holdReveal.tsx` | The hold-shaped transition |
| `narration.json` | Voiceover lines |

## Voiceover and sound effects

Generated with [ElevenLabs](https://elevenlabs.io). The resulting mp3 files are
committed (`public/narration/`, `public/sfx/`, plus `src/narration.generated.json`), so
rendering doesn't need an API key. Regenerate only when the lines or effects change:

```bash
cp .env.example .env   # add ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID
npm run voiceover      # lines from narration.json; unchanged lines are skipped
npm run sfx            # effects defined in scripts/generate-sfx.mjs; existing files are skipped
```

On the free plan only ElevenLabs' default voices work through the API (the current one
is "Brian"), and published videos must credit ElevenLabs and must not be monetized —
put this in the YouTube description:

> Voiceover and sound effects generated with ElevenLabs (elevenlabs.io)
