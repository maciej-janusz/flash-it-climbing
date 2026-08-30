"use client";

import { useEffect, useState, useRef } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { Message } from "@/types/chat";
import { useChat } from "@/hooks/useChat";
import { useRouter } from "@/i18n/routing";
import { useSearchParams } from "next/navigation";
import { useSafeBack } from "@/hooks/useSafeBack";
import { ChatHeader } from "./chat-header";
import { MessageBubble } from "./message-bubble";
import { ChatInput } from "./chat-input";
import { ConfirmModal } from "@/components/ui/ConfirmModal";

interface ChatWindowProps {
  conversationId: string;
  initialMessages: Message[];
  recipientId: string;
  recipientDetails?: { full_name?: string | null; picture?: string | null };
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
  const searchParams = useSearchParams();
  const [inputValue, setInputValue] = useState("");
  const [pendingDeleteMessageId, setPendingDeleteMessageId] = useState<string | null>(null);
  const safeBack = useSafeBack("/chat");
  const {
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
  } = useChat({
    conversationId,
    initialMessages,
    recipientId,
    currentUserId,
  });

  const scrollRef = useRef<HTMLDivElement>(null);
  // Captured right before loadOlderMessages() so the scroll effect below can tell "older
  // messages were prepended" apart from "a new message arrived" — anchored to the oldest
  // message id at request time (not just the next `messages` update) so a WebSocket message
  // arriving mid-fetch can't be mistaken for the prepend; cleared only once it actually lands.
  const pendingOlderLoadRef = useRef<{ scrollHeight: number; oldestMessageId: string | null } | null>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const pending = pendingOlderLoadRef.current;
    const isThePrepend =
      pending !== null &&
      messages.length > 0 &&
      messages[0].id !== pending.oldestMessageId &&
      messages.some((m) => m.id === pending.oldestMessageId);

    if (isThePrepend) {
      const delta = el.scrollHeight - pending.scrollHeight;
      el.scrollTop += delta;
      pendingOlderLoadRef.current = null;
    } else if (pending === null) {
      el.scrollTop = el.scrollHeight;
    }
    // else: an unrelated update (e.g. a WS message) landed while an older-messages fetch
    // is still in flight — leave the pending anchor in place and skip adjusting scroll for
    // this one, so the real prepend still gets recognized and anchored once it arrives.
  }, [messages]);

  const handleLoadOlder = () => {
    if (scrollRef.current) {
      pendingOlderLoadRef.current = {
        scrollHeight: scrollRef.current.scrollHeight,
        oldestMessageId: messages[0]?.id ?? null,
      };
    }
    loadOlderMessages();
  };

  const handleTyping = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputValue(e.target.value);
    sendTypingStart();
  };

  const handleSend = () => {
    if (!inputValue.trim()) return;
    sendMessage(inputValue);
    setInputValue("");
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSend();
    }
  };

  const handleDeleteMessage = (messageId: string) => {
    setPendingDeleteMessageId(messageId);
  };

  const confirmDeleteMessage = async () => {
    const messageId = pendingDeleteMessageId;
    setPendingDeleteMessageId(null);
    if (!messageId) return;
    await deleteMessage(messageId);
  };

  const handleBack = () => {
    const returnTo = searchParams.get('returnTo');
    if (returnTo) {
      router.refresh();
      router.push(returnTo);
    } else {
      safeBack();
    }
  };

  return (
    <div className="flex flex-col h-full bg-flash-bg/50 backdrop-blur-md overflow-hidden relative">
      {!isConnected && (
        <div className="px-4 py-2 bg-red-500/10 border-b border-red-500/20 text-red-400 text-sm text-center animate-pulse">
          {t("reconnecting")}
        </div>
      )}
      <ChatHeader
        recipientId={recipientId}
        recipientDetails={recipientDetails}
        recipientStatus={recipientStatus}
        onBack={handleBack}
      />
      
      <div className="flex-1 p-4 md:p-6 overflow-y-auto" ref={scrollRef}>
        <div className="space-y-6">
          {hasMoreOlder && (
            <div className="flex justify-center pb-2">
              <button
                onClick={handleLoadOlder}
                disabled={loadingOlder}
                className="px-4 py-2 bg-white/5 hover:bg-white/10 text-flash-text-muted hover:text-white text-sm font-medium rounded-full transition-all disabled:opacity-50 flex items-center gap-2"
              >
                {loadingOlder && <Loader2 className="w-4 h-4 animate-spin text-flash-primary" />}
                {t("load_older_messages")}
              </button>
            </div>
          )}
          {messages.map((msg, idx) => (
            <MessageBubble
              key={msg.id || idx}
              message={msg}
              isMe={String(msg.sender_id) === String(currentUserId)}
              onDelete={handleDeleteMessage}
            />
          ))}
          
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
      
      <ChatInput
        value={inputValue}
        isConnected={isConnected}
        onChange={handleTyping}
        onKeyDown={handleKeyDown}
        onSend={handleSend}
      />

      <ConfirmModal
        isOpen={pendingDeleteMessageId !== null}
        title={t("delete_message_title")}
        message={t("delete_message_confirm")}
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        onConfirm={confirmDeleteMessage}
        onCancel={() => setPendingDeleteMessageId(null)}
      />
    </div>
  );
}
