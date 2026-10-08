import { Link } from "@/i18n/routing";
import type { Route } from "@/types/api";
import { useTranslations } from "next-intl";

interface RouteCardProps {
  route: Route;
}

/**
 * Component for displaying an individual climbing route card.
 */
export function RouteCard({ route }: RouteCardProps) {
  const t = useTranslations('Crag');
  return (
    <Link 
      href={`/route/${route.id}`}
      className="glass-card p-6 rounded-2xl hover:border-flash-primary/30 transition-all group hover:scale-[1.02] active:scale-[0.98]"
    >
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold text-white group-hover:text-flash-primary transition-colors leading-tight">
            {route.name}
          </h3>
          <p className="text-xs text-flash-text-muted font-black mt-1 uppercase tracking-widest">
            {route.type === "boulder" ? t('type_boulder') : t('type_lead')}
          </p>
        </div>
        <span className="font-mono text-2xl font-extrabold text-flash-primary drop-shadow-glow">
          {route.grade}
        </span>
      </div>
    </Link>
  );
}
