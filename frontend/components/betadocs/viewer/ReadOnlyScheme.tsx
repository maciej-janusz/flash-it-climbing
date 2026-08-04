import React, { useRef, useEffect } from 'react';
import { RouteScheme } from '@/types/betadocs';
import { renderHoldsOnCanvas } from "@/lib/utils/canvas";
import { useTranslations } from 'next-intl';

export function ReadOnlyScheme({ item }: { item: RouteScheme }) {
  const t = useTranslations('BetaDocs');
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!item.holds || item.holds.length === 0) return;
    
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const img = container.querySelector('img');
    if (!img) return;

    const render = () => {
      canvas.width = img.clientWidth;
      canvas.height = img.clientHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        renderHoldsOnCanvas(ctx, item.holds, canvas.width, canvas.height, null);
      }
    };

    if (img.complete) {
      render();
    } else {
      img.addEventListener('load', render);
    }
    
    window.addEventListener('resize', render);
    return () => {
      window.removeEventListener('resize', render);
      img.removeEventListener('load', render);
    };
  }, [item.holds, item.image_url]);

  if (!item.image_url) {
    return <div className="p-8 text-center text-flash-text-muted">{t('no_scheme_image')}</div>;
  }

  return (
    <div ref={containerRef} className="relative w-full rounded-2xl overflow-hidden border border-white/10 bg-black/40">
      <img 
        src={item.image_url} 
        alt={t('scheme_alt')} 
        className="w-full h-auto block"
      />
      {item.canvas_url && (
        <img 
          src={item.canvas_url} 
          alt={t('drawings_alt')} 
          className="absolute top-0 left-0 w-full h-full object-cover pointer-events-none"
        />
      )}
      <canvas
        ref={canvasRef}
        className="absolute top-0 left-0 w-full h-full pointer-events-none"
      />
    </div>
  );
}
