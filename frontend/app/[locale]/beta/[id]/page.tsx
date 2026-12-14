import { betaApi } from "@/lib/api/betaApi";
import { notFound } from "next/navigation";
import { BetaViewer } from "@/components/betadocs/BetaViewer";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://flash-it-climbing.com";

// ISR: no ids are prerendered at build time; each page is cached on its first visit and
// re-rendered in the background at most every 60 s. Writes made from the browser purge the
// cache straight away (see app/api/revalidate/route.ts), so edits show up on the next load.
export const revalidate = 60;

export function generateStaticParams() {
  return [];
}

type Props = {
  params: Promise<{ id: string; locale: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id, locale } = await params;
  const [beta, t] = await Promise.all([
    betaApi.getBeta(id),
    getTranslations({ locale, namespace: "BetaDocs" }),
  ]);

  if (!beta) {
    return { title: "Beta not found" };
  }

  const description = t("meta_description", {
    route: beta.name,
    author: beta.author_name,
  });

  return {
    title: beta.name,
    description,
    openGraph: {
      type: "article",
      title: `${beta.name} — Flash It`,
      description,
    },
    alternates: {
      canonical: `${SITE_URL}/${locale}/beta/${beta.id}`,
      languages: {
        pl: `${SITE_URL}/pl/beta/${beta.id}`,
        en: `${SITE_URL}/en/beta/${beta.id}`,
      },
    },
  };
}

export default async function BetaViewPage({ params }: Props) {
  const { id, locale } = await params;
  setRequestLocale(locale);
  const beta = await betaApi.getBeta(id);

  if (!beta) {
    notFound();
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    name: beta.name,
    author: {
      "@type": "Person",
      name: beta.author_name
    },
    ...(beta.updated_at ? { dateModified: beta.updated_at } : {}),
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
        initialCommentsCount={beta.comments_count}
        updatedAt={beta.updated_at}
      />
    </div>
  );
}
