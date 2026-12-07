import { z } from "zod";

export const TopoItemTypeSchema = z.enum(["desc", "media", "scheme"]);
export type TopoItemType = z.infer<typeof TopoItemTypeSchema>;

export const TopoMediaTypeSchema = z.enum(["image", "video"]);
export type TopoMediaType = z.infer<typeof TopoMediaTypeSchema>;

export const TopoRouteMetadataSchema = z.object({
  length: z.number().nullable(),
  safety: z.string().nullable(),
  formations: z.array(z.string()),
  styles: z.array(z.string()),
  bolts_count: z.number().nullable(),
});
export type TopoRouteMetadata = z.infer<typeof TopoRouteMetadataSchema>;

export const TopoPointSchema = z.object({
  x: z.number(),
  y: z.number(),
});
export type TopoPoint = z.infer<typeof TopoPointSchema>;

export const TopoLineSchema = z.object({
  id: z.string(),
  route_id: z.string().nullable(),
  number: z.number().nullable(),
  points: z.array(TopoPointSchema),
  metadata: TopoRouteMetadataSchema,
});
export type TopoLine = z.infer<typeof TopoLineSchema>;

export const TopoSchemeSchema = z.object({
  item_type: z.literal("scheme"),
  id: z.string(),
  order: z.number().optional(),
  image_url: z.string(),
  thumbnail_url: z.string().nullable(),
  height: z.number(),
  width: z.number(),
  lines: z.array(TopoLineSchema),
});
export type TopoScheme = z.infer<typeof TopoSchemeSchema>;

export const TopoImageMediaSchema = z.object({
  media_type: z.literal("image"),
  url: z.string(),
  thumbnail_url: z.string().nullable(),
  width: z.number(),
  height: z.number(),
  alt_text: z.string(),
});
export type TopoImageMedia = z.infer<typeof TopoImageMediaSchema>;

export const TopoVideoMediaSchema = z.object({
  media_type: z.literal("video"),
  video_url: z.string(),
  thumbnail_url: z.string(),
  duration_seconds: z.number(),
});
export type TopoVideoMedia = z.infer<typeof TopoVideoMediaSchema>;

export const TopoMediaSchema = z.object({
  item_type: z.literal("media"),
  id: z.string(),
  order: z.number().optional(),
  content: z.discriminatedUnion("media_type", [TopoImageMediaSchema, TopoVideoMediaSchema]),
});
export type TopoMedia = z.infer<typeof TopoMediaSchema>;

export const TopoDescSchema = z.object({
  item_type: z.literal("desc"),
  id: z.string(),
  order: z.number().optional(),
  description: z.string().min(0).max(20000),
});
export type TopoDesc = z.infer<typeof TopoDescSchema>;

export const TopoItemSchema = z.discriminatedUnion("item_type", [
  TopoSchemeSchema,
  TopoMediaSchema,
  TopoDescSchema,
]);
export type TopoItem = z.infer<typeof TopoItemSchema>;

export interface TopoDocument {
  id: string;
  name: string;
  items: TopoItem[];
  thumbnail_url: string | null;
  crag_id: string;
  author_id: string;
  author_name: string;
  author_picture?: string;
  likes_count: number;
  is_liked_by_me: boolean;
  comments_count: number;
  /** Optimistic-concurrency version; the editor sends it back as If-Match. */
  version?: number;
  created_at: string;
  updated_at: string;
}
