import { api } from "./api";
import { TagOutSchema, type TagOut } from "@/types/routebase";

export const metadataApi = {
  /**
   * Fetch the tag vocabulary, localised via Accept-Language.
   */
  getTags: async (locale: string): Promise<TagOut[]> => {
    try {
      const res = await api("/v1/metadata/tags", {
        headers: { "Accept-Language": locale },
      });
      const data = await res.json();
      if (!Array.isArray(data)) return [];
      return data.flatMap((item) => {
        const parsed = TagOutSchema.safeParse(item);
        return parsed.success ? [parsed.data] : [];
      });
    } catch (err: unknown) {
      console.error("Error fetching tags:", err);
      return [];
    }
  },
};
