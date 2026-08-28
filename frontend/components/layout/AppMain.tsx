"use client";

import type { ReactNode } from "react";
import { usePathname } from "@/i18n/routing";
import { cn } from "@/lib/utils/utils";

// Routes with a fixed, non-scrolling layout assume `<main>` sits flush against the
// header — if the entrance transform below ever gets interrupted mid-flight (Fast
// Refresh, a backgrounded tab), its transient offset creates a spurious page scrollbar.
const NO_FADE_ON = [/^\/chat(\/.*)?$/];

export function AppMain({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const skipFade = NO_FADE_ON.some((pattern) => pattern.test(pathname));

  return (
    <main className={cn("mx-auto max-w-7xl w-full px-4 md:px-8 py-8 md:py-12 flex-1", !skipFade && "animate-fade-in")}>
      {children}
    </main>
  );
}
