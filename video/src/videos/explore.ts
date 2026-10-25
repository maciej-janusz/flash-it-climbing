import type { Step, Tutorial } from "../tutorial";
import narration from "./explore.narration.json";

// How to explore crags: from the map to a crag, its topo, a route and its beta. Cut
// from the 2026-10-12 screen recording; cut points were picked from quarter-second
// frame sheets of it. Page loads, spinners and aimless cursor moves are cut.

const STEPS: Step[] = [
  {
    id: "01-explore",
    title: "Open Explore",
    card: "Browse every crag as a list or on the map.",
    // Explore in the header; the Explore page; List view and its crag cards; back to
    // Map view.
    segments: [
      { from: 1.2, to: 1.8 },
      { from: 2.75, to: 3.4 },
      { from: 4.4, to: 5.6 },
      { from: 6.3, to: 7.4 },
      { from: 9.4, to: 10.3 },
    ],
    rate: 1.1,
  },
  {
    id: "02-map",
    title: "Find a crag on the map",
    card: "Click a pin to see the crag, then open it.",
    // The map comes into view; click Garaż's pin and the popup's button.
    segments: [
      { from: 13.4, to: 14.3 },
      { from: 15.9, to: 16.55 },
    ],
    rate: 1.1,
  },
  {
    id: "03-crag",
    title: "Open the crag",
    card: "Every route at the crag, with its topos one tab away.",
    // The crag page with its routes; the Topo Guides tab; View on Garaż's topo.
    segments: [
      { from: 18.7, to: 19.4 },
      { from: 21.0, to: 22.2 },
      { from: 22.9, to: 23.6 },
      { from: 26.0, to: 26.5 },
    ],
    rate: 1.1,
  },
  {
    id: "04-topo",
    title: "Read the topo",
    card: "Hover a line or a route to see which is which.",
    // The topo opens; down the photo with its lines; the route table and notes;
    // hovering rows highlights their lines.
    segments: [
      { from: 27.0, to: 27.7 },
      { from: 29.0, to: 30.8 },
      { from: 33.5, to: 35.3 },
      { from: 35.5, to: 36.9 },
      { from: 38.3, to: 41.0 },
    ],
    rate: 1.2,
  },
  {
    id: "05-route",
    title: "Jump to a route",
    card: "Click a route in the topo to open its page and its betas.",
    // Click "Dezynfekcja" in the table; the route page; down to its BetaDocs; View.
    segments: [
      { from: 41.0, to: 41.8 },
      { from: 43.0, to: 43.6 },
      { from: 44.9, to: 45.8 },
      { from: 46.2, to: 46.65 },
    ],
    rate: 1.1,
  },
  {
    id: "06-beta",
    title: "Learn the beta",
    card: "Click a hold to read what it's for. Zoom in for the details.",
    // The beta opens; clicking holds shows their notes; zoomed in on the crux; the
    // written description.
    segments: [
      { from: 47.5, to: 48.1 },
      { from: 48.9, to: 51.0 },
      { from: 52.5, to: 54.0 },
      { from: 56.5, to: 58.0 },
      { from: 64.0, to: 65.0 },
      { from: 69.0, to: 71.0 },
      { from: 76.6, to: 77.4 },
    ],
    rate: 1.1,
  },
  {
    id: "07-pdf",
    title: "Take it to the crag",
    card: "Save the beta or topo as a PDF to read without signal.",
    // Save as PDF -> "Generating PDF" -> "PDF saved". The cursor wandering afterwards
    // and macOS Control Center at the end (87s on) are cut.
    segments: [{ from: 79.2, to: 81.0 }],
    rate: 1,
    holdEnd: 0.5,
  },
];

export const EXPLORE: Tutorial = {
  id: "explore",
  footage: "footage/explore.mp4",
  steps: STEPS,
  lines: narration,
  tagline: ["Find the crag.", "Know the beta."],
  outro: ["Find your next project.", "Know the beta before you go."],
};
