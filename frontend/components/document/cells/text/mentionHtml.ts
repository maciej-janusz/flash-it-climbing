import { resolveMention, type SectionSummary } from './suggestion';

// Mirrors exactly the markup HoldTagExtension.renderHTML produces for a resolvable mention:
// an outer span carrying the addressing data attributes, wrapping one inner span whose text
// content is the visible label. Matching that fixed, two-level shape (rather than a generic
// "find any span" pattern) is what lets the label be replaced by plain string surgery instead
// of a DOM parser, so this also runs during SSR.
const HOLD_TAG_RE = /(<span\b[^>]*\bdata-type="holdTag"[^>]*>)(<span\b[^>]*>)([^<]*)(<\/span>)(<\/span>)/g;

/**
 * Rewrites every resolvable `@`-mention's visible label to its current, live-computed
 * section+position label — the read-only-viewer/PDF-export equivalent of what
 * HoldTagNodeView does for the interactive editor. A mention whose hold/line no longer
 * exists is left exactly as stored (same as before this existed): there's nothing current
 * to show, so the frozen text stays.
 */
export function rewriteMentionHtml(html: string, sections: SectionSummary[]): string {
  if (!html) return html;
  return html.replace(HOLD_TAG_RE, (full: string, outerOpen: string, innerOpen: string, _text: string, innerClose: string, outerClose: string) => {
    const holdIdMatch = outerOpen.match(/data-hold-id="([^"]*)"/);
    if (!holdIdMatch) return full;

    const sectionIdMatch = outerOpen.match(/data-section-id="([^"]*)"/);
    const sectionId = sectionIdMatch ? sectionIdMatch[1] : null;

    const resolved = resolveMention(sections, sectionId, holdIdMatch[1]);
    if (!resolved) return full;

    const label = `${resolved.sectionLabel}-${resolved.holdLabel}`;
    return `${outerOpen}${innerOpen}${label}${innerClose}${outerClose}`;
  });
}
