"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { Loader2, ExternalLink, Trash2, Ban, X } from "lucide-react";
import { useToast } from "@/hooks/useToast";
import { betaApi } from "@/lib/api/betaApi";
import { topoApi } from "@/lib/api/topoApi";
import { chatApi } from "@/lib/api/chatApi";
import { authApi } from "@/lib/api/authApi";
import { moderationApi } from "@/lib/api/moderationApi";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import type { ReportOut } from "@/types/moderation";

interface ReportCardProps {
  report: ReportOut;
  onChanged: () => void;
}

function contentLink(report: ReportOut): string | null {
  switch (report.target_type) {
    case "route":
      return `/route/${report.target_id}`;
    case "crag":
      return `/crag/${report.target_id}`;
    case "beta":
      return `/beta/${report.target_id}`;
    case "topo":
      return `/topo/${report.target_id}`;
    case "user":
      return `/users/${report.target_id}`;
    default:
      return null;
  }
}

export function ReportCard({ report, onChanged }: ReportCardProps) {
  const t = useTranslations("Admin");
  const tModeration = useTranslations("Moderation");
  const toast = useToast();
  const [isActing, setIsActing] = useState(false);
  const [pendingAction, setPendingAction] = useState<"delete" | "suspend" | null>(null);

  const runAction = async (fn: () => Promise<void>, successMsg?: string) => {
    setIsActing(true);
    try {
      await fn();
      if (successMsg) toast.success(successMsg);
      onChanged();
    } catch {
      toast.error(t("action_error"));
    } finally {
      setIsActing(false);
    }
  };

  const handleDeleteContent = () => {
    setPendingAction(null);
    runAction(async () => {
      if (report.target_type === "beta") await betaApi.deleteBeta(report.target_id);
      else if (report.target_type === "topo") await topoApi.deleteTopo(report.target_id);
      else if (report.target_type === "chat_message") await chatApi.deleteMessage(report.target_id);
      await moderationApi.resolveReport(report.id, "content_deleted");
    }, t("delete_success"));
  };

  const handleSuspend = () => {
    setPendingAction(null);
    const authorId = report.content_snapshot.author_id;
    if (!authorId) return;
    runAction(async () => {
      await authApi.setUserActive(authorId, false);
      await moderationApi.resolveReport(report.id, "user_suspended");
    }, t("suspend_success"));
  };

  const handleDismiss = () => {
    runAction(async () => {
      await moderationApi.dismissReport(report.id);
    });
  };

  const link = contentLink(report);
  const isPending = report.status === "pending";
  const canDeleteDirectly = ["beta", "topo", "chat_message"].includes(report.target_type);
  const canSuspend = Boolean(report.content_snapshot.author_id);

  return (
    <div className="glass-card rounded-2xl p-5 flex flex-col md:flex-row md:items-center gap-4">
      <div className="flex-1 min-w-0 space-y-1">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="px-2 py-0.5 bg-white/10 rounded-full text-xs font-bold uppercase text-flash-text-muted">
            {t(`type_${report.target_type}`)}
          </span>
          <span className="px-2 py-0.5 bg-flash-primary/10 text-flash-primary rounded-full text-xs font-bold uppercase">
            {tModeration(`reason_${report.reason}`)}
          </span>
          {!isPending && (
            <span className="px-2 py-0.5 bg-white/5 rounded-full text-xs font-bold uppercase text-flash-text-muted">
              {report.status === "resolved" ? t("resolved_as") : t("dismissed_label")}
              {report.resolution_action ? `: ${report.resolution_action}` : ""}
            </span>
          )}
        </div>

        <p className="text-white font-medium truncate">
          {report.content_snapshot.title || report.target_id}
        </p>

        {report.content_snapshot.author_name && (
          <p className="text-sm text-flash-text-muted">
            {t("reported_by")}: <span className="text-white">{report.content_snapshot.author_name}</span>
          </p>
        )}

        {report.description && (
          <p className="text-sm text-flash-text-muted">
            {t("description")}: {report.description}
          </p>
        )}

        <p className="text-xs text-flash-text-disabled">
          {new Date(report.created_at).toLocaleString()}
        </p>
      </div>

      {isPending && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {link && (
            <Link
              href={link}
              target="_blank"
              className="flex items-center gap-2 px-3 py-2 bg-white/5 hover:bg-white/10 text-white rounded-xl text-sm font-bold transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              {t("action_open")}
            </Link>
          )}
          {canDeleteDirectly && (
            <button
              onClick={() => setPendingAction("delete")}
              disabled={isActing}
              className="flex items-center gap-2 px-3 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-xl text-sm font-bold transition-colors disabled:opacity-50"
            >
              {isActing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
              {report.target_type === "chat_message" ? t("action_delete_message") : t("action_delete_content")}
            </button>
          )}
          {canSuspend && (
            <button
              onClick={() => setPendingAction("suspend")}
              disabled={isActing}
              className="flex items-center gap-2 px-3 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-xl text-sm font-bold transition-colors disabled:opacity-50"
            >
              <Ban className="w-4 h-4" />
              {t("action_suspend_user")}
            </button>
          )}
          <button
            onClick={handleDismiss}
            disabled={isActing}
            className="flex items-center gap-2 px-3 py-2 bg-white/5 hover:bg-white/10 text-flash-text-muted hover:text-white rounded-xl text-sm font-bold transition-colors disabled:opacity-50"
          >
            <X className="w-4 h-4" />
            {t("action_dismiss")}
          </button>
        </div>
      )}

      <ConfirmModal
        isOpen={pendingAction !== null}
        title={pendingAction === "suspend" ? t("confirm_suspend_title") : t("confirm_delete_title")}
        message={pendingAction === "suspend" ? t("confirm_suspend") : t("confirm_delete")}
        confirmLabel={pendingAction === "suspend" ? t("suspend") : t("delete")}
        cancelLabel={t("cancel")}
        onConfirm={pendingAction === "suspend" ? handleSuspend : handleDeleteContent}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  );
}
