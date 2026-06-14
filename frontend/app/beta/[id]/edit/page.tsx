import { notFound } from "next/navigation";
import { getBeta } from "@/lib/api";
import { BetaEditor } from "@/components/betadocs/BetaEditor";

export default async function BetaEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  const beta = await getBeta(resolvedParams.id);

  if (!beta) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-flash-bg">
      <BetaEditor betaId={beta._id || beta.id} initialName={beta.name} initialItems={beta.items} authorId={beta.author_id} />
    </div>
  );
}
