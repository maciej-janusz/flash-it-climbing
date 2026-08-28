"use client";

import { useState } from "react";
import { Trash2, Reply as ReplyIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { useAuth } from "@/components/providers/AuthContext";
import { useToast } from "@/hooks/useToast";
import { betaApi } from "@/lib/api/betaApi";
import { topoApi } from "@/lib/api/topoApi";
import { ReportButton } from "@/components/moderation/ReportButton";
import { Avatar } from "@/components/ui/Avatar";
import { CommentForm } from "./CommentForm";
import type { CommentNode, CommentOut } from "@/types/comments";

interface CommentThreadProps {
  node: CommentNode;
  domain: "beta" | "topo";
  targetId: string;
  depth?: number;
  onReplyPosted: (comment: CommentOut) => void;
  onDeleted: (commentId: string) => void;
}

export function CommentThread({ node, domain, targetId, depth = 0, onReplyPosted, onDeleted }: CommentThreadProps) {
  const { user } = useAuth();
  const toast = useToast();
  const t = useTranslations("Comments");
  const [isReplying, setIsReplying] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const api = domain === "beta" ? betaApi : topoApi;
  const isAuthor = user && user.id === node.author_id;
  const canDelete = user && (isAuthor || user.is_superuser);

  const handleDelete = async () => {
    if (isDeleting) return;
    setIsDeleting(true);
    try {
      await api.deleteComment(targetId, node.id);
      onDeleted(node.id);
    } catch {
      toast.error(t("delete_error"));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className={depth > 0 ? "pl-6 border-l border-white/10 mt-3" : "mt-4"}>
      <div className="flex items-start gap-3">
        <Avatar src={node.author_picture} name={node.author_name} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Link href={`/users/${node.author_id}`} className="text-sm font-bold text-white hover:underline">
              {node.author_name || "-"}
            </Link>
            <span className="text-xs text-flash-text-muted">
              {new Date(node.created_at).toLocaleDateString()}
            </span>
          </div>
          <p className="text-sm text-flash-text mt-1 whitespace-pre-wrap">{node.content}</p>

          <div className="flex items-center gap-3 mt-2">
            {user && (
              <button
                onClick={() => setIsReplying((v) => !v)}
                className="flex items-center gap-1 text-xs font-medium text-flash-text-muted hover:text-white transition-colors"
              >
                <ReplyIcon className="w-3.5 h-3.5" />
                {t("reply")}
              </button>
            )}
            {canDelete && (
              <button
                onClick={handleDelete}
                disabled={isDeleting}
                className="flex items-center gap-1 text-xs font-medium text-flash-text-muted hover:text-red-400 transition-colors disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {t("delete")}
              </button>
            )}
            {user && !isAuthor && (
              <ReportButton
                targetType={domain === "beta" ? "beta_comment" : "topo_comment"}
                targetId={node.id}
                iconOnly
                className="p-0 text-flash-text-muted hover:text-red-400 transition-colors"
              />
            )}
          </div>

          {isReplying && (
            <div className="mt-3">
              <CommentForm
                domain={domain}
                targetId={targetId}
                parentCommentId={node.id}
                autoFocus
                onSubmitted={(comment) => {
                  onReplyPosted(comment);
                  setIsReplying(false);
                }}
                onCancel={() => setIsReplying(false)}
              />
            </div>
          )}
        </div>
      </div>

      {node.replies.map((reply) => (
        <CommentThread
          key={reply.id}
          node={reply}
          domain={domain}
          targetId={targetId}
          depth={depth + 1}
          onReplyPosted={onReplyPosted}
          onDeleted={onDeleted}
        />
      ))}
    </div>
  );
}
