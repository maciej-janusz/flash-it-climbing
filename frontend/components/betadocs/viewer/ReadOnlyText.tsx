import React from 'react';
import { RouteDesc } from '@/types/betadocs';

export function ReadOnlyText({ item }: { item: RouteDesc }) {
  return (
    <div className="glass-card p-6 md:p-8 rounded-3xl">
      {item.description ? (
        <div 
          className="viewer-prose text-flash-text/90 leading-relaxed"
          dangerouslySetInnerHTML={{ __html: item.description }} 
        />
      ) : (
        <span className="italic opacity-50 text-flash-text-muted">Brak opisu...</span>
      )}
    </div>
  );
}
