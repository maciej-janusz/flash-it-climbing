import React from 'react';
import { RouteDesc } from '@/types/betadocs';
import DOMPurify from 'isomorphic-dompurify';

export function ReadOnlyText({ item }: { item: RouteDesc }) {
  return (
    <div className="w-full">
      {item.description ? (
        <div 
          className="viewer-prose text-flash-text/90 leading-relaxed"
          dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(item.description) }} 
        />
      ) : (
        <span className="italic opacity-50 text-flash-text-muted">Brak opisu...</span>
      )}
    </div>
  );
}
