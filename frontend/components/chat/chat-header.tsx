import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { User as UserIcon, ArrowLeft } from "lucide-react";

interface ChatHeaderProps {
  recipientId: string;
  recipientDetails?: { first_name: string; last_name: string; picture?: string | null };
  recipientStatus: 'online' | 'offline';
  onBack: () => void;
}

export function ChatHeader({ recipientId, recipientDetails, recipientStatus, onBack }: ChatHeaderProps) {
  const t = useTranslations("Chat");

  return (
    <div className="p-3 md:p-6 border-b border-white/10 flex items-center justify-between bg-white/5 backdrop-blur-xl z-10">
      <Link href={`/users/${recipientId}`} className="flex items-center gap-2 md:gap-4 hover:opacity-80 transition-opacity">
        <button 
          onClick={(e) => { e.preventDefault(); onBack(); }} 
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
      </Link>
    </div>
  );
}
