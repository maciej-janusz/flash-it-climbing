import type { ReactNode } from "react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ToastContainer } from "@/components/ui/Toast";
import "../globals.css";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { FooterVisibility } from "@/components/layout/FooterVisibility";
import { CookieConsent } from "@/components/layout/CookieConsent";
import { AnalyticsPageView } from "@/components/layout/AnalyticsPageView";
import { Outfit } from "next/font/google";
import { AuthProvider } from "@/components/providers/AuthContext";
import { AuthModalWrapper } from "@/components/auth/AuthModalWrapper";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";

const outfit = Outfit({ 
  subsets: ["latin", "latin-ext"],
  variable: "--font-outfit",
  display: "swap",
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://flashit.app";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Global" });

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
      siteName: "FlashIt",
      locale: locale === "pl" ? "pl_PL" : "en_US",
      alternateLocale: locale === "pl" ? ["en_US"] : ["pl_PL"],
      title: t("meta_title_default"),
      description: t("meta_description"),
      url: SITE_URL,
      images: [{ url: "/og-image.jpg", width: 1024, height: 1024 }],
    },
    twitter: {
      card: "summary_large_image",
      title: t("meta_title_default"),
      description: t("meta_description"),
      images: ["/og-image.jpg"],
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}


export default async function RootLayout({ children, params }: { children: ReactNode, params: Promise<{locale: string}> }) {
  const { locale } = await params;
  const messages = await getMessages();

  return (
    <html lang={locale} className={outfit.variable} suppressHydrationWarning>
      <body className="min-h-screen flex flex-col bg-flash-bg text-flash-text font-sans selection:bg-flash-primary/30 selection:text-white">
        <NextIntlClientProvider messages={messages}>
          <AuthProvider>
            <Header />
            <main className="mx-auto max-w-7xl w-full px-4 md:px-8 py-8 md:py-12 animate-fade-in flex-1">{children}</main>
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
