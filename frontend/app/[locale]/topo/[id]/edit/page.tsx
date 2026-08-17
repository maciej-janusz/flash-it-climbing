import { topoApi } from "@/lib/api/topoApi";
import { TopoEditor } from "@/components/topo/TopoEditor";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { notFound, redirect } from "next/navigation";
import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { serverApi } from "@/lib/api/serverApi";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'Topo' });
  return { title: t('edit_topo') };
}
export default async function TopoEditPage({ params }: { params: Promise<{ id: string; locale: string }> }) {
  const resolvedParams = await params;
  const topo = await topoApi.getTopo(resolvedParams.id);

  if (!topo) {
    notFound();
  }

  let currentUser: { id: string; is_superuser: boolean } | null = null;
  try {
    const res = await serverApi("/auth/users/me");
    currentUser = await res.json();
  } catch {
    // unauthenticated — ProtectedRoute handles the redirect
  }

  if (currentUser && currentUser.id !== topo.author_id && !currentUser.is_superuser) {
    redirect(`/${resolvedParams.locale}/topo/${resolvedParams.id}`);
  }

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-flash-bg">
        <TopoEditor initialData={topo} />
      </div>
    </ProtectedRoute>
  );
}
