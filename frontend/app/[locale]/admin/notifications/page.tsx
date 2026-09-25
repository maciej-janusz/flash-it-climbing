"use client";

import { useEffect } from "react";
import { useAuth } from "@/components/providers/AuthContext";
import { useRouter } from "@/i18n/routing";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { AdminNav } from "@/components/admin/AdminNav";
import { AdminNotificationForm } from "@/components/admin/AdminNotificationForm";

export default function AdminNotificationsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const t = useTranslations("Admin");

  useEffect(() => {
    if (!authLoading && (!user || !user.is_superuser)) {
      router.push("/");
    }
  }, [user, authLoading, router]);

  if (authLoading || !user?.is_superuser) {
    return (
      <div className="min-h-dvh flex items-center justify-center pt-8">
        <Loader2 className="w-10 h-10 animate-spin text-flash-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-flash-bg text-white pt-8 pb-12">
      <div className="max-w-5xl mx-auto px-4 md:px-8">
        <h1 className="text-3xl font-black mb-8">{t("notifications_title")}</h1>
        <AdminNav />

        <AdminNotificationForm />
      </div>
    </div>
  );
}
