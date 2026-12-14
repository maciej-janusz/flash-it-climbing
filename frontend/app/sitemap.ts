import type { MetadataRoute } from "next";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://flash-it-climbing.com";
const locales = ["pl", "en"] as const;

// Built per request, never at build time: the backend isn't reachable during `next build`, so a
// prerendered sitemap would ship without a single crag, route, beta or topo and stay that way
// until its first revalidation an hour later. The backend response itself is still cached for an
// hour by the fetch below, and a failed fetch isn't cached, so an outage doesn't stick either.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let sitemapIds: { routes: string[], crags: string[], betas: string[], topos: string[] } = {
    routes: [], crags: [], betas: [], topos: []
  };

  try {
    const res = await fetch(
      `${process.env.INTERNAL_API_URL || "http://localhost:8000"}/v1/sitemap`,
      { next: { revalidate: 3600 } },
    );
    if (res.ok) {
      sitemapIds = await res.json();
    } else {
      console.error("Failed to fetch sitemap data from backend:", await res.text());
    }
  } catch (err) {
    console.error("Error fetching sitemap data:", err);
  }

  const staticPages: MetadataRoute.Sitemap = locales.flatMap((locale) => [
    { url: `${SITE_URL}/${locale}`, changeFrequency: "weekly", priority: 1.0, lastModified: new Date() },
    { url: `${SITE_URL}/${locale}/explore`, changeFrequency: "daily", priority: 0.9, lastModified: new Date() },
  ]);

  const cragPages: MetadataRoute.Sitemap = locales.flatMap((locale) =>
    sitemapIds.crags.map((id) => ({ url: `${SITE_URL}/${locale}/crag/${id}`, changeFrequency: "weekly", priority: 0.8, lastModified: new Date() }))
  );

  const routePages: MetadataRoute.Sitemap = locales.flatMap((locale) =>
    sitemapIds.routes.map((id) => ({ url: `${SITE_URL}/${locale}/route/${id}`, changeFrequency: "weekly", priority: 0.7, lastModified: new Date() }))
  );

  const betaPages: MetadataRoute.Sitemap = locales.flatMap((locale) =>
    sitemapIds.betas.map((id) => ({ url: `${SITE_URL}/${locale}/beta/${id}`, changeFrequency: "monthly", priority: 0.6, lastModified: new Date() }))
  );

  const topoPages: MetadataRoute.Sitemap = locales.flatMap((locale) =>
    sitemapIds.topos.map((id) => ({ url: `${SITE_URL}/${locale}/topo/${id}`, changeFrequency: "monthly", priority: 0.6, lastModified: new Date() }))
  );

  return [...staticPages, ...cragPages, ...routePages, ...betaPages, ...topoPages];
}
