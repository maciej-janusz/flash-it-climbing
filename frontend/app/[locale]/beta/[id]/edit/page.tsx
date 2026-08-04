import { betaApi } from "@/lib/api/betaApi";
import { notFound } from "next/navigation";
import { BetaEditor } from "@/components/betadocs/BetaEditor";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";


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
