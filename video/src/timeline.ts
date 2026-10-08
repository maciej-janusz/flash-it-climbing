// Every coordinate below is in pixels of public/screen.mp4 (2940x1654: the web page
// cropped out of the Retina recording by scripts/prepare-footage.mjs). Every time is
// in seconds of that same clip, so values can be read straight off a paused frame.
// Cut points were picked from half-second frame sheets of the recording.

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

// Left toolbar (x=115) and right option panel (x=2818) of the scheme editor.
const TOOLBAR_X = 115;
const PANEL_X = 2818;

export const STEPS: Step[] = [
  {
    id: "01-find-route",
    title: "Find your route",
    card: "Search for the route you climbed and open its page.",
    // Typing "grub" and picking the result; then the route page and the click on
    // Add BetaDocs. The page load in between (13.4–14s) is cut.
    segments: [
      { from: 9.6, to: 13.4 },
      { from: 14, to: 16.4 },
    ],
    rate: 1.4,
    spots: [{ from: 15.3, to: 16.4, x: 2160, y: 1312, r: 110 }],
  },
  {
    id: "02-upload-photo",
    title: "Upload a wall photo",
    card: "Add a Scheme section to your beta and upload a photo of the wall.",
    // Empty editor -> Scheme -> Choose file. Cut: the macOS file picker and
    // "Processing image…" (21.3–37s).
    segments: [
      { from: 17, to: 21.3 },
      { from: 37, to: 39.6 },
    ],
    rate: 1.4,
    spots: [
      { from: 18.8, to: 19.7, x: 1700, y: 1082, r: 80 },
      { from: 20.2, to: 21.3, x: 1457, y: 1289, r: 100 },
    ],
  },
  {
    id: "04-add-holds",
    title: "Add holds",
    card: "Tap the wall to place holds in order. Hands alternate left and right; switch to feet for footholds.",
    // Each cut is one complete action, picked frame by frame: the cursor arrives,
    // clicks, the hold lands. Four hands (left/right auto-swap), the switch to feet,
    // two footholds. The hovering and second-guessing between them is cut.
    segments: [
      { from: 48.3, to: 49.4 },
      { from: 53.3, to: 54.35 },
      { from: 62.8, to: 63.8 },
      { from: 67.3, to: 68.35 },
      { from: 68.5, to: 70.2 },
      { from: 76.2, to: 77.3 },
      { from: 80, to: 81.1 },
    ],
    rate: 1.1,
    spots: [
      { from: 48.3, to: 68.35, x: PANEL_X, y: 318, r: 95 },
      { from: 68.5, to: 81.1, x: PANEL_X, y: 439, r: 60 },
    ],
  },
  {
    id: "05-edit-holds",
    title: "Edit holds",
    card: "Select any hold to change its type, its place in the sequence or its size.",
    // Each cut is one complete edit, picked frame by frame: pick the Edit tool and
    // select a hold; change it from foot to hand; select foot B; change its number;
    // resize. Cursor travel between them is cut.
    segments: [
      { from: 94.3, to: 95 },
      { from: 95.6, to: 96.5 },
      { from: 99.4, to: 100.3 },
      { from: 101.7, to: 102.9 },
      { from: 103.4, to: 106.1 },
    ],
    rate: 1,
    spots: [
      { from: 94.3, to: 95, x: TOOLBAR_X, y: 414, r: 60 },
      { from: 95.6, to: 96.5, x: PANEL_X, y: 359, r: 120 },
      { from: 99.4, to: 102.9, x: PANEL_X, y: 590, r: 75 },
      { from: 103.4, to: 106.1, x: PANEL_X, y: 820, r: 120 },
    ],
  },
  {
    id: "06-draw-line",
    title: "Draw the movement",
    card: "Pick a color and thickness, then sketch the move.",
    // Pen, thickness, color; then the arrow. The pause before drawing (116.8–118.9s) is cut.
    segments: [
      { from: 110, to: 116.8 },
      { from: 118.9, to: 122.2 },
    ],
    rate: 1.5,
    holdEnd: 0.6,
    spots: [
      { from: 110.4, to: 112.2, x: TOOLBAR_X, y: 678, r: 60 },
      { from: 111.4, to: 113.6, x: PANEL_X, y: 500, r: 120 },
      { from: 113.6, to: 116.8, x: PANEL_X, y: 288, r: 70 },
    ],
  },
  {
    id: "11-describe",
    title: "Describe the beta",
    card: "Type @ to mention a hold and # to add a tag.",
    // Each cut is one complete step: click Text and the section appears; @ opens the
    // hold list; a hold is picked; "good #Jug" is typed; then the last words jump in.
    segments: [
      { from: 125.5, to: 126.9 },
      { from: 138.4, to: 139.6 },
      { from: 142.9, to: 143.8 },
      { from: 144.9, to: 149.3 },
      // "just jump to it." jumps word by word: each cut lands as a word completes.
      { from: 150.5, to: 150.9 },
      { from: 151.45, to: 151.9 },
      { from: 152.9, to: 153.35 },
      { from: 153.5, to: 153.9 },
      { from: 154.4, to: 154.9 },
    ],
    rate: 1.4,
    holdEnd: 0.5,
    typingSegments: [1, 3, 4, 5, 6, 7, 8],
  },
  {
    id: "12-media",
    title: "Add media",
    card: "Attach a photo or a video link.",
    // Click Media and the two options appear. The idle stretch before it is cut.
    segments: [{ from: 201.2, to: 204 }],
    rate: 1.2,
    holdEnd: 0.8,
    spots: [{ from: 201.2, to: 202.2, x: 1470, y: 1423, r: 75 }],
  },
  {
    id: "13-result",
    title: "Your beta is live",
    card: "Other climbers can now follow your sequence, hold by hold.",
    // Starts on the published page with the scheme loaded, then the hover over the holds.
    segments: [{ from: 219.3, to: 225.5 }],
    rate: 1.3,
    holdEnd: 0.5,
  },
];

export const sourceSeconds = (s: Step) => s.segments.reduce((n, seg) => n + (seg.to - seg.from), 0);
export const shotSeconds = (s: Step) => sourceSeconds(s) / s.rate + (s.holdEnd ?? 0);
