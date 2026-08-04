"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/providers/AuthContext";
import { useRouter, usePathname } from "@/i18n/routing";
import { Loader2 } from "lucide-react";
import { ChatList } from "@/components/chat/chat-list";
import { chatApi } from "@/lib/api/chatApi";
import { Conversation } from "@/types/chat";

export default function ChatLayout({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/");
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    async function loadData() {
      if (!user) return;
      try {
        if (conversations.length === 0) setLoading(true);
        const convs = await chatApi.getConversations();
        setConversations(convs);
      } catch (err) {
        console.error("Failed to load conversations:", err);
      } finally {
        setLoading(false);
      }
    }

    if (user) {
      loadData();
    }
  }, [user, pathname]);

  if (authLoading || (!authLoading && !user) || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-flash-bg text-white">
        <Loader2 className="w-10 h-10 animate-spin text-flash-primary" />
      </div>
    );
  }

  // Proste sprawdzanie, czy jesteśmy na głównym widoku chatu czy w pokoju
  // W i18n/routing pathname zazwyczaj nie zawiera prefiksu locale.
  const isChatRoom = pathname !== "/chat" && pathname !== "/chat/";

  return (
    <div className="flex flex-col md:flex-row h-[calc(100dvh-80px)] md:h-[calc(100dvh-80px)] -mt-8 md:-mt-12 -mb-8 md:-mb-12 -mx-4 md:-mx-8 bg-flash-bg text-white overflow-hidden relative border-t border-white/5">
      {/* Sidebar with conversations */}
      <div className={`w-full md:w-[380px] h-full flex-shrink-0 z-10 ${isChatRoom ? 'hidden md:block' : 'block'}`}>
        <ChatList conversations={conversations} currentUserId={user?.id || ""} />
      </div>
      {/* Main chat window or empty state */}
      <div className={`flex-1 h-full relative ${!isChatRoom ? 'hidden md:block' : 'block'}`}>
        {/* Dekoracyjne tło nawiązujące do reszty aplikacji */}
        <div className="absolute inset-0 bg-flash-primary/5 blur-[150px] -z-10 pointer-events-none rounded-full top-1/4 left-1/4 w-1/2 h-1/2"></div>
        {children}
      </div>
    </div>
  );
}
