import { ReactRenderer } from '@tiptap/react';
import tippy, { Instance as TippyInstance } from 'tippy.js';
import { MentionList, type MentionListProps } from './MentionList';
import {
  listMentionCandidates,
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
      const items = listMentionCandidates(getAllSections());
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
            props.command({ id: item.holdId, sectionId: item.schemeId, sectionLabel: item.sectionLabel, label: item.label, type: item.type });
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
              sectionId: props.sectionId,
              label: props.label,
              type: props.type,
              displayName: `${props.sectionLabel}-${props.label}`
            }
          },
          { type: 'text', text: ' ' }
        ])
        .run();
    },
  };
}
