// Minimal structural types shared by document (beta/topo) UI components. These are not
// a replacement for the zod-derived types in @/types/betadocs and @/types/topo — beta and
// topo items stay structurally compatible with these (same fields), so either domain's
// item can be passed to a component typed against these without any schema changes.

export type SectionType = 'text' | 'media' | 'scheme';

export interface DocumentImageMedia {
  media_type: 'image';
  url: string;
  thumbnail_url: string | null;
  width: number;
  height: number;
  alt_text: string;
}

export interface DocumentVideoMedia {
  media_type: 'video';
  video_url: string;
  thumbnail_url: string;
  duration_seconds: number;
}

export interface MediaItemLike {
  item_type: 'media';
  ref_id?: string;
  content: DocumentImageMedia | DocumentVideoMedia;
}

export interface DescItemLike {
  item_type: 'desc';
  ref_id?: string;
  description: string;
}
