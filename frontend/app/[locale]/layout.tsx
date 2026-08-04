import type { ReactNode } from "react";
import { ToastContainer } from "@/components/ui/Toast";
import "../globals.css";
import { Header } from "@/components/layout/Header";
import { Outfit } from "next/font/google";

const outfit = Outfit({ 
  subsets: ["latin", "latin-ext"],
  variable: "--font-outfit",
  display: "swap",
});

export const metadata = {
  title: "Flash It",
  description: "Flash It — nowoczesna aplikacja wspinaczkowa",
};

import { AuthProvider } from "@/components/providers/AuthContext";
import { AuthModalWrapper } from "@/components/auth/AuthModalWrapper";
import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";

export default async function RootLayout({ children, params }: { children: ReactNode, params: Promise<{locale: string}> }) {
  const { locale } = await params;
  const messages = await getMessages();

  return (
    <html lang={locale} className={outfit.variable} suppressHydrationWarning>
      <body className="min-h-screen bg-flash-bg text-flash-text font-sans selection:bg-flash-primary/30 selection:text-white">
        <NextIntlClientProvider messages={messages}>
          <AuthProvider>
            <Header />
            <main className="mx-auto max-w-7xl w-full px-4 md:px-8 py-8 md:py-12 animate-fade-in">{children}</main>
            <ToastContainer />
            <AuthModalWrapper />
          </AuthProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
