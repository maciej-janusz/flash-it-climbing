import { serverApi } from "@/lib/api/serverApi";
import { ProfileSetupClientForm } from "./ProfileSetupClientForm";
import type { TagOut } from "@/types/api";
import { getLocale, getTranslations } from "next-intl/server";
import { Metadata } from 'next';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'ProfileSetup' });
  return { title: t('title') };
}

export default async function ProfileSetupPage() {
  const locale = await getLocale();
  let tags: TagOut[] = [];
  
  try {
    const res = await serverApi("/v1/metadata/tags", {
      headers: { "Accept-Language": locale },
    });
    tags = await res.json();
  } catch (err) {
    console.error("Failed to fetch tags", err);
  }

  return (
    <ProfileSetupClientForm tags={tags} />
  );
}
