import React from 'react';
import { PrintMedia } from './PrintMedia';
import type { DescItemLike, MediaItemLike } from '../types';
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
 * Print/PDF-export equivalent of DocumentViewerCellRenderer: same item_type switch, but
 * wrapped in a plain light card instead of the dark glass `.beta-cell` chrome, and with no
 * icon/ref_id header bar — this is the "flattened, no UI elements" content unit that
 * useDocumentPdfExport captures one-by-one via its `data-pdf-item` wrapper.
 *
 * Text is rendered inline here (not via ReadOnlyText) because ReadOnlyText hardcodes
 * useTranslations('BetaDocs') for its "no description" fallback even when used from Topo —
 * an existing quirk not worth propagating into a brand-new component.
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
              dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(desc.description) }}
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
