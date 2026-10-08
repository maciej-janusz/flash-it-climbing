import { useTranslations } from "next-intl";
import { Message } from "@/types/chat";
import { Trash2 } from "lucide-react";
import { ReportButton } from "@/components/moderation/ReportButton";

interface MessageBubbleProps {
  message: Message;
  isMe: boolean;
  onDelete: (id: string) => void;
}

export function MessageBubble({ message, isMe, onDelete }: MessageBubbleProps) {
  const t = useTranslations("Chat");

  return (
    <div
      className={`flex flex-col max-w-[85%] md:max-w-[70%] group ${
        isMe ? "ml-auto items-end" : "mr-auto items-start"
      }`}
    >
      <div className="flex items-center gap-2">
        {isMe && !message.is_deleted && (
          <button
            onClick={() => onDelete(message.id)}
            className="opacity-40 hover:opacity-100 transition-opacity p-2 text-white hover:text-red-400"
            title={t("delete_message")}
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
        {!isMe && !message.is_deleted && (
          <div className="opacity-40 hover:opacity-100 transition-opacity">
            <ReportButton
              targetType="chat_message"
              targetId={message.id}
              className="p-2 text-white hover:text-red-400"
              iconOnly
            />
          </div>
        )}
        <div
          className={`px-5 py-3 rounded-2xl shadow-sm text-[15px] leading-relaxed ${
            message.is_deleted ? "bg-white/5 text-flash-text-muted italic border border-white/10" :
            isMe
              ? "bg-flash-primary text-flash-bg font-medium rounded-br-sm shadow-[0_4px_20px_-2px_rgba(242,92,5,0.4)]"
              : "bg-white/10 text-white rounded-bl-sm border border-white/5 backdrop-blur-sm"
          }`}
        >
          {message.is_deleted ? t("message_deleted") : message.content}
        </div>
      </div>
      <span className="text-[10px] font-medium text-flash-text-muted mt-1.5 px-2">
        {new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
      </span>
    </div>
  );
}
