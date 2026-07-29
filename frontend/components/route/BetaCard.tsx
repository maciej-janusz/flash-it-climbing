"use client";
import { betaApi } from "@/lib/betaApi";

import { Link, usePathname } from "@/i18n/routing";
import { Video, Trash2, Loader2, Heart } from "lucide-react";
import { useAuth } from "@/components/providers/AuthContext";
import { useState } from "react";
import { useToast } from "@/hooks/useToast";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";

interface BetaCardProps {
  beta: {
    _id: string;
    id?: string;
    name: string;
    author_id: string;
    author_name: string;
    author_picture?: string;
    thumbnail_url?: string;
    items?: any[];
    likes_count?: number;
    is_liked_by_me?: boolean;
  };
}

export function BetaCard({ beta }: BetaCardProps) {
  const { user } = useAuth();
  const betaId = beta._id || beta.id || "";
  const isOwner = user && (beta.author_id === user.id || user.is_superuser);
  const [isDeleting, setIsDeleting] = useState(false);
  const toast = useToast();
  const t = useTranslations('Route');
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentUrl = `${pathname}${searchParams.toString() ? `?${searchParams.toString()}` : ''}`;

  const handleDelete = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (!window.confirm(t('delete_confirm'))) return;
    
    try {
      setIsDeleting(true);
      await betaApi.deleteBeta(betaId);
      toast.success(t('delete_success'));
      window.location.reload();
    } catch (err) {
      toast.error(t('delete_error'));
      setIsDeleting(false);
    }
  };

  return (
    <div className="glass-card p-6 rounded-3xl flex flex-col hover:bg-white/5 transition-all group relative overflow-hidden">
      {isOwner && (
        <button
          onClick={handleDelete}
          disabled={isDeleting}
          className="absolute top-8 right-8 z-20 p-2 bg-black/50 hover:bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-all disabled:opacity-50 shadow-lg backdrop-blur-sm"
          title={t('delete_beta_title')}
        >
          {isDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
        </button>
      )}
      {beta.thumbnail_url ? (
        <div className="w-full h-32 rounded-xl mb-4 bg-black/20 overflow-hidden relative border border-white/5">
          <div className="absolute top-0 left-0 z-10 px-3 py-1 bg-flash-primary text-black text-xs font-black tracking-widest rounded-tl-xl rounded-br-xl shadow-[2px_2px_10px_rgba(0,0,0,0.3)] uppercase">
            BETA
          </div>
          <img src={beta.thumbnail_url} alt={beta.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
        </div>
      ) : (
        <div className="w-full h-32 rounded-xl mb-4 bg-black/20 relative border border-white/5 overflow-hidden">
          <div className="absolute top-0 left-0 z-10 px-3 py-1 bg-flash-primary text-black text-xs font-black tracking-widest rounded-tl-xl rounded-br-xl shadow-[2px_2px_10px_rgba(0,0,0,0.3)] uppercase">
            BETA
          </div>
          <div className="absolute inset-0 flex items-center justify-center">
            <Video className="w-8 h-8 text-white/10" />
          </div>
        </div>
      )}
      <div className="flex items-start justify-between mb-1">
        <h3 className="text-xl font-bold text-white pr-2 truncate">{beta.name}</h3>
        {beta.likes_count !== undefined && (
          <div className="flex items-center gap-1 text-sm font-medium text-flash-text-muted">
            <Heart className={`w-4 h-4 ${beta.is_liked_by_me ? 'fill-flash-primary text-flash-primary' : ''}`} />
            <span className={beta.is_liked_by_me ? 'text-flash-primary' : ''}>{beta.likes_count}</span>
          </div>
        )}
      </div>
      <div className="flex flex-col gap-1 mb-6 flex-1">
        <div className="flex items-center gap-2">
          {beta.author_picture && (
            <img src={beta.author_picture} alt={beta.author_name} className="w-5 h-5 rounded-full object-cover border border-white/10" />
          )}
          <p className="text-xs font-medium text-flash-primary/80 uppercase tracking-widest truncate">
            {beta.author_name}
          </p>
        </div>
        <p className="text-flash-text-muted text-sm">
          {beta.items?.length || 0} {t('sections_count')}
        </p>
      </div>
      <div className="flex items-center gap-3">
        {isOwner && (
          <Link href={`/beta/${betaId}/edit?returnTo=${encodeURIComponent(currentUrl)}`} className="flex-1 text-center py-3 bg-flash-bg-secondary text-flash-text hover:bg-flash-primary/20 hover:text-flash-primary font-bold rounded-xl transition-colors text-sm">
            {t('edit')}
          </Link>
        )}
        <Link href={`/beta/${betaId}?returnTo=${encodeURIComponent(currentUrl)}`} className="flex-1 text-center py-3 bg-white/10 hover:bg-white/20 text-white font-bold rounded-xl transition-colors text-sm">
          {t('view')}
        </Link>
      </div>
    </div>
  );
}
