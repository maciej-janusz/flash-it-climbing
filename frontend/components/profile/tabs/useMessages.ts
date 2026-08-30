import { useState, useEffect } from "react";
import { chatApi } from "@/lib/api/chatApi";
import type { Conversation } from "@/types/chat";

export function useMessages(active: boolean) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);

  // Refetches on every activation rather than once per mount: the router's
  // client-side cache can keep this component alive across a trip to a chat
  // and back, so a fetch-once gate showed a stale list/unread state after
  // sending or reading messages elsewhere.
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    const fetchConversations = async () => {
      setLoading(true);
      try {
        const data = await chatApi.getConversations();
        if (cancelled) return;
        setConversations(data);
        setLoaded(true);
      } catch (err) {
        console.error(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    fetchConversations();
    return () => {
      cancelled = true;
    };
  }, [active]);

  return { conversations, loaded, loading };
}
