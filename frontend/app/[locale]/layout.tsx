import type { ReactNode } from "react";
import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { ToastContainer } from "@/components/ui/Toast";
import "../globals.css";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { FooterVisibility } from "@/components/layout/FooterVisibility";
import { AppMain } from "@/components/layout/AppMain";
import { CookieConsent } from "@/components/layout/CookieConsent";
import { AnalyticsPageView } from "@/components/layout/AnalyticsPageView";
import { JetBrains_Mono, Outfit } from "next/font/google";
import { AuthProvider } from "@/components/providers/AuthContext";
import { AuthModalWrapper } from "@/components/auth/AuthModalWrapper";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";

const outfit = Outfit({ 
  subsets: ["latin", "latin-ext"],
  variable: "--font-outfit",
  display: "swap",
});

// Data face from the brandbook: grades, topo labels (S1, T2) and other figures that
// should line up and read as data rather than prose. Applied via Tailwind's `font-mono`.
const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "600", "800"],
  variable: "--font-mono",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#050505",
};

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://flash-it-climbing.com";

// Prerender every page for each locale. Without this (and setRequestLocale below), next-intl
// resolves the locale from request headers, which turns every route into on-demand SSR.
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Global" });
  // Rendered from brand/social/og-image-{en,pl}.svg; the tagline is localized, so each locale gets its own.
  const ogImage = locale === "pl" ? "/og-image-pl.jpg" : "/og-image-en.jpg";

  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: t("meta_title_default"),
      template: t("meta_title_template"),
    },
    description: t("meta_description"),
    keywords: t("meta_keywords").split(",").map(k => k.trim()),
    openGraph: {
      type: "website",
      siteName: "Flash It",
      locale: locale === "pl" ? "pl_PL" : "en_US",
      alternateLocale: locale === "pl" ? ["en_US"] : ["pl_PL"],
      title: t("meta_title_default"),
      description: t("meta_description"),
      url: SITE_URL,
      images: [{ url: ogImage, width: 1200, height: 630, alt: t("meta_title_default") }],
    },
    twitter: {
      card: "summary_large_image",
      title: t("meta_title_default"),
      description: t("meta_description"),
      images: [ogImage],
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}


export default async function RootLayout({ children, params }: { children: ReactNode, params: Promise<{locale: string}> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);
  const messages = await getMessages();

  return (
    <html lang={locale} className={`${outfit.variable} ${jetbrainsMono.variable}`} suppressHydrationWarning>
      <body className="min-h-dvh flex flex-col bg-flash-bg text-flash-text font-sans selection:bg-flash-primary/30 selection:text-white">
        <NextIntlClientProvider messages={messages}>
          <AuthProvider>
            <Header />
            <AppMain>{children}</AppMain>
            <FooterVisibility>
              <Footer />
            </FooterVisibility>
            <ToastContainer />
            <AuthModalWrapper />
            <CookieConsent />
            <Suspense fallback={null}>
              <AnalyticsPageView />
            </Suspense>
          </AuthProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
