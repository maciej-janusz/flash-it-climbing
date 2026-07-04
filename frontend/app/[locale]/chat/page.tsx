"use client";

import { useTranslations } from "next-intl";

export default function ChatEmptyStatePage() {
  const t = useTranslations("Chat");

  return (
    <div className="flex flex-col items-center justify-center h-full bg-flash-bg/20 text-flash-text-muted p-8">
      <div className="w-24 h-24 bg-white/5 border border-white/10 rounded-full flex items-center justify-center mb-6 shadow-[0_0_30px_-5px_rgba(242,92,5,0.15)]">
        <svg 
          xmlns="http://www.w3.org/2000/svg" 
          width="40" height="40" 
          viewBox="0 0 24 24" 
          fill="none" 
          stroke="currentColor" 
          strokeWidth="2" 
          strokeLinecap="round" 
          strokeLinejoin="round"
          className="text-white/30"
        >
          <path d="m3 21 1.9-5.7a8.5 8.5 0 1 1 3.8 3.8z"/>
        </svg>
      </div>
      <h2 className="text-2xl font-black text-white mb-3 tracking-tight">{t("title")}</h2>
      <p className="text-center max-w-sm">{t("empty_state")}</p>
    </div>
  );
}
