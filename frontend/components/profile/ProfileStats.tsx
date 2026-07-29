"use client";

import { PublicUser, TagOut } from "@/types/api";
import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";

interface ProfileStatsProps {
  user: PublicUser;
}

export function ProfileStats({ user }: ProfileStatsProps) {
  const locale = useLocale();
  const t = useTranslations("PublicProfile");
  const [tags, setTags] = useState<TagOut[]>([]);

  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}/v1/metadata/tags`, {
      headers: { "Accept-Language": locale }
    })
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setTags(data);
      })
      .catch(console.error);
  }, [locale]);

  return (
    <div className="max-w-4xl mx-auto p-6 md:p-8 space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="bg-white/5 border border-white/10 rounded-3xl p-6 backdrop-blur-sm">
          <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
            <span className="w-2 h-6 bg-flash-primary rounded-full"></span>
            {t("sport_level")}
          </h2>
          
          <div className="space-y-4">
            <div className="flex justify-between items-center border-b border-white/5 pb-4">
              <span className="text-flash-text-muted font-medium">OS (On-Sight)</span>
              <span className="text-white font-bold bg-white/5 px-3 py-1 rounded-lg">{user.sport_level?.os || "-"}</span>
            </div>
            <div className="flex justify-between items-center border-b border-white/5 pb-4">
              <span className="text-flash-text-muted font-medium">Flash</span>
              <span className="text-white font-bold bg-white/5 px-3 py-1 rounded-lg">{user.sport_level?.flash || "-"}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-flash-text-muted font-medium">RP (Redpoint)</span>
              <span className="text-white font-bold bg-white/5 px-3 py-1 rounded-lg">{user.sport_level?.rp || "-"}</span>
            </div>
          </div>
        </div>

        <div className="bg-white/5 border border-white/10 rounded-3xl p-6 backdrop-blur-sm">
          <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
            <span className="w-2 h-6 bg-flash-accent rounded-full"></span>
            {t("boulder_level")}
          </h2>
          
          <div className="space-y-4">
            <div className="flex justify-between items-center border-b border-white/5 pb-4">
              <span className="text-flash-text-muted font-medium">Flash</span>
              <span className="text-white font-bold bg-white/5 px-3 py-1 rounded-lg">{user.boulder_level?.flash || "-"}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-flash-text-muted font-medium">RP (Redpoint)</span>
              <span className="text-white font-bold bg-white/5 px-3 py-1 rounded-lg">{user.boulder_level?.rp || "-"}</span>
            </div>
          </div>
        </div>

        <div className="bg-white/5 border border-white/10 rounded-3xl p-6 backdrop-blur-sm">
          <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
            <span className="w-2 h-6 bg-blue-500 rounded-full"></span>
            {t("preferences")}
          </h2>
          
          {user.route_preferences && user.route_preferences.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {user.route_preferences.map((pref) => {
                const tag = tags.find(t => t.id === pref);
                return (
                <span key={pref} className="px-4 py-2 bg-blue-500/10 text-blue-400 rounded-xl font-medium border border-blue-500/20">
                  {tag ? tag.name : "..."}
                </span>
              )})}
            </div>
          ) : (
            <p className="text-flash-text-muted italic">{t("no_preferences")}</p>
          )}
        </div>
      </div>
    </div>
  );
}
