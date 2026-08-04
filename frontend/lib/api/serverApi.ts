import { cookies } from "next/headers";
import { ApiError } from "./api";

export type ActionState<T = null> = {
  success: boolean;
  data?: T;
  errors?: { field?: string; message: string }[];
  error?: string;
};

export async function serverApi(path: string, options?: RequestInit) {
  let BASE = process.env.INTERNAL_API_URL ?? "http://backend:8000";
  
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

  // Proxy Set-Cookie headers to the browser
  const setCookies = res.headers.getSetCookie();
  if (setCookies && setCookies.length > 0) {
    for (const cookieStr of setCookies) {
      // Basic cookie parsing (for name, value and max-age/expires)
      const parts = cookieStr.split(";").map(part => part.trim());
      const [nameValue, ...options] = parts;
      const [name, ...valueParts] = nameValue.split("=");
      const value = valueParts.join("=");
      
      const cookieOptions: any = {};
      for (const option of options) {
        const [optName, optValue] = option.split("=");
        const lowerOptName = optName.toLowerCase();
        if (lowerOptName === "max-age") cookieOptions.maxAge = parseInt(optValue);
        if (lowerOptName === "path") cookieOptions.path = optValue;
        if (lowerOptName === "domain") cookieOptions.domain = optValue;
        if (lowerOptName === "secure") cookieOptions.secure = true;
        if (lowerOptName === "httponly") cookieOptions.httpOnly = true;
        if (lowerOptName === "samesite") cookieOptions.sameSite = optValue.toLowerCase() as any;
      }
      
      // In Next.js server actions, cookies().set() works
      cookieStore.set({ name, value, ...cookieOptions });
    }
  }

  return res;
}
