import { ReactRenderer } from '@tiptap/react';
import tippy, { Instance as TippyInstance } from 'tippy.js';
import { MentionList } from './MentionList';
import { BetaItem } from '@/types/betadocs';

export default function getSuggestion(
  getAllSections: () => { id: string; type: string; data: BetaItem | any }[],
  tNoHolds: string,
  tHand: string,
  tFoot: string,
  tLine: string,
  tNoItems: string
) {
  return {
    items: ({ query }: { query: string }) => {
      const allSections = getAllSections();
      const schemes = allSections.filter(s => s.type === 'scheme');
      const items: any[] = [];
      schemes.forEach(s => {
         const schemeData: any = s.data;
         const refId = schemeData.ref_id || 'S?';
         
         if (schemeData.holds) {
             let handCounter = 0;
             let footCounter = 0;
             const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
             
             schemeData.holds.forEach((h: any) => {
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
         } else if (schemeData.lines) {
             schemeData.lines.forEach((l: any, index: number) => {
                let label = l.number ? l.number.toString() : (index + 1).toString();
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
      let component: ReactRenderer;
      let popup: TippyInstance[];

      return {
        onStart: (props: any) => {
          component = new ReactRenderer(MentionList, {
            props: { ...props, tNoHolds, tHand, tFoot, tLine, tNoItems },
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
          if (props.items.length === 1 && props.items[0].id.toLowerCase() === props.query.toLowerCase()) {
            const item = props.items[0];
            props.command({ id: item.holdId, refId: item.refId, label: item.label, type: item.type });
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
    command: ({ editor, range, props }: any) => {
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
