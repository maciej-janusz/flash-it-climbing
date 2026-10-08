import { topoApi } from "@/lib/api/topoApi";
import { notFound } from "next/navigation";
import { TopoViewer } from "@/components/topo/TopoViewer";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://flash-it-climbing.com";

type Props = {
  params: Promise<{ id: string; locale: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id, locale } = await params;
  const [topo, t] = await Promise.all([
    topoApi.getTopo(id),
    getTranslations({ locale, namespace: "Topo" }),
  ]);

  if (!topo) {
    return { title: "Topo not found" };
  }

  const description = t("meta_description", { crag: topo.crag_id });

  return {
    title: topo.name,
    description,
    openGraph: {
      type: "article",
      title: `${topo.name} — Flash It`,
      description,
    },
    alternates: {
      canonical: `${SITE_URL}/${locale}/topo/${topo.id}`,
      languages: {
        pl: `${SITE_URL}/pl/topo/${topo.id}`,
        en: `${SITE_URL}/en/topo/${topo.id}`,
      },
    },
  };
}

export default async function TopoViewPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  const topo = await topoApi.getTopo(resolvedParams.id);

  if (!topo) {
    notFound();
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    name: topo.name,
    author: {
      "@type": "Person",
      name: topo.author_name
    },
    ...(topo.updated_at ? { dateModified: topo.updated_at } : {}),
    publisher: {
      "@type": "Organization",
      name: "Flash It"
    }
  };

  return (
    <div className="min-h-screen bg-flash-bg">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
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
        initialCommentsCount={topo.comments_count}
        updatedAt={topo.updated_at}
      />
    </div>
  );
}
