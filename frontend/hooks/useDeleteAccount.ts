"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useToast } from "@/hooks/useToast";
import { authApi } from "@/lib/api/authApi";
import { translateAuthError } from "@/lib/api/authErrorCodes";

export function useDeleteAccount() {
  const t = useTranslations("Profile");
  const toast = useToast();
  const [isPending, startTransition] = useTransition();
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  const requestDelete = () => setIsConfirmOpen(true);
  const cancelDelete = () => setIsConfirmOpen(false);

  const confirmDelete = () => {
    setIsConfirmOpen(false);
    startTransition(async () => {
      try {
        await authApi.deleteAccount();
        toast.success(t("account_deleted"));
        window.location.href = "/";
      } catch (err) {
        toast.error(translateAuthError(err instanceof Error ? err.message : undefined, t, "delete_account_error"));
      }
    });
  };

  return {
    isConfirmOpen,
    isDeletingAccount: isPending,
    requestDelete,
    confirmDelete,
    cancelDelete,
    confirmTitle: t("delete_account_title"),
    confirmMessage: `${t("delete_account_confirm")} ${t("delete_account_confirm_secondary")}`,
    confirmLabel: t("confirm_delete"),
    cancelLabel: t("cancel"),
  };
}
