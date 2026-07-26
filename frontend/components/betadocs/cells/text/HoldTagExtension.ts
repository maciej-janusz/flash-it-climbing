import { Node, mergeAttributes } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { HoldTagNodeView } from './HoldTagNodeView';

export const HoldTagExtension = Node.create({
  name: 'holdTag',

  group: 'inline',
  inline: true,
  atom: true,

  addOptions() {
    return {
      HTMLAttributes: {},
      getAllSections: (): any[] => [],
      subscribeToSections: (cb: any) => () => {},
    };
  },

  addAttributes() {
    return {
      holdId: {
        default: null,
        parseHTML: element => element.getAttribute('data-hold-id'),
        renderHTML: attributes => attributes.holdId ? { 'data-hold-id': attributes.holdId } : {},
      },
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
