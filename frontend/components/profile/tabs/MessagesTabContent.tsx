"use client";

import { Loader2, MessageSquare, User as UserIcon } from "lucide-react";
import { Link } from "@/i18n/routing";
import type { Conversation } from "@/types/chat";

interface MessagesTabContentProps {
  conversations: Conversation[];
  loaded: boolean;
  loading: boolean;
  currentUserId: string;
  currentUrl: string;
  tChat: any;
}

export function MessagesTabContent({ 
  conversations, loaded, loading, currentUserId, currentUrl, tChat 
}: MessagesTabContentProps) {
  if (loading && !loaded) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-flash-primary" />
      </div>
    );
  }

  if (conversations.length === 0) {
    return (
      <div className="glass-card rounded-3xl p-12 flex flex-col items-center justify-center text-center">
        <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mb-4">
          <MessageSquare className="w-8 h-8 text-white/20" />
        </div>
        <h3 className="text-xl font-bold text-white mb-2">{tChat("no_conversations")}</h3>
        <p className="text-flash-text-muted max-w-md">{tChat("empty_state")}</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {conversations.map((conv: any) => {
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
  );
}
