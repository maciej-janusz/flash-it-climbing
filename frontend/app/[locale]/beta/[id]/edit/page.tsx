import { betaApi } from "@/lib/api/betaApi";
import { notFound } from "next/navigation";
import { BetaEditor } from "@/components/betadocs/BetaEditor";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'BetaDocs' });
  return { title: t('edit_beta') };
}
export default async function BetaEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  const beta = await betaApi.getBeta(resolvedParams.id);

  if (!beta) {
    notFound();
  }

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-flash-bg">
        <BetaEditor initialData={beta} />
      </div>
    </ProtectedRoute>
  );
}
