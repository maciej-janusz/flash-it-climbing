"use client";

import { useState, type ReactNode } from "react";
import { Plus, Loader2, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter, usePathname } from "@/i18n/routing";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/components/providers/AuthContext";
import { useToast } from "@/hooks/useToast";

export interface DocumentListConfig {
  namespace: string;
  title: string;
  badgeLabel: string;
  subtitleKey: string;
  emptyIcon: LucideIcon;
  emptyTitleKey: string;
  emptyDescKey: string;
  createLabelKey: string;
  creatingLabelKey: string;
  createFirstLabelKey: string;
  createErrorKey: string;
  parentId: string;
  createDocument: (parentId: string) => Promise<{ success: boolean; id?: string; error?: string }>;
  editHref: (id: string, returnTo: string) => string;
  /** When set, a logged-out user sees this instead of the create-first button (beta's UX). Omit to fall back to create-first, which itself opens the login modal for guests (topo's UX). */
  guestButton?: { labelKey: string };
}

interface DocumentListProps {
  itemCount: number;
  hasMore?: boolean;
  loading?: boolean;
  onLoadMore?: () => void;
  loadMoreLabelKey?: string;
  config: DocumentListConfig;
  children: ReactNode;
}

export function DocumentList({
  itemCount,
  hasMore,
  loading,
  onLoadMore,
  loadMoreLabelKey,
  config,
  children,
}: DocumentListProps) {
  const t = useTranslations(config.namespace);
  const router = useRouter();
  const { user, openAuthModal } = useAuth();
  const toast = useToast();
  const [isCreating, setIsCreating] = useState(false);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentUrl = `${pathname}${searchParams.toString() ? `?${searchParams.toString()}` : ''}`;
  const EmptyIcon = config.emptyIcon;

  const handleCreate = async () => {
    if (!user) {
      openAuthModal("login");
      return;
    }
    if (!user.is_verified) {
      router.push(`/verify-required?next=${encodeURIComponent(pathname)}`);
      return;
    }
    setIsCreating(true);
    const result = await config.createDocument(config.parentId);
    if (result.success && result.id) {
      router.push(config.editHref(result.id, currentUrl));
    } else {
      toast.error(t(config.createErrorKey));
      setIsCreating(false);
    }
  };

  return (
    <div className="pt-8 space-y-8 animate-slide-up" style={{ animationDelay: "200ms" }}>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h2 className="text-3xl md:text-4xl font-black text-white flex items-center gap-3">
            {config.title} <span className="text-xs px-3 py-1 bg-flash-primary/20 text-flash-primary rounded-full uppercase tracking-widest">{config.badgeLabel}</span>
          </h2>
          <p className="text-flash-text-muted mt-2 text-lg">{t(config.subtitleKey)}</p>
        </div>
        <button
          onClick={handleCreate}
          disabled={isCreating}
          className="px-8 py-4 bg-gradient-to-r from-flash-primary to-flash-accent hover:from-flash-primary-hover hover:to-flash-primary text-black font-extrabold rounded-2xl transition-all duration-300 shadow-[0_0_40px_-10px_rgba(242,92,5,0.6)] hover:shadow-[0_0_60px_-10px_rgba(242,92,5,0.8)] active:scale-95 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isCreating ? <Loader2 className="w-5 h-5 animate-spin" /> : <Plus className="w-5 h-5" />}
          {isCreating ? t(config.creatingLabelKey) : t(config.createLabelKey)}
        </button>
      </div>

      {itemCount === 0 ? (
        <div className="glass-card p-12 md:p-20 rounded-[3rem] text-center border-dashed border-2 border-white/10 flex flex-col items-center justify-center bg-black/20">
          <div className="w-24 h-24 rounded-full bg-white/5 flex items-center justify-center mb-6">
            <EmptyIcon className="w-10 h-10 text-flash-text-disabled" />
          </div>
          <h3 className="text-2xl font-black text-white mb-3">{t(config.emptyTitleKey)}</h3>
          <p className="text-flash-text-muted text-lg max-w-lg mb-8 leading-relaxed">
            {t(config.emptyDescKey)}
          </p>
          {!user && config.guestButton ? (
            <button
              onClick={() => openAuthModal("login")}
              className="text-flash-primary font-bold hover:underline underline-offset-4"
            >
              {t(config.guestButton.labelKey)}
            </button>
          ) : (
            <button
              onClick={handleCreate}
              disabled={isCreating}
              className="text-flash-primary font-bold hover:underline underline-offset-4 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isCreating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              {t(config.createFirstLabelKey)}
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {children}
          </div>
          {hasMore && (
            <div className="flex justify-center pt-4">
              <button
                onClick={onLoadMore}
                disabled={loading}
                className="btn-secondary rounded-2xl px-8 py-3 flex items-center gap-2 disabled:opacity-60"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                {loadMoreLabelKey && t(loadMoreLabelKey)}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
