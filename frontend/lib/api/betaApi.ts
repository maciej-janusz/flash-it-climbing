import { api, normalizeId } from "./api";
import { documentWrite } from "./documentVersion";
import { BetaItem, Hold, BetaDocument } from "@/types/betadocs";
import { CommentOut } from "@/types/comments";

export const betaApi = {
  createBeta: async (routeId: string): Promise<{ success: boolean; id?: string; error?: string }> => {
    try {
      const res = await api(`/v1/betadocs/beta`, {
        method: "POST",
        body: JSON.stringify({ route_id: routeId }),
      });
      const data = await res.json();
      const normalized = normalizeId(data);
      return { success: true, id: normalized.id };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("Error creating beta:", message);
      return { success: false, error: message };
    }
  },

  getBeta: async (id: string) => {
    try {
      const res = await api(`/v1/betadocs/beta/${id}`);
      const data = await res.json();
      return normalizeId(data);
    } catch (err) {
      console.error(`Error fetching beta ${id}:`, err);
      return null;
    }
  },

  // Every write below goes through documentWrite: it sends the version this client last
  // saw as If-Match and adopts the new one from the response (see documentVersion.ts).
  updateBetaName: async (id: string, name: string, signal?: AbortSignal) => {
    await documentWrite(id, `/v1/betadocs/name/${id}`, {
      method: "PUT",
      body: JSON.stringify({ name }),
      signal
    });
  },

  addBetaSection: async (id: string, insert_at: number, data: BetaItem) => {
    const res = await documentWrite(id, `/v1/betadocs/section/${id}`, {
      method: "POST",
      body: JSON.stringify({ insert_at, data })
    });
    return await res.json();
  },

  deleteBetaSection: async (id: string, item_id: string) => {
    await documentWrite(id, `/v1/betadocs/section/${id}`, {
      method: "DELETE",
      body: JSON.stringify({ item_id })
    });
  },

  reorderBetaSection: async (id: string, ordered_ids: string[]) => {
    await documentWrite(id, `/v1/betadocs/section/${id}/reorder`, {
      method: "PUT",
      body: JSON.stringify({ ordered_ids })
    });
  },

  updateBetaText: async (id: string, item_id: string, description: string, signal?: AbortSignal) => {
    return await documentWrite(id, `/v1/betadocs/${id}/section/${item_id}/text`, {
      method: "PUT",
      body: JSON.stringify({ description }),
      signal
    });
  },

  updateBetaHolds: async (id: string, item_id: string, holds: Hold[], signal?: AbortSignal) => {
    return await documentWrite(id, `/v1/betadocs/${id}/section/${item_id}/holds`, {
      method: "PUT",
      body: JSON.stringify({ holds }),
      signal
    });
  },

  uploadBetaImage: async (id: string, item_id: string, file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("alt_text", "");
    const res = await documentWrite(id, `/v1/betadocs/${id}/section/${item_id}/image`, {
      method: "PUT",
      body: formData,
    });
    return await res.json();
  },

  uploadBetaCanvas: async (id: string, item_id: string, blob: Blob | null, signal?: AbortSignal) => {
    const formData = new FormData();
    if (blob) {
      formData.append("file", blob, "canvas.png");
    }
    const res = await documentWrite(id, `/v1/betadocs/${id}/section/${item_id}/canvas`, {
      method: "PUT",
      body: formData,
      signal
    });
    return await res.json();
  },

  uploadBetaMediaImage: async (id: string, item_id: string, file: File, alt_text: string = "") => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("alt_text", alt_text);
    const res = await documentWrite(id, `/v1/betadocs/${id}/section/${item_id}/media/image`, {
      method: "PUT",
      body: formData,
    });
    return res.json();
  },

  updateBetaMediaVideo: async (id: string, item_id: string, video_url: string) => {
    const res = await documentWrite(id, `/v1/betadocs/${id}/section/${item_id}/media/video`, {
      method: "PUT",
      body: JSON.stringify({ video_url })
    });
    return res.json();
  },

  getRouteBetas: async (route_id: string, page: number = 1, limit: number = 20) => {
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      const res = await api(`/v1/betadocs/route/${route_id}?${params}`, {
        method: "GET"
      });
      const data = await res.json();
      return Array.isArray(data) ? data.map(item => normalizeId(item)) : [];
    } catch (err) {
      console.error(`Error fetching route betas for ${route_id}:`, err);
      return [];
    }
  },

  deleteBeta: async (beta_id: string) => {
    const res = await api(`/v1/betadocs/beta/${beta_id}`, {
      method: "DELETE"
    });
    return res.ok;
  },

  getMyBetas: async (page = 1, limit = 20) => {
    const res = await api(`/v1/betadocs/my/list?page=${page}&limit=${limit}`);
    const data = await res.json();
    return data.map((beta: Record<string, unknown>) => normalizeId(beta));
  },

  getLikedBetas: async (page = 1, limit = 20) => {
    const res = await api(`/v1/betadocs/my/liked?page=${page}&limit=${limit}`);
    const data = await res.json();
    return data.map((beta: Record<string, unknown>) => normalizeId(beta));
  },

  getUserBetas: async (userId: string, page = 1, limit = 20): Promise<BetaDocument[]> => {
    try {
      const res = await api(`/v1/betadocs/user/${userId}?page=${page}&limit=${limit}`);
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data) ? data.map(normalizeId) as BetaDocument[] : [];
    } catch (err) {
      console.error("Error fetching user betas:", err);
      return [];
    }
  },

  likeBeta: async (beta_id: string) => {
    const res = await api(`/v1/betadocs/beta/${beta_id}/like`, {
      method: "POST"
    });
    return res.ok;
  },

  unlikeBeta: async (beta_id: string) => {
    const res = await api(`/v1/betadocs/beta/${beta_id}/like`, {
      method: "DELETE"
    });
    return res.ok;
  },

  createComment: async (beta_id: string, content: string, parentCommentId?: string): Promise<CommentOut> => {
    const res = await api(`/v1/betadocs/beta/${beta_id}/comments`, {
      method: "POST",
      body: JSON.stringify({ content, parent_comment_id: parentCommentId ?? null })
    });
    const data = await res.json();
    return normalizeId(data) as CommentOut;
  },

  getComments: async (beta_id: string): Promise<CommentOut[]> => {
    const res = await api(`/v1/betadocs/beta/${beta_id}/comments`);
    const data = await res.json();
    return Array.isArray(data) ? data.map(item => normalizeId(item)) as CommentOut[] : [];
  },

  deleteComment: async (beta_id: string, comment_id: string) => {
    const res = await api(`/v1/betadocs/beta/${beta_id}/comments/${comment_id}`, {
      method: "DELETE"
    });
    return res.ok;
  }
};
