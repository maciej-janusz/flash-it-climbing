import type { ReactNode } from "react";
import Image from "next/image";
import { Link } from "@/i18n/routing";
import { GlassCard } from "@/components/ui/GlassCard";
import { Search, ArrowLeft, ArrowRight, PenLine, Play, ExternalLink } from "lucide-react";

/** A walkthrough video on YouTube; the card links out rather than embedding a player. */
interface GuideVideo {
  href: string;
  thumbnail: string;
  title: string;
  description: string;
  cta: string;
}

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
  video?: GuideVideo;
}

export function CreationGuide({ icon, title, subtitle, steps, editingTitle, editingDesc, exploreHref, exploreCta, backToCreateLabel, video }: CreationGuideProps) {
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

      {/* Between the steps and the editor description: the steps say where to start, the
          video shows what comes next in motion, and the text below it then reads as a
          reference for what was just seen. */}
      {video && (
        <a
          href={video.href}
          target="_blank"
          rel="noopener noreferrer"
          className="group block glass-card rounded-[2rem] overflow-hidden animate-fade-in focus:outline-none focus-visible:ring-2 focus-visible:ring-flash-primary/60"
        >
          <div className="relative aspect-video overflow-hidden">
            <Image
              src={video.thumbnail}
              alt=""
              fill
              sizes="(min-width: 672px) 640px, 100vw"
              className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-flash-bg/80 via-flash-bg/20 to-transparent" />
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="w-16 h-16 rounded-full bg-flash-primary text-flash-bg flex items-center justify-center shadow-flash-glow transition-transform duration-300 group-hover:scale-110">
                <Play className="w-7 h-7 translate-x-0.5" fill="currentColor" />
              </span>
            </span>
          </div>
          <div className="p-5 md:p-6 flex flex-col gap-1.5">
            <h2 className="text-lg md:text-xl font-bold text-white">{video.title}</h2>
            <p className="text-sm text-flash-text-muted leading-relaxed">{video.description}</p>
            <span className="mt-2 inline-flex items-center gap-1.5 text-flash-primary font-black text-sm uppercase tracking-tighter">
              {video.cta} <ExternalLink className="w-4 h-4" />
            </span>
          </div>
        </a>
      )}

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
