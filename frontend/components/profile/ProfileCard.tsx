"use client";
import { authApi } from "@/lib/api/authApi";

import { useState, useRef } from "react";
import { User, Camera, Trash2, Edit3, ExternalLink } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { useToast } from "@/hooks/useToast";
import { ProfileEditor } from "./ProfileEditor";
import { ProfileDetails } from "./ProfileDetails";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import type { User as UserProfile } from "@/types/user";

interface ProfileCardProps {
  user: UserProfile;
  refreshUser: () => Promise<unknown>;
}

export function ProfileCard({ user, refreshUser }: ProfileCardProps) {
  const t = useTranslations("Profile");
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [deleteAvatarPending, setDeleteAvatarPending] = useState(false);
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setIsSaving(true);
      toast.success(t("uploading_avatar"));
      
      const { processImage, IMAGE_LIMITS } = await import("@/lib/utils/image");
      const { maxWidth, maxAspectRatio, quality, format, cropToSquare } = IMAGE_LIMITS.AVATAR;
      const processedFile = await processImage(file, maxWidth, maxAspectRatio, quality, format, cropToSquare);

      await authApi.uploadAvatar(processedFile);
      toast.success(t("avatar_updated"));
      await refreshUser();
    } catch (err: unknown) {
      if (err instanceof Error && err.message === "ERR_ASPECT_RATIO") {
        toast.error(t("err_aspect_ratio"));
      } else {
        toast.error(t("upload_avatar_error"));
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteAvatar = async () => {
    setDeleteAvatarPending(false);
    try {
      setIsSaving(true);
      await authApi.deleteAvatar();
      toast.success(t("avatar_deleted"));
      await refreshUser();
    } catch {
      toast.error(t("delete_avatar_error"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="glass-card rounded-3xl p-8 mb-12 relative overflow-hidden">
      <div className="absolute top-0 right-0 w-64 h-64 bg-flash-primary/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />

      {!isEditing && user?.id && (
        <div className="absolute z-20 top-6 right-6 flex items-center gap-2">
          <Link
            href={`/users/${user.id}`}
            className="p-2 bg-white/5 hover:bg-white/10 rounded-full transition-colors text-flash-text-muted hover:text-white"
            title={t("view_public_profile")}
          >
            <ExternalLink className="w-5 h-5" />
          </Link>
          <button
            onClick={() => setIsEditing(true)}
            className="p-2 bg-white/5 hover:bg-white/10 rounded-full transition-colors text-flash-text-muted hover:text-white"
            title={t("edit_profile")}
          >
            <Edit3 className="w-5 h-5" />
          </button>
        </div>
      )}

      <div className="relative z-10 flex flex-col md:flex-row items-center gap-8">
        {/* Avatar Section */}
        <div className="relative group shrink-0">
          <div className="w-24 h-24 bg-gradient-to-br from-flash-primary/30 to-flash-accent/30 rounded-full flex items-center justify-center text-flash-primary overflow-hidden border border-flash-primary/20 group-hover:border-flash-primary transition-all relative">
            {user?.picture && user.picture !== "string" ? (
              <Image
                src={user.picture}
                alt="Avatar"
                fill
                sizes="96px"
                className="object-cover"
              />
            ) : (
              <User className="w-12 h-12" />
            )}
            {isEditing && (
              <div
                className="absolute inset-0 bg-black/60 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                onClick={() => fileInputRef.current?.click()}
              >
                <Camera className="w-6 h-6 text-white" />
              </div>
            )}
          </div>
          {isEditing && user?.picture && (
            <button
              onClick={() => setDeleteAvatarPending(true)}
              disabled={isSaving}
              className="absolute -top-1 -right-1 bg-red-500 hover:bg-red-600 text-white p-1.5 rounded-full z-30 transition-colors shadow-lg disabled:opacity-50"
              title={t("delete_avatar")}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleAvatarUpload}
            accept="image/*"
            className="hidden"
          />
        </div>

        {/* Info Section */}
        <div className="flex-1 text-center md:text-left w-full">
          {isEditing ? (
            <ProfileEditor 
              user={user} 
              setIsEditing={setIsEditing} 
              refreshUser={refreshUser} 
            />
          ) : (
            <ProfileDetails user={user} />
          )}
        </div>
      </div>

      <ConfirmModal
        isOpen={deleteAvatarPending}
        title={t("delete_avatar_title")}
        message={t("delete_avatar_confirm")}
        confirmLabel={t("confirm_delete")}
        cancelLabel={t("cancel")}
        onConfirm={handleDeleteAvatar}
        onCancel={() => setDeleteAvatarPending(false)}
      />
    </div>
  );
}
