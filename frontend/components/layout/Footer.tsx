import Image from "next/image";
import { Link } from "@/i18n/routing";
import { getTranslations } from "next-intl/server";
import { Instagram, Facebook } from "lucide-react";

export async function Footer() {
  const t = await getTranslations("Footer");
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-white/5 bg-flash-bg-secondary/40 backdrop-blur-md mt-16">
      <div className="mx-auto max-w-6xl px-6 py-12 grid grid-cols-1 sm:grid-cols-3 gap-10">
        <div className="flex flex-col gap-3">
          <Image
            src="/logo.svg"
            alt="Flash It"
            width={120}
            height={48}
            unoptimized
            className="h-10 w-auto object-contain"
          />
          <p className="text-sm text-flash-text-muted max-w-xs">{t("tagline")}</p>
        </div>

        <div className="flex flex-col gap-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-flash-text-disabled">
            {t("legal_heading")}
          </h3>
          <Link
            href="/privacy-policy"
            className="text-sm text-flash-text-muted hover:text-white transition-colors w-fit"
          >
            {t("privacy_policy")}
          </Link>
          <Link
            href="/terms-of-service"
            className="text-sm text-flash-text-muted hover:text-white transition-colors w-fit"
          >
            {t("terms_of_service")}
          </Link>
        </div>

        <div className="flex flex-col gap-3 sm:items-end">
          <h3 className="text-xs font-bold uppercase tracking-wider text-flash-text-disabled">
            {t("social_heading")}
          </h3>
          <div className="flex items-center gap-4">
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram"
              className="text-flash-text-muted hover:text-flash-primary transition-colors"
            >
              <Instagram className="w-5 h-5" />
            </a>
            <a
              href="https://facebook.com"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Facebook"
              className="text-flash-text-muted hover:text-flash-primary transition-colors"
            >
              <Facebook className="w-5 h-5" />
            </a>
          </div>
        </div>
      </div>

      <div className="border-t border-white/5">
        <p className="mx-auto max-w-6xl px-6 py-6 text-center text-xs text-flash-text-disabled">
          {t("copyright", { year })}
        </p>
      </div>
    </footer>
  );
}
