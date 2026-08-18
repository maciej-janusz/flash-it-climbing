"use client";
import { topoApi } from "@/lib/api/topoApi";

import React, { useState, useEffect } from 'react';
import { TopoItem, TopoDesc, TopoMedia, TopoScheme } from '@/types/topo';
import { ArrowLeft, Edit2, Heart, MessageSquare } from 'lucide-react';
import { Link, useRouter, usePathname } from '@/i18n/routing';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '@/components/providers/AuthContext';
import { useTranslations } from 'next-intl';

import { useToast } from '@/hooks/useToast';
import { chatApi } from "@/lib/api/chatApi";
import Image from "next/image";
import { ReportButton } from "@/components/moderation/ReportButton";

import { TopoViewerCellRenderer } from './TopoViewerCellRenderer';

export function TopoViewer({ 
  name, 
  items, 
  cragId, 
  topoId, 
  authorId, 
  authorName,
  authorPicture,
  initialLikesCount = 0,
  initialIsLikedByMe = false,
  updatedAt
}: { 
  name: string; 
  items: TopoItem[]; 
  cragId: string; 
  topoId: string; 
  authorId: string; 
  authorName: string;
  authorPicture?: string;
  initialLikesCount?: number;
  initialIsLikedByMe?: boolean;
  updatedAt?: string;
}) {
  const { user } = useAuth();
  const isAuthor = user && (user.id === authorId || (user as any)._id === authorId);
  const t = useTranslations('Topo');
  const tChat = useTranslations('Chat');
  const toast = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [likesCount, setLikesCount] = useState(initialLikesCount);
  const [isLiked, setIsLiked] = useState(initialIsLikedByMe);
  const [isLikeLoading, setIsLikeLoading] = useState(false);

  useEffect(() => {
    if (user) {
      // Fetch topo on client to get user-specific like status
      topoApi.getTopo(topoId).then(data => {
        if (data) {
          setLikesCount(data.likes_count || 0);
          setIsLiked(data.is_liked_by_me || false);
        }
      });
    }
  }, [user, topoId]);

  const handleLike = async () => {
    if (!user) {
      toast.error(t('login_required_to_like') || "You must be logged in to like.");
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
        await topoApi.unlikeTopo(topoId);
      } else {
        await topoApi.likeTopo(topoId);
      }
    } catch (err) {
      setIsLiked(previousLiked);
      setLikesCount(previousCount);
      toast.error(t('like_update_failed') || "Failed to update like status");
    } finally {
      setIsLikeLoading(false);
    }
  };

  const handleStartChat = async () => {
    if (!user) {
      toast.error(t('login_required_to_like') || "You must be logged in.");
      return;
    }
    try {
      const conv = await chatApi.createConversation(authorId);
      router.push(`/chat/${conv.id}?returnTo=${encodeURIComponent(pathname)}`);
    } catch (err) {
      toast.error(tChat("chat_start_error") || "Failed to start chat");
    }
  };

  const handleBack = (e: React.MouseEvent) => {
    e.preventDefault();
    router.refresh();
    const returnTo = searchParams.get('returnTo');
    router.push(returnTo || `/crag/${cragId}`);
  };

  return (
    <div className="max-w-4xl mx-auto pt-24 pb-12">
      <div className="flex items-center justify-between mb-8 px-4 md:px-0">
        <Link href={`/crag/${cragId}`} onClick={handleBack} className="inline-flex items-center gap-2 text-flash-primary font-bold hover:underline">
          <ArrowLeft className="w-5 h-5" />
          {t('back_to_crag')}
        </Link>
        
        {isAuthor && (
          <Link 
            href={`/topo/${topoId}/edit`} 
            className="inline-flex items-center gap-2 px-4 py-2 bg-flash-primary text-white rounded-xl font-bold hover:bg-flash-primary/90 transition-colors"
          >
            <Edit2 className="w-4 h-4" />
            {t('edit_topo')}
          </Link>
        )}
      </div>
      
      <div className="mb-12 px-4 md:px-0">
        <h1 className="text-4xl md:text-5xl font-black text-white mb-4 tracking-tight">{name}</h1>
        <div className="flex flex-wrap items-center gap-4">
          {authorName && (
            <div className="flex items-center gap-2">
              <Link href={`/users/${authorId}`} className="flex items-center gap-2 text-sm font-medium px-3 py-1.5 bg-white/5 rounded-full border border-white/10 text-flash-text-muted hover:text-white hover:bg-white/10 transition-colors">
                {authorPicture && authorPicture !== "string" && (
                  <div className="w-5 h-5 relative rounded-full overflow-hidden border border-white/10">
                    <Image src={authorPicture} alt={authorName} fill className="object-cover" />
                  </div>
                )}
                <span>{t('author')}: <span className="text-white">{authorName}</span></span>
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
            <span>{likesCount} {t('likes_count') || "likes"}</span>
          </button>
          {user && !isAuthor && (
            <ReportButton targetType="topo" targetId={topoId} />
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="glass-card p-12 text-center rounded-3xl mx-4 md:mx-0">
          <p className="text-flash-text-muted text-lg">{t('no_sections')}</p>
        </div>
      ) : (
        <div className="space-y-8">
          {items.map((item, index) => {
            return <TopoViewerCellRenderer key={index} item={item} cragId={cragId} />;
          })}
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
