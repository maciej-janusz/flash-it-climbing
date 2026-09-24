"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { loadGoogleAnalytics } from "@/lib/analytics";

const CONSENT_KEY = "cookie_consent";

export function CookieConsent() {
  const t = useTranslations("CookieConsent");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const stored = window.localStorage.getItem(CONSENT_KEY);
    if (stored === "granted") {
      loadGoogleAnalytics();
    } else if (stored !== "denied") {
      setVisible(true);
    }
  }, []);

  const handleAccept = () => {
    window.localStorage.setItem(CONSENT_KEY, "granted");
    setVisible(false);
    loadGoogleAnalytics();
  };

  const handleReject = () => {
    window.localStorage.setItem(CONSENT_KEY, "denied");
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div className="fixed bottom-0 inset-x-0 p-4 sm:p-6" style={{ zIndex: "var(--z-banner)" }}>
      <div className="max-w-3xl mx-auto glass-card rounded-2xl border border-white/10 p-5 sm:p-6 flex flex-col sm:flex-row items-center gap-4 shadow-2xl">
        <p className="text-sm text-flash-text-muted flex-1">
          {t.rich("message", {
            link: (chunks) => (
              <Link href="/privacy-policy" className="text-flash-primary hover:underline">
                {chunks}
              </Link>
            ),
          })}
        </p>
        <div className="flex gap-2 shrink-0">
          <button
            type="button"
            onClick={handleReject}
            className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white text-sm font-bold transition-colors"
          >
            {t("reject")}
          </button>
          <button
            type="button"
            onClick={handleAccept}
            className="px-4 py-2 rounded-xl bg-flash-primary hover:bg-flash-primary/90 text-white text-sm font-bold transition-colors"
          >
            {t("accept")}
          </button>
        </div>
      </div>
    </div>
  );
}
