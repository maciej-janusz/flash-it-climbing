import Link from "next/link";
import { Plus, Mountain, MapPin } from "lucide-react";
import { FeatureCard } from "@/components/home/FeatureCard";

export default function HomePage() {
  const features = [
    { title: "Niesamowite Rejony", desc: "Tysiące zweryfikowanych miejsc wspinaczkowych.", icon: <Mountain className="w-8 h-8 text-flash-primary" /> },
    { title: "Precyzyjne Mapy", desc: "Zawsze trafisz pod właściwy sektor.", icon: <MapPin className="w-8 h-8 text-flash-primary" /> },
    { title: "Społeczność", desc: "Dziel się z innymi swoimi przejściami.", icon: <Mountain className="w-8 h-8 text-flash-primary" /> }
  ];

  return (
    <div className="flex flex-1 flex-col gap-12">
      <section className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-[#101010] to-[#050505] p-8 md:p-16 border border-white/5 shadow-2xl">
        {/* Dynamic Background Elements */}
        <div className="absolute top-0 right-0 -translate-y-1/2 translate-x-1/4 w-[30rem] h-[30rem] bg-flash-primary/20 blur-[120px] rounded-full animate-float mix-blend-screen" />
        <div className="absolute bottom-0 left-0 translate-y-1/3 -translate-x-1/4 w-[25rem] h-[25rem] bg-flash-accent/15 blur-[100px] rounded-full animate-float-delayed mix-blend-screen" />
        
        {/* Subtle Grid Overlay for texture */}
        <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 mix-blend-overlay" />
        
        <div className="relative z-10 max-w-2xl">
          <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight mb-6 leading-tight">
            Twoja kolejna <span className="text-flash-primary text-glow inline-block hover:scale-105 transition-transform duration-500">życiówka</span> zaczyna się tutaj.
          </h1>
          <p className="text-lg md:text-xl text-flash-text-muted mb-10 leading-relaxed font-light">
            Odkrywaj ukryte sektory, analizuj ruchy z BetaDocs i śledź swoje projekty w całkowicie nowym, zapierającym dech standardzie.
          </p>
          <div className="flex flex-wrap gap-4">
            <Link href="/add-route" className="px-8 py-4 bg-gradient-to-r from-flash-primary to-flash-accent hover:from-flash-primary-hover hover:to-flash-primary text-black font-extrabold rounded-2xl transition-all duration-300 shadow-[0_0_40px_-10px_rgba(242,92,5,0.6)] hover:shadow-[0_0_60px_-10px_rgba(242,92,5,0.8)] active:scale-95 flex items-center gap-2">
              <Plus className="w-5 h-5" /> Rozpocznij projekt
            </Link>
            <Link href="/explore" className="px-8 py-4 bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 text-white font-bold rounded-2xl transition-all duration-300 active:scale-95 backdrop-blur-md">
              Eksploruj rejony
            </Link>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {features.map((item, i) => (
          <FeatureCard 
            key={i}
            title={item.title}
            desc={item.desc}
            icon={item.icon}
            delay={(i + 1) * 100}
          />
        ))}
      </div>
    </div>
  );
}

