import { ReactRenderer } from '@tiptap/react';
import tippy, { Instance as TippyInstance } from 'tippy.js';
import { HashtagList } from './HashtagList';

const TAG_KEYS = [
  "overhang", "roof", "vertical", "slab", "dihedral", "crack", "chimney",
  "crimpy", "slopery", "pinchy", "pockety", "juggy",
  "powerful", "technical", "dynamic", "static", "endurance", "balance",
  "heel_hook", "toe_hook", "kneebar"
];

export default function getHashtagSuggestion(tTags: (key: string) => string) {
  return {
    char: '#',
    items: ({ query }: { query: string }) => {
      const allTags = TAG_KEYS.map(key => ({
        id: key,
        label: tTags(key)
      }));
      
      return allTags.filter(item => item.label.toLowerCase().includes(query.toLowerCase()));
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
