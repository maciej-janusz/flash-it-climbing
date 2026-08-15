import { betaApi } from "@/lib/api/betaApi";
import { routebaseApi } from "@/lib/api/routebaseApi";
import { Link } from "@/i18n/routing";
import { ArrowLeft, Image, Mountain, TrendingUp } from "lucide-react";
import { CreateBetaButton } from "@/components/route/CreateBetaButton";
import { BetaCard } from "@/components/route/BetaCard";
import { CreateBetaEmptyState } from "@/components/route/CreateBetaEmptyState";
import { RouteHero } from "@/components/route/RouteHero";
import { RouteInfoGrid } from "@/components/route/RouteInfoGrid";
import { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { BetaDocument } from "@/types/betadocs";

type Props = {
  params: Promise<{ id: string; locale: string }>
}

export const dynamic = 'force-dynamic';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://flashit.app";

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
      title: `${route.name} (${route.grade}) — FlashIt`,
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
  const t = await getTranslations('Route');
  
  const [route, betas] = await Promise.all([
    routebaseApi.getRoute(id),
    betaApi.getRouteBetas(id).catch(() => [])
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
    <div className="max-w-4xl mx-auto py-12 px-4">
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
        <div className="pt-8 space-y-8 animate-slide-up" style={{ animationDelay: "200ms" }}>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <h2 className="text-3xl md:text-4xl font-black text-white flex items-center gap-3">
                BetaDocs <span className="text-xs px-3 py-1 bg-flash-primary/20 text-flash-primary rounded-full uppercase tracking-widest">BETA</span>
              </h2>
              <p className="text-flash-text-muted mt-2 text-lg">{t('betadocs_subtitle')}</p>
            </div>
            
            <CreateBetaButton route={route} />
          </div>
          
          {betas.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {betas.map((beta: BetaDocument) => (
                <BetaCard key={beta.id} beta={beta} />
              ))}
            </div>
          ) : (
            <div className="glass-card p-12 md:p-20 rounded-[3rem] text-center border-dashed border-2 border-white/10 flex flex-col items-center justify-center bg-black/20">
               <div className="w-24 h-24 rounded-full bg-white/5 flex items-center justify-center mb-6">
                 <Image className="w-10 h-10 text-flash-text-disabled" />
               </div>
               <h3 className="text-2xl font-black text-white mb-3">{t('no_videos_title')}</h3>
               <p className="text-flash-text-muted text-lg max-w-lg mb-8 leading-relaxed">
                 {t('no_videos_desc')}
               </p>
               <CreateBetaEmptyState route={route} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
