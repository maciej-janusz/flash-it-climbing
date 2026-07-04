"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useAuth } from "@/components/providers/AuthContext";
import { ChatWindow } from "@/components/chat/chat-window";
import { chatApi } from "@/lib/chatApi";
import { Message, Conversation } from "@/types/chat";
import { Loader2 } from "lucide-react";

export default function ChatRoomPage() {
  const params = useParams();
  const id = params.id as string;
  const { user } = useAuth();
  
  const [messages, setMessages] = useState<Message[]>([]);
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadRoom() {
      if (!user || !id) return;
      try {
        setLoading(true);
        // We need the conversation to know the recipient ID.
        // We can find it from the list of all conversations for now,
        // or we could add a GET /conversations/{id} endpoint.
        const convs = await chatApi.getConversations();
        const conv = convs.find(c => c.id === id);
        
        if (conv) {
          setConversation(conv);
          // Fetch initial messages
          const msgs = await chatApi.getMessages(id, 0, 50);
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
        Nie znaleziono konwersacji.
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
