import { api, normalizeId } from "./api";
import type { Route, Crag, CreateRouteRequest, CreateCragRequest, Country, GeoPoint } from "@/types/api";
import type { BatchResult } from "@/types/routebase";

export const routebaseApi = {
  getRoute: async (id: string): Promise<Route | null> => {
    try {
      const res = await api(`/v1/routebase/route/${id}`);
      const data = await res.json();
      return normalizeId(data);
    } catch (err: unknown) { 
      console.error(`Error fetching route ${id}:`, err);
      return null; 
    }
  },

  getCrag: async (id: string): Promise<Crag | null> => {
    try {
      const res = await api(`/v1/routebase/crag/${id}`);
      const data = await res.json();
      return normalizeId(data);
    } catch (err: unknown) { 
      console.error(`Error fetching crag ${id}:`, err);
      return null; 
    }
  },

  getRoutesByCrag: async (cragId: string): Promise<Route[]> => {
    try {
      const res = await api(`/v1/routebase/routes/${cragId}`);
      const data = await res.json();
      return Array.isArray(data) ? data.map(item => normalizeId<Route>(item)) : [];
    } catch (err: unknown) { 
      console.error(`Error fetching routes for crag ${cragId}:`, err);
      return []; 
    }
  },

  searchRoutes: async (query: string, page = 1): Promise<Route[]> => {
    try {
      const params = new URLSearchParams({ query, page: String(page) });
      const res = await api(`/v1/routebase/search/route?${params}`);
      const data = await res.json();
      return Array.isArray(data) ? data.map(item => normalizeId<Route>(item)) : [];
    } catch (err: unknown) { 
      console.error(`Error searching routes for query "${query}":`, err);
      return []; 
    }
  },

  searchCrags: async (query: string, countryId?: string, page = 1): Promise<Crag[]> => {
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
  },

  resolveMapsShortLink: async (url: string): Promise<GeoPoint | null> => {
    try {
      const res = await api(`/v1/routebase/resolve-location?url=${encodeURIComponent(url)}`);
      const data = await res.json();
      return data.location ?? null;
    } catch (err: unknown) {
      console.error(`Error resolving maps link "${url}":`, err);
      return null;
    }
  },

  getCountries: async (): Promise<Country[]> => {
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
  },

  getCrags: async (countryId?: string): Promise<Crag[]> => {
    try {
      const path = countryId ? `/v1/routebase/crags/${countryId}` : `/v1/routebase/crags`;
      const res = await api(path);
      const data = await res.json();
      return Array.isArray(data) ? data.map(item => normalizeId<Crag>(item)) : [];
    } catch (err) {
      console.error("Error fetching crags:", err);
      return [];
    }
  },

  getCragsInBounds: async (bounds: { swLat: number; swLng: number; neLat: number; neLng: number }, limit: number = 300): Promise<Crag[]> => {
    try {
      const params = new URLSearchParams({
        sw_lat: String(bounds.swLat),
        sw_lng: String(bounds.swLng),
        ne_lat: String(bounds.neLat),
        ne_lng: String(bounds.neLng),
        limit: String(limit),
      });
      const res = await api(`/v1/routebase/crags/in-bounds?${params}`);
      const data = await res.json();
      return Array.isArray(data) ? data.map(item => normalizeId<Crag>(item)) : [];
    } catch (err) {
      console.error("Error fetching crags in bounds:", err);
      return [];
    }
  },

  getPopularCrags: async (limit: number = 6): Promise<Crag[]> => {
    try {
      const res = await api(`/v1/routebase/crags/popular?limit=${limit}`);
      const data = await res.json();
      return Array.isArray(data) ? data.map(item => normalizeId<Crag>(item)) : [];
    } catch (err) {
      console.error("Error fetching popular crags:", err);
      return [];
    }
  },

  getRecommendations: async (limit: number = 20, lat?: number, lng?: number) => {
    const params = new URLSearchParams({ limit: limit.toString() });
    if (lat !== undefined && lng !== undefined) {
      params.append("lat", lat.toString());
      params.append("lng", lng.toString());
    }
    const res = await api(`/v1/recommendations?${params.toString()}`);
    const data = await res.json();
    return Array.isArray(data) ? data.map(item => normalizeId<Route>(item)) : [];
  },

  createRoute: async (route: CreateRouteRequest): Promise<{ success: boolean; id?: string; error?: string }> => {
    try {
      const res = await api(`/v1/routebase/route`, {
        method: "POST",
        body: JSON.stringify(route),
      });
      const data = await res.json();
      return { success: true, id: data.id ?? data._id };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { success: false, error: message };
    }
  },

  updateCragLocation: async (cragId: string, location: GeoPoint): Promise<{ success: boolean; error?: string }> => {
    try {
      await api(`/v1/routebase/crag/${cragId}/location`, {
        method: "PATCH",
        body: JSON.stringify({ location }),
      });
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { success: false, error: message };
    }
  },

  createCrag: async (crag: CreateCragRequest): Promise<{ success: boolean; id?: string; error?: string }> => {
    try {
      const res = await api(`/v1/routebase/crag`, {
        method: "POST",
        body: JSON.stringify(crag),
      });
      const data = await res.json();
      return { success: true, id: data.id ?? data._id };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { success: false, error: message };
    }
  },

  updateRoute: async (routeId: string, payload: { name?: string; grade?: string; type?: string }): Promise<Route> => {
    const res = await api(`/v1/routebase/route/${routeId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
    return normalizeId(await res.json());
  },

  updateCrag: async (cragId: string, payload: { name?: string; area?: string; description?: string }): Promise<Crag> => {
    const res = await api(`/v1/routebase/crag/${cragId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
    return normalizeId(await res.json());
  },

  deleteCrag: async (crag_id: string) => {
    const res = await api(`/v1/routebase/crag/${crag_id}`, { method: "DELETE" });
    if (res.status !== 204) {
      throw new Error("Failed to delete crag");
    }
  },

  /**
   * Batch-create crags or routes from the raw payload the API expects. Superuser only.
   *
   * Entries are independent server-side: names that already exist come back under
   * `skipped` with their position in the submitted list, the rest are created.
   */
  batchCreate: async (entity: "crags" | "routes", payload: unknown[]): Promise<BatchResult> => {
    const res = await api(`/v1/routebase/${entity}`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    return {
      created: Array.isArray(data.created)
        ? data.created.map((c: Record<string, unknown>) => normalizeId(c) as unknown as { id: string; name: string })
        : [],
      skipped: Array.isArray(data.skipped) ? data.skipped : [],
    };
  },

  deleteRoute: async (route_id: string) => {
    const res = await api(`/v1/routebase/route/${route_id}`, { method: "DELETE" });
    if (res.status !== 204) {
      throw new Error("Failed to delete route");
    }
  }
};
