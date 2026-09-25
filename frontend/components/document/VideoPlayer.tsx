import { cn } from "@/lib/utils/utils";
import { parseVideoUrl } from "@/lib/utils/videoEmbed";

interface VideoPlayerProps {
  url: string;
  /** Editor passes false while the cell isn't focused so clicks select the cell instead of the player. */
  interactive?: boolean;
  className?: string;
}

const IFRAME_ALLOW = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";

// Instagram's embed doesn't report a usable height to the parent (its MEASURE messages
// carry 0 without embed.js), so it's sized for a vertical reel: header + ~1.3×width media
// + footer. Shorter square/landscape posts leave blank space below the card.
const INSTAGRAM_HEIGHT = "calc(100cqw * 1.3 + 220px)";

/** Embedded YouTube / Vimeo / Instagram player shared by the editor cell and the read-only viewer. */
export function VideoPlayer({ url, interactive = true, className }: VideoPlayerProps) {
  const embed = parseVideoUrl(url);
  if (!embed) return null;

  if (embed.orientation === 'portrait') {
    return (
      <div className="w-full max-w-[400px] mx-auto" style={{ containerType: 'inline-size' }}>
        <iframe
          src={embed.embedUrl}
          className={cn("w-full border-0 block", !interactive && "pointer-events-none", className)}
          style={{ height: INSTAGRAM_HEIGHT }}
          allow={IFRAME_ALLOW}
          allowFullScreen
          loading="lazy"
        />
      </div>
    );
  }

  return (
    <iframe
      src={embed.embedUrl}
      className={cn("w-full aspect-video border-0 block", !interactive && "pointer-events-none", className)}
      allow={IFRAME_ALLOW}
      allowFullScreen
      loading="lazy"
    />
  );
}
