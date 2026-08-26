import type { SuggestionKeyDownProps, SuggestionProps } from "@tiptap/suggestion";
import type { Hold, HoldType, RouteScheme } from "@/types/betadocs";
import type { TopoLine, TopoScheme } from "@/types/topo";

/**
 * The two scheme shapes the autocomplete can label. A beta scheme marks individual
 * holds; a topo scheme draws numbered lines. Both are referenced from text the same
 * way, which is why one suggestion plugin serves both editors.
 */
export type TaggableScheme =
  | Pick<RouteScheme, "ref_id" | "holds">
  | Pick<TopoScheme, "ref_id" | "lines">;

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
  refId: string;
  label: string;
  type: TaggableType;
}

/** What gets written into the document when a hold entry is picked. */
export interface HoldMentionSelection {
  id: string;
  refId: string;
  label: string;
  type: TaggableType;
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
