import { Link } from "@/i18n/routing";
import type { Route } from "@/types/api";
import { useTranslations } from "next-intl";

export function RouteInfoGrid({ route }: { route: Route }) {
  const t = useTranslations('Route');
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 h-full">
      <div className="glass-card p-8 rounded-[2rem] flex flex-col justify-center">
        <h3 className="text-flash-text-muted uppercase tracking-widest text-xs font-black mb-2">{t('ascent_type')}</h3>
        <p className="text-2xl font-bold text-white">
          {route.type === "lead" ? t('type_lead_desc') : t('type_boulder_desc')}
        </p>
      </div>
      <div className="glass-card p-8 rounded-[2rem] flex flex-col justify-center">
        <h3 className="text-flash-text-muted uppercase tracking-widest text-xs font-black mb-2">{t('location')}</h3>
        <p className="text-2xl font-bold text-white">{route.crag_name}</p>
        <Link href={`/crag/${route.crag_id}`} className="text-flash-primary font-bold text-sm mt-2 hover:underline">
          {t('see_all_routes')}
        </Link>
      </div>
    </div>
  );
}
