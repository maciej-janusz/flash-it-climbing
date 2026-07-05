"use client";

import { useTranslations } from "next-intl";
import { Conversation } from "@/types/chat";
import { User as UserIcon, ArrowLeft } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Link, useRouter, usePathname } from "@/i18n/routing";

interface ChatListProps {
  conversations: Conversation[];
  currentUserId: string;
}

export function ChatList({ conversations, currentUserId }: ChatListProps) {
  const t = useTranslations("Chat");
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const returnTo = searchParams.get("returnTo");
  
  const segments = pathname.split('/');
  const fallbackHref = `/profile`; // Keeping it for reference, but using router.back() as default

  const handleBack = () => {
    if (returnTo) {
      router.push(returnTo);
    } else {
      router.back();
    }
  };

  const hasAnyUnread = conversations.some(c => c.has_unread);

  if (conversations.length === 0) {
    return (
      <div className="flex flex-col h-full border-r border-white/10 bg-flash-bg-secondary/20 relative">
        <div className="p-4 md:p-6 flex items-center absolute top-0 left-0 w-full z-10">
          <button 
            onClick={handleBack}
            className="p-2 -ml-2 rounded-full hover:bg-white/10 text-white transition-colors flex-shrink-0"
          >
            <ArrowLeft className="w-6 h-6" />
          </button>
        </div>
        <div className="flex flex-col items-center justify-center flex-1 p-8 text-center">
          <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center mb-6">
            <UserIcon className="w-10 h-10 text-white/20" />
          </div>
          <h3 className="text-xl font-bold text-white mb-2">{t("no_conversations")}</h3>
          <p className="text-flash-text-muted">
            {t("empty_state")}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full border-r border-white/10 bg-flash-bg-secondary/30 relative">
      <div className="p-4 md:p-6 border-b border-white/10 flex items-center gap-3">
        <button 
          onClick={handleBack}
          className="p-2 -ml-2 rounded-full hover:bg-white/10 text-white transition-colors flex-shrink-0"
        >
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h2 className="text-2xl font-black tracking-tight text-white m-0">{t("title")}</h2>
      </div>
      <div className="flex-1 overflow-y-auto">
        {conversations.map((conv) => {
          const recipientId = conv.participants.find((id) => id !== currentUserId) || "unknown";
          const recipientDetails = conv.participant_details?.find(p => p.id === recipientId);
          const isActive = pathname.includes(conv.id);
          const isUnread = conv.has_unread && !isActive;
          
          // Match locale properly, or assume the path starts with /[locale]/chat
          // For simplicity, we just navigate relative to /chat/ if needed, but Next.js router is better
          // In Next.js app directory with next-intl, we can use standard Link if properly configured
          const baseHref = `/chat/${conv.id}`;
          const href = returnTo ? `${baseHref}?returnTo=${encodeURIComponent(returnTo)}` : baseHref;

          return (
            <div
              key={conv.id}
              onClick={() => router.replace(href as any)}
              className={`flex items-center gap-4 p-4 border-b border-white/5 transition-all duration-200 hover:bg-white/5 cursor-pointer ${
                isActive ? "bg-white/10 border-l-4 border-l-flash-primary" : isUnread ? "bg-flash-primary/5 border-l-4 border-l-flash-primary/50" : "border-l-4 border-l-transparent"
              }`}
            >
              <div className="flex items-center">
                <Link href={`/users/${recipientId}`} onClick={(e) => e.stopPropagation()} className="hover:opacity-80 transition-opacity z-10 relative">
                  {recipientDetails?.picture ? (
                    <div className={`w-14 h-14 rounded-full flex-shrink-0 bg-cover bg-center border-2 ${isActive ? 'border-flash-primary shadow-[0_0_10px_-2px_rgba(242,92,5,0.4)]' : isUnread ? 'border-flash-primary/50' : 'border-transparent'}`} style={{ backgroundImage: `url(${recipientDetails.picture})` }} />
                  ) : (
                    <div className={`w-14 h-14 rounded-full flex items-center justify-center flex-shrink-0 ${isActive ? 'bg-flash-primary/20 text-flash-primary' : isUnread ? 'bg-flash-primary/10 text-flash-primary/70' : 'bg-white/10 text-white/50'}`}>
                      <UserIcon className="w-7 h-7" />
                    </div>
                  )}
                </Link>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-baseline mb-1">
                  <h3 className={`font-bold text-base truncate ${isUnread ? 'text-flash-primary' : 'text-white'}`}>
                    {recipientDetails ? `${recipientDetails.first_name} ${recipientDetails.last_name}` : `User ${recipientId.slice(-4)}`}
                  </h3>
                  <span className="text-[10px] text-flash-text-muted/70">
                    {new Date(conv.updated_at).toLocaleDateString()}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <p className={`text-sm truncate ${isActive ? 'text-white/90' : isUnread ? 'text-white font-medium' : 'text-flash-text-muted'}`}>
                    {conv.last_message_preview || t("start_chat")}
                  </p>
                  {isUnread && (
                    <div className="w-2.5 h-2.5 rounded-full bg-flash-primary flex-shrink-0 ml-2 animate-pulse shadow-[0_0_8px_rgba(242,92,5,0.8)]" />
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
