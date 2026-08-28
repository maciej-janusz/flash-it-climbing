"use client";
import React, { useEffect, useState } from 'react';
import { TopoScheme } from '@/types/topo';
import { Route, TagOut } from '@/types/api';
import { routebaseApi } from '@/lib/api/routebaseApi';
import { metadataApi } from '@/lib/api/metadataApi';
import { useTranslations, useLocale } from 'next-intl';
import { Layers } from 'lucide-react';
import { toExportableImageUrl } from '@/lib/utils/pdfExport';
import { PrintImage } from './PrintImage';

interface PrintTopoSchemeProps {
  item: TopoScheme;
  cragId: string;
  /** Fired once the routes table has real data, so the export can wait for it instead of
   * capturing a table full of "…" placeholders. */
  onDataLoaded?: () => void;
}

/**
 * Print/PDF-export equivalent of ReadOnlyTopoScheme — a dedicated component rather than a
 * `printMode` branch on the live viewer, same as PrintMedia vs. ReadOnlyMedia. The live cell
 * has no reason to know a PDF export exists; this one owns that concern entirely, fetching
 * its own route/tag data given just the item and crag id.
 *
 * Renders as two independent capture units (each its own `data-pdf-item` card): the scheme
 * image with its route-line overlay, and — separately — the routes table. Gluing both into
 * one oversized capture meant a page-height pixel cut could land mid-table-row; splitting
 * them means each paginates on its own instead.
 */
export function PrintTopoScheme({ item, cragId, onDataLoaded }: PrintTopoSchemeProps) {
  const t = useTranslations('Topo');
  const locale = useLocale();
  const [routes, setRoutes] = useState<Route[]>([]);
  const [tags, setTags] = useState<TagOut[]>([]);

  useEffect(() => {
    Promise.all([
      routebaseApi.getRoutesByCrag(cragId).then(setRoutes).catch(console.error),
      metadataApi.getTags(locale).then(setTags),
    ]).then(() => onDataLoaded?.());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cragId, locale]);

  if (!item.image_url || item.image_url === 'string') {
    return (
      <div data-pdf-item className="border border-gray-300 rounded-xl overflow-hidden bg-white p-8 text-center text-gray-400">
        {t('no_scheme_image')}
      </div>
    );
  }

  const aspectRatio = item.width && item.height ? `${item.width} / ${item.height}` : 'auto';

  return (
    <>
      <div data-pdf-item className="border border-gray-300 rounded-xl overflow-hidden bg-white">
        <div className="relative w-full overflow-hidden bg-white select-none" style={{ aspectRatio }}>
          <PrintImage
            src={toExportableImageUrl(item.image_url)}
            alt={t('scheme_alt')}
            objectFit="cover"
            className="absolute inset-0 w-full h-full pointer-events-none block"
          />
          <svg className="absolute inset-0 w-full h-full z-10 pointer-events-none">
            {item.lines.map((line) => {
              const color = '#F25C05';
              const pts = line.points;
              if (pts.length === 0) return null;

              return (
                <g key={line.id}>
                  {pts.map((p, i) => {
                    if (i === pts.length - 1) return null;
                    const nextP = pts[i + 1];
                    return (
                      <line
                        key={`segment-${i}`}
                        x1={`${p.x * 100}%`} y1={`${p.y * 100}%`}
                        x2={`${nextP.x * 100}%`} y2={`${nextP.y * 100}%`}
                        stroke={color} strokeWidth={2} strokeLinecap="round"
                      />
                    );
                  })}
                  <svg x={`${pts[0].x * 100}%`} y={`${pts[0].y * 100}%`} style={{ overflow: 'visible' }}>
                    <rect x={-14} y={-10} width={28} height={20} rx={6} fill="rgba(0,0,0,0.8)" stroke={color} strokeWidth={1.5} />
                    <text x={0} y={4} fill="white" fontSize="12px" fontWeight="bold" textAnchor="middle">
                      {line.number}
                    </text>
                  </svg>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {item.lines.length > 0 && (
        <div data-pdf-item className="border border-gray-300 rounded-xl overflow-hidden bg-white">
          <div className="bg-white w-full flex flex-col">
            {/* No horizontal scrolling here (unlike the live viewer) — this is a static
                capture, so the table has to fit the print column on its own: table-fixed +
                percentage widths instead of whitespace-nowrap + min-width columns. */}
            <div className="w-full">
              <table className="w-full text-left text-sm table-fixed">
                <thead className="text-xs uppercase bg-gray-100 text-gray-500 border-b border-gray-300">
                  <tr>
                    <th className="px-4 py-3 w-12 text-center">#</th>
                    <th className="px-4 py-3 w-[22%]">{t('scheme_route')}</th>
                    <th className="px-4 py-3 w-[26%]">{t('scheme_formations')}</th>
                    <th className="px-4 py-3 w-[26%]">{t('scheme_style')}</th>
                    <th className="px-4 py-3 w-20 text-center">{t('scheme_length')}</th>
                    <th className="px-4 py-3 w-20 text-center">{t('scheme_bolts')}</th>
                  </tr>
                </thead>
                <tbody>
                  {[...item.lines].sort((a, b) => (a.number || 0) - (b.number || 0)).map((line) => {
                    const route = routes.find((r) => r.id === line.route_id);
                    return (
                      <tr key={line.id} className="border-b border-gray-200">
                        <td className="px-4 py-3 text-center align-middle">
                          <div className="inline-flex items-center justify-center w-6 h-6 rounded-md font-black text-xs text-white shadow-md bg-flash-primary">
                            {line.number}
                          </div>
                        </td>
                        <td className="px-4 py-3 align-middle">
                          {route ? (
                            <div className="flex flex-col">
                              <span className="font-bold text-black">{route.name}</span>
                              <span className="text-xs text-gray-500 uppercase font-bold tracking-widest">{route.grade} • {route.type}</span>
                            </div>
                          ) : (
                            <span className="text-gray-400 italic">{t('scheme_unknown_route')}</span>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-normal align-middle">
                          <div className="flex flex-wrap items-center gap-1">
                            {line.metadata?.formations?.map((f) => {
                              const tag = tags.find((tg) => tg.id === f);
                              return (
                                <span key={f} className="text-[10px] px-2 py-0.5 rounded-md font-bold uppercase bg-emerald-100 text-emerald-700 border border-emerald-300 whitespace-nowrap">
                                  {tag ? tag.name : '...'}
                                </span>
                              );
                            })}
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-normal align-middle">
                          <div className="flex flex-wrap items-center gap-1">
                            {line.metadata?.styles?.map((s) => {
                              const tag = tags.find((tg) => tg.id === s);
                              return (
                                <span key={s} className="text-[10px] px-2 py-0.5 rounded-md font-bold uppercase bg-purple-100 text-purple-700 border border-purple-300 whitespace-nowrap">
                                  {tag ? tag.name : '...'}
                                </span>
                              );
                            })}
                          </div>
                        </td>
                        <td className="px-4 py-3 align-middle text-center font-bold text-black text-sm">
                          {line.metadata?.length ? `${line.metadata.length}m` : '-'}
                        </td>
                        <td className="px-4 py-3 align-middle text-center font-bold text-black text-sm">
                          {line.metadata?.bolts_count || '-'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
