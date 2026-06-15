"use client";

import { useExplore } from "@/hooks/useExplore";
import { Select } from "@/components/ui/Select";
import { GlassCard } from "@/components/ui/GlassCard";
import { CragSelector } from "@/components/crag/CragSelector";
import { PopularRegions } from "@/components/explore/PopularRegions";
import { Link } from "@/i18n/routing";
import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";

export default function ExploreCragsPage() {
  const t = useTranslations('Explore');
  const {
    countries,
    selectedCountryId,
    setSelectedCountryId,
    setSelectedCrag
  } = useExplore();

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
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <Select
            label={t('country_label')}
            value={selectedCountryId}
            onChange={(e) => setSelectedCountryId(e.target.value)}
            options={[
              { value: "", label: t('all_countries') },
              ...countries.map(c => ({ value: c.id, label: c.name }))
            ]}
          />

          <div className="md:col-span-2 space-y-2">
            <label className="text-xs font-black text-flash-text-muted uppercase tracking-widest ml-1">
              {t('search_crag')}
            </label>
            <CragSelector 
              selectedCrag={null} 
              onSelect={setSelectedCrag} 
              countryId={selectedCountryId}
            />
          </div>
        </div>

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

      <PopularRegions />
    </div>
  );
}

