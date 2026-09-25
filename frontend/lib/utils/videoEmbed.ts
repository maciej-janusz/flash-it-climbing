export type VideoProvider = 'youtube' | 'vimeo' | 'instagram';

export interface VideoEmbed {
  provider: VideoProvider;
  embedUrl: string;
  /** Instagram reels/posts are vertical; YouTube and Vimeo are rendered 16:9. */
  orientation: 'landscape' | 'portrait';
}

const YOUTUBE_RE = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
const VIMEO_RE = /(?:www\.|player\.)?vimeo.com\/(?:channels\/(?:\w+\/)?|groups\/(?:[^\/]*)\/videos\/|album\/(?:\d+)\/video\/|video\/|)(\d+)(?:[a-zA-Z0-9_\-]+)?/i;
const INSTAGRAM_HOSTS = ['instagram.com', 'www.instagram.com', 'm.instagram.com'];
// /reel/{code}, /reels/{code}, /p/{code}, optionally prefixed with /{username} — mirrors backend StreamingService
const INSTAGRAM_PATH_RE = /^\/(?:[\w.]+\/)?(reels?|p)\/([A-Za-z0-9_-]+)\/?$/;

function parseInstagram(url: string): VideoEmbed | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (!INSTAGRAM_HOSTS.includes(parsed.hostname.toLowerCase())) return null;
  const match = parsed.pathname.match(INSTAGRAM_PATH_RE);
  if (!match) return null;
  const kind = match[1] === 'p' ? 'p' : 'reel';
  return {
    provider: 'instagram',
    embedUrl: `https://www.instagram.com/${kind}/${match[2]}/embed/`,
    orientation: 'portrait',
  };
}

/** Resolves a user-pasted YouTube / Vimeo / Instagram link to its embeddable player URL. */
export function parseVideoUrl(rawUrl: string): VideoEmbed | null {
  const url = rawUrl.trim();

  const instagram = parseInstagram(url);
  if (instagram) return instagram;

  const ytMatch = url.match(YOUTUBE_RE);
  if (ytMatch && ytMatch[2].length === 11) {
    return { provider: 'youtube', embedUrl: `https://www.youtube.com/embed/${ytMatch[2]}`, orientation: 'landscape' };
  }

  const vimeoMatch = url.match(VIMEO_RE);
  if (vimeoMatch && vimeoMatch[1]) {
    return { provider: 'vimeo', embedUrl: `https://player.vimeo.com/video/${vimeoMatch[1]}`, orientation: 'landscape' };
  }

  return null;
}
