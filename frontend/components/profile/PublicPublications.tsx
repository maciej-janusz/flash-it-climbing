import { betaApi } from "@/lib/api/betaApi";
import { topoApi } from "@/lib/api/topoApi";
import { BetaCard } from "@/components/route/BetaCard";
import { TopoCard } from "@/components/topo/TopoCard";
import { getTranslations } from "next-intl/server";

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
        <p className="text-flash-text-muted text-lg">{t('no_publications') || "No publications yet."}</p>
      </div>
    );
  }

  return (
    <div className="mt-12 space-y-12 max-w-4xl mx-auto p-6 md:p-8">
      {topos.length > 0 && (
        <section>
          <h2 className="text-2xl font-black text-white mb-6 tracking-tight uppercase">{t('published_topos') || "Published Topos"}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            {topos.map((topo) => (
              <TopoCard key={topo.id} topo={topo} />
            ))}
          </div>
        </section>
      )}

      {betas.length > 0 && (
        <section>
          <h2 className="text-2xl font-black text-white mb-6 tracking-tight uppercase">{t('published_betas') || "Published Betas"}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            {betas.map((beta) => (
              <BetaCard key={beta.id} beta={beta as any} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
