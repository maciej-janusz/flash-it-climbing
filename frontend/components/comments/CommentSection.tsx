"use client";

import { useEffect, useState, useMemo } from "react";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { betaApi } from "@/lib/api/betaApi";
import { topoApi } from "@/lib/api/topoApi";
import { buildCommentTree, collectWithDescendants, type CommentOut } from "@/types/comments";
import { CommentForm } from "./CommentForm";
import { CommentThread } from "./CommentThread";

interface CommentSectionProps {
  domain: "beta" | "topo";
  targetId: string;
  onCountChange?: (count: number) => void;
}

export function CommentSection({ domain, targetId, onCountChange }: CommentSectionProps) {
  const t = useTranslations("Comments");
  const [comments, setComments] = useState<CommentOut[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const api = domain === "beta" ? betaApi : topoApi;

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    api.getComments(targetId).then((data) => {
      if (!cancelled) {
        setComments(data);
        setIsLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [domain, targetId, api]);

  const tree = useMemo(() => buildCommentTree(comments), [comments]);

  const handlePosted = (comment: CommentOut) => {
    const next = [...comments, comment];
    setComments(next);
    onCountChange?.(next.length);
  };

  const handleDeleted = (commentId: string) => {
    const idsToRemove = collectWithDescendants(comments, commentId);
    const next = comments.filter((c) => !idsToRemove.has(c.id));
    setComments(next);
    onCountChange?.(next.length);
  };

  return (
    <div>
      <h2 className="text-xl font-black text-white mb-4">{t("title")}</h2>

      <CommentForm domain={domain} targetId={targetId} onSubmitted={handlePosted} />

      {isLoading ? (
        <div className="flex justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin text-flash-primary" />
        </div>
      ) : tree.length === 0 ? (
        <p className="text-sm text-flash-text-muted text-center py-8">{t("no_comments")}</p>
      ) : (
        <div className="mt-2">
          {tree.map((node) => (
            <CommentThread
              key={node.id}
              node={node}
              domain={domain}
              targetId={targetId}
              onReplyPosted={handlePosted}
              onDeleted={handleDeleted}
            />
          ))}
        </div>
      )}
    </div>
  );
}
