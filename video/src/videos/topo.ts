import type { Step, Tutorial } from "../tutorial";
import narration from "./topo.narration.json";

// How to add a topo. Cut from the 2026-10-11 screen recording; cut points were picked
// from quarter-second frame sheets of it.

const STEPS: Step[] = [
  {
    id: "01-find-crag",
    title: "Find the crag",
    card: "Search for the crag and open its page.",
    // Switch the search to crags; type "gara" and pick Garaż; the crag page. The
    // empty search and the page load are cut.
    segments: [
      { from: 2.8, to: 3.4 },
      { from: 4.9, to: 7.4 },
      { from: 8.35, to: 9.3 },
    ],
    rate: 1.1,
  },
  {
    id: "02-new-topo",
    title: "Start a new topo",
    card: "Open the Topo Guides tab and create a new topo.",
    // Topo Guides tab; "Be the first to create a Topo"; the empty topo editor. The
    // scroll and the loading spinner are cut.
    segments: [
      { from: 9.9, to: 10.7 },
      { from: 12.2, to: 13.4 },
      { from: 13.75, to: 14.3 },
    ],
    rate: 1.1,
  },
  {
    id: "03-upload-photo",
    title: "Upload a crag photo",
    card: "Add a Scheme section and upload a photo of the wall.",
    // Click Scheme and "Choose file"; the photo lands. The macOS file picker and
    // "Processing image…" (17.9–34.9s) are cut.
    segments: [
      { from: 16.0, to: 17.9 },
      { from: 34.9, to: 37.3 },
    ],
    rate: 1.1,
  },
  {
    id: "04-add-routes",
    title: "Add the routes",
    card: "Pick a route from the database. Not there yet? Quick Add creates it right here.",
    // From the database: Add -> pick "Dezynfekcja" -> the row appears. Quick Add: Add
    // again -> type the new route's name (jumping word by word) -> pick the grade ->
    // Add -> "Route added successfully". Hovering in between is cut.
    segments: [
      { from: 41.6, to: 42.6 },
      { from: 43.3, to: 44.6 },
      { from: 77.8, to: 78.6 },
      { from: 80.6, to: 81.1 },
      { from: 81.6, to: 82.1 },
      { from: 83.9, to: 84.4 },
      { from: 85.9, to: 86.4 },
      { from: 87.7, to: 88.3 },
      { from: 88.6, to: 89.1 },
      { from: 92.0, to: 92.5 },
      { from: 93.1, to: 94.7 },
    ],
    rate: 1.1,
    typingSegments: [3, 4, 5, 6, 7],
  },
  {
    id: "05-draw-lines",
    title: "Draw the lines",
    card: "Click along the route to draw its line, then press Enter to finish.",
    // Shown for the route just made with Quick Add, so the steps stay in the order they
    // happen: Draw on its row, the start point, the line drawn to the top. The first
    // route's line is drawn off-screen — its recording has the "Failed to save your
    // last change" toast. Scrolling around (105.2–111.6s, 117.2–118.6s) is cut. Ends
    // on the table with both lines on the photo.
    segments: [
      { from: 103.6, to: 105.2 },
      { from: 111.6, to: 117.2 },
      { from: 118.6, to: 126.3 },
      { from: 126.8, to: 127.6 },
    ],
    rate: 1.4,
  },
  {
    id: "06-route-details",
    title: "Add route details",
    card: "Tag formations and style, and set the length and number of bolts.",
    // Formations -> Overhang; Style -> Technical, Dynamic; scroll the table; length
    // 20 m; 4 bolts. Each cut is one pick; the cursor travelling between them is cut.
    segments: [
      { from: 128.4, to: 130.1 },
      { from: 133.6, to: 134.6 },
      { from: 135.8, to: 136.3 },
      { from: 137.5, to: 138.1 },
      { from: 138.6, to: 139.1 },
      { from: 140.6, to: 141.9 },
      { from: 143.4, to: 144.4 },
    ],
    rate: 1.1,
  },
  {
    id: "07-describe",
    title: "Describe the crag",
    card: "Type @ to mention a line from your scheme.",
    // Add a Text section; @ opens the line list and S1-1 lands as a chip; then
    // "author: W. Podhajny, nice route." jumps in word by word.
    segments: [
      { from: 147.7, to: 148.9 },
      { from: 152.4, to: 153.1 },
      { from: 153.9, to: 154.5 },
      { from: 158.4, to: 158.9 },
      { from: 159.75, to: 160.15 },
      { from: 162.4, to: 162.9 },
      { from: 168.7, to: 169.1 },
      { from: 170.2, to: 170.6 },
      { from: 171.7, to: 172.2 },
    ],
    rate: 1,
    holdEnd: 0.4,
    typingSegments: [3, 4, 5, 6, 7, 8],
  },
  {
    id: "08-result",
    title: "Your topo is live",
    card: "Climbers can now find every line on the wall.",
    // Starts already on the published topo with the photo loaded, then scrolls through
    // both lines, the route table and the description. The loading page before it and
    // macOS Control Center at the end (204.5s on) are cut.
    segments: [{ from: 196.2, to: 200.3 }],
    rate: 1.1,
    holdEnd: 0.5,
  },
];

export const TOPO: Tutorial = {
  id: "topo",
  footage: "footage/topo.mp4",
  steps: STEPS,
  lines: narration,
  tagline: ["Find the crag.", "Find the line."],
  outro: ["Share your topo.", "Help someone find the line."],
};
