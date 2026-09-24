import { api, BASE, normalizeId } from "./api";
import { extractErrorCode } from "./errorParsing";
import { TopoDocument, TopoItem, TopoLine, TopoRouteMetadata } from "@/types/topo";
import { CommentOut } from "@/types/comments";

export const topoApi = {
  createTopo: async (cragId: string): Promise<{ success: boolean; id?: string; error?: string }> => {
    try {
      const res = await api(`/v1/topos/topo`, {
        method: "POST",
        body: JSON.stringify({ crag_id: cragId }),
      });
      const data = await res.json();
      return { success: true, id: data.id ?? data._id };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("Error creating topo:", message);
      return { success: false, error: message };
    }
  },

  deleteTopo: async (id: string) => {
    await api(`/v1/topos/${id}`, {
      method: "DELETE"
    });
  },

  getTopo: async (id: string): Promise<TopoDocument | null> => {
    try {
      const res = await api(`/v1/topos/${id}`);
      return normalizeId(await res.json()) as TopoDocument;
    } catch (err) {
      console.error(`Error fetching topo ${id}:`, err);
      return null;
    }
  },

  getCragTopos: async (crag_id: string, page: number = 1, limit: number = 20): Promise<TopoDocument[]> => {
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      const res = await api(`/v1/topos/crag/${crag_id}?${params}`);
      const data = await res.json();
      return Array.isArray(data) ? data.map(normalizeId) as TopoDocument[] : [];
    } catch (err) {
      console.error(`Error fetching topos for crag ${crag_id}:`, err);
      return [];
    }
  },

  updateTopoName: async (id: string, name: string, signal?: AbortSignal) => {
    await api(`/v1/topos/${id}/name`, {
      method: "PUT",
      body: JSON.stringify({ name }),
      signal
    });
  },

  addTopoSection: async (id: string, order: number, data: TopoItem) => {
    const res = await api(`/v1/topos/${id}/section`, {
      method: "POST",
      body: JSON.stringify({ order, data })
    });
    return await res.json();
  },

  deleteTopoSection: async (id: string, order: number) => {
    await api(`/v1/topos/${id}/section`, {
      method: "DELETE",
      body: JSON.stringify({ order })
    });
  },

  reorderTopoSection: async (id: string, old_order: number, new_order: number) => {
    await api(`/v1/topos/${id}/section/reorder`, {
      method: "PUT",
      body: JSON.stringify({ old_order, new_order })
    });
  },

  updateTopoText: async (id: string, section_index: number, description: string, signal?: AbortSignal) => {
    const res = await api(`/v1/topos/${id}/section/${section_index}/text`, {
      method: "PUT",
      body: JSON.stringify({ description }),
      signal
    });
    return res;
  },

  updateSchemeLines: async (id: string, section_index: number, lines: TopoLine[], signal?: AbortSignal) => {
    const res = await api(`/v1/topos/${id}/section/${section_index}/lines`, {
      method: "PUT",
      body: JSON.stringify({ lines }),
      signal
    });
    return res;
  },

  updateSchemeLineMetadata: async (id: string, section_index: number, line_id: string, metadata: TopoRouteMetadata) => {
    const res = await api(`/v1/topos/${id}/section/${section_index}/line/${line_id}/metadata`, {
      method: "PUT",
      body: JSON.stringify(metadata)
    });
    return res;
  },

  uploadSchemeImage: async (id: string, section_index: number, file: File) => {
    const formData = new FormData();
    formData.append("file", file);

    const res = await fetch(`${BASE}/v1/topos/${id}/section/${section_index}/scheme-image`, {
      method: "PUT",
      body: formData,
      credentials: "include",
    });

    if (!res.ok) {
      throw new Error("Failed to upload image");
    }

    return await res.json();
  },

  uploadMediaImage: async (id: string, section_index: number, file: File) => {
    const formData = new FormData();
    formData.append("file", file);

    const res = await fetch(`${BASE}/v1/topos/${id}/section/${section_index}/media-image`, {
      method: "PUT",
      body: formData,
      credentials: "include",
    });

    if (!res.ok) {
      let errorMessage = res.statusText;
      try {
        const errorData = await res.json();
        errorMessage = extractErrorCode(errorData) ?? errorData.message ?? res.statusText;
      } catch {
        // keep res.statusText
      }
      throw new Error(errorMessage);
    }
    return res.json();
  },

  updateMediaVideo: async (id: string, section_index: number, video_url: string) => {
    await api(`/v1/topos/${id}/section/${section_index}/media-video`, {
      method: "PUT",
      body: JSON.stringify({ video_url })
    });
    return { video_url };
  },

  likeTopo: async (id: string) => {
    await api(`/v1/topos/${id}/like`, {
      method: "POST"
    });
  },

  unlikeTopo: async (id: string) => {
    await api(`/v1/topos/${id}/like`, {
      method: "DELETE"
    });
  },

  getMyTopos: async (page = 1, limit = 20): Promise<TopoDocument[]> => {
    try {
      const res = await api(`/v1/topos/my/topos?page=${page}&limit=${limit}`);
      const data = await res.json();
      return Array.isArray(data) ? data.map(normalizeId) as TopoDocument[] : [];
    } catch (err) {
      console.error("Error fetching my topos:", err);
      return [];
    }
  },

  getLikedTopos: async (page = 1, limit = 20): Promise<TopoDocument[]> => {
    try {
      const res = await api(`/v1/topos/my/liked?page=${page}&limit=${limit}`);
      const data = await res.json();
      return Array.isArray(data) ? data.map(normalizeId) as TopoDocument[] : [];
    } catch (err) {
      console.error("Error fetching liked topos:", err);
      return [];
    }
  },

  getUserTopos: async (userId: string, page = 1, limit = 20): Promise<TopoDocument[]> => {
    try {
      const res = await api(`/v1/topos/user/${userId}?page=${page}&limit=${limit}`);
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data) ? data.map(normalizeId) as TopoDocument[] : [];
    } catch (err) {
      console.error("Error fetching user topos:", err);
      return [];
    }
  },

  createComment: async (topo_id: string, content: string, parentCommentId?: string): Promise<CommentOut> => {
    const res = await api(`/v1/topos/${topo_id}/comments`, {
      method: "POST",
      body: JSON.stringify({ content, parent_comment_id: parentCommentId ?? null })
    });
    const data = await res.json();
    return normalizeId(data) as CommentOut;
  },

  getComments: async (topo_id: string): Promise<CommentOut[]> => {
    const res = await api(`/v1/topos/${topo_id}/comments`);
    const data = await res.json();
    return Array.isArray(data) ? data.map(item => normalizeId(item)) as CommentOut[] : [];
  },

  deleteComment: async (topo_id: string, comment_id: string) => {
    const res = await api(`/v1/topos/${topo_id}/comments/${comment_id}`, {
      method: "DELETE"
    });
    return res.ok;
  }
};
