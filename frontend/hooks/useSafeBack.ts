"use client";

import { useRouter } from "@/i18n/routing";

/**
 * router.back() is a no-op when the tab has no prior in-app history (direct link,
 * bookmark, shared URL, new tab) — the button just sits there doing nothing. Falls
 * back to a known-safe destination in that case instead.
 */
export function useSafeBack(fallbackHref: string) {
  const router = useRouter();

  return () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push(fallbackHref);
    }
  };
}
