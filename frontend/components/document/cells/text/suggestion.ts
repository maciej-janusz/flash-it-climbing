import type { SuggestionKeyDownProps, SuggestionProps } from "@tiptap/suggestion";
import type { Hold, HoldType, RouteScheme } from "@/types/betadocs";
import type { TopoLine, TopoScheme } from "@/types/topo";
import { computeHoldLabel, computeLineLabel, computeSectionLabel } from "@/lib/utils/itemLabels";

/**
 * The two scheme shapes the autocomplete can label. A beta scheme marks individual
 * holds; a topo scheme draws numbered lines. Both are referenced from text the same
 * way, which is why one suggestion plugin serves both editors.
 */
export type TaggableScheme =
  | Pick<RouteScheme, "holds">
  | Pick<TopoScheme, "lines">;

/** A section as the autocomplete sees it: enough to label and resolve a hold. */
export interface SectionSummary {
  id: string;
  /** `desc`, `media` or `scheme` — only schemes carry anything taggable. */
  type: string;
  /** Unknown because a section is just as likely to be text or an image. */
  data: unknown;
}

/**
 * A section whose `type` is `scheme` holds a scheme in `data`. That invariant is set
 * where sections are built and cannot be expressed in `SectionSummary` itself, so it
 * is stated once here rather than assumed at every use.
 */
export function isSchemeSection(
  section: SectionSummary,
): section is SectionSummary & { data: TaggableScheme } {
  return section.type === "scheme" && typeof section.data === "object" && section.data !== null;
}

/** A document's raw items, viewed as sections — for consumers (read-only viewer, PDF
 * export) that hold the items array itself rather than an editor's own section list. */
export function toSectionSummaries(items: { id: string; item_type: string }[]): SectionSummary[] {
  return items.map(item => ({ id: item.id, type: item.item_type, data: item }));
}

export function schemeHolds(scheme: TaggableScheme): Hold[] | null {
  return "holds" in scheme && Array.isArray(scheme.holds) ? scheme.holds : null;
}

export function schemeLines(scheme: TaggableScheme): TopoLine[] | null {
  return "lines" in scheme && Array.isArray(scheme.lines) ? scheme.lines : null;
}

/** What a hold entry is called in the list. Lines are not holds, but tag identically. */
export type TaggableType = HoldType | "line";

/** One entry in the `@` autocomplete. */
export interface HoldMentionItem {
  /** The displayed reference, `S1-A` — and what the query is matched against. */
  id: string;
  holdId: string;
  schemeId: string;
  /** Live-computed, autocomplete-display only — never persisted. */
  sectionLabel: string;
  label: string;
  type: TaggableType;
}

/** What gets written into the document when a hold entry is picked. */
export interface HoldMentionSelection {
  id: string;
  /** The section's stable id — this, not a label, is what makes the mention resolvable later. */
  sectionId: string;
  /** Frozen into `displayName` at insert time only, as a fallback for a mention that can no
   * longer be resolved live (e.g. its hold was deleted). */
  sectionLabel: string;
  label: string;
  type: TaggableType;
}

/** A resolved `@`-mention: the hold/line's current section+position label, live-computed. */
export interface ResolvedMention {
  sectionLabel: string;
  holdLabel: string;
  type: TaggableType;
}

function sectionTypeList(sections: SectionSummary[]): { id: string; type: string }[] {
  return sections.map(s => ({ id: s.id, type: s.type }));
}

/**
 * Resolves a mention to its current display label. `sectionId` is the hint stamped on the
 * mention (added going forward, backfilled for old data by a migration); when it's missing
 * or points at a section that's gone, falls back to scanning every scheme section for the
 * hold/line id, since a hold's id is unique within its document. Returns null when the
 * hold/line no longer exists anywhere — the caller renders that as a dangling mention.
 */
export function resolveMention(
  sections: SectionSummary[],
  sectionId: string | null | undefined,
  holdId: string,
): ResolvedMention | null {
  const schemeSections = sections.filter(isSchemeSection);
  const containing = (s: (typeof schemeSections)[number]) => {
    const holds = schemeHolds(s.data);
    if (holds?.some(h => h.id === holdId)) return true;
    const lines = schemeLines(s.data);
    return !!lines?.some(l => l.id === holdId);
  };
  const target = (sectionId ? schemeSections.find(s => s.id === sectionId) : undefined)
    ?? schemeSections.find(containing);
  if (!target) return null;

  const sectionLabel = computeSectionLabel(sectionTypeList(sections), target.id);

  const holds = schemeHolds(target.data);
  if (holds) {
    const hold = holds.find(h => h.id === holdId);
    const holdLabel = computeHoldLabel(holds, holdId);
    if (!hold || holdLabel === null) return null;
    return { sectionLabel, holdLabel, type: hold.type };
  }
  const lines = schemeLines(target.data);
  if (lines) {
    const holdLabel = computeLineLabel(lines, holdId);
    if (holdLabel === null) return null;
    return { sectionLabel, holdLabel, type: "line" };
  }
  return null;
}

/** Every mentionable hold/line across all scheme sections, labelled for the `@` autocomplete. */
export function listMentionCandidates(sections: SectionSummary[]): HoldMentionItem[] {
  const typeList = sectionTypeList(sections);
  const items: HoldMentionItem[] = [];

  sections.filter(isSchemeSection).forEach(s => {
    const sectionLabel = computeSectionLabel(typeList, s.id);
    const holds = schemeHolds(s.data);
    const lines = schemeLines(s.data);

    if (holds) {
      holds.forEach(h => {
        const label = computeHoldLabel(holds, h.id);
        if (label === null) return;
        items.push({ id: `${sectionLabel}-${label}`, holdId: h.id, schemeId: s.id, sectionLabel, label, type: h.type });
      });
    } else if (lines) {
      lines.forEach(l => {
        const label = computeLineLabel(lines, l.id);
        if (label === null) return;
        items.push({ id: `${sectionLabel}-${label}`, holdId: l.id, schemeId: s.id, sectionLabel, label, type: "line" });
      });
    }
  });

  return items;
}

/** One entry in the `#` autocomplete. */
export interface TagMentionItem {
  id: string;
  label: string;
}

/**
 * The handle a suggestion list exposes so the plugin can forward arrow keys and Enter
 * to it while the editor keeps focus.
 */
export interface SuggestionListHandle {
  onKeyDown: (props: SuggestionKeyDownProps) => boolean;
}

export type HoldSuggestionProps = SuggestionProps<HoldMentionItem, HoldMentionSelection>;
export type TagSuggestionProps = SuggestionProps<TagMentionItem, TagMentionItem>;

/**
 * tippy needs a rect on every read; the plugin's accessor may return null between
 * transactions. Falling back to an empty rect keeps the popup where it was for that
 * frame instead of throwing — which is what the previous `any` was hiding.
 */
export function toReferenceRect(
  clientRect: NonNullable<SuggestionProps["clientRect"]>,
): () => DOMRect {
  return () => clientRect() ?? new DOMRect();
}
