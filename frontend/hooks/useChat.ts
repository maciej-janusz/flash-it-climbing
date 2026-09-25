import { useEffect, useState, useRef, useCallback } from "react";
import { Message, ChatWebSocketMessage } from "@/types/chat";
import { chatApi } from "@/lib/api/chatApi";

const PAGE_SIZE = 50;

interface UseChatProps {
  conversationId: string;
  initialMessages: Message[];
  recipientId: string;
  currentUserId: string;
}

export function useChat({ conversationId, initialMessages, recipientId, currentUserId }: UseChatProps) {
  const [messages, setMessages] = useState<Message[]>([...initialMessages].reverse());
  const [hasMoreOlder, setHasMoreOlder] = useState(initialMessages.length === PAGE_SIZE);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [isRecipientTyping, setIsRecipientTyping] = useState(false);
  const [recipientStatus, setRecipientStatus] = useState<"online" | "offline">("offline");

  const ws = useRef<WebSocket | null>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const reconnectAttempts = useRef<number>(0);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const MAX_RECONNECT_ATTEMPTS = 5;

  useEffect(() => {
    const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";
    const wsUrl = baseUrl.replace(/^http/, 'ws') + '/v1/chat/ws';
    // Set on cleanup: close() below fires onclose asynchronously, which must not schedule
    // a reconnect for a conversation we've already left (it would leave a second,
    // orphaned connection registered server-side).
    let disposed = false;

    const connect = () => {
      const socket = new WebSocket(wsUrl);
      ws.current = socket;

      socket.onopen = () => {
        setIsConnected(true);
        reconnectAttempts.current = 0;
        
        setTimeout(() => {
          if (socket.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({
              type: "messages_read",
              conversation_id: conversationId
            }));
          }
        }, 300);
      };

      socket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data) as ChatWebSocketMessage;
          
          if (data.type === "chat_message") {
            if (data.message.conversation_id === conversationId) {
              // Defense in depth against duplicate delivery (e.g. a stale connection
              // still registered server-side alongside the live one): a message can
              // arrive on this socket more than once, but never with a new id.
              setMessages((prev) =>
                prev.some((m) => m.id === data.message.id) ? prev : [...prev, data.message]
              );
              if (data.message.sender_id !== currentUserId) {
                 socket.send(JSON.stringify({
                   type: "messages_read",
                   conversation_id: conversationId
                 }));
              }
            }
          } else if (data.type === "typing") {
            if (data.user_id === recipientId) {
              setIsRecipientTyping(data.is_typing);
            }
          } else if (data.type === "user_status") {
            if (data.user_id === recipientId) {
              setRecipientStatus(data.status);
            }
          } else if (data.type === "online_users_list") {
            if (data.users.includes(recipientId)) {
              setRecipientStatus("online");
            }
          } else if (data.type === "message_deleted") {
            if (data.conversation_id === conversationId) {
              setMessages((prev) => prev.map(m => m.id === data.message_id ? { ...m, is_deleted: true, content: null } : m));
            }
          }
        } catch (e) {
          console.error("Error parsing WS message", e);
        }
      };

      socket.onclose = () => {
        setIsConnected(false);
        if (disposed) return;
        if (reconnectAttempts.current < MAX_RECONNECT_ATTEMPTS) {
          const delay = Math.min(1000 * Math.pow(2, reconnectAttempts.current), 30000);
          reconnectTimeoutRef.current = setTimeout(() => {
            reconnectAttempts.current += 1;
            connect();
          }, delay);
        }
      };
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
      ws.current?.close();
    };
  }, [conversationId, currentUserId, recipientId]);

  const sendMessage = useCallback((content: string) => {
    if (!content.trim() || ws.current?.readyState !== WebSocket.OPEN) return;

    ws.current.send(JSON.stringify({
      type: "chat_message",
      conversation_id: conversationId,
      content
    }));
    
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      ws.current.send(JSON.stringify({
        type: "typing_stop",
        conversation_id: conversationId
      }));
    }
  }, [conversationId]);

  const sendTypingStart = useCallback(() => {
    if (ws.current?.readyState === WebSocket.OPEN) {
      ws.current.send(JSON.stringify({
        type: "typing_start",
        conversation_id: conversationId
      }));
      
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      
      typingTimeoutRef.current = setTimeout(() => {
        if (ws.current?.readyState === WebSocket.OPEN) {
          ws.current.send(JSON.stringify({
            type: "typing_stop",
            conversation_id: conversationId
          }));
        }
      }, 1500);
    }
  }, [conversationId]);

  const deleteMessage = useCallback(async (messageId: string) => {
    if (!ws.current || ws.current.readyState !== WebSocket.OPEN) return;
    try {
      ws.current.send(JSON.stringify({
        type: "delete_message",
        message_id: messageId,
        conversation_id: conversationId
      }));
      setMessages((prev) => prev.map(m => m.id === messageId ? { ...m, is_deleted: true, content: null } : m));
    } catch (e) {
      console.error("Failed to delete message via WS", e);
    }
  }, [conversationId]);

  // Cursor on the oldest loaded message's timestamp rather than a skip count: a skip
  // offset drifts as soon as a new message arrives mid-scroll (everything after it
  // shifts by one), which can re-deliver a message as a duplicate or silently skip one.
  // The cursor is anchored to a point in time instead, so concurrent inserts don't
  // affect it. `messages` is oldest-first, so the cursor is always messages[0].
  const loadOlderMessages = useCallback(async () => {
    if (loadingOlder || !hasMoreOlder || messages.length === 0) return;
    setLoadingOlder(true);
    try {
      const older = await chatApi.getMessages(conversationId, messages[0].created_at, PAGE_SIZE);
      setMessages((prev) => [...older.reverse(), ...prev]);
      setHasMoreOlder(older.length === PAGE_SIZE);
    } catch (e) {
      console.error("Failed to load older messages", e);
    } finally {
      setLoadingOlder(false);
    }
  }, [conversationId, messages, loadingOlder, hasMoreOlder]);

  return {
    messages,
    hasMoreOlder,
    loadingOlder,
    loadOlderMessages,
    isConnected,
    isRecipientTyping,
    recipientStatus,
    sendMessage,
    sendTypingStart,
    deleteMessage
  };
}
