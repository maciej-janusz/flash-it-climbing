"use client";
import { betaApi } from "@/lib/betaApi";
import { topoApi } from "@/lib/topoApi";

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

  const [myDocs, setMyDocs] = useState<any[]>([]);
  const [likedDocs, setLikedDocs] = useState<any[]>([]);
  const [conversations, setConversations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/");
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    async function loadDocs() {
      if (!user) return;
      try {
        setLoading(true);
        // Fetch betas and topos
        const [myBetasData, likedBetasData, myToposData, likedToposData, convsData] = await Promise.all([
          betaApi.getMyBetas(1, 20),
          betaApi.getLikedBetas(1, 20),
          topoApi.getMyTopos(1, 20),
          topoApi.getLikedTopos(1, 20),
          chatApi.getConversations(),
        ]);
        
        const getTimestamp = (doc: any) => {
          if (doc.created_at) return new Date(doc.created_at).getTime();
          const id = doc.id || doc._id;
          if (id && typeof id === 'string' && id.length === 24) {
            return parseInt(id.substring(0, 8), 16) * 1000;
          }
          return 0;
        };

        // Add a type flag to distinguish them
        const betasWithType = myBetasData.map((b: any) => ({ ...b, docType: 'beta' }));
        const toposWithType = myToposData.map((t: any) => ({ ...t, docType: 'topo' }));
        const mergedMyDocs = [...betasWithType, ...toposWithType].sort((a, b) => getTimestamp(b) - getTimestamp(a));
        setMyDocs(mergedMyDocs);
        
        const likedBetasWithType = likedBetasData.map((b: any) => ({ ...b, docType: 'beta' }));
        const likedToposWithType = likedToposData.map((t: any) => ({ ...t, docType: 'topo' }));
        const mergedLikedDocs = [...likedBetasWithType, ...likedToposWithType].sort((a, b) => getTimestamp(b) - getTimestamp(a));
        setLikedDocs(mergedLikedDocs);
        
        setConversations(convsData);
      } catch (err) {
        console.error("Failed to load user documents:", err);
      } finally {
        setLoading(false);
      }
    }

    if (user) {
      loadDocs();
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
          <ProfileBetasTabs betas={myDocs} likedBetas={likedDocs} conversations={conversations} currentUserId={user?.id} />
        )}
      </div>
    </div>
  );
}
