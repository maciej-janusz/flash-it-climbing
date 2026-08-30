"use client";

import { useState } from "react";
import { Loader2, Trash2, Heart, MessageCircle, type LucideIcon } from "lucide-react";
import Image from "next/image";
import { Link, usePathname } from "@/i18n/routing";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/components/providers/AuthContext";
import { useToast } from "@/hooks/useToast";
import { useTranslations } from "next-intl";
import { Avatar } from "@/components/ui/Avatar";
import { ConfirmModal } from "@/components/ui/ConfirmModal";

export interface DocumentCardData {
  id: string;
  name: string;
  thumbnail_url?: string | null;
  author_id: string;
  author_name: string;
  author_picture?: string;
  likes_count?: number;
  is_liked_by_me?: boolean;
  comments_count?: number;
  items?: unknown[];
}

export interface DocumentCardConfig {
  namespace: string;
  badgeLabel: string;
  badgeClassName: string;
  fallbackIcon: LucideIcon;
  viewHref: (id: string, returnTo: string) => string;
  editHref: (id: string, returnTo: string) => string;
  deleteDocument: (id: string) => Promise<unknown>;
  /** 'Route'/'Topo' name the delete-confirm strings and cancel label differently. */
  deleteTitleKey: string;
  deleteConfirmKey: string;
  cancelLabelKey: string;
}

interface DocumentCardProps {
  data: DocumentCardData;
  config: DocumentCardConfig;
}

export function DocumentCard({ data, config }: DocumentCardProps) {
  const { user } = useAuth();
  const isOwner = user && (data.author_id === user.id || user.is_superuser);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deletePending, setDeletePending] = useState(false);
  const toast = useToast();
  const t = useTranslations(config.namespace);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentUrl = `${pathname}${searchParams.toString() ? `?${searchParams.toString()}` : ''}`;
  const Icon = config.fallbackIcon;

  const handleDeleteClick = (e: React.MouseEvent) => {
    e.preventDefault();
    setDeletePending(true);
  };

  const handleDelete = async () => {
    setDeletePending(false);
    try {
      setIsDeleting(true);
      await config.deleteDocument(data.id);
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
          className="absolute top-8 right-8 z-20 p-2 bg-black/50 hover:bg-red-500 text-white rounded-full opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-all disabled:opacity-50 shadow-lg backdrop-blur-sm"
          title={t(config.deleteTitleKey)}
        >
          {isDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
        </button>
      )}
      {data.thumbnail_url && data.thumbnail_url !== "string" ? (
        <div className="w-full h-32 rounded-xl mb-4 bg-black/20 overflow-hidden relative border border-white/5">
          <div className={`absolute top-0 left-0 z-10 px-3 py-1 text-xs font-black tracking-widest rounded-tl-xl rounded-br-xl shadow-[2px_2px_10px_rgba(0,0,0,0.3)] uppercase ${config.badgeClassName}`}>
            {config.badgeLabel}
          </div>
          <Image
            src={data.thumbnail_url}
            alt={data.name}
            fill
            sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"
            className="object-cover group-hover:scale-105 transition-transform duration-500"
          />
        </div>
      ) : (
        <div className="w-full h-32 rounded-xl mb-4 bg-black/20 relative border border-white/5 overflow-hidden">
          <div className={`absolute top-0 left-0 z-10 px-3 py-1 text-xs font-black tracking-widest rounded-tl-xl rounded-br-xl shadow-[2px_2px_10px_rgba(0,0,0,0.3)] uppercase ${config.badgeClassName}`}>
            {config.badgeLabel}
          </div>
          <div className="absolute inset-0 flex items-center justify-center">
            <Icon className="w-8 h-8 text-white/10" />
          </div>
        </div>
      )}
      <div className="flex items-start justify-between mb-1">
        <h3 className="text-xl font-bold text-white pr-2 truncate">{data.name}</h3>
        <div className="flex items-center gap-3 shrink-0">
          {data.likes_count !== undefined && (
            <div className="flex items-center gap-1 text-sm font-medium text-flash-text-muted">
              <Heart className={`w-4 h-4 ${data.is_liked_by_me ? 'fill-flash-primary text-flash-primary' : ''}`} />
              <span className={data.is_liked_by_me ? 'text-flash-primary' : ''}>{data.likes_count}</span>
            </div>
          )}
          {data.comments_count !== undefined && (
            <div className="flex items-center gap-1 text-sm font-medium text-flash-text-muted">
              <MessageCircle className="w-4 h-4" />
              <span>{data.comments_count}</span>
            </div>
          )}
        </div>
      </div>
      <div className="flex flex-col gap-1 mb-6 flex-1">
        <div className="flex items-center gap-2">
          <Avatar src={data.author_picture} name={data.author_name} sizeClassName="w-5 h-5" />
          <p className="text-xs font-medium text-flash-primary/80 uppercase tracking-widest truncate">
            {data.author_name}
          </p>
        </div>
        <p className="text-flash-text-muted text-sm">
          {data.items?.length || 0} {t('sections_count')}
        </p>
      </div>
      <div className="flex items-center gap-3">
        {isOwner && (
          <Link href={config.editHref(data.id, currentUrl)} className="flex-1 text-center py-3 bg-flash-bg-secondary text-flash-text hover:bg-flash-primary/20 hover:text-flash-primary font-bold rounded-xl transition-colors text-sm">
            {t('edit')}
          </Link>
        )}
        <Link href={config.viewHref(data.id, currentUrl)} className="flex-1 text-center py-3 bg-white/10 hover:bg-white/20 text-white font-bold rounded-xl transition-colors text-sm">
          {t('view')}
        </Link>
      </div>

      <ConfirmModal
        isOpen={deletePending}
        title={t(config.deleteTitleKey)}
        message={t(config.deleteConfirmKey)}
        confirmLabel={t('confirm_delete')}
        cancelLabel={t(config.cancelLabelKey)}
        onConfirm={handleDelete}
        onCancel={() => setDeletePending(false)}
      />
    </div>
  );
}
