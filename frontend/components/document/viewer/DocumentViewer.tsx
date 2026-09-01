"use client";

import React, { useState, useEffect } from 'react';
import { ArrowLeft, Edit2, Heart, MessageSquare, MessageCircle, Download, Loader2, MapPin } from 'lucide-react';
import { Link, useRouter, usePathname } from '@/i18n/routing';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '@/components/providers/AuthContext';
import { useTranslations } from 'next-intl';
import { useToast } from '@/hooks/useToast';
import { chatApi } from '@/lib/api/chatApi';
import { ReportButton } from '@/components/moderation/ReportButton';
import { Avatar } from '@/components/ui/Avatar';
import { CommentsPanel } from '@/components/comments/CommentsPanel';
import { useSafeBack } from '@/hooks/useSafeBack';

export interface DocumentViewerConfig {
  domain: 'beta' | 'topo';
  namespace: string;
  editHref: string;
  backHref: string;
  /** 'BetaDocs'/'Topo' name these differently: 'back_to_route'|'back_to_crag', 'edit_beta'|'edit_topo'. */
  backLabelKey: string;
  editLabelKey: string;
  /** Link to the route (beta) or crag (topo) this document belongs to, shown next to the author. */
  contextHref: string;
  contextLabelKey: string;
  api: {
    getOne: (documentId: string) => Promise<{ likes_count?: number; is_liked_by_me?: boolean } | null>;
    like: (documentId: string) => Promise<unknown>;
    unlike: (documentId: string) => Promise<unknown>;
  };
}

interface DocumentViewerProps {
  documentId: string;
  name: string;
  authorId: string;
  authorName: string;
  authorPicture?: string;
  initialLikesCount?: number;
  initialIsLikedByMe?: boolean;
  initialCommentsCount?: number;
  updatedAt?: string;
  hasItems: boolean;
  config: DocumentViewerConfig;
  children: React.ReactNode;
  /** Wired up by BetaViewer/TopoViewer via useDocumentPdfExport. Button is only rendered
   * when this is provided, so DocumentViewer stays usable without PDF export wired in. */
  onExportPdf?: () => void;
  isExportingPdf?: boolean;
}

export function DocumentViewer({
  documentId,
  name,
  authorId,
  authorName,
  authorPicture,
  initialLikesCount = 0,
  initialIsLikedByMe = false,
  initialCommentsCount = 0,
  updatedAt,
  hasItems,
  config,
  children,
  onExportPdf,
  isExportingPdf = false,
}: DocumentViewerProps) {
  const { user } = useAuth();
  const isAuthor = !!user && (user.id === authorId || user.is_superuser);
  const t = useTranslations(config.namespace);
  const tChat = useTranslations('Chat');
  const toast = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const returnTo = searchParams.get('returnTo');
  const goBack = useSafeBack(returnTo || config.backHref);

  const [likesCount, setLikesCount] = useState(initialLikesCount);
  const [isLiked, setIsLiked] = useState(initialIsLikedByMe);
  const [isLikeLoading, setIsLikeLoading] = useState(false);
  const [commentsCount, setCommentsCount] = useState(initialCommentsCount);
  const [isCommentsOpen, setIsCommentsOpen] = useState(false);

  useEffect(() => {
    if (user) {
      // Fetch on client to get user-specific like status
      config.api.getOne(documentId).then(data => {
        if (data) {
          setLikesCount(data.likes_count || 0);
          setIsLiked(data.is_liked_by_me || false);
        }
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, documentId]);

  const handleLike = async () => {
    if (!user) {
      toast.error(t('login_required_to_like'));
      return;
    }
    if (isLikeLoading) return;

    const previousLiked = isLiked;
    const previousCount = likesCount;

    setIsLiked(!previousLiked);
    setLikesCount(prev => prev + (previousLiked ? -1 : 1));
    setIsLikeLoading(true);

    try {
      if (previousLiked) {
        await config.api.unlike(documentId);
      } else {
        await config.api.like(documentId);
      }
    } catch {
      setIsLiked(previousLiked);
      setLikesCount(previousCount);
      toast.error(t('like_update_failed'));
    } finally {
      setIsLikeLoading(false);
    }
  };

  const handleStartChat = async () => {
    if (!user) {
      toast.error(t('login_required_to_like'));
      return;
    }
    try {
      const conv = await chatApi.createConversation(authorId);
      router.push(`/chat/${conv.id}?returnTo=${encodeURIComponent(pathname)}`);
    } catch {
      toast.error(tChat('chat_start_error'));
    }
  };

  const handleCloseComments = () => {
    setIsCommentsOpen(false);
  };

  const handleBack = (e: React.MouseEvent) => {
    e.preventDefault();
    router.refresh();
    goBack();
  };

  return (
    <div className="max-w-4xl mx-auto pt-8 pb-12">
      <div className="flex items-center justify-between mb-8 px-4 md:px-0">
        <Link href={returnTo || config.backHref} onClick={handleBack} className="inline-flex items-center gap-2 text-flash-primary font-bold hover:underline">
          <ArrowLeft className="w-5 h-5" />
          {t(config.backLabelKey)}
        </Link>

        {isAuthor && (
          // replace, not push: Edit/Eye is a dedicated toggle (see EditorHeader), so it
          // shouldn't leave a stale viewer entry in history for every switch. Carries the
          // current returnTo forward so Back on the editor side still skips straight to
          // wherever the user actually came from, instead of landing back on this viewer.
          <Link
            href={{ pathname: config.editHref, query: returnTo ? { returnTo } : undefined }}
            replace
            className="inline-flex items-center gap-2 px-4 py-2 bg-flash-primary text-white rounded-xl font-bold hover:bg-flash-primary/90 transition-colors"
          >
            <Edit2 className="w-4 h-4" />
            {t(config.editLabelKey)}
          </Link>
        )}
      </div>

      <div className="mb-12 px-4 md:px-0">
        <h1 className="text-4xl md:text-5xl font-black text-white mb-4 tracking-tight">{name}</h1>
        <div className="flex flex-wrap items-center gap-2">
          {authorName && (
            <div className="flex items-center gap-2">
              <Link href={`/users/${authorId}`} className="flex items-center gap-2 text-sm font-medium px-3 py-1.5 bg-white/5 rounded-full border border-white/10 text-flash-text-muted hover:text-white hover:bg-white/10 transition-colors">
                <Avatar src={authorPicture} name={authorName} sizeClassName="w-5 h-5" />
                <span>{t('author')}: <span className="text-white">{authorName}</span></span>
              </Link>
              <Link href={config.contextHref} className="flex items-center gap-2 text-sm font-medium px-3 py-1.5 bg-white/5 rounded-full border border-white/10 text-flash-text-muted hover:text-white hover:bg-white/10 transition-colors">
                <MapPin className="w-4 h-4" />
                <span>{t(config.contextLabelKey)}</span>
              </Link>
              {user && !isAuthor && (
                <button
                  onClick={handleStartChat}
                  className="btn-secondary px-3 py-1.5 rounded-full text-sm font-medium gap-2"
                >
                  <MessageSquare className="w-4 h-4" />
                  {tChat('start_chat')}
                </button>
              )}
            </div>
          )}
          {updatedAt && (
            <div className="text-sm font-medium text-flash-text-muted px-3 py-1.5 bg-white/5 rounded-full border border-white/10">
              {t('last_updated')}: <span className="text-white">{new Date(updatedAt).toLocaleDateString()}</span>
            </div>
          )}
          <button
            onClick={handleLike}
            className={`flex items-center gap-2 px-4 py-1.5 rounded-full border text-sm font-medium transition-all ${isLiked ? 'bg-flash-primary/10 border-flash-primary text-flash-primary' : 'bg-white/5 border-white/10 text-flash-text-muted hover:text-white hover:border-white/30'}`}
            disabled={isLikeLoading}
          >
            <Heart className={`w-4 h-4 ${isLiked ? 'fill-flash-primary' : ''} transition-transform active:scale-90`} />
            <span>{likesCount} {t('likes_count')}</span>
          </button>
          <button
            onClick={() => setIsCommentsOpen(true)}
            className="flex items-center gap-2 px-4 py-1.5 rounded-full border text-sm font-medium bg-white/5 border-white/10 text-flash-text-muted hover:text-white hover:border-white/30 transition-all"
          >
            <MessageCircle className="w-4 h-4" />
            <span>{commentsCount} {t('comments_count')}</span>
          </button>
          {onExportPdf && (
            <button
              type="button"
              onClick={onExportPdf}
              disabled={isExportingPdf}
              className="flex items-center gap-2 px-4 py-1.5 rounded-full border text-sm font-medium bg-white/5 border-white/10 text-flash-text-muted hover:text-white hover:border-white/30 transition-all disabled:opacity-60"
            >
              {isExportingPdf ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              {isExportingPdf ? t('export_pdf_generating') : t('export_pdf')}
            </button>
          )}
          {user && !isAuthor && (
            <ReportButton targetType={config.domain} targetId={documentId} />
          )}
        </div>
      </div>

      <CommentsPanel isOpen={isCommentsOpen} onClose={handleCloseComments} domain={config.domain} targetId={documentId} onCountChange={setCommentsCount} />

      {hasItems ? (
        <div className="space-y-8">{children}</div>
      ) : (
        <div className="glass-card p-12 text-center rounded-3xl mx-4 md:mx-0">
          <p className="text-flash-text-muted text-lg">{t('no_sections')}</p>
        </div>
      )}

      <style jsx global>{`
        .viewer-prose p { margin-top: 0.25rem; margin-bottom: 0.25rem; }
        .viewer-prose h2 { font-size: 1.5rem; font-weight: 600; margin-top: 1rem; margin-bottom: 0.5rem; color: white; }
        .viewer-prose h3 { font-size: 1.25rem; font-weight: 500; margin-top: 1rem; margin-bottom: 0.5rem; color: white; }
        .viewer-prose ul { list-style-type: disc; padding-left: 1.5rem; margin-bottom: 0.5rem; }
        .viewer-prose ol { list-style-type: decimal; padding-left: 1.5rem; margin-bottom: 0.5rem; }
        .viewer-prose blockquote { border-left: 3px solid var(--flash-primary, #F25C05); padding-left: 1rem; font-style: italic; color: #A3A3A3; }
        .viewer-prose strong { color: white; font-weight: 600; }
      `}</style>
    </div>
  );
}
