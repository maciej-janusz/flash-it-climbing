import { loadFont as loadOutfit } from "@remotion/google-fonts/Outfit";
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";

// Tokens from the Flash It brandbook (brand/ in the repo root).
export const C = {
  ink: "#050505",
  rope: "#262626",
  orange: "#F25C05",
  ember: "#FF7B29",
  chalk: "#FFFFFF",
  stone: "#A3A3A3",
} as const;

export const FONT = {
  display: loadOutfit("normal", { weights: ["400", "600", "700", "800"], subsets: ["latin", "latin-ext"] }).fontFamily,
  data: loadMono("normal", { weights: ["600"], subsets: ["latin"] }).fontFamily,
};

export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;
