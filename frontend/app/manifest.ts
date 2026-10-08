import type { MetadataRoute } from "next";

// Icons are exported from brand/icons — regenerate them there, then copy into public/icons.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Flash It",
    short_name: "Flash It",
    description: "Climbing topos, beta and route schemes from climbers.",
    start_url: "/",
    display: "standalone",
    background_color: "#050505",
    theme_color: "#050505",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
