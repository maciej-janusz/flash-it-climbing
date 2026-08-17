import { useEffect, useState } from "react";
import { chatApi } from "@/lib/api/chatApi";

export function useUnreadCount(userId: string | null | undefined) {
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!userId) {
      setUnreadCount(0);
      return;
    }

    const fetchUnread = async () => {
      try {
        const count = await chatApi.getUnreadCount();
        setUnreadCount(count);
      } catch {
        // ignore — unauthenticated or network error
      }
    };

    fetchUnread();
    const interval = setInterval(fetchUnread, 30000);
    return () => clearInterval(interval);
  }, [userId]);

  return unreadCount;
}
