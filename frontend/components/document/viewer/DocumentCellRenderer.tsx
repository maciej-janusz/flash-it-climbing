import React from 'react';
import { Type, Map, Image as ImageIcon } from 'lucide-react';
import { ReadOnlyText } from './ReadOnlyText';
import { ReadOnlyMedia } from './ReadOnlyMedia';
import type { DescItemLike, MediaItemLike } from '../types';

export interface DocumentViewerCellRendererConfig<Item> {
  /** The one part that isn't generic — beta renders holds, topo renders numbered lines. */
  renderScheme: (item: Item) => React.ReactNode;
  /** Optional per-scheme control rendered on the right side of the header row (e.g. a holds-opacity slider). */
  renderSchemeHeaderExtra?: (item: Item) => React.ReactNode;
}

interface DocumentViewerCellRendererProps<Item extends { item_type: string; ref_id?: string }> {
  item: Item;
  config: DocumentViewerCellRendererConfig<Item>;
}

export function DocumentViewerCellRenderer<Item extends { item_type: string; ref_id?: string }>({
  item,
  config,
}: DocumentViewerCellRendererProps<Item>) {
  const renderContent = () => {
    switch (item.item_type) {
      case 'desc':
        return (
          <div className="p-5 md:p-8 w-full flex flex-col min-h-[140px]">
            <ReadOnlyText item={item as unknown as DescItemLike} />
          </div>
        );
      case 'media':
        return <ReadOnlyMedia item={item as unknown as MediaItemLike} />;
      case 'scheme':
        return config.renderScheme(item);
      default:
        return null;
    }
  };

  return (
    <div className="beta-cell relative md:rounded-2xl border-y md:border-x md:border-y transition-all duration-300 flex flex-col overflow-hidden border-flash-border/50 bg-flash-bg-secondary/30">
      <div className="flex justify-between items-center px-4 py-2.5 bg-flash-bg-secondary border-b border-flash-border/50">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold text-flash-text-muted uppercase tracking-wider flex items-center gap-2 opacity-50 pl-1">
            {item.item_type === 'desc' && <Type size={14} className="text-emerald-500" />}
            {item.item_type === 'scheme' && <Map size={14} className="text-flash-primary" />}
            {item.item_type === 'media' && <ImageIcon size={14} className="text-purple-500" />}
          </span>
          {item.ref_id && (
            <span className="text-[11px] font-bold text-flash-text-muted uppercase tracking-wider bg-flash-bg/50 px-1.5 py-0.5 rounded border border-flash-border/30">
              {item.ref_id}
            </span>
          )}
        </div>
        {item.item_type === 'scheme' && config.renderSchemeHeaderExtra?.(item)}
      </div>
      <div className="w-full flex-1 flex flex-col bg-flash-bg-secondary/20">
        {renderContent()}
      </div>
    </div>
  );
}
