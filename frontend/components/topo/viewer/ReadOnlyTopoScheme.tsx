"use client";

import React, { useEffect, useState } from 'react';
import { TopoScheme } from '@/types/topo';
import { Route } from '@/types/api';
import { routebaseApi } from '@/lib/routebaseApi';
import { useTranslations } from 'next-intl';
import { Layers } from 'lucide-react';
import { Link } from '@/i18n/routing';

export function ReadOnlyTopoScheme({ item, cragId }: { item: TopoScheme; cragId: string }) {
  const t = useTranslations("Topo");
  const tTags = useTranslations("Tags");
  const [routes, setRoutes] = useState<Route[]>([]);
  const [activeRouteId, setActiveRouteId] = useState<string | null>(null);

  useEffect(() => {
    routebaseApi.getRoutesByCrag(cragId).then(setRoutes).catch(console.error);
  }, [cragId]);

  if (!item.image_url) {
    return <div className="p-8 text-center text-flash-text-muted">{t("no_scheme_image")}</div>;
  }

  return (
    <div className="w-full flex flex-col gap-4 relative">
      {/* 1. Image and SVG */}
      <div className="relative w-full flex justify-center">
        <div 
          className="relative w-full overflow-hidden bg-flash-bg-secondary/20 select-none"
          style={{ 
            aspectRatio: item.width && item.height ? `${item.width} / ${item.height}` : 'auto',
            maxHeight: '80vh',
            maxWidth: item.width && item.height ? `calc(80vh * (${item.width} / ${item.height}))` : '100%'
          }}
        >
          <img 
            src={item.image_url} 
            alt={t("scheme_alt")} 
            className="w-full h-full object-cover pointer-events-none block"
          />
          
          <svg className="absolute inset-0 w-full h-full z-10 pointer-events-none">
            {item.lines.map((line) => {
              const isActive = line.id === activeRouteId;
              const isFaded = activeRouteId && !isActive;
              const color = "var(--flash-primary, #F25C05)";
              const strokeWidth = isActive ? 4 : 2;
              const opacity = isFaded ? 0.3 : 1;
              const pts = line.points;

              if (pts.length === 0) return null;

              return (
                <g key={line.id} style={{ opacity, pointerEvents: 'auto' }} 
                   className="cursor-pointer"
                   onMouseEnter={() => setActiveRouteId(line.id)}
                   onMouseLeave={() => setActiveRouteId(null)}>
                  {pts.map((p, i) => {
                    if (i === pts.length - 1) return null;
                    const nextP = pts[i + 1];
                    return (
                      <g key={`segment-${i}`}>
                        {/* Hover hitbox (invisible thick line) */}
                        <line
                          x1={`${p.x * 100}%`} y1={`${p.y * 100}%`}
                          x2={`${nextP.x * 100}%`} y2={`${nextP.y * 100}%`}
                          stroke="transparent" strokeWidth={24}
                          strokeLinecap="round" style={{ pointerEvents: 'stroke' }}
                        />
                        {/* Outline/Glow */}
                        <line
                          x1={`${p.x * 100}%`} y1={`${p.y * 100}%`}
                          x2={`${nextP.x * 100}%`} y2={`${nextP.y * 100}%`}
                          stroke={color} strokeWidth={strokeWidth + 4}
                          strokeLinecap="round" opacity={0.3} style={{ pointerEvents: 'none' }}
                        />
                        {/* Core Line */}
                        <line
                          x1={`${p.x * 100}%`} y1={`${p.y * 100}%`}
                          x2={`${nextP.x * 100}%`} y2={`${nextP.y * 100}%`}
                          stroke={color} strokeWidth={strokeWidth}
                          strokeLinecap="round" style={{ pointerEvents: 'none' }}
                        />
                      </g>
                    );
                  })}
                  {/* Label */}
                  {pts.length > 0 && (
                    <svg x={`${pts[0].x * 100}%`} y={`${pts[0].y * 100}%`} style={{ overflow: 'visible', pointerEvents: 'none' }}>
                      <rect x={-14} y={-10} width={28} height={20} rx={6} fill="rgba(0,0,0,0.8)" stroke={color} strokeWidth={1.5} />
                      <text x={0} y={4} fill={isFaded ? "rgba(255,255,255,0.7)" : "white"} fontSize="12px" fontWeight="bold" textAnchor="middle">
                        {line.number}
                      </text>
                    </svg>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* 2. Routes Table */}
      {item.lines.length > 0 && (
        <div className="bg-flash-background border-t border-flash-border/50 overflow-hidden w-full flex flex-col">
          <div className="p-4 border-b border-flash-border/50 bg-black/20 flex items-center gap-3">
            <h3 className="font-bold text-lg flex items-center gap-2">
              <Layers className="w-5 h-5 text-flash-primary" />
              {t("scheme_routes")}
            </h3>
          </div>
          <div className="w-full overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="text-xs uppercase bg-black/40 text-flash-text-muted border-b border-flash-border/50">
                <tr>
                  <th className="px-4 py-3 w-12 text-center">#</th>
                  <th className="px-4 py-3">{t("scheme_route")}</th>
                  <th className="px-4 py-3 min-w-[200px]">{t("scheme_formations")}</th>
                  <th className="px-4 py-3 min-w-[200px]">{t("scheme_style")}</th>
                </tr>
              </thead>
              <tbody>
                {[...item.lines].sort((a,b) => (a.number||0) - (b.number||0)).map((line) => {
                  const route = routes.find(r => r.id === line.route_id);
                  const isActive = activeRouteId === line.id;
                  
                  return (
                    <tr 
                      key={line.id} 
                      className={`border-b border-flash-border/20 transition-colors cursor-pointer ${isActive ? 'bg-flash-primary/10' : 'hover:bg-white/5'}`}
                      onMouseEnter={() => setActiveRouteId(line.id)}
                      onMouseLeave={() => setActiveRouteId(null)}
                    >
                      <td className="px-4 py-3 text-center align-middle">
                        <div className="inline-flex items-center justify-center w-6 h-6 rounded-md font-black text-xs text-white shadow-md bg-flash-primary">
                          {line.number}
                        </div>
                      </td>
                      <td className="px-4 py-3 align-middle">
                        {route ? (
                          <Link href={`/route/${route.id}`} className="flex flex-col hover:opacity-80">
                            <span className="font-bold text-white hover:underline">{route.name}</span>
                            <span className="text-xs text-flash-text-muted uppercase font-bold tracking-widest">{route.grade} • {route.type}</span>
                          </Link>
                        ) : (
                          <span className="text-flash-text-muted italic">{t("scheme_unknown_route")}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-normal align-middle">
                        <div className="flex flex-wrap items-center gap-1">
                          {line.metadata?.formations?.map(f => (
                            <span key={f} className="text-[10px] px-2 py-0.5 rounded-md font-bold uppercase bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 whitespace-nowrap">
                              {tTags(f as any)}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-normal align-middle">
                        <div className="flex flex-wrap items-center gap-1">
                          {line.metadata?.styles?.map(s => (
                            <span key={s} className="text-[10px] px-2 py-0.5 rounded-md font-bold uppercase bg-purple-500/20 text-purple-400 border border-purple-500/30 whitespace-nowrap">
                              {tTags(s as any)}
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
