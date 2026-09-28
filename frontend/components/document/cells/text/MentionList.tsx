import { forwardRef, useEffect, useImperativeHandle, useState } from 'react';
import type { HoldSuggestionProps, SuggestionListHandle } from './suggestion';

export interface MentionListProps extends HoldSuggestionProps {
  tNoHolds: string;
  tHand: string;
  tFoot: string;
  tLine: string;
  tNoItems: string;
}

export const MentionList = forwardRef<SuggestionListHandle, MentionListProps>((props, ref) => {
  const [selectedIndex, setSelectedIndex] = useState(0);

  const selectItem = (index: number) => {
    const item = props.items[index];
    if (item) {
      props.command({ id: item.holdId, sectionId: item.schemeId, sectionLabel: item.sectionLabel, label: item.label, type: item.type });
    }
  };

  const upHandler = () => {
    setSelectedIndex((selectedIndex + props.items.length - 1) % props.items.length);
  };

  const downHandler = () => {
    setSelectedIndex((selectedIndex + 1) % props.items.length);
  };

  const enterHandler = () => {
    selectItem(selectedIndex);
  };

  useEffect(() => setSelectedIndex(0), [props.items]);

  useImperativeHandle(ref, () => ({
    onKeyDown: ({ event }) => {
      if (event.key === 'ArrowUp') {
        upHandler();
        return true;
      }
      if (event.key === 'ArrowDown') {
        downHandler();
        return true;
      }
      if (event.key === 'Enter' || event.key === 'Tab' || event.key === ' ') {
        enterHandler();
        event.preventDefault();
        return true;
      }
      return false;
    },
  }));

  return (
    <div className="bg-flash-bg border border-flash-border rounded-lg shadow-xl overflow-hidden min-w-[150px] max-h-[300px] overflow-y-auto">
      {props.items.length ? (
        props.items.map((item, index) => (
          <button
            type="button"
            className={`w-full text-left px-4 py-2 text-sm flex items-center justify-between ${index === selectedIndex ? 'bg-flash-primary/20 text-flash-primary' : 'text-flash-text hover:bg-flash-bg-secondary'}`}
            key={index}
            onMouseDown={(e) => {
              e.preventDefault();
              selectItem(index);
            }}
          >
            <span>
                <span className="font-bold mr-2 text-flash-text-muted">{item.sectionLabel}</span>
                <span>{item.type === 'line' ? props.tLine : item.type === 'foot' ? props.tFoot : props.tHand} {item.label}</span>
            </span>
            <span className="text-xs font-mono bg-flash-bg-secondary px-1.5 py-0.5 rounded text-flash-text-muted">{item.id}</span>
          </button>
        ))
      ) : (
        <div className="px-4 py-2 text-sm text-flash-text-muted">{props.tNoItems || props.tNoHolds}</div>
      )}
    </div>
  );
});

MentionList.displayName = 'MentionList';
