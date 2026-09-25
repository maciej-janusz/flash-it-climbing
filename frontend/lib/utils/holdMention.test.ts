import { describe, it, expect, beforeAll } from 'vitest';
import { getHoldMentionSnippet } from './holdMention';
import type { BetaItem } from '@/types/betadocs';

const hold = (id: string, name: string) =>
  `<span data-type="holdTag" data-hold-id="${id}" data-display-name="${name}">@${name}</span>`;
const hashtag = (label: string) => `<span data-type="hashtag" data-label="${label}">#${label}</span>`;
const desc = (description: string) => ({ item_type: 'desc', ref_id: 'T1', description }) as BetaItem;
const scheme = { item_type: 'scheme', ref_id: 'S1', image_url: '', height: 0, width: 0, holds: [] } as unknown as BetaItem;

describe('getHoldMentionSnippet', () => {
  beforeAll(() => {
    // jsdom lacks CSS.escape; this covers the characters the tests use.
    if (!globalThis.CSS?.escape) {
      globalThis.CSS = { escape: (value: string) => value.replace(/["\\\]]/g, '\\$&') } as typeof CSS;
    }
  });

  it('returns the text following the mention up to the end of its paragraph', () => {
    const items = [desc(`<p>Start low. ${hold('h1', 'L1')} crimp hard and    stand up.</p><p>Next paragraph.</p>`)];

    expect(getHoldMentionSnippet(items, 'h1')).toEqual([{ type: 'text', value: 'crimp hard and stand up.' }]);
  });

  it('keeps other hold mentions and hashtags as their own segments', () => {
    const items = [desc(`<p>${hold('h1', 'L1')} match with ${hold('h2', 'R1')} then ${hashtag('heelhook')}</p>`)];

    expect(getHoldMentionSnippet(items, 'h1')).toEqual([
      { type: 'text', value: 'match with ' },
      { type: 'mention', label: 'R1', holdId: 'h2' },
      { type: 'text', value: ' then ' },
      { type: 'hashtag', label: 'heelhook' },
    ]);
  });

  it('truncates to 8 words and appends an ellipsis', () => {
    const items = [desc(`<p>${hold('h1', 'L1')} one two three four five six seven eight nine ten</p>`)];

    expect(getHoldMentionSnippet(items, 'h1')).toEqual([
      { type: 'text', value: 'one two three four five six seven eight…' },
    ]);
  });

  it('counts a chip as one word and adds a separate ellipsis segment after it', () => {
    const items = [desc(`<p>${hold('h1', 'L1')} one two three four five six seven ${hold('h2', 'R1')} nine</p>`)];

    expect(getHoldMentionSnippet(items, 'h1')).toEqual([
      { type: 'text', value: 'one two three four five six seven ' },
      { type: 'mention', label: 'R1', holdId: 'h2' },
      { type: 'text', value: '…' },
    ]);
  });

  it('searches every desc item and skips other item types', () => {
    const items = [scheme, desc('<p>No mention here.</p>'), desc(`<ul><li>${hold('h1', 'F1')} flag left</li></ul>`)];

    expect(getHoldMentionSnippet(items, 'h1')).toEqual([{ type: 'text', value: 'flag left' }]);
  });

  it('returns null when the hold is not mentioned or nothing follows it', () => {
    expect(getHoldMentionSnippet([desc(`<p>${hold('h2', 'R1')} text</p>`)], 'h1')).toBeNull();
    expect(getHoldMentionSnippet([desc(`<p>Finish on ${hold('h1', 'L1')}   </p>`)], 'h1')).toBeNull();
  });

  it('matches hold ids that need CSS escaping', () => {
    const items = [desc(`<p>${hold('a"b]', 'L1')} weird id</p>`.replace('a"b]', 'a&quot;b]'))];

    expect(getHoldMentionSnippet(items, 'a"b]')).toEqual([{ type: 'text', value: 'weird id' }]);
  });
});
