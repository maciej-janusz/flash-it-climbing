"use client";

import { useSearchParams } from "next/navigation";
import { useRouter, usePathname } from "@/i18n/routing";
import { Select } from "@/components/ui/Select";
import { CragSelector } from "@/components/crag/CragSelector";
import { Map as MapIcon, List } from "lucide-react";
import type { Country, Crag } from "@/types/api";
import { useTranslations } from "next-intl";

interface Props {
  countries: Country[];
  currentCountry: string;
  currentView: string;
}

export function ExploreFiltersClient({ countries, currentCountry, currentView }: Props) {
  const t = useTranslations('Explore');
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const setParam = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams);
    if (value) params.set(key, value);
    else params.delete(key);
    
    router.replace(`${pathname}?${params.toString()}`);
  };

  const handleCragSelect = (crag: Crag | null) => {
    if (crag) {
      router.push(`/crag/${crag.id}`);
    }
  };

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
        <Select
          label={t('country_label')}
          value={currentCountry}
          onChange={(e) => setParam("country", e.target.value)}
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
            onSelect={handleCragSelect} 
            countryId={currentCountry}
          />
        </div>
      </div>

      <div className="flex justify-center mb-8 border-b border-white/10">
        <div className="flex gap-4 pb-4">
          <button
            onClick={() => setParam("view", "list")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-sm transition-all ${currentView === "list" ? "bg-white/10 text-white" : "text-flash-text-muted hover:text-white"}`}
          >
            <List className="w-4 h-4" /> {t('view_list') || "Widok listy"}
          </button>
          <button
            onClick={() => setParam("view", "map")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-sm transition-all ${currentView === "map" ? "bg-white/10 text-white" : "text-flash-text-muted hover:text-white"}`}
          >
            <MapIcon className="w-4 h-4" /> {t('view_map') || "Widok mapy"}
          </button>
        </div>
      </div>
    </>
  );
}
