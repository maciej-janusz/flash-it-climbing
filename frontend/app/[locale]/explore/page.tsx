"use client";

import { useExplore } from "@/hooks/useExplore";
import { Select } from "@/components/ui/Select";
import { GlassCard } from "@/components/ui/GlassCard";
import { CragSelector } from "@/components/crag/CragSelector";
import { PopularRegions } from "@/components/explore/PopularRegions";
import { CragList } from "@/components/explore/CragList";
import { Link } from "@/i18n/routing";
import { Plus, Map as MapIcon, List } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { getCrags, getPopularCrags } from "@/lib/api";
import type { Crag } from "@/types/api";

const CragsMap = dynamic(() => import("@/components/explore/CragsMap"), { ssr: false });

export default function ExploreCragsPage() {
  const t = useTranslations('Explore');
  const {
    countries,
    selectedCountryId,
    setSelectedCountryId,
    setSelectedCrag
  } = useExplore();

  const [viewMode, setViewMode] = useState<"list" | "map">("map");
  const [crags, setCrags] = useState<Crag[]>([]);
  const [popularCrags, setPopularCrags] = useState<Crag[]>([]);

  useEffect(() => {
    getCrags(selectedCountryId).then(setCrags).catch(console.error);
  }, [selectedCountryId]);

  useEffect(() => {
    if (viewMode === "list") {
      getPopularCrags(6).then(setPopularCrags).catch(console.error);
    }
  }, [viewMode]);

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
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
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

        <div className="flex justify-center mb-8 border-b border-white/10">
          <div className="flex gap-4 pb-4">
            <button
              onClick={() => setViewMode("list")}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-sm transition-all ${viewMode === "list" ? "bg-white/10 text-white" : "text-flash-text-muted hover:text-white"}`}
            >
              <List className="w-4 h-4" /> {t('view_list') || "Widok listy"}
            </button>
            <button
              onClick={() => setViewMode("map")}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-sm transition-all ${viewMode === "map" ? "bg-white/10 text-white" : "text-flash-text-muted hover:text-white"}`}
            >
              <MapIcon className="w-4 h-4" /> {t('view_map') || "Widok mapy"}
            </button>
          </div>
        </div>

        {viewMode === "map" ? (
          <div className="w-full h-[500px] animate-fade-in">
            <CragsMap crags={crags} />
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

