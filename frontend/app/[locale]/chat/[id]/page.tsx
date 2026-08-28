"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useAuth } from "@/components/providers/AuthContext";
import { ChatWindow } from "@/components/chat/chat-window";
import { chatApi } from "@/lib/api/chatApi";
import { Message, Conversation } from "@/types/chat";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";

export default function ChatRoomPage() {
  const params = useParams();
  const id = params.id as string;
  const { user } = useAuth();
  const t = useTranslations("Chat");
  
  const [messages, setMessages] = useState<Message[]>([]);
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadRoom() {
      if (!user || !id) return;
      try {
        setLoading(true);
        const conv = await chatApi.getConversation(id);
        
        if (conv) {
          setConversation(conv);
          // Fetch initial messages (most recent page, no cursor yet)
          const msgs = await chatApi.getMessages(id, undefined, 50);
          setMessages(msgs);
        }
      } catch (err) {
        console.error("Failed to load chat room:", err);
      } finally {
        setLoading(false);
      }
    }

    loadRoom();
  }, [user, id]);

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-flash-primary" />
      </div>
    );
  }

  if (!conversation || !user) {
    return (
      <div className="flex h-full items-center justify-center text-muted-foreground">
        {t("conversation_not_found")}
      </div>
    );
  }

  const recipientId = conversation.participants.find(pId => pId !== user.id) || "unknown";
  const recipientDetails = conversation.participant_details?.find(p => p.id === recipientId);

  return (
    <div className="h-full">
      <ChatWindow 
        conversationId={id} 
        initialMessages={messages} 
        recipientId={recipientId} 
        recipientDetails={recipientDetails}
        currentUserId={user.id} 
      />
    </div>
  );
}
