import { api } from "./api";
import type { Conversation, Message } from "@/types/chat";

export const chatApi = {
  getUnreadCount: async (): Promise<number> => {
    const res = await api("/v1/chat/unread-count", { cache: "no-store" });
    const data = await res.json();
    return data.count ?? 0;
  },

  getConversations: async (): Promise<Conversation[]> => {
    const res = await api("/v1/chat/conversations", { cache: "no-store" });
    return res.json();
  },

  getConversation: async (conversation_id: string): Promise<Conversation> => {
    const res = await api(`/v1/chat/conversations/${conversation_id}`, { cache: "no-store" });
    return res.json();
  },

  createConversation: async (participant_id: string): Promise<Conversation> => {
    const res = await api("/v1/chat/conversations", {
      method: "POST",
      body: JSON.stringify({ participant_id })
    });
    return res.json();
  },

  getMessages: async (conversation_id: string, before?: string, limit = 50): Promise<Message[]> => {
    const params = new URLSearchParams({ limit: String(limit) });
    if (before) params.set("before", before);
    const res = await api(`/v1/chat/conversations/${conversation_id}/messages?${params}`, { cache: "no-store" });
    return res.json();
  },

  deleteMessage: async (message_id: string): Promise<Message> => {
    const res = await api(`/v1/chat/messages/${message_id}`, { method: "DELETE" });
    return res.json();
  },

};
