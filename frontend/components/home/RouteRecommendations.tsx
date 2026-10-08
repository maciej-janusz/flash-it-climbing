"use client";

import { useEffect, useState } from "react";
import { Route } from "@/types/api";
import { routebaseApi } from "@/lib/api/routebaseApi";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { MapPin, TrendingUp, Sparkles } from "lucide-react";
import { useAuth } from "@/components/providers/AuthContext";

export function RouteRecommendations() {
  const [routes, setRoutes] = useState<Route[]>([]);
  const [loading, setLoading] = useState(true);
  const t = useTranslations("Dashboard");
  const { user } = useAuth();

  useEffect(() => {
    let isMounted = true;
    
    const fetchRecs = async () => {
      try {
        const data = await routebaseApi.getRecommendations(8);
        if (isMounted) {
          setRoutes(data);
          setLoading(false);
        }
      } catch (err) {
        console.error("Failed to load recommendations:", err);
        if (isMounted) setLoading(false);
      }
    };

    fetchRecs();

    return () => { isMounted = false; };
  }, [user]);

  if (loading) {
    return (
      <div className="w-full mt-12 mb-8 animate-pulse">
        <div className="h-8 w-48 bg-white/10 rounded-lg mb-6"></div>
        <div className="flex gap-4 overflow-hidden">
          {[1, 2, 3].map(i => (
            <div key={i} className="w-72 h-32 bg-white/5 rounded-2xl shrink-0"></div>
          ))}
        </div>
      </div>
    );
  }

  const isProfileEmpty = user && !user.sport_level?.os && !user.sport_level?.rp && !user.boulder_level?.rp && (!user.route_preferences || user.route_preferences.length === 0);

  return (
    <div className="w-full mt-12 mb-8">
      <div className="flex items-center gap-3 mb-6">
        <h2 className="text-2xl font-black text-white flex items-center gap-2">
          <Sparkles className="w-6 h-6 text-flash-primary" />
          {t("recommended_for_you")}
        </h2>
      </div>

      {!user && (
        <div className="mb-6 p-4 bg-white/5 border border-white/10 rounded-xl flex items-center justify-between flex-wrap gap-4">
          <div className="text-sm text-white/80">
            {t("login_to_personalize")}
          </div>
          <button onClick={() => {}} className="text-xs font-bold uppercase bg-white/10 text-white px-4 py-2 rounded-lg hover:bg-white/20 transition-colors cursor-default opacity-50">
            {t("available_after_login")}
          </button>
        </div>
      )}

      {isProfileEmpty && (
        <div className="mb-6 p-4 bg-flash-primary/10 border border-flash-primary/30 rounded-xl flex items-center justify-between flex-wrap gap-4">
          <div className="text-sm text-white/80">
            {t("complete_profile_hint")}
          </div>
          <Link href="/profile-setup" className="text-xs font-bold uppercase bg-flash-primary text-white px-4 py-2 rounded-lg hover:bg-flash-primary/80 transition-colors">
            {t("btn_complete_profile")}
          </Link>
        </div>
      )}

      {routes.length > 0 ? (
        <div className="flex gap-4 overflow-x-auto pb-4 snap-x snap-mandatory hide-scrollbar">
          {routes.map(route => (
            <Link 
              href={`/route/${route.id}`} 
              key={route.id}
              className="group relative flex-shrink-0 w-72 md:w-80 p-5 rounded-2xl bg-black/40 border border-white/10 hover:border-flash-primary/50 transition-all hover:bg-black/60 snap-start overflow-hidden flex flex-col justify-between"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-flash-primary/10 rounded-full blur-[50px] -translate-y-1/2 translate-x-1/2 group-hover:bg-flash-primary/20 transition-colors" />
              
              <div className="relative z-10">
                <div className="flex justify-between items-start mb-2">
                  <span className="font-mono text-2xl font-extrabold text-white group-hover:text-flash-primary transition-colors">{route.grade}</span>
                  <span className="text-[10px] uppercase font-bold tracking-widest text-flash-text-muted bg-white/5 px-2 py-1 rounded-md">
                    {route.type === "boulder" ? "Boulder" : "Lead"}
                  </span>
                </div>
                <h3 className="font-bold text-lg text-white/90 truncate">{route.name}</h3>
                <div className="flex items-center gap-1 mt-1 text-xs text-flash-text-muted truncate">
                  <MapPin className="w-3 h-3 shrink-0" />
                  <span className="truncate">{route.crag_name}</span>
                </div>
              </div>

              <div className="relative z-10 mt-4 pt-4 border-t border-white/5 flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs text-white/60">
                  <TrendingUp className="w-3.5 h-3.5 text-flash-primary" />
                  <span>{route.beta_cnt || 0} {t("betas")}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="text-sm text-white/50 text-center py-8 bg-white/5 rounded-xl border border-white/10">
          {t("no_matches")}
        </div>
      )}
    </div>
  );
}
