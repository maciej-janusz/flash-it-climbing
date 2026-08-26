import { useEffect, useState, useRef, useCallback } from "react";
import { Message, ChatWebSocketMessage } from "@/types/chat";

interface UseChatProps {
  conversationId: string;
  initialMessages: Message[];
  recipientId: string;
  currentUserId: string;
}

export function useChat({ conversationId, initialMessages, recipientId, currentUserId }: UseChatProps) {
  const [messages, setMessages] = useState<Message[]>([...initialMessages].reverse());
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

  return {
    messages,
    isConnected,
    isRecipientTyping,
    recipientStatus,
    sendMessage,
    sendTypingStart,
    deleteMessage
  };
}
