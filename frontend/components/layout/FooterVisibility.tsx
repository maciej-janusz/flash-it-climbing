"use client";

import type { ReactNode } from "react";
import { usePathname } from "@/i18n/routing";

const HIDDEN_ON = [
  /^\/beta\/[^/]+\/edit$/,
  /^\/topo\/[^/]+\/edit$/,
  /^\/auth\/oauth-callback$/,
  /^\/verify-email$/,
  /^\/verify-required$/,
  /^\/reset-password$/,
  /^\/chat(\/.*)?$/,
];

export function FooterVisibility({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const hidden = HIDDEN_ON.some((pattern) => pattern.test(pathname));

  if (hidden) return null;
  return <>{children}</>;
}
