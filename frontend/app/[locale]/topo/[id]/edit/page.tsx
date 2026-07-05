import { topoApi } from "@/lib/topoApi";
import { TopoEditor } from "@/components/topo/TopoEditor";
import { getTranslations } from "next-intl/server";
import { Metadata } from "next";
import { Link } from "@/i18n/routing";


type Props = {
  params: Promise<{ id: string; locale: string }>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params;
  const topo = await topoApi.getTopo(params.id);
  
  if (!topo) {
    return { title: "Topo not found - FlashIt" };
  }

  return { title: `Edit ${topo.name} - FlashIt` };
}

export default async function TopoEditPage(props: Props) {
  const params = await props.params;
  const { id } = params;
  const t = await getTranslations('BetaDocs');
  
  const topo = await topoApi.getTopo(id);

  if (!topo) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
        <h1 className="text-4xl font-black text-white mb-4">404</h1>
        <p className="text-xl text-flash-text-muted">Przewodnik nie istnieje.</p>
        <Link href="/explore" className="mt-8 px-6 py-2 bg-flash-primary text-black rounded-lg font-bold">
          {t('header_back')}
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-flash-bg">
      <TopoEditor initialData={topo} />
    </div>
  );
}
