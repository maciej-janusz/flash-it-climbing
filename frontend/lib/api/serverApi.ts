import { cookies } from "next/headers";
import { ApiError } from "./api";

// Server-side reads only (SSR data for page.tsx components) — mutations go through
// the client-side *Api modules (lib/api/*.ts) directly from the browser instead, so
// this never has to relay a Set-Cookie response back to the browser.
export async function serverApi(path: string, options?: RequestInit) {
  const BASE = process.env.INTERNAL_API_URL ?? "http://backend:8000";

  const cookieStore = await cookies();
  const cookieHeader = cookieStore
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(cookieHeader ? { Cookie: cookieHeader } : {}),
    ...((options?.headers as Record<string, string>) || {}),
  };

  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let errorMessage = "Unknown error";
    try {
      const errorData = await res.json();

      if (typeof errorData.detail === "string") {
        errorMessage = errorData.detail;
      } else if (Array.isArray(errorData.detail)) {
        errorMessage = errorData.detail
          .map((err: Record<string, unknown>) => {
            if (typeof err === "string") return err;
            const msgStr = typeof err.msg === "string" ? err.msg : JSON.stringify(err);
            if (Array.isArray(err.loc) && err.loc.length > 0) {
              return `${err.loc.join(".")}: ${msgStr}`;
            }
            return msgStr;
          })
          .join(", ");
      } else if (errorData.detail && typeof errorData.detail === "object") {
        errorMessage = errorData.detail.message || errorData.detail.msg || JSON.stringify(errorData.detail);
      } else {
        errorMessage = errorData.message || res.statusText;
      }
    } catch {
      errorMessage = res.statusText;
    }
    throw new ApiError(errorMessage, res.status);
  }

  return res;
}
