import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import ChatClientLayout from './ChatClientLayout';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'Chat' });
  
  return {
    title: t('title')
  };
}

export default function ChatLayout({ children }: { children: React.ReactNode }) {
  return <ChatClientLayout>{children}</ChatClientLayout>;
}
