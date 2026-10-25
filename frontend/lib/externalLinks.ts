import { Facebook, Instagram, Youtube, type LucideIcon } from "lucide-react";

// Links to Flash It's channels outside the app, configured per deployment through env.
// These are NEXT_PUBLIC_* values, so Next.js inlines them at build time: each one must
// be read with its literal name, and changing one needs a frontend rebuild (see
// DEPLOYMENT.md). An unset or empty value hides whatever links to it.

const configured = (value: string | undefined) => value?.trim() || undefined;

/** The YouTube walkthrough of adding a beta, linked from the "How to add beta?" guide. */
export const BETA_TUTORIAL_URL = configured(process.env.NEXT_PUBLIC_BETA_TUTORIAL_URL);

/** The YouTube walkthrough of adding a topo, linked from the "How to add a topo?" guide. */
export const TOPO_TUTORIAL_URL = configured(process.env.NEXT_PUBLIC_TOPO_TUTORIAL_URL);

export type SocialLink = { name: string; href: string; Icon: LucideIcon };

/** Footer social links, in display order; only the configured ones are listed. */
export const SOCIAL_LINKS: SocialLink[] = [
  { name: "Instagram", href: configured(process.env.NEXT_PUBLIC_SOCIAL_INSTAGRAM_URL), Icon: Instagram },
  { name: "Facebook", href: configured(process.env.NEXT_PUBLIC_SOCIAL_FACEBOOK_URL), Icon: Facebook },
  { name: "YouTube", href: configured(process.env.NEXT_PUBLIC_SOCIAL_YOUTUBE_URL), Icon: Youtube },
].filter((link): link is SocialLink => link.href !== undefined);
