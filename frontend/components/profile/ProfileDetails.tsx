"use client";

import { User, Mail } from "lucide-react";
import { useTranslations, useLocale } from "next-intl";
import { useEffect, useState } from "react";
import { TagOut } from "@/types/api";

interface ProfileDetailsProps {
  user: any;
}

export function ProfileDetails({ user }: ProfileDetailsProps) {
  const t = useTranslations("Profile");
  const tSetup = useTranslations("ProfileSetup");
  const locale = useLocale();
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
    <>
      <h1 className="text-3xl font-black mb-2">
        {user?.first_name} {user?.last_name}
      </h1>
      <div className="flex flex-col md:flex-row items-center md:items-start gap-4 text-flash-text-muted">
        <div className="flex items-center gap-2">
          <Mail className="w-4 h-4" />
          <span>{user?.email}</span>
        </div>
        <div className="flex items-center gap-2">
          <User className="w-4 h-4" />
          <span>{t("creator_badge")}</span>
        </div>
      </div>
      {(user?.height ||
        user?.birth_year ||
        user?.gender ||
        user?.sport_level?.os ||
        user?.sport_level?.rp ||
        user?.sport_level?.flash ||
        user?.boulder_level?.rp ||
        user?.boulder_level?.flash) && (
        <div className="mt-6 p-4 bg-white/5 rounded-2xl border border-white/5">
          <h3 className="text-sm font-bold text-flash-text-muted mb-3 uppercase tracking-wider">
            {t("user_data")}
          </h3>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            {user?.height && (
              <span>
                {tSetup("height")}: <span className="text-white font-medium">{user.height} cm</span>
              </span>
            )}
            {user?.height && user?.birth_year && <span className="text-white/30">•</span>}
            {user?.birth_year && (
              <span>
                {tSetup("birth_year")}: <span className="text-white font-medium">{user.birth_year}</span>
              </span>
            )}
            {(user?.height || user?.birth_year) && user?.gender && <span className="text-white/30">•</span>}
            {user?.gender && (
              <span>
                {tSetup("gender")}: <span className="text-white font-medium">{tSetup(`gender_${user.gender}`)}</span>
              </span>
            )}
            {(user?.height || user?.birth_year || user?.gender) &&
              (user?.sport_level?.os || user?.sport_level?.rp || user?.sport_level?.flash) && (
                <span className="text-white/30">•</span>
              )}
            {user?.sport_level?.os && (
              <span className="text-flash-primary font-medium">OS: {user.sport_level.os}</span>
            )}
            {user?.sport_level?.os && (user?.sport_level?.rp || user?.sport_level?.flash) && (
              <span className="text-white/30 text-xs mx-1">|</span>
            )}
            {user?.sport_level?.rp && (
              <span className="text-flash-primary font-medium">RP: {user.sport_level.rp}</span>
            )}
            {user?.sport_level?.rp && user?.sport_level?.flash && (
              <span className="text-white/30 text-xs mx-1">|</span>
            )}
            {user?.sport_level?.flash && (
              <span className="text-flash-primary font-medium">FL: {user.sport_level.flash}</span>
            )}
            {(user?.sport_level?.os || user?.sport_level?.rp || user?.sport_level?.flash) &&
              (user?.boulder_level?.rp || user?.boulder_level?.flash) && (
                <span className="text-white/30 text-xs mx-2">•</span>
              )}
            {user?.boulder_level?.rp && (
              <span className="text-flash-accent font-medium">B-RP: {user.boulder_level.rp}</span>
            )}
            {user?.boulder_level?.rp && user?.boulder_level?.flash && (
              <span className="text-white/30 text-xs mx-1">|</span>
            )}
            {user?.boulder_level?.flash && (
              <span className="text-flash-accent font-medium">B-FL: {user.boulder_level.flash}</span>
            )}
          </div>
        </div>
      )}

      {user?.route_preferences && user.route_preferences.length > 0 && (
        <div className="mt-4 p-4 bg-white/5 rounded-2xl border border-white/5">
          <h3 className="text-sm font-bold text-flash-text-muted mb-3 uppercase tracking-wider">
            {tSetup("preferences")}
          </h3>
          <div className="w-full">
            <div className="flex flex-wrap gap-1.5">
              {user.route_preferences.map((tagId: string) => {
                const tag = tags.find(t => t.id === tagId);
                return (
                <span
                  key={tagId}
                  className="px-2.5 py-1 bg-flash-primary/10 text-flash-primary text-xs rounded-lg border border-flash-primary/20"
                >
                  {tag ? tag.name : "..."}
                </span>
              )})}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
