import type { BetaItem } from '@/types/betadocs';
import { resolveMention, toSectionSummaries } from '@/components/document/cells/text/suggestion';

const MAX_SNIPPET_WORDS = 8;

export type HoldMentionSegment =
  | { type: 'text'; value: string }
  | { type: 'mention'; label: string; holdId: string | null }
  | { type: 'hashtag'; label: string };

// A hold can be @mentioned inline in a "desc" item's rich text (see HoldTagExtension).
// When the hold is focused in the read-only viewer we surface whatever comes right
// after that mention — up to the end of its paragraph — as a preview, so the reader
// doesn't have to go hunting through the text for context on that specific hold. Any
// *other* hold mentioned in that stretch of text is kept as its own segment (rendered
// as a chip by the caller) rather than stripped — only this hold's own label is dropped.
export function getHoldMentionSnippet(items: BetaItem[], holdId: string): HoldMentionSegment[] | null {
  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') return null;

  const parser = new DOMParser();
  const selector = `span[data-type="holdTag"][data-hold-id="${CSS.escape(holdId)}"]`;
  const sections = toSectionSummaries(items);

  for (const item of items) {
    if (item.item_type !== 'desc' || !item.description) continue;

    const doc = parser.parseFromString(item.description, 'text/html');
    const tag = doc.querySelector(selector);
    if (!tag) continue;

    const block = tag.closest('p, li, h1, h2, h3, h4, h5, h6, blockquote') || tag.parentElement;
    if (!block) continue;

    const raw: HoldMentionSegment[] = [];
    let passedTag = false;

    const visit = (node: Node) => {
      if (node === tag) {
        // Don't descend into the tag's own label — that's this hold's own mention,
        // which shouldn't echo back in its own bubble.
        passedTag = true;
        return;
      }
      if (node.nodeType === Node.ELEMENT_NODE && (node as Element).matches('span[data-type="holdTag"]')) {
        if (passedTag) {
          const otherHoldId = (node as Element).getAttribute('data-hold-id');
          const sectionId = (node as Element).getAttribute('data-section-id');
          const resolved = otherHoldId ? resolveMention(sections, sectionId, otherHoldId) : null;
          raw.push({
            type: 'mention',
            label: resolved
              ? `${resolved.sectionLabel}-${resolved.holdLabel}`
              : (node as Element).getAttribute('data-display-name') || '',
            holdId: otherHoldId,
          });
        }
        return; // never descend into a mention chip's own label markup
      }
      if (node.nodeType === Node.ELEMENT_NODE && (node as Element).matches('span[data-type="hashtag"]')) {
        if (passedTag) {
          raw.push({ type: 'hashtag', label: (node as Element).getAttribute('data-label') || '' });
        }
        return; // never descend into a hashtag chip's own label markup
      }
      if (node.nodeType === Node.TEXT_NODE) {
        if (passedTag && node.textContent) raw.push({ type: 'text', value: node.textContent });
        return;
      }
      node.childNodes.forEach(visit);
    };
    Array.from(block.childNodes).forEach(visit);

    // Merge adjacent text segments and normalize whitespace.
    const merged: HoldMentionSegment[] = [];
    for (const seg of raw) {
      const prev = merged[merged.length - 1];
      if (seg.type === 'text' && prev?.type === 'text') {
        prev.value += seg.value;
      } else {
        merged.push(seg.type === 'text' ? { ...seg } : seg);
      }
    }
    for (const seg of merged) {
      if (seg.type === 'text') seg.value = seg.value.replace(/\s+/g, ' ');
    }
    while (merged.length) {
      const seg = merged[0];
      if (seg.type !== 'text' || seg.value.trim()) break;
      merged.shift();
    }
    while (merged.length) {
      const seg = merged[merged.length - 1];
      if (seg.type !== 'text' || seg.value.trim()) break;
      merged.pop();
    }
    if (!merged.length) return null;
    const first = merged[0];
    if (first.type === 'text') first.value = first.value.replace(/^\s+/, '');
    const lastRaw = merged[merged.length - 1];
    if (lastRaw.type === 'text') lastRaw.value = lastRaw.value.replace(/\s+$/, '');

    // Truncate to a word budget; a mention chip counts as a single "word".
    let budget = MAX_SNIPPET_WORDS;
    const truncated: HoldMentionSegment[] = [];
    let didTruncate = false;
    for (const seg of merged) {
      if (budget <= 0) { didTruncate = true; break; }
      if (seg.type === 'mention' || seg.type === 'hashtag') {
        truncated.push(seg);
        budget -= 1;
        continue;
      }
      const words = seg.value.split(' ').filter(Boolean);
      if (words.length <= budget) {
        truncated.push(seg);
        budget -= words.length;
      } else {
        truncated.push({ type: 'text', value: words.slice(0, budget).join(' ') });
        budget = 0;
        didTruncate = true;
      }
    }
    if (!truncated.length) return null;
    if (didTruncate) {
      const last = truncated[truncated.length - 1];
      if (last.type === 'text') last.value += '…';
      else truncated.push({ type: 'text', value: '…' });
    }
    return truncated;
  }

  return null;
}
