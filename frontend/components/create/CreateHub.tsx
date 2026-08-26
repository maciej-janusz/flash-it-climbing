"use client";

import { useTranslations } from "next-intl";
import { useAuth } from "@/components/providers/AuthContext";
import { GlassCard } from "@/components/ui/GlassCard";
import { Link } from "@/i18n/routing";
import { Mountain, MapPin, Layers, BookOpen, LogIn } from "lucide-react";

export function CreateHub() {
  const t = useTranslations("Create");
  const tAuth = useTranslations("Auth");
  const { user, loading, openAuthModal } = useAuth();

  const tiles = [
    { href: "/add-crag", icon: <MapPin className="w-8 h-8 text-flash-primary mb-4" />, title: t("add_crag_title"), desc: t("add_crag_desc") },
    { href: "/create/topo", icon: <Layers className="w-8 h-8 text-flash-primary mb-4" />, title: t("add_topo_title"), desc: t("add_topo_desc") },
    { href: "/add-route", icon: <Mountain className="w-8 h-8 text-flash-primary mb-4" />, title: t("add_route_title"), desc: t("add_route_desc") },
    { href: "/create/beta", icon: <BookOpen className="w-8 h-8 text-flash-primary mb-4" />, title: t("add_beta_title"), desc: t("add_beta_desc") },
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-8 py-8 px-4">
      <header className="animate-fade-in">
        <h1 className="text-4xl font-black text-white mb-2 tracking-tighter">{t("title")}</h1>
        <p className="text-flash-text-muted font-medium">{t("subtitle")}</p>
      </header>

      {!loading && !user && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-2xl border border-flash-primary/30 bg-flash-primary/10 px-5 py-4 animate-fade-in">
          <p className="text-sm text-flash-text font-medium text-center sm:text-left">{t("login_required_notice")}</p>
          <button
            onClick={() => openAuthModal("login")}
            className="btn-primary shrink-0 flex items-center gap-2 px-5 py-2 rounded-xl text-sm"
          >
            <LogIn className="w-4 h-4" /> {tAuth("login_now")}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6 animate-fade-in" style={{ animationDelay: "100ms" }}>
        {tiles.map((tile) => (
          <Link key={tile.href} href={tile.href}>
            <GlassCard className="h-full hover:border-flash-primary/40 transition-colors cursor-pointer">
              {tile.icon}
              <h2 className="text-lg font-bold text-white mb-1">{tile.title}</h2>
              <p className="text-sm text-flash-text-muted">{tile.desc}</p>
            </GlassCard>
          </Link>
        ))}
      </div>
    </div>
  );
}
