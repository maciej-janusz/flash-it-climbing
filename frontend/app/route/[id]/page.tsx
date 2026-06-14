import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Video, Mountain, TrendingUp } from "lucide-react";
import { getRoute, getRouteBetas } from "@/lib/api";
import { CreateBetaButton } from "@/components/route/CreateBetaButton";
import { BetaCard } from "@/components/route/BetaCard";
import { CreateBetaEmptyState } from "@/components/route/CreateBetaEmptyState";
import { RouteHero } from "@/components/route/RouteHero";
import { RouteInfoGrid } from "@/components/route/RouteInfoGrid";
import { Metadata } from "next";

type Props = {
  params: Promise<{ id: string }>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params;
  const route = await getRoute(params.id);
  
  if (!route) {
    return {
      title: "Droga nie znaleziona - FlashIt",
    };
  }

  return {
    title: `${route.name} (${route.grade}) - FlashIt`,
    description: `Poznaj patenty (BetaDocs) i przejścia dla drogi ${route.name} o wycenie ${route.grade} w rejonie ${route.crag_name}.`,
  };
}

export default async function RouteDetailPage(props: Props) {
  const params = await props.params;
  const { id } = params;
  
  const [route, betas] = await Promise.all([
    getRoute(id),
    getRouteBetas(id).catch(() => [])
  ]);

  if (!route) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
        <h1 className="text-4xl font-black text-white mb-4">404</h1>
        <p className="text-xl text-flash-text-muted mb-8">Nie znaleźliśmy takiej drogi.</p>
        <Link href="/" className="px-8 py-3 bg-flash-primary text-black font-bold rounded-2xl hover:scale-105 transition-all">
          Wróć do strony głównej
        </Link>
      </div>
    );
  }

  const betasNames = betas.map((b: any) => b.name);

  return (
    <div className="max-w-4xl mx-auto py-12 px-4">
      <Link href={`/crag/${route.crag_id}`} className="inline-flex items-center gap-2 text-flash-text-muted hover:text-flash-primary transition-colors mb-8 font-bold group">
        <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" /> Powrót
      </Link>

      <div className="animate-fade-in space-y-8">
        <RouteHero route={route} />
        <RouteInfoGrid route={route} />

        {/* BetaDocs Section */}
        <div className="pt-8 space-y-8 animate-slide-up" style={{ animationDelay: "200ms" }}>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <h2 className="text-3xl md:text-4xl font-black text-white flex items-center gap-3">
                BetaDocs <span className="text-xs px-3 py-1 bg-flash-primary/20 text-flash-primary rounded-full uppercase tracking-widest">BETA</span>
              </h2>
              <p className="text-flash-text-muted mt-2 text-lg">Patenty, przejścia i wskazówki od wspinaczy dla wspinaczy.</p>
            </div>
            
            <CreateBetaButton route={route} betasNames={betasNames} />
          </div>
          
          {betas.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {betas.map((beta: any) => (
                <BetaCard key={beta._id} beta={beta} />
              ))}
            </div>
          ) : (
            <div className="glass-card p-12 md:p-20 rounded-[3rem] text-center border-dashed border-2 border-white/10 flex flex-col items-center justify-center bg-black/20">
               <div className="w-24 h-24 rounded-full bg-white/5 flex items-center justify-center mb-6">
                 <Video className="w-10 h-10 text-flash-text-disabled" />
               </div>
               <h3 className="text-2xl font-black text-white mb-3">Brak materiałów wideo</h3>
               <p className="text-flash-text-muted text-lg max-w-lg mb-8 leading-relaxed">
                 Bądź pierwszym, który nagra i rozrysuje patent (betę) na tę drogę. Pomożesz w ten sposób innym wspinaczom pokonać trudności!
               </p>
               <CreateBetaEmptyState route={route} betasNames={betasNames} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
