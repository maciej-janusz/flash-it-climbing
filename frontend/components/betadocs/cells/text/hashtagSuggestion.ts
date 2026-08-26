import { ReactRenderer } from '@tiptap/react';
import tippy, { Instance as TippyInstance } from 'tippy.js';
import { HashtagList } from './HashtagList';
import {
  toReferenceRect,
  type SuggestionListHandle,
  type TagMentionItem,
  type TagSuggestionProps,
} from './suggestion';
import type { SuggestionKeyDownProps } from '@tiptap/suggestion';

import { TagOut } from '@/types/api';

export default function getHashtagSuggestion(getAvailableTags: () => TagOut[]) {
  return {
    char: '#',
    items: ({ query }: { query: string }) => {
      const allTags: TagMentionItem[] = getAvailableTags().map(tag => ({
        id: tag.id,
        label: tag.name
      }));
      
      return allTags.filter(item => item.label.toLowerCase().includes(query.toLowerCase()) || item.id.toLowerCase().includes(query.toLowerCase()));
    },

    render: () => {
      let component: ReactRenderer<SuggestionListHandle, TagSuggestionProps>;
      let popup: TippyInstance[];

      return {
        onStart: (props: TagSuggestionProps) => {
          component = new ReactRenderer(HashtagList, {
            props,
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

        onUpdate(props: TagSuggestionProps) {
          component.updateProps(props);

          if (!props.clientRect) {
            return;
          }

          popup[0].setProps({
            getReferenceClientRect: toReferenceRect(props.clientRect),
          });

          // Auto-insert if there's exactly one match and it matches the query completely
          const queryLower = props.query.toLowerCase();
          if (props.items.length === 1 && (props.items[0].label.toLowerCase() === queryLower || props.items[0].id.toLowerCase() === queryLower)) {
            const item = props.items[0];
            props.command({ id: item.id, label: item.label });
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
  };
}
