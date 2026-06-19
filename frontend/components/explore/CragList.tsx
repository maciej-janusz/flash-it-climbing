import { Link } from "@/i18n/routing";
import type { Crag } from "@/types/api";
import { useTranslations } from "next-intl";
import { MapPin, Route, Video, Map } from "lucide-react";
import { useMemo } from "react";

interface CragListProps {
  crags: Crag[];
}

export function CragList({ crags }: CragListProps) {
  const t = useTranslations('Explore');

  // Sort by beta_cnt first, then by routes_cnt
  const sortedCrags = useMemo(() => {
    return [...crags].sort((a, b) => {
      const aScore = (a.beta_cnt || 0) * 10 + (a.routes_cnt || 0);
      const bScore = (b.beta_cnt || 0) * 10 + (b.routes_cnt || 0);
      return bScore - aScore;
    });
  }, [crags]);

  if (!sortedCrags.length) {
    return (
      <div className="text-center py-12">
        <p className="text-flash-text-muted">{t('cant_find_crag') || "Nie znaleziono żadnych rejonów wspinaczkowych."}</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-fade-in">
      {sortedCrags.map((crag, idx) => (
        <Link 
          key={crag.id} 
          href={`/crag/${crag.id}`}
          className="group block bg-black/40 backdrop-blur-md border border-white/10 hover:border-flash-primary/50 rounded-[2rem] p-6 transition-all hover:-translate-y-1 shadow-lg hover:shadow-flash-primary/10 overflow-hidden relative"
        >
          {/* Subtle rank indicator for the top 3 */}
          {idx < 3 && (
            <div className="absolute top-0 right-0 w-16 h-16 bg-flash-primary/10 rounded-bl-[4rem] flex items-start justify-end p-4">
              <span className="text-flash-primary font-black text-lg">#{idx + 1}</span>
            </div>
          )}

          <div className="space-y-4">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="px-3 py-1 bg-white/5 rounded-full text-[10px] font-black text-flash-text-muted tracking-widest uppercase">
                  {crag.country_name}
                </span>
                <span className="text-[10px] font-black text-flash-text-muted tracking-widest uppercase truncate max-w-[150px]">
                  {crag.area}
                </span>
              </div>
              <h3 className="text-2xl font-black text-white group-hover:text-flash-primary transition-colors tracking-tight">
                {crag.name}
              </h3>
              
              {crag.location && (
                <div className="flex items-center gap-1.5 mt-2 text-flash-text-muted">
                  <MapPin className="w-3 h-3" />
                  <span className="text-xs font-medium">
                    {Math.abs(crag.location.coordinates[1]).toFixed(4)}°, {Math.abs(crag.location.coordinates[0]).toFixed(4)}°
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 border border-white/5 rounded-xl">
                <Route className="w-4 h-4 text-flash-text-muted" />
                <span className="text-xs font-bold text-white">
                  {crag.routes_cnt || 0}
                  <span className="text-flash-text-muted font-normal ml-1">dróg</span>
                </span>
              </div>
              <div className="flex items-center gap-1.5 px-3 py-1.5 bg-flash-primary/10 border border-flash-primary/20 rounded-xl">
                <Video className="w-4 h-4 text-flash-primary" />
                <span className="text-xs font-bold text-flash-primary">
                  {crag.beta_cnt || 0}
                  <span className="font-normal opacity-80 ml-1">bet</span>
                </span>
              </div>
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}
