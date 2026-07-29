export type TopoItemType = "desc" | "media" | "scheme";
export type TopoMediaType = "image" | "video";

export type TopoFormationType = "overhang" | "roof" | "vertical" | "slab" | "dihedral" | "crack" | "chimney";
export type TopoStyleType = "crimpy" | "slopery" | "pinchy" | "pockety" | "juggy" | "powerful" | "technical" | "dynamic" | "static" | "endurance" | "balance" | "shouldery";

export interface TopoRouteMetadata {
  length: number | null;
  safety: string | null;
  formations: TopoFormationType[];
  styles: TopoStyleType[];
  bolts_count: number | null;
}

export interface TopoPoint {
  x: number;
  y: number;
}

export interface TopoLine {
  id: string;
  route_id: string | null;
  number: number | null;
  points: TopoPoint[];
  metadata: TopoRouteMetadata;
}

export interface TopoScheme {
  item_type: "scheme";
  ref_id: string;
  image_url: string;
  thumbnail_url: string | null;
  height: number;
  width: number;
  lines: TopoLine[];
}

export interface TopoImageMedia {
  media_type: "image";
  url: string;
  thumbnail_url: string | null;
  width: number;
  height: number;
  alt_text: string;
}

export interface TopoVideoMedia {
  media_type: "video";
  video_url: string;
  thumbnail_url: string;
  duration_seconds: number;
}

export interface TopoMedia {
  item_type: "media";
  ref_id: string;
  content: TopoImageMedia | TopoVideoMedia;
}

export interface TopoDesc {
  item_type: "desc";
  ref_id: string;
  description: string;
}

export type TopoItem = TopoScheme | TopoMedia | TopoDesc;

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
  created_at: string;
  updated_at: string;
}
