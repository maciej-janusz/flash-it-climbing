import { ReactRenderer } from '@tiptap/react';
import tippy, { Instance as TippyInstance } from 'tippy.js';
import { MentionList, type MentionListProps } from './MentionList';
import {
  isSchemeSection,
  schemeHolds,
  schemeLines,
  type HoldMentionItem,
  type HoldMentionSelection,
  type HoldSuggestionProps,
  type SectionSummary,
  toReferenceRect,
  type SuggestionListHandle,
} from './suggestion';
import type { SuggestionKeyDownProps } from '@tiptap/suggestion';
import type { Editor } from '@tiptap/react';
import type { Range } from '@tiptap/core';

export default function getSuggestion(
  getAllSections: () => SectionSummary[],
  tNoHolds: string,
  tHand: string,
  tFoot: string,
  tLine: string,
  tNoItems: string
) {
  return {
    items: ({ query }: { query: string }) => {
      const items: HoldMentionItem[] = [];

      getAllSections().filter(isSchemeSection).forEach(s => {
         const refId = s.data.ref_id || 'S?';
         const holds = schemeHolds(s.data);
         const lines = schemeLines(s.data);

         if (holds) {
             let handCounter = 0;
             let footCounter = 0;
             const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

             holds.forEach(h => {
                let label = h.label;
                if (!label) {
                   if (h.type === 'foot') {
                     label = alphabet[footCounter % 26];
                     footCounter++;
                   } else {
                     label = (handCounter + 1).toString();
                     handCounter++;
                   }
                }
                items.push({
                    id: `${refId}-${label}`,
                    holdId: h.id,
                    schemeId: s.id,
                    refId,
                    label,
                    type: h.type
                });
             });
         } else if (lines) {
             lines.forEach((l, index) => {
                const label = l.number ? l.number.toString() : (index + 1).toString();
                items.push({
                    id: `${refId}-${label}`,
                    holdId: l.id,
                    schemeId: s.id,
                    refId,
                    label,
                    type: 'line'
                });
             });
         }
      });

      return items.filter(item => item.id.toLowerCase().includes(query.toLowerCase()));
    },

    render: () => {
      let component: ReactRenderer<SuggestionListHandle, MentionListProps>;
      let popup: TippyInstance[];

      return {
        onStart: (props: HoldSuggestionProps) => {
          component = new ReactRenderer(MentionList, {
            props: { ...props, tNoHolds, tHand, tFoot, tLine, tNoItems },
            editor: props.editor,
          });

          if (!props.clientRect) {
            return;
          }

          popup = tippy('body', {
            getReferenceClientRect: toReferenceRect(props.clientRect),
            appendTo: () => document.body,
            content: component.element,
            showOnCreate: true,
            interactive: true,
            trigger: 'manual',
            placement: 'bottom-start',
          });
        },

        onUpdate(props: HoldSuggestionProps) {
          component.updateProps(props);

          if (!props.clientRect) {
            return;
          }

          popup[0].setProps({
            getReferenceClientRect: toReferenceRect(props.clientRect),
          });

          // Auto-insert if there's exactly one match and it matches the query completely
          if (props.items.length === 1 && props.items[0].id.toLowerCase() === props.query.toLowerCase()) {
            const item = props.items[0];
            props.command({ id: item.holdId, refId: item.refId, label: item.label, type: item.type });
          }
        },

        onKeyDown(props: SuggestionKeyDownProps) {
          if (props.event.key === 'Escape') {
            popup[0].hide();
            return true;
          }
          return component.ref?.onKeyDown(props) ?? false;
        },

        onExit() {
          popup[0].destroy();
          component.destroy();
        },
      };
    },
    command: ({ editor, range, props }: { editor: Editor; range: Range; props: HoldMentionSelection }) => {
      editor
        .chain()
        .focus()
        .insertContentAt(range, [
          {
            type: 'holdTag',
            attrs: {
              holdId: props.id,
              refId: props.refId,
              label: props.label,
              type: props.type,
              displayName: `${props.refId}-${props.label}`
            }
          },
          { type: 'text', text: ' ' }
        ])
        .run();
    },
  };
}
