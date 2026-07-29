import { authApi } from "@/lib/authApi";
import { Suspense } from "react";
import { PublicUser } from "@/types/api";
import { getTranslations } from "next-intl/server";
import { User as UserIcon, MessageSquare } from "lucide-react";
import { Link } from "@/i18n/routing";
import { notFound } from "next/navigation";
import { ProfileHeader } from "@/components/profile/ProfileHeader";
import { ProfileStats } from "@/components/profile/ProfileStats";
import { PublicPublications } from "@/components/profile/PublicPublications";

interface PublicProfilePageProps {
  params: Promise<{ id: string; locale: string }>;
}

export default async function PublicProfilePage({ params }: PublicProfilePageProps) {
  const { id } = await params;
  const t = await getTranslations("PublicProfile");

  const user = await authApi.getPublicUser(id);

  if (!user) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-flash-bg text-white pt-24 pb-12">
      <div className="max-w-7xl mx-auto px-4 md:px-8">
        <Suspense fallback={<div className="h-64 flex items-center justify-center"><div className="w-8 h-8 border-4 border-flash-primary border-t-transparent rounded-full animate-spin"></div></div>}>
          <ProfileHeader user={user} t={t} />
        </Suspense>
        
        <Suspense fallback={<div className="h-64 flex items-center justify-center"><div className="w-8 h-8 border-4 border-flash-primary border-t-transparent rounded-full animate-spin"></div></div>}>
          <ProfileStats user={user} t={t} />
        </Suspense>

        <Suspense fallback={<div className="mt-12 h-64 flex items-center justify-center"><div className="w-8 h-8 border-4 border-flash-primary border-t-transparent rounded-full animate-spin"></div></div>}>
          <PublicPublications userId={user.id} />
        </Suspense>
      </div>
    </div>
  );
}
