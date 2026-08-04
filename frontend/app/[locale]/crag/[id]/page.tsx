import { routebaseApi } from "@/lib/api/routebaseApi";
import { Link } from "@/i18n/routing";
import { CragHeader } from "@/components/crag/CragHeader";
import { ArrowLeft } from "lucide-react";
import { CragTabs } from "@/components/crag/CragTabs";
import { getTranslations } from "next-intl/server";
import { topoApi } from "@/lib/api/topoApi";
import { Metadata } from "next";

type Props = {
  params: Promise<{ id: string }>
}

export const dynamic = 'force-dynamic';

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params;
  const crag = await routebaseApi.getCrag(params.id);
  
  if (!crag) {
    return {
      title: "Crag not found - FlashIt",
    };
  }

  return {
    title: `${crag.name} (${crag.country_name}) - FlashIt`,
    description: crag.description || `Explore climbing routes in ${crag.name}, ${crag.area}.`,
  };
}

export default async function CragDetailPage(props: Props) {
  const params = await props.params;
  const { id } = params;
  const t = await getTranslations('Crag');
  
  const [crag, routes, topos] = await Promise.all([
    routebaseApi.getCrag(id),
    routebaseApi.getRoutesByCrag(id).catch(() => []),
    topoApi.getCragTopos(id).catch(() => [])
  ]);

  if (!crag) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
        <h1 className="text-4xl font-black text-white mb-4">404</h1>
        <p className="text-xl text-flash-text-muted">{t('not_found')}</p>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto py-12 px-4">
      <Link href="/explore" className="inline-flex items-center gap-2 text-flash-text-muted hover:text-flash-primary transition-colors mb-8 font-bold group">
        <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" /> {t('back')} 
      </Link>

      <div className="animate-fade-in space-y-12">
        <CragHeader crag={crag} />

        <CragTabs routes={routes} topos={topos} cragId={id} />
      </div>
    </div>
  );
}

