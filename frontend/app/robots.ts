import type { MetadataRoute } from "next";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://flash-it-climbing.com";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/*/beta/*/edit",
          "/*/topo/*/edit",
          "/*/add-crag",
          "/*/add-route",
          "/*/create",
          "/*/chat",
          "/*/chat/*",
          "/*/profile",
          "/*/profile-setup",
          "/*/auth",
          "/*/auth/*",
          "/*/verify-email",
          "/*/verify-required",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
