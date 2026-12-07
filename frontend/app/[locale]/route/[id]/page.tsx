import { betaApi } from "@/lib/api/betaApi";
import { routebaseApi } from "@/lib/api/routebaseApi";
import { Link } from "@/i18n/routing";
import { ArrowLeft } from "lucide-react";
import { BetaListSection } from "@/components/betadocs/BetaListSection";
import { RouteHero } from "@/components/route/RouteHero";
import { RouteInfoGrid } from "@/components/route/RouteInfoGrid";
import { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

type Props = {
  params: Promise<{ id: string; locale: string }>
}

// ISR: no ids are prerendered at build time; each page is cached on its first visit and
// re-rendered in the background at most every 60 s. Writes made from the browser purge the
// cache straight away (see app/api/revalidate/route.ts), so edits show up on the next load.
export const revalidate = 60;

export function generateStaticParams() {
  return [];
}

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://flash-it-climbing.com";

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params;
  const { id, locale } = params;
  const [route, t] = await Promise.all([
    routebaseApi.getRoute(id),
    getTranslations({ locale, namespace: "Route" }),
  ]);
  
  if (!route) {
    return { title: "Route not found" };
  }

  const description = t("meta_description", { name: route.name, grade: route.grade, crag: route.crag_name });

  return {
    title: `${route.name} (${route.grade})`,
    description,
    openGraph: {
      type: "article",
      title: `${route.name} (${route.grade}) — Flash It`,
      description,
    },
    alternates: {
      canonical: `${SITE_URL}/${locale}/route/${route.id}`,
      languages: {
        pl: `${SITE_URL}/pl/route/${route.id}`,
        en: `${SITE_URL}/en/route/${route.id}`,
      },
    },
  };
}

export default async function RouteDetailPage(props: Props) {
  const params = await props.params;
  const { id, locale } = params;
  setRequestLocale(locale);
  const t = await getTranslations('Route');
  
  const [route, betas] = await Promise.all([
    routebaseApi.getRoute(id),
    betaApi.getRouteBetas(id, 1, 12).catch(() => [])
  ]);

  if (!route) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
        <h1 className="text-4xl font-black text-white mb-4">{t('not_found_title')}</h1>
        <p className="text-xl text-flash-text-muted mb-8">{t('not_found_desc')}</p>
        <Link href="/" className="btn-primary rounded-2xl px-8 py-3">
          {t('back_to_home')}
        </Link>
      </div>
    );
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: t('explore_areas'),
        item: `${SITE_URL}/${locale}/explore`
      },
      {
        "@type": "ListItem",
        position: 2,
        name: route.crag_name,
        item: `${SITE_URL}/${locale}/crag/${route.crag_id}`
      },
      {
        "@type": "ListItem",
        position: 3,
        name: `${route.name} (${route.grade})`
      }
    ]
  };

  return (
    <div className="max-w-4xl mx-auto py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Link href={`/crag/${route.crag_id}`} className="inline-flex items-center gap-2 text-flash-text-muted hover:text-flash-primary transition-colors mb-8 font-bold group">
        <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" /> {t('back')}
      </Link>

      <div className="animate-fade-in space-y-8">
        <RouteHero route={route} />
        <RouteInfoGrid route={route} />

        {/* BetaDocs Section */}
        <BetaListSection
          route={route}
          initialBetas={betas}
          hasMore={betas.length === 12}
        />
      </div>
    </div>
  );
}
