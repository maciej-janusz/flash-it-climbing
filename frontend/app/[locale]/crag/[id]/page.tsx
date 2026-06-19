"use client";

import { useParams, useRouter } from "next/navigation";
import { Link } from "@/i18n/routing";
import { useCrag } from "@/hooks/useCrag";
import { CragHeader } from "@/components/crag/CragHeader";
import { ArrowLeft } from "lucide-react";
import { RouteSearch } from "@/components/crag/RouteSearch";
import { RouteList } from "@/components/crag/RouteList";
import { useTranslations } from "next-intl";

export default function CragDetailPage() {
  const t = useTranslations('Crag');
  const router = useRouter();
  const { id } = useParams() as { id: string };
  const {
    crag,
    routes,
    filteredRoutes,
    loading,
    searchQuery,
    setSearchQuery
  } = useCrag(id);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <div className="w-12 h-12 border-4 border-flash-primary border-t-transparent rounded-full animate-spin" />
        <p className="mt-4 text-flash-text-muted font-bold">{t('loading')}</p>
      </div>
    );
  }

  if (!crag) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
        <h1 className="text-4xl font-black text-white mb-4">404</h1>
        <p className="text-xl text-flash-text-muted">{t('not_found')}</p>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto py-12 px-4">
      <button onClick={() => router.back()} className="inline-flex items-center gap-2 text-flash-text-muted hover:text-flash-primary transition-colors mb-8 font-bold group">
        <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" /> {t('back')} 
      </button>

      <div className="animate-fade-in space-y-12">
        <CragHeader crag={crag} />

        {/* Routes List Section */}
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
      </div>
    </div>
  );
}

