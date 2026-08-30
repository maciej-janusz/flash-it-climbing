import React from 'react';
import { PrintMedia } from './PrintMedia';
import type { DescItemLike, MediaItemLike } from '../types';
import { descriptionSanitizeConfig } from '../sanitize';
import DOMPurify from 'isomorphic-dompurify';

export interface PrintItemRendererConfig<Item> {
  /** The one part that isn't generic — beta renders holds, topo renders numbered lines. */
  renderScheme: (item: Item) => React.ReactNode;
}

interface PrintItemRendererProps<Item extends { item_type: string; ref_id?: string }> {
  item: Item;
  namespace: string;
  config: PrintItemRendererConfig<Item>;
}

/**
 * Print/PDF-export equivalent of DocumentViewerCellRenderer: same item_type switch, but a
 * plain light card with no icon/ref_id header bar — the flattened unit useDocumentPdfExport
 * captures via its `data-pdf-item` wrapper. Text renders inline (not via ReadOnlyText)
 * because that component hardcodes useTranslations('BetaDocs') even when used from Topo.
 */
export function PrintItemRenderer<Item extends { item_type: string; ref_id?: string }>({
  item,
  namespace,
  config,
}: PrintItemRendererProps<Item>) {
  switch (item.item_type) {
    case 'desc': {
      const desc = item as unknown as DescItemLike;
      return (
        <div className="w-full p-6">
          {desc.description ? (
            <div
              className="viewer-prose text-gray-800 leading-relaxed"
              dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(desc.description, descriptionSanitizeConfig) }}
            />
          ) : null}
        </div>
      );
    }
    case 'media':
      return <PrintMedia item={item as unknown as MediaItemLike} namespace={namespace} />;
    case 'scheme':
      return config.renderScheme(item);
    default:
      return null;
  }
}
