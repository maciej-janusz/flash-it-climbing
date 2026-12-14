let _base =
  typeof window !== "undefined"
    ? (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000")
    : (process.env.INTERNAL_API_URL ?? "http://backend:8000");

if (typeof window === "undefined" && _base.includes("localhost")) {
  _base = "http://backend:8000";
}

export const BASE = _base;

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

type UnauthorizedListener = () => void;
const unauthorizedListeners: Set<UnauthorizedListener> = new Set();

export function onUnauthorized(listener: UnauthorizedListener) {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
}

export function notifyUnauthorized() {
  unauthorizedListeners.forEach((listener) => listener());
}

// Public pages (crag, route, beta, topo, user profiles) are served from Next's ISR cache, but
// writes go from the browser straight to the backend, so Next never hears about them. After a
// successful write the browser asks its own Next server to drop that cache; otherwise the author
// would reload and keep seeing the old page until `revalidate` runs out.
const READ_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function changesPublicPages(method: string | undefined, path: string) {
  // Chat is never shown on a cached page, and messages are sent far too often to purge on each.
  return !READ_METHODS.has((method ?? "GET").toUpperCase()) && !path.startsWith("/v1/chat");
}

export async function purgePublicPageCache(): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    await fetch("/api/revalidate", { method: "POST", credentials: "same-origin" });
  } catch {
    // The write itself succeeded; the only cost is a stale page until it revalidates.
  }
}

// For writes that call fetch directly instead of api() (the avatar upload), to get the same
// cache purge.
export async function writeFetch(url: string, init: RequestInit) {
  const res = await fetch(url, init);
  if (res.ok) await purgePublicPageCache();
  return res;
}

export async function api(path: string, options?: RequestInit) {
  // Multipart bodies (file uploads) need the browser to set Content-Type itself, so it
  // can add the boundary parameter.
  const isFormData = typeof FormData !== "undefined" && options?.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...((options?.headers as Record<string, string>) || {}),
  };

  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers,
    credentials: "include",
  });

  if (!res.ok) {
    if (res.status === 401 && typeof window !== "undefined" && !path.includes("/auth/users/me")) {
      notifyUnauthorized();
    }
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
        // fastapi-users returns { code, reason } for some errors (e.g. invalid password) --
        // prefer the stable code so callers can translate it, falling back to a human string.
        errorMessage = errorData.detail.code || errorData.detail.message || errorData.detail.msg || errorData.detail.reason || JSON.stringify(errorData.detail);
      } else {
        errorMessage = errorData.message || res.statusText;
      }
    } catch {
      errorMessage = res.statusText;
    }
    throw new ApiError(errorMessage, res.status);
  }
  if (changesPublicPages(options?.method, path)) {
    await purgePublicPageCache();
  }
  return res;
}

export function normalizeId<T extends Record<string, unknown>>(item: T): T & { id: string } {
  if (!item) return item as T & { id: string };
  return { ...item, id: (item.id ?? item._id ?? "").toString() };
}
