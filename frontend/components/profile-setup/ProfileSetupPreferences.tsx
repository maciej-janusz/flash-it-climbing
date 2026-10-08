"use client";

import { Activity, ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { CLIMBING_GRADES } from "@/lib/utils/grades";
import { TagOut } from "@/types/api";

interface ProfileSetupPreferencesProps {
  sportLevelOs: string;
  setSportLevelOs: (val: string) => void;
  sportLevelRp: string;
  setSportLevelRp: (val: string) => void;
  sportLevelFlash: string;
  setSportLevelFlash: (val: string) => void;
  boulderLevelRp: string;
  setBoulderLevelRp: (val: string) => void;
  boulderLevelFlash: string;
  setBoulderLevelFlash: (val: string) => void;
  tags: TagOut[];
  selectedTags: string[];
  toggleTag: (tag: string) => void;
}

export function ProfileSetupPreferences({
  sportLevelOs,
  setSportLevelOs,
  sportLevelRp,
  setSportLevelRp,
  sportLevelFlash,
  setSportLevelFlash,
  boulderLevelRp,
  setBoulderLevelRp,
  boulderLevelFlash,
  setBoulderLevelFlash,
  tags,
  selectedTags,
  toggleTag,
}: ProfileSetupPreferencesProps) {
  const t = useTranslations("ProfileSetup");
  
  const tagsByCategory = tags.reduce((acc, tag) => {
    if (!acc[tag.category]) acc[tag.category] = [];
    acc[tag.category].push(tag);
    return acc;
  }, {} as Record<string, TagOut[]>);

  return (
    <div className="bg-white/5 border border-white/10 rounded-3xl p-6 md:p-8 backdrop-blur-md relative overflow-hidden shadow-xl">
      <div className="absolute top-0 left-0 w-1.5 h-full bg-gradient-to-b from-flash-primary to-flash-accent" />
      <h2 className="text-2xl font-black text-white mb-8 flex items-center gap-3">
        <Activity className="text-flash-primary w-7 h-7" /> {t("preferences")}
      </h2>

      <div className="space-y-10">
        {/* Sport level grid */}
        <div>
          <label className="block text-base font-bold text-white mb-4">{t("sport_level")}</label>
          <div className="grid grid-cols-3 gap-4">
            <div className="relative group">
              <label className="block text-xs font-bold text-flash-text-muted mb-2 text-center uppercase tracking-wider">
                {t("sport_level_os")}
              </label>
              <div className="relative">
                <select
                  value={sportLevelOs}
                  onChange={(e) => setSportLevelOs(e.target.value)}
                  className="w-full bg-black/40 border-2 border-white/5 hover:border-white/20 rounded-2xl py-4 px-4 text-white font-black text-center appearance-none outline-none focus:border-flash-primary transition-all cursor-pointer"
                >
                  <option value="" className="bg-flash-bg-secondary">
                    --
                  </option>
                  {CLIMBING_GRADES.map((g) => (
                    <option key={g} value={g} className="bg-flash-bg-secondary">
                      {g}
                    </option>
                  ))}
                </select>
                <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                  <ChevronDown className="w-4 h-4 text-white/30 group-hover:text-white transition-colors" />
                </div>
              </div>
            </div>

            <div className="relative group">
              <label className="block text-xs font-bold text-flash-text-muted mb-2 text-center uppercase tracking-wider">
                {t("sport_level_rp")}
              </label>
              <div className="relative">
                <select
                  value={sportLevelRp}
                  onChange={(e) => setSportLevelRp(e.target.value)}
                  className="w-full bg-black/40 border-2 border-white/5 hover:border-white/20 rounded-2xl py-4 px-4 text-white font-black text-center appearance-none outline-none focus:border-flash-primary transition-all cursor-pointer"
                >
                  <option value="" className="bg-flash-bg-secondary">
                    --
                  </option>
                  {CLIMBING_GRADES.map((g) => (
                    <option key={g} value={g} className="bg-flash-bg-secondary">
                      {g}
                    </option>
                  ))}
                </select>
                <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                  <ChevronDown className="w-4 h-4 text-white/30 group-hover:text-white transition-colors" />
                </div>
              </div>
            </div>

            <div className="relative group">
              <label className="block text-xs font-bold text-flash-text-muted mb-2 text-center uppercase tracking-wider">
                {t("sport_level_flash")}
              </label>
              <div className="relative">
                <select
                  value={sportLevelFlash}
                  onChange={(e) => setSportLevelFlash(e.target.value)}
                  className="w-full bg-black/40 border-2 border-white/5 hover:border-white/20 rounded-2xl py-4 px-4 text-white font-black text-center appearance-none outline-none focus:border-flash-primary transition-all cursor-pointer"
                >
                  <option value="" className="bg-flash-bg-secondary">
                    --
                  </option>
                  {CLIMBING_GRADES.map((g) => (
                    <option key={g} value={g} className="bg-flash-bg-secondary">
                      {g}
                    </option>
                  ))}
                </select>
                <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                  <ChevronDown className="w-4 h-4 text-white/30 group-hover:text-white transition-colors" />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Boulder level grid */}
        <div>
          <label className="block text-base font-bold text-white mb-4">{t("boulder_level")}</label>
          <div className="grid grid-cols-2 gap-4">
            <div className="relative group">
              <label className="block text-xs font-bold text-flash-text-muted mb-2 text-center uppercase tracking-wider">
                {t("boulder_level_rp")}
              </label>
              <div className="relative">
                <select
                  value={boulderLevelRp}
                  onChange={(e) => setBoulderLevelRp(e.target.value)}
                  className="w-full bg-black/40 border-2 border-white/5 hover:border-white/20 rounded-2xl py-4 px-4 text-white font-black text-center appearance-none outline-none focus:border-flash-primary transition-all cursor-pointer"
                >
                  <option value="" className="bg-flash-bg-secondary">
                    --
                  </option>
                  {CLIMBING_GRADES.map((g) => (
                    <option key={g} value={g.toUpperCase()} className="bg-flash-bg-secondary">
                      {g.toUpperCase()}
                    </option>
                  ))}
                </select>
                <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                  <ChevronDown className="w-4 h-4 text-white/30 group-hover:text-white transition-colors" />
                </div>
              </div>
            </div>

            <div className="relative group">
              <label className="block text-xs font-bold text-flash-text-muted mb-2 text-center uppercase tracking-wider">
                {t("boulder_level_flash")}
              </label>
              <div className="relative">
                <select
                  value={boulderLevelFlash}
                  onChange={(e) => setBoulderLevelFlash(e.target.value)}
                  className="w-full bg-black/40 border-2 border-white/5 hover:border-white/20 rounded-2xl py-4 px-4 text-white font-black text-center appearance-none outline-none focus:border-flash-primary transition-all cursor-pointer"
                >
                  <option value="" className="bg-flash-bg-secondary">
                    --
                  </option>
                  {CLIMBING_GRADES.map((g) => (
                    <option key={g} value={g.toUpperCase()} className="bg-flash-bg-secondary">
                      {g.toUpperCase()}
                    </option>
                  ))}
                </select>
                <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                  <ChevronDown className="w-4 h-4 text-white/30 group-hover:text-white transition-colors" />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Tags */}
        <div>
          <label className="block text-base font-bold text-white mb-4">{t("fav_style")}</label>
          <div className="space-y-6">
            {Object.entries(tagsByCategory).map(([category, catTags]) => (
              <div key={category}>
                <h3 className="text-xs font-bold text-flash-text-muted mb-3 uppercase tracking-wider">
                  {category}
                </h3>
                <div className="flex flex-wrap gap-3">
                  {catTags.map((tag) => (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => toggleTag(tag.id)}
                      className={`px-5 py-3 rounded-2xl text-sm font-black transition-all duration-300 border-2 ${
                        selectedTags.includes(tag.id)
                          ? "bg-flash-primary/10 border-flash-primary text-flash-primary shadow-[0_0_20px_-5px_rgba(242,92,5,0.3)] scale-[1.02]"
                          : "bg-black/40 border-white/5 text-white/60 hover:bg-white/10 hover:text-white hover:border-white/20"
                      }`}
                    >
                      {tag.name}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
