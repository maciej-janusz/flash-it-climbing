import { betaApi } from "@/lib/api/betaApi";
import { topoApi } from "@/lib/api/topoApi";
import { getTranslations } from "next-intl/server";
import { PublicDocsSection } from "./PublicDocsSection";

interface PublicPublicationsProps {
  userId: string;
}

export async function PublicPublications({ userId }: PublicPublicationsProps) {
  const t = await getTranslations("PublicProfile");

  const [betas, topos] = await Promise.all([
    betaApi.getUserBetas(userId),
    topoApi.getUserTopos(userId)
  ]);

  if (betas.length === 0 && topos.length === 0) {
    return (
      <div className="mt-12 max-w-4xl mx-auto glass-card p-12 text-center rounded-3xl">
        <p className="text-flash-text-muted text-lg">{t('no_publications')}</p>
      </div>
    );
  }

  const loadMoreLabel = t('load_more');
  const loadingLabel = t('loading_more');

  return (
    <div className="mt-12 space-y-12 max-w-4xl mx-auto p-6 md:p-8">
      {topos.length > 0 && (
        <section>
          <h2 className="text-2xl font-black text-white mb-6 tracking-tight uppercase">{t('published_topos')}</h2>
          <PublicDocsSection
            userId={userId}
            docType="topo"
            initialDocs={topos}
            loadMoreLabel={loadMoreLabel}
            loadingLabel={loadingLabel}
          />
        </section>
      )}

      {betas.length > 0 && (
        <section>
          <h2 className="text-2xl font-black text-white mb-6 tracking-tight uppercase">{t('published_betas')}</h2>
          <PublicDocsSection
            userId={userId}
            docType="beta"
            initialDocs={betas}
            loadMoreLabel={loadMoreLabel}
            loadingLabel={loadingLabel}
          />
        </section>
      )}
    </div>
  );
}
