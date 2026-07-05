"use client";
import { routebaseApi } from "@/lib/routebaseApi";

import { Link } from "@/i18n/routing";
import { Mountain, TrendingUp } from "lucide-react";
import type { Route } from "@/types/api";

import { useTranslations } from "next-intl";
import { useAuth } from "@/components/providers/AuthContext";
import { Trash2, Loader2 } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/hooks/useToast";

export function RouteHero({ route }: { route: Route }) {
  const t = useTranslations('Route');
  const { user } = useAuth();
  const [isDeleting, setIsDeleting] = useState(false);
  const router = useRouter();
  const toast = useToast();

  const handleDelete = async () => {
    if (!window.confirm("Are you sure you want to delete this route? This will delete all betas associated with it. THIS IS IRREVERSIBLE.")) return;
    
    setIsDeleting(true);
    try {
      await routebaseApi.deleteRoute(route.id);
      toast.success("Route deleted successfully");
      router.push(`/crag/${route.crag_id}`);
    } catch (err) {
      toast.error("Failed to delete route");
      setIsDeleting(false);
    }
  };

  return (
    <div className="relative glass-card p-10 md:p-16 rounded-[3rem] overflow-hidden group">
      {user?.is_superuser && (
        <button
          onClick={handleDelete}
          disabled={isDeleting}
          className="absolute top-8 right-8 z-20 p-2 bg-black/50 hover:bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-all disabled:opacity-50 shadow-lg backdrop-blur-sm"
          title="Delete Route (Admin)"
        >
          {isDeleting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Trash2 className="w-5 h-5" />}
        </button>
      )}
      {/* <div className="absolute top-0 right-0 p-8">
        <div 
          className={`p-4 rounded-full shadow-xl flex items-center justify-center transition-transform hover:scale-110 ${
            route.type === "boulder" 
              ? "bg-accent text-white shadow-accent/20" 
              : "bg-flash-primary text-black shadow-flash-primary/20"
          }`}
          title={route.type === "boulder" ? t('type_boulder_desc') : t('type_lead_desc')}
        >
          {route.type === "boulder" ? <Mountain className="w-6 h-6" /> : <TrendingUp className="w-6 h-6" />}
        </div>
      </div> */}

      <div className="space-y-4">
        <h1 className="text-5xl md:text-7xl font-black text-white leading-tight tracking-tighter pr-20 md:pr-24 relative z-10">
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
  );
}
