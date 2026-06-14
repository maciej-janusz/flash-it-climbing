"use client";

import Link from "next/link";
import { Video } from "lucide-react";
import { useAuth } from "@/components/providers/AuthContext";

interface BetaCardProps {
  beta: {
    _id: string;
    name: string;
    author_id: string;
    thumbnail_url?: string;
    items?: any[];
  };
}

export function BetaCard({ beta }: BetaCardProps) {
  const { user } = useAuth();
  const isOwner = user && (beta.author_id === user.id);

  return (
    <div className="glass-card p-6 rounded-3xl flex flex-col hover:bg-white/5 transition-all group">
      {beta.thumbnail_url ? (
        <div className="w-full h-32 rounded-xl mb-4 bg-black/20 overflow-hidden relative border border-white/5">
          <img src={beta.thumbnail_url} alt={beta.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
        </div>
      ) : (
        <div className="w-full h-32 rounded-xl mb-4 bg-black/20 flex items-center justify-center border border-white/5">
          <Video className="w-8 h-8 text-white/10" />
        </div>
      )}
      <h3 className="text-xl font-bold text-white mb-2">{beta.name}</h3>
      <p className="text-flash-text-muted text-sm mb-6 flex-1">
        {beta.items?.length || 0} sekcji
      </p>
      <div className="flex items-center gap-3">
        {isOwner && (
          <Link href={`/beta/${beta._id}/edit`} className="flex-1 text-center py-3 bg-flash-bg-secondary text-flash-text hover:bg-flash-primary/20 hover:text-flash-primary font-bold rounded-xl transition-colors text-sm">
            Edytuj
          </Link>
        )}
        <Link href={`/beta/${beta._id}`} className="flex-1 text-center py-3 bg-white/10 hover:bg-white/20 text-white font-bold rounded-xl transition-colors text-sm">
          Zobacz
        </Link>
      </div>
    </div>
  );
}
