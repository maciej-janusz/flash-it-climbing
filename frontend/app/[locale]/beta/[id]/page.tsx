import { betaApi } from "@/lib/api/betaApi";
import { notFound } from "next/navigation";
import { BetaViewer } from "@/components/betadocs/BetaViewer";

export default async function BetaViewPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  const beta = await betaApi.getBeta(resolvedParams.id);

  if (!beta) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-flash-bg">
      <BetaViewer 
        name={beta.name} 
        items={beta.items} 
        routeId={beta.route_id} 
        betaId={beta.id}
        authorId={beta.author_id}
        authorName={beta.author_name}
        authorPicture={beta.author_picture}
        initialLikesCount={beta.likes_count}
        initialIsLikedByMe={beta.is_liked_by_me}
        updatedAt={beta.updated_at}
      />
    </div>
  );
}
