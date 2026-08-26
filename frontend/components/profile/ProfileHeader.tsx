import { PublicUser } from "@/types/api";
import { User as UserIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { SendMessageButton } from "./SendMessageButton";
import { ReportButton } from "@/components/moderation/ReportButton";

interface ProfileHeaderProps {
  user: PublicUser;
  locale: string;
}

// Fetches its own translations rather than taking the `t` function as a prop, the way
// every other server component here does.
export async function ProfileHeader({ user, locale }: ProfileHeaderProps) {
  const t = await getTranslations("PublicProfile");
  const memberSince = user.created_at
    ? new Intl.DateTimeFormat(locale, { year: "numeric", month: "long" }).format(new Date(user.created_at))
    : null;

  return (
    <div className="glass-card rounded-3xl p-8 md:p-12 mb-8 relative overflow-hidden">
      <div className="absolute top-0 right-0 w-64 h-64 bg-flash-primary/10 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/2" />
      
      <div className="relative z-10 flex flex-col md:flex-row items-center md:items-start gap-8">
        {user.picture ? (
          <div 
            className="w-32 h-32 md:w-40 md:h-40 shrink-0 rounded-full bg-cover bg-center border-4 border-flash-primary/30 shadow-[0_0_30px_rgba(242,92,5,0.2)]" 
            style={{ backgroundImage: `url(${user.picture})` }} 
          />
        ) : (
          <div className="w-32 h-32 md:w-40 md:h-40 shrink-0 rounded-full bg-flash-primary/20 flex items-center justify-center border-4 border-flash-primary/30 shadow-[0_0_30px_rgba(242,92,5,0.2)]">
            <UserIcon className="w-16 h-16 text-flash-primary" />
          </div>
        )}
        
        <div className="flex-1 text-center md:text-left space-y-4 w-full">
          <div>
            <h1 className="text-3xl md:text-4xl font-black text-white tracking-tight">
              {user.full_name}
            </h1>
            {memberSince && (
              <p className="text-sm text-flash-text-muted mt-1">
                {t("member_since", { date: memberSince })}
              </p>
            )}
          </div>
          
          <div className="flex flex-wrap gap-4 justify-center md:justify-start">
            <div className="flex flex-col">
              <span className="text-xs text-flash-text-muted uppercase font-bold tracking-wider">{t("gender")}</span>
              <span className="text-lg text-white font-medium">{user.gender ? t(`gender_${user.gender}`) : "-"}</span>
            </div>
            <div className="w-px bg-white/10" />
            <div className="flex flex-col">
              <span className="text-xs text-flash-text-muted uppercase font-bold tracking-wider">{t("height")}</span>
              <span className="text-lg text-white font-medium">{user.height ? `${user.height} cm` : "-"}</span>
            </div>
            <div className="w-px bg-white/10" />
            <div className="flex flex-col">
              <span className="text-xs text-flash-text-muted uppercase font-bold tracking-wider">{t("birth_year")}</span>
              <span className="text-lg text-white font-medium">{user.birth_year || "-"}</span>
            </div>
          </div>
          
          <div className="pt-4 flex gap-4 justify-center md:justify-start">
            <SendMessageButton recipientId={user.id} />
            <ReportButton targetType="user" targetId={user.id} />
          </div>
        </div>
      </div>
    </div>
  );
}
