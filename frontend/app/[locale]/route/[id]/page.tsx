import { notFound } from "next/navigation";
import { Link } from "@/i18n/routing";
import { ArrowLeft, Image, Mountain, TrendingUp } from "lucide-react";
import { getRoute, getRouteBetas } from "@/lib/api";
import { CreateBetaButton } from "@/components/route/CreateBetaButton";
import { BetaCard } from "@/components/route/BetaCard";
import { CreateBetaEmptyState } from "@/components/route/CreateBetaEmptyState";
import { RouteHero } from "@/components/route/RouteHero";
import { RouteInfoGrid } from "@/components/route/RouteInfoGrid";
import { Metadata } from "next";
import { getTranslations } from "next-intl/server";

type Props = {
  params: Promise<{ id: string }>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params;
  const route = await getRoute(params.id);
  
  if (!route) {
    return {
      title: "Droga nie znaleziona - FlashIt",
    };
  }

  // Assuming locale is available in params, if not we fall back to a default, but since it's dynamic we can do:
  const t = await getTranslations('Route');

  return {
    title: `${route.name} (${route.grade}) - FlashIt`,
    description: t('meta_description', { name: route.name, grade: route.grade, crag: route.crag_name }),
  };
}

export default async function RouteDetailPage(props: Props) {
  const params = await props.params;
  const { id } = params;
  const t = await getTranslations('Route');
  
  const [route, betas] = await Promise.all([
    getRoute(id),
    getRouteBetas(id).catch(() => [])
  ]);

  if (!route) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
        <h1 className="text-4xl font-black text-white mb-4">{t('not_found_title')}</h1>
        <p className="text-xl text-flash-text-muted mb-8">{t('not_found_desc')}</p>
        <Link href="/" className="px-8 py-3 bg-flash-primary text-black font-bold rounded-2xl hover:scale-105 transition-all">
          {t('back_to_home')}
        </Link>
      </div>
    );
  }


  return (
    <div className="max-w-4xl mx-auto py-12 px-4">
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
              {betas.map((beta: any) => (
                <BetaCard key={beta._id} beta={beta} />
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
