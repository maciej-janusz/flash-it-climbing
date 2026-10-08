import { Link } from "@/i18n/routing";
import { Plus } from "lucide-react";
import { getTranslations } from "next-intl/server";

export async function IndexCard() {

    const t = await getTranslations('Home');

    return (
      <section className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-flash-bg-secondary to-flash-bg p-8 md:p-16 border border-white/5 shadow-2xl">
        {/* Dynamic Background Elements */}
        <div className="absolute top-0 right-0 -translate-y-1/2 translate-x-1/4 w-[30rem] h-[30rem] bg-flash-primary/20 blur-[120px] rounded-full animate-float mix-blend-screen" />
        <div className="absolute bottom-0 left-0 translate-y-1/3 -translate-x-1/4 w-[25rem] h-[25rem] bg-flash-accent/15 blur-[100px] rounded-full animate-float-delayed mix-blend-screen" />
        
        {/* Subtle Grid Overlay for texture */}
        <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 mix-blend-overlay" />
        
        <div className="relative z-10 max-w-2xl">
          <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight mb-6 leading-tight">
            {t('hero_title_1')}<span className="text-flash-primary text-glow inline-block hover:scale-105 transition-transform duration-500">{t('hero_highlight')}</span>{t('hero_title_2')}
          </h1>
          <p className="text-lg md:text-xl text-flash-text-muted mb-10 leading-relaxed font-light">
            {t('hero_desc')}
          </p>
          <div className="flex flex-wrap gap-4">
            <Link href="/create" className="px-8 py-4 bg-gradient-to-r from-flash-primary to-flash-accent hover:from-flash-primary-hover hover:to-flash-primary text-black font-extrabold rounded-2xl transition-all duration-300 shadow-[0_0_40px_-10px_rgba(242,92,5,0.6)] hover:shadow-[0_0_60px_-10px_rgba(242,92,5,0.8)] active:scale-95 flex items-center gap-2">
              <Plus className="w-5 h-5" /> {t('start_creating')}
            </Link>
            <Link href="/explore" className="btn-secondary px-8 py-4 rounded-2xl text-lg backdrop-blur-md">
              {t('explore_areas')}
            </Link>
          </div>
        </div>
      </section>
    );
}