"use client";
import { betaApi } from "@/lib/betaApi";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/providers/AuthContext";
import { chatApi } from "@/lib/chatApi";
import { Loader2 } from "lucide-react";
import { useRouter } from "@/i18n/routing";
import { ProfileCard } from "@/components/profile/ProfileCard";
import { ProfileBetasTabs } from "@/components/profile/ProfileBetasTabs";

export default function ProfilePage() {
  const { user, loading: authLoading, refreshUser } = useAuth();
  const router = useRouter();

  const [betas, setBetas] = useState<any[]>([]);
  const [likedBetas, setLikedBetas] = useState<any[]>([]);
  const [conversations, setConversations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/");
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    async function loadBetas() {
      if (!user) return;
      try {
        setLoading(true);
        // Using limit=20 as default
        const [myBetasData, likedBetasData, convsData] = await Promise.all([
          betaApi.getMyBetas(1, 20),
          betaApi.getLikedBetas(1, 20),
          chatApi.getConversations(),
        ]);
        setBetas(myBetasData);
        setLikedBetas(likedBetasData);
        setConversations(convsData);
      } catch (err) {
        console.error("Failed to load user betas:", err);
      } finally {
        setLoading(false);
      }
    }

    if (user) {
      loadBetas();
    }
  }, [user]);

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

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-flash-primary" />
          </div>
        ) : (
          <ProfileBetasTabs betas={betas} likedBetas={likedBetas} conversations={conversations} currentUserId={user?.id} />
        )}
      </div>
    </div>
  );
}
