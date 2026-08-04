import { topoApi } from "@/lib/api/topoApi";
import { notFound } from "next/navigation";
import { TopoViewer } from "@/components/topo/TopoViewer";

export default async function TopoViewPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  const topo = await topoApi.getTopo(resolvedParams.id);

  if (!topo) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-flash-bg">
      <TopoViewer 
        name={topo.name} 
        items={topo.items} 
        cragId={topo.crag_id} 
        topoId={topo.id}
        authorId={topo.author_id}
        authorName={topo.author_name}
        authorPicture={topo.author_picture}
        initialLikesCount={topo.likes_count}
        initialIsLikedByMe={topo.is_liked_by_me}
        updatedAt={topo.updated_at}
      />
    </div>
  );
}
