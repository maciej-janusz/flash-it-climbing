"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useTranslations } from "next-intl";
import { Message, ChatWebSocketMessage } from "@/types/chat";
import { chatApi } from "@/lib/chatApi";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { User as UserIcon, Send, ArrowLeft, Trash2 } from "lucide-react";
import { Link, useRouter } from "@/i18n/routing";

interface ChatWindowProps {
  conversationId: string;
  initialMessages: Message[];
  recipientId: string;
  recipientDetails?: { first_name: string; last_name: string; picture?: string | null };
  currentUserId: string;
}

export function ChatWindow({
  conversationId,
  initialMessages,
  recipientId,
  recipientDetails,
  currentUserId,
}: ChatWindowProps) {
  const t = useTranslations("Chat");
  const router = useRouter();
  const [messages, setMessages] = useState<Message[]>([...initialMessages].reverse());
  const [inputValue, setInputValue] = useState("");
  const [isConnected, setIsConnected] = useState(false);
  const [isRecipientTyping, setIsRecipientTyping] = useState(false);
  const [recipientStatus, setRecipientStatus] = useState<"online" | "offline">("offline");
  
  const ws = useRef<WebSocket | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Auto-scroll down
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  useEffect(() => {
    // Determine ws url
    const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";
    const wsUrl = baseUrl.replace(/^http/, 'ws') + '/v1/chat/ws';
    
    const socket = new WebSocket(wsUrl);
    ws.current = socket;

    socket.onopen = () => {
      setIsConnected(true);
      // Send auth token
      const token = localStorage.getItem("token");
      if (token) {
        socket.send(JSON.stringify({ type: "auth", token }));
        
        // Mark existing messages as read
        setTimeout(() => {
          if (socket.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({
              type: "messages_read",
              conversation_id: conversationId,
              recipient_id: recipientId
            }));
          }
        }, 300);
      }
    };

    socket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data) as ChatWebSocketMessage;
        
        if (data.type === "chat_message") {
          if (data.message.conversation_id === conversationId) {
            setMessages((prev) => [...prev, data.message]);
            // Send read receipt if we are the recipient
            if (data.message.sender_id !== currentUserId) {
               socket.send(JSON.stringify({
                 type: "messages_read",
                 conversation_id: conversationId,
                 recipient_id: data.message.sender_id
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
    };

    return () => {
      socket.close();
    };
  }, [conversationId, currentUserId, recipientId]);

  const handleTyping = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputValue(e.target.value);
    
    if (ws.current?.readyState === WebSocket.OPEN) {
      ws.current.send(JSON.stringify({
        type: "typing_start",
        recipient_id: recipientId
      }));
      
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      
      typingTimeoutRef.current = setTimeout(() => {
        if (ws.current?.readyState === WebSocket.OPEN) {
          ws.current.send(JSON.stringify({
            type: "typing_stop",
            recipient_id: recipientId
          }));
        }
      }, 1500);
    }
  };

  const handleSend = () => {
    if (!inputValue.trim() || ws.current?.readyState !== WebSocket.OPEN) return;

    ws.current.send(JSON.stringify({
      type: "chat_message",
      conversation_id: conversationId,
      recipient_id: recipientId,
      content: inputValue
    }));
    
    // We get it back via WS, or we can optimistically append
    setInputValue("");
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      ws.current.send(JSON.stringify({
        type: "typing_stop",
        recipient_id: recipientId
      }));
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSend();
    }
  };

  const handleDeleteMessage = async (messageId: string) => {
    if (!ws.current || ws.current.readyState !== WebSocket.OPEN) return;
    try {
      ws.current.send(JSON.stringify({
        type: "delete_message",
        message_id: messageId,
        conversation_id: conversationId,
        recipient_id: recipientId
      }));
      // We optimistically update, or wait for the message_deleted WS response
      // Actually, since we send to ourselves via WS in the backend, we can just wait for it.
      // But optimistic update is faster:
      setMessages((prev) => prev.map(m => m.id === messageId ? { ...m, is_deleted: true, content: null } : m));
    } catch (e) {
      console.error("Failed to delete message via WS", e);
    }
  };

  return (
    <div className="flex flex-col h-full bg-flash-bg/50 backdrop-blur-md overflow-hidden relative">
      <div className="p-3 md:p-6 border-b border-white/10 flex items-center justify-between bg-white/5 backdrop-blur-xl z-10">
        <div className="flex items-center gap-2 md:gap-4">
          <button 
            onClick={() => router.back()} 
            className="md:hidden flex-shrink-0 p-2 -ml-2 rounded-full hover:bg-white/10 text-white transition-colors"
          >
            <ArrowLeft className="w-6 h-6" />
          </button>
          {recipientDetails?.picture ? (
            <div className="w-12 h-12 rounded-full flex-shrink-0 bg-cover bg-center border border-flash-primary/30 shadow-[0_0_15px_-3px_rgba(242,92,5,0.3)]" style={{ backgroundImage: `url(${recipientDetails.picture})` }} />
          ) : (
            <div className="w-12 h-12 rounded-full bg-flash-primary/20 flex items-center justify-center border border-flash-primary/30 shadow-[0_0_15px_-3px_rgba(242,92,5,0.3)]">
              <UserIcon className="w-6 h-6 text-flash-primary" />
            </div>
          )}
          <div>
            <h3 className="font-bold text-lg text-white tracking-tight">
              {recipientDetails ? `${recipientDetails.first_name} ${recipientDetails.last_name}` : `User ${recipientId.slice(-4)}`}
            </h3>
            <p className="text-xs font-medium flex items-center gap-1.5">
              {recipientStatus === 'online' ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                  <span className="text-green-500/90">{t("online")}</span>
                </>
              ) : (
                <>
                  <span className="w-2 h-2 rounded-full bg-flash-text-disabled"></span>
                  <span className="text-flash-text-muted">{t("offline")}</span>
                </>
              )}
            </p>
          </div>
        </div>
      </div>
      
      <div className="flex-1 p-4 md:p-6 overflow-y-auto" ref={scrollRef as any}>
        <div className="space-y-6">
          {messages.map((msg, idx) => {
            const isMe = String(msg.sender_id) === String(currentUserId);
            return (
              <div
                key={msg.id || idx}
                className={`flex flex-col max-w-[85%] md:max-w-[70%] group ${
                  isMe ? "ml-auto items-end" : "mr-auto items-start"
                }`}
              >
                <div className="flex items-center gap-2">
                  {isMe && !msg.is_deleted && (
                    <button 
                      onClick={() => handleDeleteMessage(msg.id)}
                      className="opacity-40 hover:opacity-100 transition-opacity p-2 text-white hover:text-red-400"
                      title={t("delete_message")}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                  <div
                    className={`px-5 py-3 rounded-2xl shadow-sm text-[15px] leading-relaxed ${
                      msg.is_deleted ? "bg-white/5 text-flash-text-muted italic border border-white/10" :
                      isMe
                        ? "bg-flash-primary text-white rounded-br-sm shadow-[0_4px_20px_-2px_rgba(242,92,5,0.4)]"
                        : "bg-white/10 text-white rounded-bl-sm border border-white/5 backdrop-blur-sm"
                    }`}
                  >
                    {msg.is_deleted ? t("message_deleted") : msg.content}
                  </div>
                </div>
                <span className="text-[10px] font-medium text-flash-text-muted mt-1.5 px-2">
                  {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            );
          })}
          {isRecipientTyping && (
            <div className="mr-auto items-start flex">
              <div className="bg-white/5 border border-white/10 text-flash-text-muted px-5 py-3 rounded-2xl rounded-bl-sm italic text-sm flex items-center gap-2">
                <span className="flex gap-1">
                  <span className="w-1.5 h-1.5 bg-flash-text-muted rounded-full animate-bounce [animation-delay:-0.3s]"></span>
                  <span className="w-1.5 h-1.5 bg-flash-text-muted rounded-full animate-bounce [animation-delay:-0.15s]"></span>
                  <span className="w-1.5 h-1.5 bg-flash-text-muted rounded-full animate-bounce"></span>
                </span>
                {t("typing")}
              </div>
            </div>
          )}
        </div>
      </div>
      
      <div className="p-4 md:p-6 border-t border-white/10 bg-white/5 backdrop-blur-xl flex items-center gap-3">
        <Input
          value={inputValue}
          onChange={handleTyping}
          onKeyDown={handleKeyDown}
          placeholder={t("type_message")}
          className="flex-1 bg-black/50 border-white/10 text-white placeholder:text-white/30 focus-visible:ring-flash-primary h-12 rounded-xl"
          disabled={!isConnected}
        />
        <Button 
          onClick={handleSend} 
          disabled={!isConnected || !inputValue.trim()} 
          className="h-12 w-12 rounded-xl bg-flash-primary hover:bg-flash-primary-hover text-white flex-shrink-0 shadow-[0_4px_20px_-2px_rgba(242,92,5,0.5)] border border-white/10"
        >
          <Send className="w-5 h-5" />
        </Button>
      </div>
    </div>
  );
}
