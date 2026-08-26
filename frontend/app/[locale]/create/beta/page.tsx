import { CreationGuide } from "@/components/create/CreationGuide";
import { BookOpen } from "lucide-react";
import { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Create" });
  return { title: t("guide_beta_title") };
}

export default async function CreateBetaGuidePage() {
  const t = await getTranslations("Create");

  return (
    <CreationGuide
      icon={<BookOpen className="w-7 h-7" />}
      title={t("guide_beta_title")}
      subtitle={t("guide_beta_subtitle")}
      steps={[t("guide_beta_step1"), t("guide_beta_step2"), t("guide_beta_step3")]}
      editingTitle={t("guide_beta_editing_title")}
      editingDesc={t("guide_beta_editing_desc")}
      exploreHref="/explore"
      exploreCta={t("guide_beta_explore_cta")}
      backToCreateLabel={t("back_to_create")}
    />
  );
}
