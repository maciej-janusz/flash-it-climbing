import { User, LoginRequest, RegisterRequest } from "@/types/api";
import { normalizeId } from "@/lib/api/api";
import { extractErrorCode } from "@/lib/api/authErrorCodes";

const BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

export const authService = {
  /**
   * Logs in a user with the provided credentials. The backend sets an HTTPOnly cookie.
   * @param credentials The login credentials (username and password).
   */
  async login(credentials: LoginRequest): Promise<void> {
    const formData = new URLSearchParams();
    formData.append("username", credentials.username);
    formData.append("password", credentials.password);

    const res = await fetch(`${BASE}/auth/jwt/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: formData,
      credentials: "include",
    });

    if (!res.ok) {
      const error = await res.json().catch(() => undefined);
      throw new Error(extractErrorCode(error) || "LOGIN_FAILED");
    }
  },

  /**
   * Registers a new user.
   * @param data The registration data.
   */
  async register(data: RegisterRequest): Promise<void> {
    const res = await fetch(`${BASE}/auth/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
      credentials: "include",
    });

    if (!res.ok) {
      const error = await res.json().catch(() => undefined);
      throw new Error(extractErrorCode(error) || "REGISTER_FAILED");
    }
  },

  /**
   * Fetches the current authenticated user's profile.
   * @returns The user object or null if not authenticated.
   */
  async getCurrentUser(): Promise<User | null> {
    if (typeof window === "undefined") return null;
    try {
      const res = await fetch(`${BASE}/auth/users/me`, {
        credentials: "include",
        headers: {
          "Cache-Control": "no-cache",
        },
        cache: "no-store",
      });

      if (!res.ok) {
        return null;
      }

      const data = await res.json();
      return normalizeId<User>(data);
    } catch {
      return null;
    }
  },

  /**
   * Logs out the current user by calling the backend to clear the cookie.
   */
  async logout() {
    try {
      await fetch(`${BASE}/auth/jwt/logout`, {
        method: "POST",
        credentials: "include",
      });
    } catch (e) {
      console.error("Logout failed", e);
    }
  },

  /**
   * Logs in a user with Google OAuth.
   * @param redirect_page The page to redirect to after login.
   */
  async googleLogin(redirect_page: string) {
    const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";
    
    const frontendCallbackUrl = `${window.location.origin}/auth/oauth-callback`;
    
    const res = await fetch(`${apiBaseUrl}/auth/google/authorize?redirect_uri=${encodeURIComponent(frontendCallbackUrl)}`, {
      method: "GET",
      credentials: "include"
    });

    if (res.ok) {
      const data = await res.json();
      localStorage.setItem("auth_return_to", redirect_page);
      window.location.href = data.authorization_url;
    }
  },

  /**
   * Finishes Google OAuth flow by sending code and state to backend
   */
  async handleGoogleCallback(code: string, state: string, redirectUri: string): Promise<void> {
    const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";
    const backendUrl = `${apiBaseUrl}/auth/google/callback`;

    const res = await fetch(`${backendUrl}?code=${code}&state=${state}&redirect_uri=${encodeURIComponent(redirectUri)}`, {
      method: 'GET',
      credentials: 'include'
    });

    if (!res.ok) {
      throw new Error("Authorization failed");
    }
  }
};

