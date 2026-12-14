import { api, BASE, writeFetch } from "./api";

export const authApi = {
  updateProfile: async (data: {
    full_name?: string;
    height?: number | null;
    birth_year?: number | null
    gender?: string | null;
    sport_level?: {
      os?: string | null;
      rp?: string | null;
      flash?: string | null;
    } | null;
    boulder_level?: {
      os?: string | null;
      rp?: string | null;
      flash?: string | null;
    } | null;
    route_preferences?: string[];
    is_profile_completed?: boolean;
  }) => {
    const res = await api("/auth/users/me", {
      method: "PATCH",
      body: JSON.stringify(data),
    });
    return res.json();
  },

  verifyEmail: async (token: string) => {
    const res = await api("/auth/verify", {
      method: "POST",
      body: JSON.stringify({ token }),
    });
    return res.json();
  },

  resendVerificationEmail: async (): Promise<{ is_verified: boolean; is_active: boolean }> => {
    const res = await api("/auth/resend-verification", { method: "POST" });
    return res.json();
  },

  // Pre-login counterpart: used right after registration, before the user has ever
  // logged in, so there is no session for /auth/resend-verification to key off of.
  // fastapi-users' endpoint always returns 202 regardless of account state (it never
  // reveals whether the email exists or is already verified), so callers only get ok/not-ok.
  resendVerificationEmailByAddress: async (email: string): Promise<boolean> => {
    const res = await api("/auth/request-verify-token", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
    return res.ok;
  },

  forgotPassword: async (email: string) => {
    const res = await api("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
    return res.ok;
  },

  resetPassword: async (token: string, password: string) => {
    const res = await api("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ token, password }),
    });
    return res.ok;
  },

  uploadAvatar: async (file: File) => {
    const headers: Record<string, string> = {};
    const formData = new FormData();
    formData.append("file", file);

    const res = await writeFetch(`${BASE}/auth/users/me/avatar`, {
      method: "POST",
      headers,
      body: formData,
      credentials: "include",
    });

    if (!res.ok) {
      throw new Error("Failed to upload avatar");
    }

    return await res.json();
  },

  deleteAvatar: async () => {
    const headers: Record<string, string> = {};
    const res = await writeFetch(`${BASE}/auth/users/me/avatar`, {
      method: "DELETE",
      headers,
      credentials: "include",
    });

    if (!res.ok) {
      throw new Error("Failed to delete avatar");
    }

    return await res.json();
  },

  deleteAccount: async () => {
    const res = await api("/auth/users/me", { method: "DELETE" });
    if (res.status !== 204) {
      throw new Error("Failed to delete account");
    }
  },

  setUserActive: async (user_id: string, is_active: boolean) => {
    const res = await api(`/auth/users/${user_id}`, {
      method: "PATCH",
      body: JSON.stringify({ is_active }),
    });
    return res.json();
  },

  getPublicUser: async (user_id: string) => {
    try {
      const res = await api(`/auth/users/public/${user_id}`);
      return await res.json();
    } catch (err) {
      console.error(`Error fetching public user ${user_id}:`, err);
      return null;
    }
  }
};
