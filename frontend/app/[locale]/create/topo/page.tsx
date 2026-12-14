import { CreationGuide } from "@/components/create/CreationGuide";
import { Layers } from "lucide-react";
import { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { TOPO_TUTORIAL_URL } from "@/lib/externalLinks";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Create" });
  return { title: t("guide_topo_title") };
}

export default async function CreateTopoGuidePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Create");

  return (
    <CreationGuide
      icon={<Layers className="w-7 h-7" />}
      title={t("guide_topo_title")}
      subtitle={t("guide_topo_subtitle")}
      steps={[t("guide_topo_step1"), t("guide_topo_step2"), t("guide_topo_step3")]}
      editingTitle={t("guide_topo_editing_title")}
      editingDesc={t("guide_topo_editing_desc")}
      exploreHref="/explore"
      exploreCta={t("guide_topo_explore_cta")}
      backToCreateLabel={t("back_to_create")}
      video={
        TOPO_TUTORIAL_URL
          ? {
              href: TOPO_TUTORIAL_URL,
              thumbnail: "/tutorial/topo-tutorial.jpg",
              title: t("guide_topo_video_title"),
              description: t("guide_topo_video_desc"),
              cta: t("guide_topo_video_cta"),
            }
          : undefined
      }
    />
  );
}
