import { useState, useEffect, useRef } from "react";
import { chatApi } from "@/lib/api/chatApi";
import type { Conversation } from "@/types/chat";

export function useMessages(active: boolean) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const fetchedRef = useRef(false);

  useEffect(() => {
    if (active && !fetchedRef.current) {
      fetchedRef.current = true;
      const fetchConvs = async () => {
        setLoading(true);
        try {
          const convsData = await chatApi.getConversations();
          setConversations(convsData);
          setLoaded(true);
        } catch (err) {
          console.error(err);
          fetchedRef.current = false;
        } finally {
          setLoading(false);
        }
      };
      fetchConvs();
    }
  }, [active]);

  return { conversations, loaded, loading };
}
