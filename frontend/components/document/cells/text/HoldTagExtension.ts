import { Node, mergeAttributes } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { HoldTagNodeView } from './HoldTagNodeView';
import type { SectionSummary } from './suggestion';

export type SectionsListener = (sections: SectionSummary[] | undefined) => void;

/**
 * The node view needs to know which holds still exist, so a tag whose hold was deleted
 * can render struck through rather than silently pointing at nothing. Sections live in
 * the cell above the editor, hence the accessor plus a subscription for later edits.
 */
export interface HoldTagOptions {
  HTMLAttributes: Record<string, unknown>;
  getAllSections: () => SectionSummary[];
  subscribeToSections: (cb: SectionsListener) => () => void;
}

export const HoldTagExtension = Node.create<HoldTagOptions>({
  name: 'holdTag',

  group: 'inline',
  inline: true,
  atom: true,

  addOptions() {
    return {
      HTMLAttributes: {},
      getAllSections: () => [],
      subscribeToSections: () => () => {},
    };
  },

  addAttributes() {
    return {
      holdId: {
        default: null,
        parseHTML: element => element.getAttribute('data-hold-id'),
        renderHTML: attributes => attributes.holdId ? { 'data-hold-id': attributes.holdId } : {},
      },
      sectionId: {
        default: null,
        parseHTML: element => element.getAttribute('data-section-id'),
        renderHTML: attributes => attributes.sectionId ? { 'data-section-id': attributes.sectionId } : {},
      },
      // Superseded by sectionId + live recomputation, but still declared (and never written
      // going forward) so it round-trips instead of being silently dropped from documents
      // that predate this — same "additive, don't strip" rule the backend migration follows.
      refId: {
        default: null,
        parseHTML: element => element.getAttribute('data-ref-id'),
        renderHTML: attributes => attributes.refId ? { 'data-ref-id': attributes.refId } : {},
      },
      label: {
        default: null,
        parseHTML: element => element.getAttribute('data-label'),
        renderHTML: attributes => attributes.label ? { 'data-label': attributes.label } : {},
      },
      type: {
        default: null,
        parseHTML: element => element.getAttribute('data-type-val'),
        renderHTML: attributes => attributes.type ? { 'data-type-val': attributes.type } : {},
      },
      displayName: {
        default: null,
        parseHTML: element => element.getAttribute('data-display-name'),
        renderHTML: attributes => attributes.displayName ? { 'data-display-name': attributes.displayName } : {},
      }
    };
  },

  parseHTML() {
    return [
      {
        tag: 'span[data-type="holdTag"]',
      },
    ];
  },

  renderHTML({ node, HTMLAttributes }) {
    return [
      'span', 
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, { 
        'data-type': 'holdTag',
        class: 'inline-flex items-center gap-1 mx-1 rounded whitespace-nowrap overflow-hidden leading-none bg-flash-primary/10 border border-flash-primary/30 align-middle',
      }), 
      ['span', { 
        class: 'px-1.5 py-0.5 text-xs font-bold uppercase bg-flash-primary text-black select-none' 
      }, node.attrs.displayName || '']
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(HoldTagNodeView);
  },
});
