"use client";

import { useState } from "react";
import { BetaCard } from "@/components/route/BetaCard";
import { Calendar, Heart } from "lucide-react";
import { useTranslations } from "next-intl";

interface ProfileBetasTabsProps {
  betas: any[];
  likedBetas: any[];
}

export function ProfileBetasTabs({ betas, likedBetas }: ProfileBetasTabsProps) {
  const t = useTranslations("Profile");
  const [activeTab, setActiveTab] = useState<"my_betas" | "liked_betas">("my_betas");

  return (
    <>
      <div className="flex items-center gap-4 mb-8 border-b border-white/10 pb-4">
        <button
          onClick={() => setActiveTab("my_betas")}
          className={`text-xl font-bold transition-colors ${
            activeTab === "my_betas" ? "text-white" : "text-flash-text-muted hover:text-white/80"
          }`}
        >
          {t("your_betas")}{" "}
          <span className="text-sm font-normal px-2 py-0.5 bg-white/10 rounded-full">
            {betas.length}
          </span>
        </button>
        <button
          onClick={() => setActiveTab("liked_betas")}
          className={`text-xl font-bold transition-colors ${
            activeTab === "liked_betas" ? "text-white" : "text-flash-text-muted hover:text-white/80"
          }`}
        >
          {t("liked_betas")}{" "}
          <span className="text-sm font-normal px-2 py-0.5 bg-white/10 rounded-full">
            {likedBetas.length}
          </span>
        </button>
      </div>

      <div>
        {activeTab === "my_betas" ? (
          betas.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {betas.map((beta) => (
                <BetaCard key={beta._id || beta.id} beta={beta} />
              ))}
            </div>
          ) : (
            <div className="glass-card rounded-3xl p-12 flex flex-col items-center justify-center text-center">
              <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mb-4">
                <Calendar className="w-8 h-8 text-white/20" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2">{t("no_betas_title")}</h3>
              <p className="text-flash-text-muted max-w-md">{t("no_betas_desc")}</p>
            </div>
          )
        ) : likedBetas.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {likedBetas.map((beta) => (
              <BetaCard key={beta._id || beta.id} beta={beta} />
            ))}
          </div>
        ) : (
          <div className="glass-card rounded-3xl p-12 flex flex-col items-center justify-center text-center">
            <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mb-4">
              <Heart className="w-8 h-8 text-white/20" />
            </div>
            <h3 className="text-xl font-bold text-white mb-2">{t("no_liked_betas_title")}</h3>
            <p className="text-flash-text-muted max-w-md">{t("no_liked_betas_desc")}</p>
          </div>
        )}
      </div>
    </>
  );
}
