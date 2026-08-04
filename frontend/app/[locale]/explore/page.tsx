import { routebaseApi } from "@/lib/api/routebaseApi";
import { GlassCard } from "@/components/ui/GlassCard";
import { PopularRegions } from "@/components/explore/PopularRegions";
import { CragList } from "@/components/explore/CragList";
import { Link } from "@/i18n/routing";
import { Plus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { ExploreFiltersClient } from "@/components/explore/ExploreFiltersClient";
import { CragsMapWrapper } from "@/components/explore/CragsMapWrapper";
import { Metadata } from "next";

type Props = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Explore');
  return {
    title: `${t('title')} - FlashIt`,
    description: t('subtitle'),
  };
}

export default async function ExploreCragsPage(props: Props) {
  const t = await getTranslations('Explore');
  const searchParams = await props.searchParams;
  
  const viewMode = (searchParams.view as string) || "map";
  const countryId = (searchParams.country as string) || "";

  const [countries, crags, popularCrags] = await Promise.all([
    routebaseApi.getCountries().catch(() => []),
    viewMode === "map" ? routebaseApi.getCrags(countryId).catch(() => []) : Promise.resolve([]),
    viewMode === "list" ? routebaseApi.getPopularCrags(6).catch(() => []) : Promise.resolve([])
  ]);

  return (
    <div className="max-w-4xl mx-auto py-12 px-4 space-y-16">
      <header className="animate-fade-in text-center">
        <h1 className="text-5xl md:text-7xl font-black text-white mb-4 tracking-tighter">
          {t('title')} <span className="text-flash-primary underline decoration-white/10">{t('title_highlight')}</span>
        </h1>
        <p className="text-flash-text-muted text-lg font-medium max-w-xl mx-auto">
          {t('subtitle')}
        </p>
      </header>

      <GlassCard className="md:p-12 relative">
        <div className="absolute top-0 right-0 p-12 -z-10 bg-flash-primary/5 blur-3xl w-64 h-64 rounded-full" />
        
        <ExploreFiltersClient 
          countries={countries} 
          currentCountry={countryId} 
          currentView={viewMode} 
        />

        {viewMode === "map" ? (
          <div className="w-full h-[500px] animate-fade-in">
            <CragsMapWrapper crags={crags} />
          </div>
        ) : (
          <CragList crags={popularCrags} />
        )}

        <div className="mt-8 pt-8 border-t border-white/5 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-xs font-bold text-flash-text-disabled uppercase tracking-widest">
            {t('cant_find_crag')}
          </p>
          <div className="flex flex-col md:flex-row gap-4">
            <Link 
              href="/add-crag" 
              className="text-flash-primary font-black text-sm uppercase tracking-tighter hover:scale-105 transition-all flex items-center gap-1"
            >
              <Plus className="w-4 h-4" /> {t('add_new_crag')}
            </Link>
            <div className="hidden md:block w-px h-4 bg-white/10" />
            <Link 
              href="/add-route" 
              className="text-flash-primary font-black text-sm uppercase tracking-tighter hover:scale-105 transition-all flex items-center gap-1"
            >
              <Plus className="w-4 h-4" /> {t('add_new_route')}
            </Link>
          </div>
        </div>
      </GlassCard>
    </div>
  );
}

