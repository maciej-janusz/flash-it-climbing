import Link from 'next/link';
import { useTranslations } from 'next-intl';

export default function NotFound() {
  const t = useTranslations('NotFound');
  return (
    <div className="flex flex-col items-center justify-center min-h-[70vh] px-4 text-center">
      <h1 className="text-6xl font-black text-flash-primary mb-4">404</h1>
      <p className="text-xl text-flash-text-muted mb-8">{t('route_not_found')}</p>
      <Link 
        href="/"
        className="px-6 py-3 bg-flash-primary text-black font-bold rounded-xl hover:bg-flash-primary/90 transition-colors"
      >
        {t('back_to_db')}
      </Link>
    </div>
  );
}
