"use client";

import { useState, useMemo } from "react";
import { RouteSearch } from "./RouteSearch";
import { RouteList } from "./RouteList";
import type { Route } from "@/types/api";
import { useTranslations } from "next-intl";

export function CragRoutesClient({ routes }: { routes: Route[] }) {
  const t = useTranslations('Crag');
  const [searchQuery, setSearchQuery] = useState("");

  const filteredRoutes = useMemo(() => {
    return routes.filter(r => 
      r.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.grade.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [routes, searchQuery]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h2 className="text-2xl font-black text-white flex items-center gap-3">
          {t('available_routes')} <span className="text-flash-text-muted text-lg">({routes.length})</span>
        </h2>
        
        <RouteSearch 
          value={searchQuery} 
          onChange={setSearchQuery} 
        />
      </div>

      <RouteList routes={filteredRoutes} />
    </div>
  );
}
