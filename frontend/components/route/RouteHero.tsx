"use client";
import { routebaseApi } from "@/lib/api/routebaseApi";

import { Link } from "@/i18n/routing";
import { Trash2, Loader2, Pencil, Check, X } from "lucide-react";
import type { Route } from "@/types/api";

import { useTranslations } from "next-intl";
import { useAuth } from "@/components/providers/AuthContext";
import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/hooks/useToast";
import { ReportButton } from "@/components/moderation/ReportButton";
import { ConfirmModal } from "@/components/ui/ConfirmModal";

function buildGrades(type: string) {
  const digits = ["4","5","6","7","8","9"];
  const letters = ["a","b","c"];
  const grades: string[] = [];
  for (const d of digits) {
    for (const l of letters) {
      const base = type === "boulder" ? `${d}${l.toUpperCase()}` : `${d}${l}`;
      grades.push(base);
      if (parseInt(d) >= 6) grades.push(`${base}+`);
    }
  }
  return grades;
}

export function RouteHero({ route }: { route: Route }) {
  const t = useTranslations('Route');
  const { user } = useAuth();
  const [isDeleting, setIsDeleting] = useState(false);
  const [deletePending, setDeletePending] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(route.name);
  const [editGrade, setEditGrade] = useState(route.grade);
  const [editType, setEditType] = useState(route.type);
  const [isSaving, setIsSaving] = useState(false);
  const router = useRouter();
  const toast = useToast();
  const grades = useMemo(() => buildGrades(editType), [editType]);

  const handleDelete = async () => {
    setDeletePending(false);
    setIsDeleting(true);
    try {
      await routebaseApi.deleteRoute(route.id);
      toast.success(t("delete_success"));
      router.push(`/crag/${route.crag_id}`);
    } catch {
      toast.error(t("delete_error"));
      setIsDeleting(false);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const payload: { name?: string; grade?: string; type?: string } = {};
      if (editName.trim() !== route.name) payload.name = editName.trim();
      if (editGrade.trim() !== route.grade) payload.grade = editGrade.trim();
      if (editType !== route.type) payload.type = editType;
      if (Object.keys(payload).length > 0) {
        await routebaseApi.updateRoute(route.id, payload);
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
    setEditName(route.name);
    setEditGrade(route.grade);
    setEditType(route.type);
    setIsEditing(false);
  };

  return (
    <div tabIndex={0} className="relative glass-card p-10 md:p-16 rounded-[3rem] overflow-hidden group outline-none">
      {user?.is_superuser && !isEditing && (
        <div className="absolute top-8 right-8 z-20 gap-2 hidden group-focus-within:flex group-hover:flex">
          <button
            onClick={() => setIsEditing(true)}
            className="p-2 bg-black/50 hover:bg-flash-primary text-white rounded-full shadow-lg backdrop-blur-sm"
            title="Edit Route (Admin)"
          >
            <Pencil className="w-5 h-5" />
          </button>
          <button
            onClick={() => setDeletePending(true)}
            disabled={isDeleting}
            className="p-2 bg-black/50 hover:bg-red-500 text-white rounded-full disabled:opacity-50 shadow-lg backdrop-blur-sm"
            title="Delete Route (Admin)"
          >
            {isDeleting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Trash2 className="w-5 h-5" />}
          </button>
        </div>
      )}

      {user && !user.is_superuser && (
        <div className="absolute top-8 right-8 z-20 hidden group-focus-within:block group-hover:block">
          <ReportButton
            targetType="route"
            targetId={route.id}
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

      <div className="space-y-4">
        {isEditing ? (
          <input
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            className="w-full text-5xl md:text-7xl font-black text-white leading-tight tracking-tighter bg-transparent border-b-2 border-flash-primary/60 focus:border-flash-primary outline-none pr-20 md:pr-24"
          />
        ) : (
          <h1 className="text-5xl md:text-7xl font-black text-white leading-tight tracking-tighter pr-20 md:pr-24 relative z-10">
            {route.name}
          </h1>
        )}

        <div className="flex items-center gap-4 flex-wrap">
          {isEditing ? (
            <>
              <select
                value={editGrade}
                onChange={(e) => setEditGrade(e.target.value)}
                className="bg-white/10 border border-white/20 rounded-xl px-3 py-2 text-white font-bold text-sm outline-none focus:ring-2 focus:ring-flash-primary/40"
              >
                {grades.map((g) => (
                  <option key={g} value={g} className="bg-flash-bg text-white">{g}</option>
                ))}
              </select>
              <select
                value={editType}
                onChange={(e) => {
                  const newType = e.target.value as "boulder" | "lead";
                  setEditType(newType);
                  setEditGrade(newType === "boulder" ? editGrade.toUpperCase() : editGrade.toLowerCase());
                }}
                className="bg-white/10 border border-white/20 rounded-xl px-3 py-2 text-white font-bold text-sm outline-none focus:ring-2 focus:ring-flash-primary/40"
              >
                <option value="lead">Lead</option>
                <option value="boulder">Boulder</option>
              </select>
            </>
          ) : (
            <>
              <span className="font-mono text-4xl md:text-5xl font-extrabold text-flash-primary drop-shadow-glow">
                {route.grade}
              </span>
              <div className="h-8 w-[2px] bg-white/10 hidden md:block" />
              <Link href={`/crag/${route.crag_id}`} className="text-2xl md:text-3xl font-bold text-white/60 hover:text-white transition-colors">
                {route.crag_name}
              </Link>
            </>
          )}
        </div>
      </div>

      <div className="absolute -bottom-12 -left-12 w-64 h-64 bg-flash-primary/10 rounded-full blur-3xl -z-10" />
      <div className="absolute -top-12 -right-12 w-64 h-64 bg-accent/10 rounded-full blur-3xl -z-10" />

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
