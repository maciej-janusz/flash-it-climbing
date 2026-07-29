export type ItemType = 'desc' | 'media' | 'scheme';
export type MediaType = 'image' | 'video';
export type HoldType = 'left' | 'right' | 'foot';

export interface Point {
  x: number;
  y: number;
}

export interface Hold {
  id: string; // Frontend only, used for React keys and dragging
  type: HoldType;
  x: number; // 0-1 (percentage of width)
  y: number; // 0-1 (percentage of height)
  size: number; // 0-1
  angle: number; // 0-360
  label?: string;
}

export interface ImageMedia {
  media_type: 'image';
  url: string;
  width: number;
  height: number;
  alt_text: string;
}

export interface VideoMedia {
  media_type: 'video';
  video_url: string;
  thumbnail_url: string;
  duration_seconds: number;
}

export interface RouteMedia {
  item_type: 'media';
  ref_id?: string;
  content: ImageMedia | VideoMedia;
}

export interface RouteDesc {
  item_type: 'desc';
  ref_id?: string;
  description: string;
}

export interface RouteScheme {
  item_type: 'scheme';
  ref_id?: string;
  image_url: string;
  height: number;
  width: number;
  holds: Hold[];
  canvas_url: string | null;
}

export type BetaItem = RouteMedia | RouteDesc | RouteScheme;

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
  created_at?: string;
  updated_at?: string;
}

export type SectionType = 'text' | 'media' | 'scheme';
