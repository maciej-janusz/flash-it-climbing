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
  content: ImageMedia | VideoMedia;
}

export interface RouteDesc {
  item_type: 'desc';
  description: string;
}

export interface RouteScheme {
  item_type: 'scheme';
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
  author_name?: string;
  thumbnail_url?: string;
  likes_count: number;
  is_liked_by_me: boolean;
}

export type SectionType = 'text' | 'media' | 'scheme';
