import { CreateHub } from "@/components/create/CreateHub";
import { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Create" });
  return { title: t("title") };
}

export default function CreatePage() {
  return <CreateHub />;
}
