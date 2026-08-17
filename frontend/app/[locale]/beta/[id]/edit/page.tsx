import { betaApi } from "@/lib/api/betaApi";
import { notFound, redirect } from "next/navigation";
import { BetaEditor } from "@/components/betadocs/BetaEditor";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { serverApi } from "@/lib/api/serverApi";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'BetaDocs' });
  return { title: t('edit_beta') };
}
export default async function BetaEditorPage({ params }: { params: Promise<{ id: string; locale: string }> }) {
  const resolvedParams = await params;
  const beta = await betaApi.getBeta(resolvedParams.id);

  if (!beta) {
    notFound();
  }

  let currentUser: { id: string; is_superuser: boolean } | null = null;
  try {
    const res = await serverApi("/auth/users/me");
    currentUser = await res.json();
  } catch {
    // unauthenticated — ProtectedRoute handles the redirect
  }

  if (currentUser && currentUser.id !== beta.author_id && !currentUser.is_superuser) {
    redirect(`/${resolvedParams.locale}/beta/${resolvedParams.id}`);
  }

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-flash-bg">
        <BetaEditor initialData={beta} />
      </div>
    </ProtectedRoute>
  );
}
