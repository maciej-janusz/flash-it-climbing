"use client";

import { useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { usePathname } from "@/i18n/routing";
import { Calendar, Heart } from "lucide-react";
import { betaApi } from "@/lib/api/betaApi";
import { topoApi } from "@/lib/api/topoApi";

import { useDocsPagination } from "./tabs/useDocsPagination";
import { useMessages } from "./tabs/useMessages";
import { DocsTabContent } from "./tabs/DocsTabContent";
import { MessagesTabContent } from "./tabs/MessagesTabContent";

interface ProfileBetasTabsProps {
  currentUserId?: string;
}

export function ProfileBetasTabs({ currentUserId = "" }: ProfileBetasTabsProps) {
  const t = useTranslations("Profile");
  const tChat = useTranslations("Chat");
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const currentUrl = `${pathname}${searchParams.toString() ? `?${searchParams.toString()}` : ''}`;
  const activeTab = (searchParams.get("tab") as "my_betas" | "liked_betas" | "messages") || "my_betas";

  const setActiveTab = (tab: "my_betas" | "liked_betas" | "messages") => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", tab);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  // State hooks
  const fetchMyDocs = useCallback((page: number, size: number) => Promise.all([
    betaApi.getMyBetas(page, size),
    topoApi.getMyTopos(page, size)
  ]), []);
  const myDocsState = useDocsPagination(fetchMyDocs, activeTab === "my_betas");

  const fetchLikedDocs = useCallback((page: number, size: number) => Promise.all([
    betaApi.getLikedBetas(page, size),
    topoApi.getLikedTopos(page, size)
  ]), []);
  const likedDocsState = useDocsPagination(fetchLikedDocs, activeTab === "liked_betas");

  const messagesState = useMessages(activeTab === "messages");

  const totalUnreadCount = messagesState.conversations.reduce((acc: number, conv: any) => acc + (conv.unread_count || 0), 0);
  const hasAnyUnread = totalUnreadCount > 0;

  return (
    <>
      <div className="flex items-center gap-4 mb-8 border-b border-white/10 pb-4">
        <button
          onClick={() => setActiveTab("my_betas")}
          className={`text-xl font-bold transition-colors ${
            activeTab === "my_betas" ? "text-white" : "text-flash-text-muted hover:text-white/80"
          }`}
        >
          {t("your_docs")}
        </button>
        <button
          onClick={() => setActiveTab("liked_betas")}
          className={`text-xl font-bold transition-colors ${
            activeTab === "liked_betas" ? "text-white" : "text-flash-text-muted hover:text-white/80"
          }`}
        >
          {t("liked_docs")}
        </button>
        <button
          onClick={() => setActiveTab("messages")}
          className={`relative text-xl font-bold transition-colors flex items-center gap-2 ${
            activeTab === "messages" ? "text-white" : "text-flash-text-muted hover:text-white/80"
          }`}
        >
          {tChat("title")}
          {hasAnyUnread && (
            <span className="absolute -top-0.5 -right-2.5 w-2.5 h-2.5 bg-flash-primary rounded-full animate-pulse shadow-[0_0_8px_rgba(242,92,5,0.8)]" />
          )}
          {totalUnreadCount > 0 && (
            <span className={`text-sm font-normal px-2 py-0.5 rounded-full ${hasAnyUnread ? 'bg-flash-primary/20 text-flash-primary' : 'bg-white/10'}`}>
              {totalUnreadCount}
            </span>
          )}
        </button>
      </div>

      <div>
        {activeTab === "my_betas" && (
          <DocsTabContent 
            {...myDocsState} 
            emptyIcon={Calendar} 
            emptyTitle={t("no_docs_title") || "Brak publikacji"} 
            emptyDesc={t("no_docs_desc") || "Nie dodałeś jeszcze żadnych publikacji."} 
            t={t}
          />
        )}
        {activeTab === "liked_betas" && (
          <DocsTabContent 
            {...likedDocsState} 
            emptyIcon={Heart} 
            emptyTitle={t("no_liked_docs_title") || "Brak polubień"} 
            emptyDesc={t("no_liked_docs_desc") || "Nie polubiłeś jeszcze żadnych publikacji."} 
            t={t}
          />
        )}
        {activeTab === "messages" && (
          <MessagesTabContent 
            {...messagesState} 
            currentUserId={currentUserId}
            currentUrl={currentUrl}
            tChat={tChat}
          />
        )}
      </div>
    </>
  );
}
