"use client";

import { Link, usePathname } from "@/i18n/routing";
import { useTranslations } from "next-intl";
import { Flag, Mail, Upload } from "lucide-react";

const SECTIONS = [
  { href: "/admin/reports", key: "nav_reports", Icon: Flag },
  { href: "/admin/routes", key: "nav_routes", Icon: Upload },
  { href: "/admin/notifications", key: "nav_notifications", Icon: Mail },
] as const;

export function AdminNav() {
  const pathname = usePathname();
  const t = useTranslations("Admin");

  return (
    <nav className="flex flex-wrap items-center gap-2 mb-8">
      {SECTIONS.map(({ href, key, Icon }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-colors border ${
              active
                ? "bg-flash-primary/10 border-flash-primary/40 text-flash-primary"
                : "bg-white/5 border-white/10 text-flash-text-muted hover:text-white hover:bg-white/10"
            }`}
          >
            <Icon className="w-4 h-4" />
            {t(key)}
          </Link>
        );
      })}
    </nav>
  );
}
