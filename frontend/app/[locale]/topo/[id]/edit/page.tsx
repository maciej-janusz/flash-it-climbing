import { topoApi } from "@/lib/api/topoApi";
import { TopoEditor } from "@/components/topo/TopoEditor";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { notFound } from "next/navigation";


export default async function TopoEditPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  const topo = await topoApi.getTopo(resolvedParams.id);

  if (!topo) {
    notFound();
  }

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-flash-bg">
        <TopoEditor initialData={topo} />
      </div>
    </ProtectedRoute>
  );
}
