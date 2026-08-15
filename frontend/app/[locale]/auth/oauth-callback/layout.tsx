import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'Auth' });
  
  return {
    title: t('finalizing_login')
  };
}

export default function OAuthCallbackLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
