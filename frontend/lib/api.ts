import type { Route, Crag, CreateRouteRequest, CreateCragRequest, Country, GeoPoint } from "@/types/api";

const BASE =
  typeof window !== "undefined"
    ? (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000")
    : (process.env.INTERNAL_API_URL ?? "http://backend:8000");

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function api(path: string, options?: RequestInit) {
  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((options?.headers as Record<string, string>) || {}),
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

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
            const locStr = Array.isArray(err.loc) ? err.loc.join(".") : "error";
            const msgStr = typeof err.msg === "string" ? err.msg : JSON.stringify(err);
            return `${locStr}: ${msgStr}`;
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

function normalizeId<T>(item: Record<string, unknown>): T & { id: string } {
  if (!item) return item as unknown as T & { id: string };
  return { ...item, id: (item.id ?? item._id ?? "").toString() } as T & { id: string };
}

/**
 * Fetches a single route by its ID.
 * @param id The route ID.
 * @returns The route object or null if not found.
 */
export async function getRoute(id: string): Promise<Route | null> {
  try {
    const res = await api(`/v1/routebase/route/${id}`);
    const data = await res.json();
    return normalizeId(data);
  } catch (err: unknown) { 
    console.error(`Error fetching route ${id}:`, err);
    return null; 
  }
}

/**
 * Fetches a single crag by its ID.
 * @param id The crag ID.
 * @returns The crag object or null if not found.
 */
export async function getCrag(id: string): Promise<Crag | null> {
  try {
    const res = await api(`/v1/routebase/crag/${id}`);
    const data = await res.json();
    return normalizeId(data);
  } catch (err: unknown) { 
    console.error(`Error fetching crag ${id}:`, err);
    return null; 
  }
}

/**
 * Fetches all routes associated with a specific crag.
 * @param cragId The crag ID.
 * @returns An array of routes.
 */
export async function getRoutesByCrag(cragId: string): Promise<Route[]> {
  try {
    const res = await api(`/v1/routebase/routes/${cragId}`);
    const data = await res.json();
    return Array.isArray(data) ? data.map(item => normalizeId<Route>(item)) : [];
  } catch (err: unknown) { 
    console.error(`Error fetching routes for crag ${cragId}:`, err);
    return []; 
  }
}

/**
 * Searches for routes based on a query string.
 * @param query The search query.
 * @param page The results page number (default: 1).
 * @returns An array of matching routes.
 */
export async function searchRoutes(query: string, page = 1): Promise<Route[]> {
  try {
    const params = new URLSearchParams({ query, page: String(page) });
    const res = await api(`/v1/routebase/search/route?${params}`);
    const data = await res.json();
    return Array.isArray(data) ? data.map(item => normalizeId<Route>(item)) : [];
  } catch (err: unknown) { 
    console.error(`Error searching routes for query "${query}":`, err);
    return []; 
  }
}

/**
 * Searches for crags based on a query string and optional country filter.
 * @param query The search query.
 * @param countryId Optional country filter ID.
 * @param page The results page number (default: 1).
 * @returns An array of matching crags.
 */
export async function searchCrags(query: string, countryId?: string, page = 1): Promise<Crag[]> {
  try {
    const params = new URLSearchParams({ query, page: String(page) });
    if (countryId) params.append("country_id", countryId);
    const res = await api(`/v1/routebase/search/crag?${params}`);
    const data = await res.json();
    return Array.isArray(data) ? data.map(item => normalizeId<Crag>(item)) : [];
  } catch (err: unknown) { 
    console.error(`Error searching crags for query "${query}":`, err);
    return []; 
  }
}

export async function getCountries(): Promise<Country[]> {
  try {
    const res = await api(`/v1/routebase/countries`);
    const data = await res.json();
    if (!Array.isArray(data)) return [];
    return data.map(item => ({
      id: (item.id ?? item._id ?? "").toString(),
      name: item.name || "Unknown"
    }));
  } catch (err) {
    console.error("Error in getCountries:", err);
    return [];
  }
}

/**
 * Fetches all crags, optionally filtered by country.
 */
export async function getCrags(countryId?: string): Promise<Crag[]> {
  try {
    const path = countryId ? `/v1/routebase/crags/${countryId}` : `/v1/routebase/crags`;
    const res = await api(path);
    const data = await res.json();
    return Array.isArray(data) ? data.map(item => normalizeId<Crag>(item)) : [];
  } catch (err) {
    console.error("Error fetching crags:", err);
    return [];
  }
}

export async function getPopularCrags(limit: number = 6): Promise<Crag[]> {
  try {
    const res = await api(`/v1/routebase/crags/popular?limit=${limit}`);
    const data = await res.json();
    return Array.isArray(data) ? data.map(item => normalizeId<Crag>(item)) : [];
  } catch (err) {
    console.error("Error fetching popular crags:", err);
    return [];
  }
}

/**
 * Creates a new route.
 * @param route The route creation request payload.
 * @returns An object indicating success, the new route ID, or an error message.
 */
export async function createRoute(route: CreateRouteRequest): Promise<{ success: boolean; id?: string; error?: string }> {
  try {
    const res = await api(`/v1/routebase/route`, {
      method: "POST",
      body: JSON.stringify(route),
    });
    const data = await res.json();
    return { success: true, id: data.id ?? data._id };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("Error creating route:", message);
    return { success: false, error: message };
  }
}

/**
 * Updates the location of an existing crag.
 */
export async function updateCragLocation(cragId: string, location: GeoPoint): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await api(`/v1/routebase/crag/${cragId}/location`, {
      method: "PATCH",
      body: JSON.stringify({ location }),
    });
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("Error updating crag location:", message);
    return { success: false, error: message };
  }
}

/**
 * Creates a new crag.
 * @param crag The crag creation request payload.
 * @returns An object indicating success, the new crag ID, or an error message.
 */
export async function createCrag(crag: CreateCragRequest): Promise<{ success: boolean; id?: string; error?: string }> {
  try {
    const res = await api(`/v1/routebase/crag`, {
      method: "POST",
      body: JSON.stringify(crag),
    });
    const data = await res.json();
    return { success: true, id: data.id ?? data._id };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("Error creating crag:", message);
    return { success: false, error: message };
  }
}

/**
 * Creates a new beta document.
 * @param routeId The route ID.
 * @param name The initial name for the beta.
 * @returns An object indicating success, the new beta ID, or an error message.
 */
export async function createBeta(routeId: string): Promise<{ success: boolean; id?: string; error?: string }> {
  try {
    const res = await api(`/v1/betadocs/beta`, {
      method: "POST",
      body: JSON.stringify({ route_id: routeId }),
    });
    const data = await res.json();
    return { success: true, id: data.id ?? data._id };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("Error creating beta:", message);
    return { success: false, error: message };
  }
}

export async function getBeta(id: string) {
  try {
    const res = await api(`/v1/betadocs/beta/${id}`);
    return await res.json();
  } catch (err) {
    console.error(`Error fetching beta ${id}:`, err);
    return null;
  }
}

export async function updateBetaName(id: string, name: string) {
  await api(`/v1/betadocs/name/${id}`, {
    method: "PUT",
    body: JSON.stringify({ name })
  });
}

export async function addBetaSection(id: string, order: number, data: any) {
  const res = await api(`/v1/betadocs/section/${id}`, {
    method: "POST",
    body: JSON.stringify({ order, data })
  });
  return await res.json();
}

export async function deleteBetaSection(id: string, order: number) {
  await api(`/v1/betadocs/section/${id}`, {
    method: "DELETE",
    body: JSON.stringify({ order })
  });
}

export async function reorderBetaSection(id: string, old_order: number, new_order: number) {
  await api(`/v1/betadocs/section/${id}/reorder`, {
    method: "PUT",
    body: JSON.stringify({ old_order, new_order })
  });
}

export async function updateBetaText(id: string, section_index: number, description: string) {
  const res = await api(`/v1/betadocs/${id}/section/${section_index}/text`, {
    method: "PUT",
    body: JSON.stringify({ description })
  });
  return res;
}

export async function updateBetaHolds(id: string, section_index: number, holds: any[]) {
  const res = await api(`/v1/betadocs/${id}/section/${section_index}/holds`, {
    method: "PUT",
    body: JSON.stringify({ holds })
  });
  return res;
}

export async function uploadBetaImage(id: string, section_index: number, file: File) {
  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
  const headers: Record<string, string> = {};
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const formData = new FormData();
  formData.append("file", file);
  formData.append("alt_text", "");

  const res = await fetch(`${BASE}/v1/betadocs/${id}/section/${section_index}/image`, {
    method: "PUT",
    headers,
    body: formData,
  });

  if (!res.ok) {
    throw new Error("Failed to upload image");
  }

  return await res.json();
}

export async function uploadBetaCanvas(id: string, section_index: number, blob: Blob | null) {
  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
  const headers: Record<string, string> = {};
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const formData = new FormData();
  if (blob) {
    formData.append("file", blob, "canvas.png");
  }

  const res = await fetch(`${BASE}/v1/betadocs/${id}/section/${section_index}/canvas`, {
    method: "PUT",
    headers,
    body: formData,
  });

  if (!res.ok) {
    throw new Error("Failed to upload canvas");
  }

  return await res.json();
}

export async function uploadBetaMediaImage(id: string, section_index: number, file: File, alt_text: string = "") {
  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
  const headers: Record<string, string> = {};
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const formData = new FormData();
  formData.append("file", file);
  formData.append("alt_text", alt_text);

  const res = await fetch(`${BASE}/v1/betadocs/${id}/section/${section_index}/media/image`, {
    method: "PUT",
    headers,
    body: formData
  });

  if (!res.ok) {
    let errorMessage = "Unknown error";
    try {
      const errorData = await res.json();
      errorMessage = typeof errorData.detail === "string" ? errorData.detail : (errorData.message || res.statusText);
    } catch {
      errorMessage = res.statusText;
    }
    throw new Error(errorMessage);
  }
  return res.json();
}

export async function updateBetaMediaVideo(id: string, section_index: number, video_url: string) {
  const res = await api(`/v1/betadocs/${id}/section/${section_index}/media/video`, {
    method: "PUT",
    body: JSON.stringify({ video_url })
  });
  return res.json();
}

export async function getRouteBetas(route_id: string) {
  const res = await api(`/v1/betadocs/route/${route_id}`, {
    method: "GET"
  });
  return res.json();
}

export async function deleteBeta(beta_id: string) {
  const res = await api(`/v1/betadocs/beta/${beta_id}`, {
    method: "DELETE"
  });
  return res.ok;
}

export async function getMyBetas(page = 1, limit = 20) {
  const res = await api(`/v1/betadocs/my/list?page=${page}&limit=${limit}`);
  const data = await res.json();
  return data.map((beta: Record<string, unknown>) => normalizeId(beta));
}

export async function getLikedBetas(page = 1, limit = 20) {
  const res = await api(`/v1/betadocs/my/liked?page=${page}&limit=${limit}`);
  const data = await res.json();
  return data.map((beta: Record<string, unknown>) => normalizeId(beta));
}

export async function likeBeta(beta_id: string) {
  const res = await api(`/v1/betadocs/beta/${beta_id}/like`, {
    method: "POST"
  });
  return res.ok;
}

export async function unlikeBeta(beta_id: string) {
  const res = await api(`/v1/betadocs/beta/${beta_id}/like`, {
    method: "DELETE"
  });
  return res.ok;
}

export async function updateProfile(data: { 
  first_name?: string; 
  last_name?: string;
  height?: number | null;
  birth_year?: number | null
  gender?: string | null;
  sport_level?: {
    os?: string | null;
    rp?: string | null;
    flash?: string | null;
  } | null;
  route_preferences?: string[];
  is_profile_completed?: boolean;
}) {
  const res = await api("/auth/users/me", {
    method: "PATCH",
    body: JSON.stringify(data),
  });
  return res.json();
}

export async function verifyEmail(token: string) {
  const res = await api("/auth/verify", {
    method: "POST",
    body: JSON.stringify({ token }),
  });
  return res.json();
}

export async function resendVerificationEmail(email: string) {
  const res = await api("/auth/request-verify-token", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
  return res.ok;
}

export async function uploadAvatar(file: File) {
  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
  const headers: Record<string, string> = {};
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const formData = new FormData();
  formData.append("file", file);

  const res = await fetch(`${BASE}/auth/users/me/avatar`, {
    method: "POST",
    headers,
    body: formData,
  });

  if (!res.ok) {
    throw new Error("Failed to upload avatar");
  }

  return await res.json();
}

export async function deleteAvatar() {
  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
  const headers: Record<string, string> = {};
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${BASE}/auth/users/me/avatar`, {
    method: "DELETE",
    headers,
  });

  if (!res.ok) {
    throw new Error("Failed to delete avatar");
  }

  return await res.json();
}

export async function deleteAccount() {
  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
  const res = await api("/auth/users/me", { method: "DELETE" });
  if (res.status !== 204) {
    throw new Error("Failed to delete account");
  }
}

export async function deleteCrag(crag_id: string) {
  const res = await api(`/v1/routebase/crag/${crag_id}`, { method: "DELETE" });
  if (res.status !== 204) {
    throw new Error("Failed to delete crag");
  }
}

export async function deleteRoute(route_id: string) {
  const res = await api(`/v1/routebase/route/${route_id}`, { method: "DELETE" });
  if (res.status !== 204) {
    throw new Error("Failed to delete route");
  }
}
