import { z } from "zod";

export const ItemTypeSchema = z.enum(['desc', 'media', 'scheme']);
export type ItemType = z.infer<typeof ItemTypeSchema>;

export const MediaTypeSchema = z.enum(['image', 'video']);
export type MediaType = z.infer<typeof MediaTypeSchema>;

export const HoldTypeSchema = z.enum(['left', 'right', 'foot']);
export type HoldType = z.infer<typeof HoldTypeSchema>;

export const PointSchema = z.object({
  x: z.number(),
  y: z.number(),
});
export type Point = z.infer<typeof PointSchema>;

export const HoldSchema = z.object({
  id: z.string(),
  type: HoldTypeSchema,
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  size: z.number().min(0).max(1),
  angle: z.number().min(0).max(360),
  label: z.string().optional(),
  timestamp: z.number().optional(),
});
export type Hold = z.infer<typeof HoldSchema>;

export const ImageMediaSchema = z.object({
  media_type: z.literal('image'),
  url: z.string(),
  thumbnail_url: z.string().nullable(),
  width: z.number(),
  height: z.number(),
  alt_text: z.string(),
});
export type ImageMedia = z.infer<typeof ImageMediaSchema>;

export const VideoMediaSchema = z.object({
  media_type: z.literal('video'),
  video_url: z.string(),
  thumbnail_url: z.string(),
  duration_seconds: z.number(),
});
export type VideoMedia = z.infer<typeof VideoMediaSchema>;

export const RouteMediaSchema = z.object({
  item_type: z.literal('media'),
  id: z.string(),
  order: z.number().optional(),
  content: z.discriminatedUnion("media_type", [ImageMediaSchema, VideoMediaSchema]),
});
export type RouteMedia = z.infer<typeof RouteMediaSchema>;

export const RouteDescSchema = z.object({
  item_type: z.literal('desc'),
  id: z.string(),
  order: z.number().optional(),
  description: z.string().min(0).max(20000),
});
export type RouteDesc = z.infer<typeof RouteDescSchema>;

export const RouteSchemeSchema = z.object({
  item_type: z.literal('scheme'),
  id: z.string(),
  order: z.number().optional(),
  image_url: z.string(),
  height: z.number(),
  width: z.number(),
  holds: z.array(HoldSchema),
  canvas_url: z.string().nullable(),
});
export type RouteScheme = z.infer<typeof RouteSchemeSchema>;

export const BetaItemSchema = z.discriminatedUnion("item_type", [
  RouteMediaSchema,
  RouteDescSchema,
  RouteSchemeSchema,
]);
export type BetaItem = z.infer<typeof BetaItemSchema>;

export interface BetaDocument {
  id: string;
  name: string;
  items: BetaItem[];
  route_id: string;
  author_id: string;
  author_name: string;
  author_picture?: string;
  thumbnail_url?: string;
  likes_count: number;
  is_liked_by_me: boolean;
  comments_count: number;
  /** Optimistic-concurrency version; the editor sends it back as If-Match. */
  version?: number;
  created_at?: string;
  updated_at?: string;
}

export type SectionType = 'text' | 'media' | 'scheme';
