import { routebaseApi } from "@/lib/api/routebaseApi";
import { Link } from "@/i18n/routing";
import { CragHeader } from "@/components/crag/CragHeader";
import { ArrowLeft } from "lucide-react";
import { CragTabs } from "@/components/crag/CragTabs";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { topoApi } from "@/lib/api/topoApi";
import { Metadata } from "next";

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
  const [crag, t] = await Promise.all([
    routebaseApi.getCrag(id),
    getTranslations({ locale, namespace: "Crag" }),
  ]);
  
  if (!crag) {
    return { title: "Crag not found" };
  }

  const description = crag.description 
    || t("meta_description", { name: crag.name, area: crag.area });

  return {
    title: `${crag.name} (${crag.country_name})`,
    description,
    openGraph: {
      type: "article",
      title: `${crag.name} — Flash It`,
      description,
    },
    alternates: {
      canonical: `${SITE_URL}/${locale}/crag/${crag.id}`,
      languages: {
        pl: `${SITE_URL}/pl/crag/${crag.id}`,
        en: `${SITE_URL}/en/crag/${crag.id}`,
      },
    },
  };
}

export default async function CragDetailPage(props: Props) {
  const params = await props.params;
  const { id, locale } = params;
  setRequestLocale(locale);
  const t = await getTranslations('Crag');
  
  const [crag, routes, topos] = await Promise.all([
    routebaseApi.getCrag(id),
    routebaseApi.getRoutesByCrag(id).catch(() => []),
    topoApi.getCragTopos(id, 1, 12).catch(() => [])
  ]);

  if (!crag) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
        <h1 className="text-4xl font-black text-white mb-4">404</h1>
        <p className="text-xl text-flash-text-muted">{t('not_found')}</p>
      </div>
    );
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SportsActivityLocation",
    name: crag.name,
    description: crag.description || t("meta_description", { name: crag.name, area: crag.area }),
    address: {
      "@type": "PostalAddress",
      addressCountry: crag.country_name,
      addressRegion: crag.area,
    },
    ...(crag.location && crag.location.coordinates ? {
      geo: {
        "@type": "GeoCoordinates",
        latitude: crag.location.coordinates[1],
        longitude: crag.location.coordinates[0],
      }
    } : {}),
    url: `${SITE_URL}/${locale}/crag/${crag.id}`
  };

  return (
    <div className="max-w-5xl mx-auto py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Link href="/explore" className="inline-flex items-center gap-2 text-flash-text-muted hover:text-flash-primary transition-colors mb-8 font-bold group">
        <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" /> {t('back')} 
      </Link>

      <div className="animate-fade-in space-y-12">
        <CragHeader crag={crag} />

        <CragTabs routes={routes} topos={topos} cragId={id} hasMoreTopos={topos.length === 12} />
      </div>
    </div>
  );
}

