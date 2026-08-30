import { DescItemLike } from '@/components/document/types';
import { descriptionSanitizeConfig } from '@/components/document/sanitize';
import DOMPurify from 'isomorphic-dompurify';
import { useTranslations } from 'next-intl';

export function ReadOnlyText({ item }: { item: DescItemLike }) {
  const t = useTranslations('BetaDocs');

  return (
    <div className="w-full">
      {item.description ? (
        <div
          className="viewer-prose text-flash-text/90 leading-relaxed"
          dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(item.description, descriptionSanitizeConfig) }}
        />
      ) : (
        <span className="italic opacity-50 text-flash-text-muted">{t('no_description')}</span>
      )}
    </div>
  );
}
