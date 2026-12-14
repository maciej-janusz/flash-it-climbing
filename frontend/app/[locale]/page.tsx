import { Mountain, MapPin, Share2 } from "lucide-react";
import { FeatureCard } from "@/components/home/FeatureCard";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { IndexCard } from "@/components/home/IndexCard";
import { RouteRecommendations } from "@/components/home/RouteRecommendations";
import type { Metadata } from "next";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://flash-it-climbing.com";

export async function generateMetadata(
  { params }: { params: Promise<{ locale: string }> }
): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Home" });
  return {
    title: t("meta_title"),
    description: t("meta_description"),
    alternates: {
      canonical: `${SITE_URL}/${locale}`,
      languages: {
        pl: `${SITE_URL}/pl`,
        en: `${SITE_URL}/en`,
      },
    },
  };
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('Home');

  const features = [
    { title: t('features_1_title'), desc: t('features_1_desc'), icon: <Mountain className="w-8 h-8 text-flash-primary" /> },
    { title: t('features_2_title'), desc: t('features_2_desc'), icon: <MapPin className="w-8 h-8 text-flash-primary" /> },
    { title: t('features_3_title'), desc: t('features_3_desc'), icon: <Share2 className="w-8 h-8 text-flash-primary" /> }
  ];

  return (
    <div className="flex flex-1 flex-col gap-12">
      <IndexCard />
      <RouteRecommendations />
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

