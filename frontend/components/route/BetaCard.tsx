"use client";

import { Link } from "@/i18n/routing";
import { Video, Trash2, Loader2 } from "lucide-react";
import { useAuth } from "@/components/providers/AuthContext";
import { useState } from "react";
import { deleteBeta } from "@/lib/api";
import { useToast } from "@/hooks/useToast";
import { useTranslations } from "next-intl";

interface BetaCardProps {
  beta: {
    _id: string;
    name: string;
    author_id: string;
    author_name?: string;
    thumbnail_url?: string;
    items?: any[];
  };
}

export function BetaCard({ beta }: BetaCardProps) {
  const { user } = useAuth();
  const isOwner = user && (beta.author_id === user.id);
  const [isDeleting, setIsDeleting] = useState(false);
  const toast = useToast();
  const t = useTranslations('Route');

  const handleDelete = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (!window.confirm(t('delete_confirm'))) return;
    
    try {
      setIsDeleting(true);
      await deleteBeta(beta._id);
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
          <img src={beta.thumbnail_url} alt={beta.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
        </div>
      ) : (
        <div className="w-full h-32 rounded-xl mb-4 bg-black/20 flex items-center justify-center border border-white/5">
          <Video className="w-8 h-8 text-white/10" />
        </div>
      )}
      <h3 className="text-xl font-bold text-white mb-1">{beta.name}</h3>
      <div className="flex flex-col gap-1 mb-6 flex-1">
        {beta.author_name && (
          <p className="text-xs font-medium text-flash-primary/80 uppercase tracking-widest">
            {beta.author_name}
          </p>
        )}
        <p className="text-flash-text-muted text-sm">
          {beta.items?.length || 0} {t('sections_count')}
        </p>
      </div>
      <div className="flex items-center gap-3">
        {isOwner && (
          <Link href={`/beta/${beta._id}/edit`} className="flex-1 text-center py-3 bg-flash-bg-secondary text-flash-text hover:bg-flash-primary/20 hover:text-flash-primary font-bold rounded-xl transition-colors text-sm">
            {t('edit')}
          </Link>
        )}
        <Link href={`/beta/${beta._id}`} className="flex-1 text-center py-3 bg-white/10 hover:bg-white/20 text-white font-bold rounded-xl transition-colors text-sm">
          {t('view')}
        </Link>
      </div>
    </div>
  );
}
