import { DescItemLike } from '@/components/document/types';
import { descriptionSanitizeConfig } from '@/components/document/sanitize';
import { rewriteMentionHtml } from '@/components/document/cells/text/mentionHtml';
import { toSectionSummaries } from '@/components/document/cells/text/suggestion';
import DOMPurify from 'isomorphic-dompurify';
import { useTranslations } from 'next-intl';

export function ReadOnlyText({ item, allItems }: { item: DescItemLike; allItems?: { id: string; item_type: string }[] }) {
  const t = useTranslations('BetaDocs');

  const html = item.description
    ? rewriteMentionHtml(item.description, toSectionSummaries(allItems ?? []))
    : '';

  return (
    <div className="w-full">
      {html ? (
        <div
          className="viewer-prose text-flash-text/90 leading-relaxed"
          dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(html, descriptionSanitizeConfig) }}
        />
      ) : (
        <span className="italic opacity-50 text-flash-text-muted">{t('no_description')}</span>
      )}
    </div>
  );
}
