"use client";

import { createContext, useContext } from 'react';
import type { SectionSummary } from '../cells/text/suggestion';

// SortableSection is memoized against a handful of its own props (isFocused, isDragging,
// index, ...) and deliberately does not compare `children` — that's what lets dragging or
// typing in one section avoid re-rendering every other section on each keystroke. But it
// means a prop threaded through `children` (like the live sections list a `@`-mention needs
// to resolve its current label) never reaches a section whose own props didn't change, even
// though its content depends on it — e.g. a text section mentioning a hold in some other
// scheme sits idle while that scheme gets reordered elsewhere, and its mention stays frozen
// until something (like a click) happens to change one of the memoized props.
// Context sidesteps this: a consumer via useAllSections() re-renders on a Provider value
// change regardless of whether its memoized ancestors re-rendered.
const AllSectionsContext = createContext<SectionSummary[]>([]);

export const AllSectionsProvider = AllSectionsContext.Provider;

export function useAllSections(): SectionSummary[] {
  return useContext(AllSectionsContext);
}
