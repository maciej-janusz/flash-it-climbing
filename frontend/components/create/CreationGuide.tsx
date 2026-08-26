import type { ReactNode } from "react";
import { Link } from "@/i18n/routing";
import { GlassCard } from "@/components/ui/GlassCard";
import { Search, ArrowLeft, ArrowRight, PenLine } from "lucide-react";

interface CreationGuideProps {
  icon: ReactNode;
  title: string;
  subtitle: string;
  steps: [string, string, string];
  editingTitle: string;
  editingDesc: string;
  exploreHref: string;
  exploreCta: string;
  backToCreateLabel: string;
}

export function CreationGuide({ icon, title, subtitle, steps, editingTitle, editingDesc, exploreHref, exploreCta, backToCreateLabel }: CreationGuideProps) {
  return (
    <div className="max-w-2xl mx-auto space-y-8 py-8 px-4">
      <Link
        href="/create"
        className="inline-flex items-center gap-2 text-flash-text-muted hover:text-white transition-colors text-sm font-bold uppercase tracking-widest"
      >
        <ArrowLeft className="w-4 h-4" /> {backToCreateLabel}
      </Link>

      <header className="animate-fade-in">
        <div className="w-14 h-14 rounded-2xl bg-flash-primary/10 flex items-center justify-center text-flash-primary mb-4">
          {icon}
        </div>
        <h1 className="text-4xl font-black text-white mb-2 tracking-tighter">{title}</h1>
        <p className="text-flash-text-muted font-medium">{subtitle}</p>
      </header>

      <GlassCard className="animate-fade-in">
        <ol className="space-y-6">
          {steps.map((step, i) => (
            <li key={i} className="flex items-start gap-4">
              <span className="flex-shrink-0 w-8 h-8 rounded-full bg-flash-primary/10 text-flash-primary font-black flex items-center justify-center text-sm">
                {i + 1}
              </span>
              <span className="text-white font-medium pt-1 flex items-center gap-2 flex-wrap">
                {i === 0 && <Search className="w-4 h-4 text-flash-primary" />}
                {step}
              </span>
            </li>
          ))}
        </ol>
      </GlassCard>

      <GlassCard className="animate-fade-in" title={editingTitle} icon={<PenLine className="w-5 h-5" />}>
        <p className="text-sm text-flash-text-muted leading-relaxed">{editingDesc}</p>
      </GlassCard>

      <Link
        href={exploreHref}
        className="inline-flex items-center gap-1.5 text-flash-primary font-black text-sm uppercase tracking-tighter hover:scale-105 transition-all animate-fade-in"
        style={{ animationDelay: "200ms" }}
      >
        {exploreCta} <ArrowRight className="w-4 h-4" />
      </Link>
    </div>
  );
}
