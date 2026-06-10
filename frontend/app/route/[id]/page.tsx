"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Plus, Video, Mountain, TrendingUp } from "lucide-react";
import { getRoute } from "@/lib/api";
import type { Route } from "@/types/api";
import { useAuth } from "@/components/providers/AuthContext";

export default function RouteDetailPage() {
  const { id } = useParams() as { id: string };
  const { user, openAuthModal } = useAuth();
  const [route, setRoute] = useState<Route | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadRoute() {
      const data = await getRoute(id);
      setRoute(data);
      setLoading(false);
    }
    loadRoute();
  }, [id]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <div className="w-12 h-12 border-4 border-flash-primary border-t-transparent rounded-full animate-spin" />
        <p className="mt-4 text-flash-text-muted font-bold animate-pulse">Ładowanie drogi...</p>
      </div>
    );
  }

  if (!route) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
        <h1 className="text-4xl font-black text-white mb-4">404</h1>
        <p className="text-xl text-flash-text-muted mb-8">Nie znaleźliśmy takiej drogi.</p>
        <Link href="/" className="px-8 py-3 bg-flash-primary text-black font-bold rounded-2xl hover:scale-105 transition-all">
          Wróć do strony głównej
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto py-12 px-4">
      <Link href={`/crag/${route.crag_id}`} className="inline-flex items-center gap-2 text-flash-text-muted hover:text-flash-primary transition-colors mb-8 font-bold group">
        <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" /> Powrót
      </Link>

      <div className="animate-fade-in space-y-8">
        {/* Hero Section */}
        <div className="relative glass-card p-10 md:p-16 rounded-[3rem] overflow-hidden">
          <div className="absolute top-0 right-0 p-8">
            <div 
              className={`p-4 rounded-full shadow-xl flex items-center justify-center transition-transform hover:scale-110 ${
                route.type === "boulder" 
                  ? "bg-accent text-white shadow-accent/20" 
                  : "bg-flash-primary text-black shadow-flash-primary/20"
              }`}
              title={route.type === "boulder" ? "Bouldering" : "Wspinaczka z liną"}
            >
              {route.type === "boulder" ? <Mountain className="w-6 h-6" /> : <TrendingUp className="w-6 h-6" />}
            </div>
          </div>

          <div className="space-y-4">
            <h1 className="text-5xl md:text-7xl font-black text-white leading-tight tracking-tighter">
              {route.name}
            </h1>
            <div className="flex items-center gap-4 flex-wrap">
              <span className="text-4xl md:text-5xl font-black text-flash-primary drop-shadow-glow">
                {route.grade}
              </span>
              <div className="h-8 w-[2px] bg-white/10 hidden md:block" />
              <Link href={`/crag/${route.crag_id}`} className="text-2xl md:text-3xl font-bold text-white/60 hover:text-white transition-colors">
                {route.crag_name}
              </Link>
            </div>
          </div>

          {/* Decorative Elements */}
          <div className="absolute -bottom-12 -left-12 w-64 h-64 bg-flash-primary/10 rounded-full blur-3xl -z-10" />
          <div className="absolute -top-12 -right-12 w-64 h-64 bg-accent/10 rounded-full blur-3xl -z-10" />
        </div>

        {/* Info Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 h-full">
           <div className="glass-card p-8 rounded-[2rem] flex flex-col justify-center">
              <h3 className="text-flash-text-muted uppercase tracking-widest text-xs font-black mb-2">Typ Przejścia</h3>
              <p className="text-2xl font-bold text-white">
                {route.type === "lead" ? "Z liną" : "Bouldering"}
              </p>
           </div>
           <div className="glass-card p-8 rounded-[2rem] flex flex-col justify-center">
              <h3 className="text-flash-text-muted uppercase tracking-widest text-xs font-black mb-2">Lokalizacja</h3>
              <p className="text-2xl font-bold text-white">{route.crag_name}</p>
              <Link href={`/crag/${route.crag_id}`} className="text-flash-primary font-bold text-sm mt-2 hover:underline">
                Zobacz wszystkie drogi w tym rejonie →
              </Link>
           </div>
        </div>

        {/* BetaDocs Section */}
        <div className="pt-8 space-y-8 animate-slide-up" style={{ animationDelay: "200ms" }}>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <h2 className="text-3xl md:text-4xl font-black text-white flex items-center gap-3">
                BetaDocs <span className="text-xs px-3 py-1 bg-flash-primary/20 text-flash-primary rounded-full uppercase tracking-widest">BETA</span>
              </h2>
              <p className="text-flash-text-muted mt-2 text-lg">Patenty, przejścia i wskazówki od wspinaczy dla wspinaczy.</p>
            </div>
            
            {user ? (
               <Link href={`/route/${route.id}/add-betadocs`} className="px-8 py-4 bg-gradient-to-r from-flash-primary to-flash-accent hover:from-flash-primary-hover hover:to-flash-primary text-black font-extrabold rounded-2xl transition-all duration-300 shadow-[0_0_40px_-10px_rgba(242,92,5,0.6)] hover:shadow-[0_0_60px_-10px_rgba(242,92,5,0.8)] active:scale-95 flex items-center justify-center gap-2">
                 <Plus className="w-5 h-5" /> Dodaj BetaDocs
               </Link>
            ) : (
               <button onClick={() => openAuthModal("login")} className="px-8 py-4 bg-white/5 border border-white/10 hover:bg-white/10 text-white font-bold rounded-2xl transition-all duration-300 shadow-lg active:scale-95 flex items-center justify-center gap-2">
                 Zaloguj się, aby dodać
               </button>
            )}
          </div>
          
          <div className="glass-card p-12 md:p-20 rounded-[3rem] text-center border-dashed border-2 border-white/10 flex flex-col items-center justify-center bg-black/20">
             <div className="w-24 h-24 rounded-full bg-white/5 flex items-center justify-center mb-6">
               <Video className="w-10 h-10 text-flash-text-disabled" />
             </div>
             <h3 className="text-2xl font-black text-white mb-3">Brak materiałów wideo</h3>
             <p className="text-flash-text-muted text-lg max-w-lg mb-8 leading-relaxed">
               Bądź pierwszym, który nagra i rozrysuje patent (betę) na tę drogę. Pomożesz w ten sposób innym wspinaczom pokonać trudności!
             </p>
             {user ? (
               <Link href={`/route/${route.id}/add-betadocs`} className="text-flash-primary font-bold hover:underline underline-offset-4 flex items-center gap-2">
                 <Plus className="w-4 h-4" /> Bądź pionierem, dodaj BetaDocs
               </Link>
             ) : (
               <button onClick={() => openAuthModal("login")} className="text-flash-primary font-bold hover:underline underline-offset-4">
                 Zaloguj się
               </button>
             )}
          </div>
        </div>
      </div>
    </div>
  );
}
