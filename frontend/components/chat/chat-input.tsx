import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Send } from "lucide-react";

interface ChatInputProps {
  value: string;
  isConnected: boolean;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
  onSend: () => void;
}

export function ChatInput({ value, isConnected, onChange, onKeyDown, onSend }: ChatInputProps) {
  const t = useTranslations("Chat");

  return (
    <div className="p-4 md:p-6 border-t border-white/10 bg-white/5 backdrop-blur-xl flex items-center gap-3">
      <Input
        value={value}
        onChange={onChange}
        onKeyDown={onKeyDown}
        placeholder={t("type_message")}
        className="flex-1 bg-black/50 border-white/10 text-white placeholder:text-white/30 focus-visible:ring-flash-primary h-12 rounded-xl"
        disabled={!isConnected}
      />
      <Button 
        onClick={onSend} 
        disabled={!isConnected || !value.trim()} 
        className="h-12 w-12 p-0 rounded-xl bg-flash-primary hover:bg-flash-primary-hover text-white flex-shrink-0 shadow-[0_4px_20px_-2px_rgba(242,92,5,0.5)] border border-white/10"
      >
        <Send className="w-6 h-6" />
      </Button>
    </div>
  );
}
