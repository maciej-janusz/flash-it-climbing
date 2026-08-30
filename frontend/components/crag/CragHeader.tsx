"use client";
import { routebaseApi } from "@/lib/api/routebaseApi";

import { Link } from "@/i18n/routing";
import type { Crag } from "@/types/api";
import { useTranslations } from "next-intl";
import { CragLocationBar } from "./CragLocationBar";
import { useAuth } from "@/components/providers/AuthContext";
import { Trash2, Loader2, Pencil, Check, X } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/hooks/useToast";
import { ReportButton } from "@/components/moderation/ReportButton";
import { ConfirmModal } from "@/components/ui/ConfirmModal";

interface CragHeaderProps {
  crag: Crag;
}

export function CragHeader({ crag }: CragHeaderProps) {
  const t = useTranslations('Crag');
  const { user } = useAuth();
  const [isDeleting, setIsDeleting] = useState(false);
  const [deletePending, setDeletePending] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(crag.name);
  const [editArea, setEditArea] = useState(crag.area);
  const [editDescription, setEditDescription] = useState(crag.description ?? "");
  const [isSaving, setIsSaving] = useState(false);
  const router = useRouter();
  const toast = useToast();

  const handleDelete = async () => {
    setDeletePending(false);
    setIsDeleting(true);
    try {
      await routebaseApi.deleteCrag(crag.id);
      toast.success(t("delete_success"));
      router.push("/explore");
    } catch {
      toast.error(t("delete_error"));
      setIsDeleting(false);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const payload: { name?: string; area?: string; description?: string } = {};
      if (editName.trim() !== crag.name) payload.name = editName.trim();
      if (editArea.trim() !== crag.area) payload.area = editArea.trim();
      const newDesc = editDescription.trim() || undefined;
      if (newDesc !== (crag.description ?? undefined)) payload.description = newDesc;
      if (Object.keys(payload).length > 0) {
        await routebaseApi.updateCrag(crag.id, payload);
        toast.success(t("edit_success"));
        router.refresh();
      }
      setIsEditing(false);
    } catch {
      toast.error(t("edit_error"));
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    setEditName(crag.name);
    setEditArea(crag.area);
    setEditDescription(crag.description ?? "");
    setIsEditing(false);
  };

  return (
    <div tabIndex={0} className="glass-card p-10 md:p-12 rounded-[3rem] relative overflow-hidden flex flex-col gap-10 group isolate transform-gpu outline-none" style={{ WebkitMaskImage: '-webkit-radial-gradient(white, black)' }}>
      {user?.is_superuser && !isEditing && (
        <div className="absolute top-8 right-8 z-20 gap-2 hidden group-focus-within:flex group-hover:flex">
          <button
            onClick={() => { setEditName(crag.name); setEditArea(crag.area); setEditDescription(crag.description ?? ""); setIsEditing(true); }}
            className="p-2 bg-black/50 hover:bg-flash-primary text-white rounded-full shadow-lg backdrop-blur-sm"
            title="Edit Crag (Admin)"
          >
            <Pencil className="w-5 h-5" />
          </button>
          <button
            onClick={() => setDeletePending(true)}
            disabled={isDeleting}
            className="p-2 bg-black/50 hover:bg-red-500 text-white rounded-full disabled:opacity-50 shadow-lg backdrop-blur-sm"
            title="Delete Crag (Admin)"
          >
            {isDeleting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Trash2 className="w-5 h-5" />}
          </button>
        </div>
      )}

      {user && !user.is_superuser && (
        <div className="absolute top-8 right-8 z-20 hidden group-focus-within:block group-hover:block">
          <ReportButton
            targetType="crag"
            targetId={crag.id}
            className="p-2 bg-black/50 hover:bg-red-500 text-white rounded-full shadow-lg backdrop-blur-sm"
          />
        </div>
      )}

      {user?.is_superuser && isEditing && (
        <div className="absolute top-8 right-8 z-20 flex gap-2">
          <button
            onClick={handleSave}
            disabled={isSaving}
            className="p-2 bg-flash-primary hover:bg-flash-primary/80 text-white rounded-full shadow-lg disabled:opacity-50"
          >
            {isSaving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Check className="w-5 h-5" />}
          </button>
          <button
            onClick={handleCancel}
            className="p-2 bg-black/50 hover:bg-white/10 text-white rounded-full shadow-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      )}

      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 relative z-10">
        <div className="space-y-2 flex-1 min-w-0">
          <div className="flex items-center gap-3">
            <span className="px-3 py-1 bg-white/5 border border-white/10 rounded-full text-xs font-black text-flash-text-muted tracking-widest">
              {crag.country_name.toUpperCase()}
            </span>
            <span className="text-white/20">•</span>
            {isEditing ? (
              <input
                value={editArea}
                onChange={(e) => setEditArea(e.target.value)}
                className="text-xs font-black text-flash-text-muted tracking-widest bg-transparent border-b border-flash-primary/60 focus:border-flash-primary outline-none uppercase w-40"
              />
            ) : (
              <span className="text-xs font-black text-flash-text-muted tracking-widest">
                {crag.area.toUpperCase()}
              </span>
            )}
          </div>

          {isEditing ? (
            <input
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full text-5xl md:text-6xl font-black text-white tracking-tighter bg-transparent border-b-2 border-flash-primary/60 focus:border-flash-primary outline-none pr-24"
            />
          ) : (
            <h1 className="text-5xl md:text-6xl font-black text-white tracking-tighter">
              {crag.name}
            </h1>
          )}

          {isEditing ? (
            <textarea
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
              rows={3}
              placeholder={t("field_description")}
              className="w-full text-flash-text-muted text-base md:text-lg bg-transparent border border-flash-primary/30 focus:border-flash-primary/60 rounded-xl px-3 py-2 outline-none resize-none mt-4"
            />
          ) : crag.description ? (
            <p className="text-flash-text-muted max-w-2xl text-base md:text-lg mt-4 leading-relaxed">
              {crag.description}
            </p>
          ) : null}
        </div>

        <Link
          href={`/add-route?crag_id=${crag.id}`}
          className="btn-primary rounded-2xl px-8 py-4 shadow-lg shadow-flash-primary/20 whitespace-nowrap text-center self-start md:self-end"
        >
          {t('add_route_here')}
        </Link>
      </div>

      <div className="relative z-10 pt-6 border-t border-white/10">
        <CragLocationBar crag={crag} />
      </div>

      <div className="absolute -right-24 -top-24 w-64 h-64 bg-flash-primary/10 rounded-full blur-3xl" />

      <ConfirmModal
        isOpen={deletePending}
        title={t("delete_title")}
        message={t("delete_confirm")}
        confirmLabel={t("confirm_delete")}
        cancelLabel={t("cancel")}
        onConfirm={handleDelete}
        onCancel={() => setDeletePending(false)}
      />
    </div>
  );
}
