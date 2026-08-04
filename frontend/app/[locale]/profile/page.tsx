"use client";

import { useEffect } from "react";
import { useAuth } from "@/components/providers/AuthContext";
import { Loader2 } from "lucide-react";
import { useRouter } from "@/i18n/routing";
import { ProfileCard } from "@/components/profile/ProfileCard";
import { ProfileBetasTabs } from "@/components/profile/ProfileBetasTabs";

export default function ProfilePage() {
  const { user, loading: authLoading, refreshUser } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/");
    }
  }, [user, authLoading, router]);

  if (authLoading || (!authLoading && !user)) {
    return (
      <div className="min-h-screen flex items-center justify-center pt-24 bg-flash-bg text-white">
        <Loader2 className="w-10 h-10 animate-spin text-flash-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-flash-bg text-white pt-24 pb-12">
      <div className="max-w-7xl mx-auto px-4 md:px-8">
        <ProfileCard user={user} refreshUser={refreshUser} />
        <ProfileBetasTabs currentUserId={user?.id} />
      </div>
    </div>
  );
}
