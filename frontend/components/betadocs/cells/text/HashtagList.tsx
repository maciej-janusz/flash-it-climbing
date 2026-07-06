import React, { forwardRef, useEffect, useImperativeHandle, useState } from 'react';
import { SuggestionKeyDownProps } from '@tiptap/suggestion';
import { useTranslations } from 'next-intl';

export const HashtagList = forwardRef((props: any, ref) => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const t = useTranslations("BetaDocs");

  const selectItem = (index: number) => {
    const item = props.items[index];
    if (item) {
      props.command({ id: item.id, label: item.label });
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
    onKeyDown: ({ event }: any) => {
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
        props.items.map((item: any, index: number) => (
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
                <span className="font-bold text-flash-text-muted mr-1">#</span>
                <span>{item.label}</span>
            </span>
          </button>
        ))
      ) : (
        <div className="px-4 py-2 text-sm text-flash-text-muted">{t("no_tags")}</div>
      )}
    </div>
  );
});

HashtagList.displayName = 'HashtagList';
