import { ReactRenderer } from '@tiptap/react';
import tippy, { Instance as TippyInstance } from 'tippy.js';
import { HashtagList } from './HashtagList';

import { TagOut } from '@/types/api';

export default function getHashtagSuggestion(getAvailableTags: () => TagOut[]) {
  return {
    char: '#',
    items: ({ query }: { query: string }) => {
      const allTags = getAvailableTags().map(tag => ({
        id: tag.id,
        label: tag.name
      }));
      
      return allTags.filter(item => item.label.toLowerCase().includes(query.toLowerCase()) || item.id.toLowerCase().includes(query.toLowerCase()));
    },

    render: () => {
      let component: ReactRenderer;
      let popup: TippyInstance[];

      return {
        onStart: (props: any) => {
          component = new ReactRenderer(HashtagList, {
            props,
            editor: props.editor,
          });

          if (!props.clientRect) {
            return;
          }

          popup = tippy('body', {
            getReferenceClientRect: props.clientRect,
            appendTo: () => document.body,
            content: component.element,
            showOnCreate: true,
            interactive: true,
            trigger: 'manual',
            placement: 'bottom-start',
          });
        },

        onUpdate(props: any) {
          component.updateProps(props);

          if (!props.clientRect) {
            return;
          }

          popup[0].setProps({
            getReferenceClientRect: props.clientRect,
          });

          // Auto-insert if there's exactly one match and it matches the query completely
          const queryLower = props.query.toLowerCase();
          if (props.items.length === 1 && (props.items[0].label.toLowerCase() === queryLower || props.items[0].id.toLowerCase() === queryLower)) {
            const item = props.items[0];
            props.command({ id: item.id, label: item.label });
          }
        },

        onKeyDown(props: any) {
          if (props.event.key === 'Escape') {
            popup[0].hide();
            return true;
          }
          return (component.ref as any)?.onKeyDown(props);
        },

        onExit() {
          popup[0].destroy();
          component.destroy();
        },
      };
    },
  };
}
