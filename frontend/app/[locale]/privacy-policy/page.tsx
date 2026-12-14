import { getTranslations, setRequestLocale } from "next-intl/server";
import { GlassCard } from "@/components/ui/GlassCard";
import type { Metadata } from "next";

type LegalSection = { heading: string; body: string };

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Legal" });
  return {
    title: t("privacy_meta_title"),
    description: t("privacy_meta_description"),
  };
}

export default async function PrivacyPolicyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Legal");
  const sections = t.raw("privacy_sections") as LegalSection[];

  return (
    <div className="max-w-3xl mx-auto py-12">
      <header className="mb-10 text-center animate-fade-in">
        <h1 className="text-4xl md:text-5xl font-black text-white mb-3 tracking-tight">
          {t("privacy_heading")}
        </h1>
        <p className="text-flash-text-disabled text-sm">{t("privacy_updated")}</p>
      </header>

      <GlassCard className="md:p-10">
        <p className="text-flash-text/90 leading-relaxed mb-8">{t("privacy_intro")}</p>
        <div className="flex flex-col gap-8">
          {sections.map((section, i) => (
            <section key={i}>
              <h2 className="text-xl font-bold text-white mb-2">{section.heading}</h2>
              {section.body.split("\n").map((paragraph, j) => (
                <p key={j} className="text-flash-text-muted leading-relaxed mb-2 last:mb-0">
                  {paragraph}
                </p>
              ))}
            </section>
          ))}
        </div>
      </GlassCard>
    </div>
  );
}
