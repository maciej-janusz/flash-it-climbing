"use client";

import React from 'react';
import { BetaItem, RouteDesc, RouteMedia, RouteScheme } from '@/types/betadocs';
import { ArrowLeft, Edit2 } from 'lucide-react';
import { Link } from '@/i18n/routing';
import { useAuth } from '@/components/providers/AuthContext';
import { useTranslations } from 'next-intl';

import { BetaViewerCellRenderer } from './BetaViewerCellRenderer';

export function BetaViewer({ name, items, routeId, betaId, authorId, authorName }: { name: string; items: BetaItem[]; routeId: string; betaId: string; authorId: string; authorName?: string; }) {
  const { user } = useAuth();
  const isAuthor = user && (user.id === authorId || (user as any)._id === authorId);
  const t = useTranslations('BetaDocs');

  return (
    <div className="max-w-4xl mx-auto pt-24 pb-12 px-4 md:px-0">
      <div className="flex items-center justify-between mb-8">
        <Link href={`/route/${routeId}`} className="inline-flex items-center gap-2 text-flash-primary font-bold hover:underline">
          <ArrowLeft className="w-5 h-5" />
          {t('back_to_route')}
        </Link>
        
        {isAuthor && (
          <Link 
            href={`/beta/${betaId}/edit`} 
            className="inline-flex items-center gap-2 px-4 py-2 bg-flash-primary text-white rounded-xl font-bold hover:bg-flash-primary/90 transition-colors"
          >
            <Edit2 className="w-4 h-4" />
            {t('edit_beta')}
          </Link>
        )}
      </div>
      
      <div className="mb-12">
        <h1 className="text-4xl md:text-5xl font-black text-white mb-4 tracking-tight">{name}</h1>
        {authorName && (
          <div className="flex items-center gap-2 text-flash-text-muted">
            <span className="text-sm font-medium px-3 py-1 bg-white/5 rounded-full border border-white/10">
              {t('author')}: <span className="text-white">{authorName}</span>
            </span>
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <div className="glass-card p-12 text-center rounded-3xl">
          <p className="text-flash-text-muted text-lg">{t('no_sections')}</p>
        </div>
      ) : (
        <div className="space-y-8">
          {items.map((item, index) => {
            return <BetaViewerCellRenderer key={index} item={item} />;
          })}
        </div>
      )}

      <style jsx global>{`
        .viewer-prose p { margin-top: 0.25rem; margin-bottom: 0.25rem; }
        .viewer-prose h2 { font-size: 1.5rem; font-weight: 600; margin-top: 1rem; margin-bottom: 0.5rem; color: white; }
        .viewer-prose h3 { font-size: 1.25rem; font-weight: 500; margin-top: 1rem; margin-bottom: 0.5rem; color: white; }
        .viewer-prose ul { list-style-type: disc; padding-left: 1.5rem; margin-bottom: 0.5rem; }
        .viewer-prose ol { list-style-type: decimal; padding-left: 1.5rem; margin-bottom: 0.5rem; }
        .viewer-prose blockquote { border-left: 3px solid var(--flash-primary, #F25C05); padding-left: 1rem; font-style: italic; color: #A3A3A3; }
        .viewer-prose strong { color: white; font-weight: 600; }
      `}</style>
    </div>
  );
}
