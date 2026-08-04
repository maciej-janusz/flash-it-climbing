import { api } from "./api";
import type { Conversation, Message } from "@/types/chat";

export const chatApi = {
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

  getMessages: async (conversation_id: string, skip = 0, limit = 50): Promise<Message[]> => {
    const res = await api(`/v1/chat/conversations/${conversation_id}/messages?skip=${skip}&limit=${limit}`, { cache: "no-store" });
    return res.json();
  },

};
