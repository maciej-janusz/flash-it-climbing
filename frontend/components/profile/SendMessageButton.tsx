"use client";

import { useTranslations } from "next-intl";
import { MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { chatApi } from "@/lib/chatApi";
import { usePathname, useRouter } from "@/i18n/routing";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/components/providers/AuthContext";
import { useState } from "react";

export function SendMessageButton({ recipientId }: { recipientId: string }) {
  const t = useTranslations("PublicProfile");
  const tChat = useTranslations("Chat");
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const { user } = useAuth();
  const [isLoading, setIsLoading] = useState(false);

  const handleStartChat = async () => {
    if (!user) {
      toast.error(tChat("login_required_to_chat") || "Musisz być zalogowany, aby wysłać wiadomość.");
      return;
    }
    
    if (user.id === recipientId) {
      toast.error("Nie możesz wysłać wiadomości do samego siebie.");
      return;
    }

    setIsLoading(true);
    try {
      const conv = await chatApi.createConversation(recipientId);
      router.push(`/chat/${conv.id}?returnTo=${encodeURIComponent(pathname)}`);
    } catch (err) {
      toast.error("Nie udało się rozpocząć konwersacji.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Button 
      onClick={handleStartChat}
      disabled={isLoading || user?.id === recipientId}
      className="bg-flash-primary hover:bg-flash-primary-hover text-white flex items-center gap-2 rounded-xl shadow-[0_0_20px_rgba(242,92,5,0.4)]"
    >
      <MessageSquare className="w-5 h-5" />
      {t("send_message")}
    </Button>
  );
}
