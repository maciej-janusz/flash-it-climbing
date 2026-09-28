// Section/hold/line display labels, computed live from the current document state rather
// than stored anywhere. A section's label is `[S|T|M][1-based position among same-type
// siblings, in document order]`; a hold/line's label is its own manual override or an
// auto-numbered slot. Both are pure functions of the current items array, so a reorder,
// insert or delete is reflected immediately everywhere a label is shown — no server round
// trip, no persisted counter to desync.

export interface LabelableItem {
  id: string;
  /** A section's kind — 'scheme' | 'media', and either 'desc' or 'text' for a text section
   * (the two domains spell it differently; both map to the same 'T' letter). */
  type: string;
}

export function sectionTypeLetter(type: string): string {
  switch (type) {
    case 'scheme':
      return 'S';
    case 'media':
      return 'M';
    case 'desc':
    case 'text':
      return 'T';
    default:
      return '?';
  }
}

/** e.g. "S1", "T2", "M1" — empty string if `itemId` isn't in `items`. */
export function computeSectionLabel(items: LabelableItem[], itemId: string): string {
  const item = items.find(i => i.id === itemId);
  if (!item) return '';
  const position = items.filter(i => i.type === item.type).findIndex(i => i.id === itemId);
  if (position === -1) return '';
  return `${sectionTypeLetter(item.type)}${position + 1}`;
}

const FOOT_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** A hold's own label: a manual override if set, else an auto-numbered hand/foot slot. */
export function computeHoldLabel(
  holds: { id: string; type: string; label?: string }[],
  holdId: string,
): string | null {
  let handCounter = 0;
  let footCounter = 0;
  for (const hold of holds) {
    let label = hold.label;
    if (!label) {
      if (hold.type === 'foot') {
        label = FOOT_ALPHABET[footCounter % FOOT_ALPHABET.length];
        footCounter++;
      } else {
        label = (handCounter + 1).toString();
        handCounter++;
      }
    }
    if (hold.id === holdId) return label;
  }
  return null;
}

/** A topo line's own label: its manually-set number, else its 1-based position. */
export function computeLineLabel(
  lines: { id: string; number?: number | null }[],
  lineId: string,
): string | null {
  const index = lines.findIndex(l => l.id === lineId);
  if (index === -1) return null;
  const number = lines[index].number;
  return number ? number.toString() : (index + 1).toString();
}
