"use client";
import { topoApi } from "@/lib/api/topoApi";

import { Link, usePathname } from "@/i18n/routing";
import { Map, Trash2, Loader2, Heart } from "lucide-react";
import { useAuth } from "@/components/providers/AuthContext";
import { useState } from "react";
import { useToast } from "@/hooks/useToast";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import type { TopoDocument } from "@/types/topo";

interface TopoCardProps {
  topo: TopoDocument;
}

export function TopoCard({ topo }: TopoCardProps) {
  const { user } = useAuth();
  const topoId = topo.id;
  const isOwner = user && (topo.author_id === user.id || user.is_superuser);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deletePending, setDeletePending] = useState(false);
  const toast = useToast();
  // Using generic translation keys or you can add specific ones
  const t = useTranslations('Topo');
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentUrl = `${pathname}${searchParams.toString() ? `?${searchParams.toString()}` : ''}`;

  const handleDeleteClick = (e: React.MouseEvent) => {
    e.preventDefault();
    setDeletePending(true);
  };

  const handleDelete = async () => {
    setDeletePending(false);
    try {
      setIsDeleting(true);
      await topoApi.deleteTopo(topoId);
      toast.success(t('delete_success'));
      window.location.reload();
    } catch {
      toast.error(t('delete_error'));
      setIsDeleting(false);
    }
  };

  return (
    <div className="glass-card p-6 rounded-3xl flex flex-col hover:bg-white/5 transition-all group relative overflow-hidden">
      {isOwner && (
        <button
          onClick={handleDeleteClick}
          disabled={isDeleting}
          className="absolute top-8 right-8 z-20 p-2 bg-black/50 hover:bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-all disabled:opacity-50 shadow-lg backdrop-blur-sm"
          title={t('delete_topo_title')}
        >
          {isDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
        </button>
      )}
      {topo.thumbnail_url && topo.thumbnail_url !== "string" ? (
        <div className="w-full h-32 rounded-xl mb-4 bg-black/20 overflow-hidden relative border border-white/5">
          <div className="absolute top-0 left-0 z-10 px-3 py-1 bg-blue-500 text-white text-xs font-black tracking-widest rounded-tl-xl rounded-br-xl shadow-[2px_2px_10px_rgba(0,0,0,0.3)] uppercase">
            TOPO
          </div>
          <Image
            src={topo.thumbnail_url}
            alt={topo.name}
            fill
            sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"
            className="object-cover group-hover:scale-105 transition-transform duration-500"
          />
        </div>
      ) : (
        <div className="w-full h-32 rounded-xl mb-4 bg-black/20 relative border border-white/5 overflow-hidden">
          <div className="absolute top-0 left-0 z-10 px-3 py-1 bg-blue-500 text-white text-xs font-black tracking-widest rounded-tl-xl rounded-br-xl shadow-[2px_2px_10px_rgba(0,0,0,0.3)] uppercase">
            TOPO
          </div>
          <div className="absolute inset-0 flex items-center justify-center">
            <Map className="w-8 h-8 text-white/10" />
          </div>
        </div>
      )}
      <div className="flex items-start justify-between mb-1">
        <h3 className="text-xl font-bold text-white pr-2 truncate">{topo.name}</h3>
        {topo.likes_count !== undefined && (
          <div className="flex items-center gap-1 text-sm font-medium text-flash-text-muted">
            <Heart className={`w-4 h-4 ${topo.is_liked_by_me ? 'fill-flash-primary text-flash-primary' : ''}`} />
            <span className={topo.is_liked_by_me ? 'text-flash-primary' : ''}>{topo.likes_count}</span>
          </div>
        )}
      </div>
      <div className="flex flex-col gap-1 mb-6 flex-1">
        <div className="flex items-center gap-2">
          {topo.author_picture && topo.author_picture !== "string" && (
            <div className="w-5 h-5 relative rounded-full overflow-hidden border border-white/10">
              <Image src={topo.author_picture} alt={topo.author_name} fill sizes="20px" className="object-cover" />
            </div>
          )}
          <p className="text-xs font-medium text-flash-primary/80 uppercase tracking-widest truncate">
            {topo.author_name}
          </p>
        </div>
        <p className="text-flash-text-muted text-sm">
          {topo.items?.length || 0} {t('sections_count')}
        </p>
      </div>
      <div className="flex items-center gap-3">
        {isOwner && (
          <Link href={`/topo/${topoId}/edit?returnTo=${encodeURIComponent(currentUrl)}`} className="flex-1 text-center py-3 bg-flash-bg-secondary text-flash-text hover:bg-flash-primary/20 hover:text-flash-primary font-bold rounded-xl transition-colors text-sm">
            {t('edit')}
          </Link>
        )}
        <Link href={`/topo/${topoId}?returnTo=${encodeURIComponent(currentUrl)}`} className="flex-1 text-center py-3 bg-white/10 hover:bg-white/20 text-white font-bold rounded-xl transition-colors text-sm">
          {t('view')}
        </Link>
      </div>

      <ConfirmModal
        isOpen={deletePending}
        title={t('delete_topo_title')}
        message={t('delete_confirm')}
        confirmLabel={t('confirm_delete')}
        cancelLabel={t('confirm_cancel')}
        onConfirm={handleDelete}
        onCancel={() => setDeletePending(false)}
      />
    </div>
  );
}
