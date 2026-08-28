import React from 'react';
import { PrintItemRenderer, type PrintItemRendererConfig } from './PrintItemRenderer';

interface PrintDocumentLayoutProps<Item extends { item_type: string; ref_id?: string }> {
  items: Item[];
  name: string;
  authorName: string;
  updatedAt?: string;
  namespace: string;
  config: PrintItemRendererConfig<Item>;
}

// Fixed capture width for the whole print layout: independent of the viewport, so every
// export produces the same raster regardless of the window the user happened to have open.
// html-to-image renders at this CSS width; useDocumentPdfExport scales the resulting canvas
// down to the PDF's usable page width, so this mostly just needs to be "big enough to look
// sharp after a ~2.5x pixelRatio capture" — but it's also the hard width budget the topo
// routes table (6 columns, some with a minimum width) has to fit in without being clipped:
// there's no scrolling in a static off-screen capture, unlike the live, scrollable viewer.
const PRINT_WIDTH_PX = 1000;

function hasDescContent(item: { item_type: string; description?: string }): boolean {
  return item.item_type !== 'desc' || !!item.description?.trim();
}

/**
 * Off-screen, light/print-themed rendering of a Beta or Topo document, used only while a
 * PDF export is in progress (mounted by useDocumentPdfExport's caller). Each direct child
 * card carries `data-pdf-item` — that's the capture unit useDocumentPdfExport rasterizes and
 * packs onto A4 pages one at a time. The header band (title/author) is itself the first such
 * unit, so the pagination loop needs no special-casing for it.
 */
export function PrintDocumentLayout<Item extends { item_type: string; ref_id?: string; description?: string }>({
  items,
  name,
  authorName,
  updatedAt,
  namespace,
  config,
}: PrintDocumentLayoutProps<Item>) {
  const visibleItems = items.filter(hasDescContent);

  return (
    <div style={{ width: PRINT_WIDTH_PX }} className="pdf-export-root bg-white text-black flex flex-col gap-6">
      <style jsx global>{`
        .pdf-export-root .viewer-prose p { margin-top: 0.25rem; margin-bottom: 0.25rem; }
        .pdf-export-root .viewer-prose h2 { font-size: 1.5rem; font-weight: 600; margin-top: 1rem; margin-bottom: 0.5rem; color: #111; }
        .pdf-export-root .viewer-prose h3 { font-size: 1.25rem; font-weight: 500; margin-top: 1rem; margin-bottom: 0.5rem; color: #111; }
        .pdf-export-root .viewer-prose ul { list-style-type: disc; padding-left: 1.5rem; margin-bottom: 0.5rem; }
        .pdf-export-root .viewer-prose ol { list-style-type: decimal; padding-left: 1.5rem; margin-bottom: 0.5rem; }
        .pdf-export-root .viewer-prose blockquote { border-left: 3px solid #F25C05; padding-left: 1rem; font-style: italic; color: #555; }
        .pdf-export-root .viewer-prose strong { color: #111; font-weight: 600; }
      `}</style>

      {/* The Flash It logo is stamped once per page as a footer by useDocumentPdfExport
          (jsPDF, drawn directly onto the finished pages) — it doesn't need to be part of
          the captured content here too. */}
      <div data-pdf-item className="border-b border-gray-300 pb-4">
        <h1 className="text-2xl font-black text-black truncate">{name}</h1>
        <p className="text-sm text-gray-500">
          {authorName}
          {updatedAt ? ` · ${new Date(updatedAt).toLocaleDateString()}` : ''}
        </p>
      </div>

      {visibleItems.map((item, index) =>
        // A topo scheme's image+lines and its routes table are unrelated in size and don't
        // paginate well glued into one oversized capture (a table cut mid-row by a pixel-
        // height page break is unreadable) — so scheme items own their card(s) and
        // data-pdf-item marker(s) themselves (see ReadOnlyTopoScheme's printMode branch) and
        // may render more than one. Every other item type gets the single wrapper as before.
        item.item_type === 'scheme' ? (
          <React.Fragment key={index}>
            <PrintItemRenderer item={item} namespace={namespace} config={config} />
          </React.Fragment>
        ) : (
          <div key={index} data-pdf-item className="border border-gray-300 rounded-xl overflow-hidden">
            <PrintItemRenderer item={item} namespace={namespace} config={config} />
          </div>
        )
      )}
    </div>
  );
}
