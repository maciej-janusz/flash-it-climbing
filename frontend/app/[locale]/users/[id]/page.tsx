import { authApi } from "@/lib/api/authApi";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { ProfileHeader } from "@/components/profile/ProfileHeader";
import { ProfileStats } from "@/components/profile/ProfileStats";
import { PublicPublications } from "@/components/profile/PublicPublications";
import type { Metadata } from "next";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://flash-it-climbing.com";

// ISR: no ids are prerendered at build time; each page is cached on its first visit and
// re-rendered in the background at most every 60 s. Writes made from the browser purge the
// cache straight away (see app/api/revalidate/route.ts), so edits show up on the next load.
export const revalidate = 60;

export function generateStaticParams() {
  return [];
}

interface PublicProfilePageProps {
  params: Promise<{ id: string; locale: string }>;
}

export async function generateMetadata({ params }: PublicProfilePageProps): Promise<Metadata> {
  const { id, locale } = await params;
  const [user, t] = await Promise.all([
    authApi.getPublicUser(id),
    getTranslations({ locale, namespace: "PublicProfile" }),
  ]);

  if (!user) {
    return { title: "User not found" };
  }

  const name = user.full_name;
  const description = t("meta_description", { name });

  return {
    title: name,
    description,
    openGraph: {
      type: "profile",
      title: `${name} — Flash It`,
      description,
      images: user.picture ? [{ url: user.picture }] : undefined,
    },
    alternates: {
      canonical: `${SITE_URL}/${locale}/users/${user.id}`,
      languages: {
        pl: `${SITE_URL}/pl/users/${user.id}`,
        en: `${SITE_URL}/en/users/${user.id}`,
      },
    },
  };
}

export default async function PublicProfilePage({ params }: PublicProfilePageProps) {
  const { id, locale } = await params;
  setRequestLocale(locale);
  const user = await authApi.getPublicUser(id);

  if (!user) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-flash-bg text-white pt-8 pb-12">
      <div className="max-w-7xl mx-auto px-4 md:px-8">
        <ProfileHeader user={user} locale={locale} />

        <ProfileStats user={user} />

        <PublicPublications userId={user.id} />
      </div>
    </div>
  );
}
