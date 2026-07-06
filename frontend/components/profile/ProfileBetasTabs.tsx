"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { BetaCard } from "@/components/route/BetaCard";
import { TopoCard } from "@/components/topo/TopoCard";
import { Calendar, Heart, MessageSquare, User as UserIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/routing";

interface ProfileBetasTabsProps {
  betas: any[];
  likedBetas: any[];
  conversations?: any[];
  currentUserId?: string;
}

export function ProfileBetasTabs({ betas, likedBetas, conversations = [], currentUserId = "" }: ProfileBetasTabsProps) {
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

  const totalUnreadCount = conversations.reduce((acc: number, conv: any) => acc + (conv.unread_count || 0), 0);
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
          {t("your_docs") || "Twoje Publikacje"}{" "}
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
          {t("liked_docs") || "Polubione"}{" "}
          <span className="text-sm font-normal px-2 py-0.5 bg-white/10 rounded-full">
            {likedBetas.length}
          </span>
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
        {activeTab === "my_betas" ? (
          betas.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {betas.map((doc) => (
                doc.docType === 'topo' ? 
                <TopoCard key={`topo-${doc._id || doc.id}`} topo={doc} /> :
                <BetaCard key={`beta-${doc._id || doc.id}`} beta={doc} />
              ))}
            </div>
          ) : (
            <div className="glass-card rounded-3xl p-12 flex flex-col items-center justify-center text-center">
              <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mb-4">
                <Calendar className="w-8 h-8 text-white/20" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2">{t("no_docs_title") || "Brak publikacji"}</h3>
              <p className="text-flash-text-muted max-w-md">{t("no_docs_desc") || "Nie dodałeś jeszcze żadnych publikacji."}</p>
            </div>
          )
        ) : activeTab === "liked_betas" ? (
          likedBetas.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {likedBetas.map((doc) => (
                doc.docType === 'topo' ? 
                <TopoCard key={`topo-${doc._id || doc.id}`} topo={doc} /> :
                <BetaCard key={`beta-${doc._id || doc.id}`} beta={doc} />
              ))}
            </div>
          ) : (
            <div className="glass-card rounded-3xl p-12 flex flex-col items-center justify-center text-center">
              <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mb-4">
                <Heart className="w-8 h-8 text-white/20" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2">{t("no_liked_docs_title") || "Brak polubień"}</h3>
              <p className="text-flash-text-muted max-w-md">{t("no_liked_docs_desc") || "Nie polubiłeś jeszcze żadnych publikacji."}</p>
            </div>
          )
        ) : activeTab === "messages" ? (
          conversations.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {conversations.map((conv) => {
                const recipientId = conv.participants.find((id: string) => id !== currentUserId) || "unknown";
                const recipientDetails = conv.participant_details?.find((p: any) => p.id === recipientId);
                const displayName = recipientDetails ? `${recipientDetails.first_name} ${recipientDetails.last_name}` : `User ${recipientId.slice(-4)}`;
                const isUnread = conv.has_unread;

                return (
                  <Link href={`/chat/${conv.id}?returnTo=${encodeURIComponent(currentUrl)}`} key={conv.id} className={`glass-card rounded-2xl p-6 transition-all border flex items-center gap-4 ${isUnread ? 'bg-flash-primary/5 border-flash-primary/30 shadow-[0_0_15px_-3px_rgba(242,92,5,0.2)]' : 'hover:bg-white/5 border-white/10'}`}>
                    {recipientDetails?.picture ? (
                      <div className="w-12 h-12 rounded-full flex-shrink-0 bg-cover bg-center border border-white/10" style={{ backgroundImage: `url(${recipientDetails.picture})` }} />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-flash-primary/20 flex items-center justify-center flex-shrink-0 border border-flash-primary/30">
                        <UserIcon className="w-6 h-6 text-flash-primary" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-baseline mb-1">
                        <h3 className={`font-bold truncate ${isUnread ? 'text-flash-primary' : 'text-white'}`}>{displayName}</h3>
                        <span className="text-xs text-flash-text-muted">{new Date(conv.updated_at).toLocaleDateString()}</span>
                      </div>
                      <p className={`text-sm truncate ${isUnread ? 'text-white font-medium' : 'text-flash-text-muted'}`}>
                        {conv.last_message_preview || tChat("start_chat")}
                      </p>
                    </div>
                    {isUnread && (
                      <div className="w-3 h-3 rounded-full bg-flash-primary flex-shrink-0 shadow-[0_0_8px_rgba(242,92,5,0.8)] animate-pulse" />
                    )}
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="glass-card rounded-3xl p-12 flex flex-col items-center justify-center text-center">
              <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mb-4">
                <MessageSquare className="w-8 h-8 text-white/20" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2">{tChat("no_conversations")}</h3>
              <p className="text-flash-text-muted max-w-md">{tChat("empty_state")}</p>
            </div>
          )
        ) : null}
      </div>
    </>
  );
}
