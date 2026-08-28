// Small, framework-agnostic helpers for the client-side "export document to PDF" feature.
// Kept separate from the export orchestrator hook so they're trivially unit-testable and
// have no React/DOM-lifecycle concerns of their own.

const LOGO_SRC = "/logo.svg";
// Upscale factor for rasterizing the vector logo, so it stays crisp at print resolution
// instead of being capped at its (small) intrinsic pixel size.
const LOGO_RASTER_SCALE = 4;

// Drop shadow baked into the rasterized logo (jsPDF just places a flat PNG, so there's no
// live "backdrop" to apply a filter to — the shadow has to be part of the pixels). Values
// are in the upscaled raster's own pixel space.
const LOGO_SHADOW_COLOR = "rgba(0, 0, 0, 0.35)";
const LOGO_SHADOW_BLUR = 18;
const LOGO_SHADOW_OFFSET_X = 0;
const LOGO_SHADOW_OFFSET_Y = 8;
const LOGO_SHADOW_PAD = LOGO_SHADOW_BLUR + Math.max(Math.abs(LOGO_SHADOW_OFFSET_X), Math.abs(LOGO_SHADOW_OFFSET_Y));

let logoDataUrlPromise: Promise<{ dataUrl: string; aspectRatio: number }> | null = null;

/**
 * Rasterizes /logo.svg to a PNG data URL once (jsPDF's addImage needs raster data, not SVG),
 * at its own intrinsic aspect ratio — the canvas is sized from the loaded image's actual
 * width/height, never a hardcoded guess, so the logo is never stretched/squashed. Cached for
 * the lifetime of the page so repeated exports in one session don't redo the work.
 */
export function getLogoPngDataUrl(): Promise<{ dataUrl: string; aspectRatio: number }> {
  if (!logoDataUrlPromise) {
    logoDataUrlPromise = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const logoWidth = (img.naturalWidth || 200) * LOGO_RASTER_SCALE;
        const logoHeight = (img.naturalHeight || 100) * LOGO_RASTER_SCALE;
        // Canvas is padded on every side so the shadow (blur + offset) has room to render
        // without being clipped at the edge — the shadow becomes part of the logo's own
        // bounding box, which is what jsPDF then places as a single flat image.
        const width = logoWidth + LOGO_SHADOW_PAD * 2;
        const height = logoHeight + LOGO_SHADOW_PAD * 2;
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas 2D context unavailable"));
          return;
        }
        // The logo's white parts (and the "it" bubble) are designed for the app's dark
        // background — invisible on a white PDF page. Darkening the whole raster keeps it
        // one flat asset (no separate light/dark logo variant to maintain) while giving the
        // white parts enough contrast to read against white paper.
        ctx.shadowColor = LOGO_SHADOW_COLOR;
        ctx.shadowBlur = LOGO_SHADOW_BLUR;
        ctx.shadowOffsetX = LOGO_SHADOW_OFFSET_X;
        ctx.shadowOffsetY = LOGO_SHADOW_OFFSET_Y;
        ctx.drawImage(img, LOGO_SHADOW_PAD, LOGO_SHADOW_PAD, logoWidth, logoHeight);
        resolve({ dataUrl: canvas.toDataURL("image/png"), aspectRatio: width / height });
      };
      img.onerror = () => reject(new Error(`Failed to load ${LOGO_SRC}`));
      img.src = LOGO_SRC;
    });
  }
  return logoDataUrlPromise;
}

/**
 * Crops a horizontal strip [sliceY, sliceY + sliceH) out of `source` into a new canvas, used
 * to split a single document section that's taller than one A4 page across several pages.
 */
export function sliceCanvas(source: HTMLCanvasElement, sliceY: number, sliceH: number): HTMLCanvasElement {
  const strip = document.createElement("canvas");
  strip.width = source.width;
  strip.height = sliceH;
  const ctx = strip.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable");
  ctx.drawImage(source, 0, sliceY, source.width, sliceH, 0, 0, source.width, sliceH);
  return strip;
}

/**
 * Rewrites a media URL to be same-origin with the current page when it isn't already, so
 * html-to-image's internal fetch() can read it without tainting the capture canvas. In
 * production, media is already served same-origin (nginx proxies MinIO under the app's own
 * domain), so this is a no-op there. In dev, MinIO sits on a different port/origin
 * (localhost:9000 vs. the app's localhost:3000); the `/media-proxy/*` rewrite in
 * next.config.mjs forwards those requests to MinIO server-side, landing back same-origin
 * from the browser's point of view. Only used on the print/export path — the normal viewer
 * displays these images directly (no canvas involved, so no CORS concern) and is untouched.
 */
export function toExportableImageUrl(url: string): string {
  if (typeof window === "undefined") return url;
  try {
    const parsed = new URL(url, window.location.origin);
    if (parsed.origin === window.location.origin) return url;
    return `${window.location.origin}/media-proxy${parsed.pathname}${parsed.search}`;
  } catch {
    return url;
  }
}

/** Turns a document name into a safe PDF filename. */
export function slugify(name: string): string {
  const slug = name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "document";
}
