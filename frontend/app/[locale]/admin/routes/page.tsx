"use client";

import { useEffect } from "react";
import { useAuth } from "@/components/providers/AuthContext";
import { useRouter } from "@/i18n/routing";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { AdminNav } from "@/components/admin/AdminNav";
import { BatchJsonForm } from "@/components/admin/BatchJsonForm";

const CRAG_EXAMPLE = `[
  {
    "name": "Grande Grotta",
    "area": "Kalymnos",
    "country_id": "65f1a2b3c4d5e6f7a8b9c0d1"
  }
]`;

const ROUTE_EXAMPLE = `[
  {
    "name": "Aegialis",
    "grade": "7b",
    "type": "lead",
    "crag_id": "65f1a2b3c4d5e6f7a8b9c0d1"
  }
]`;

export default function AdminBatchPage() {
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
      <div className="min-h-dvh flex items-center justify-center pt-24">
        <Loader2 className="w-10 h-10 animate-spin text-flash-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-flash-bg text-white pt-24 pb-12">
      <div className="max-w-5xl mx-auto px-4 md:px-8">
        <h1 className="text-3xl font-black mb-8">{t("batch_title")}</h1>
        <AdminNav />

        <p className="text-flash-text-muted mb-8 max-w-2xl">{t("batch_intro")}</p>

        <div className="grid gap-6 lg:grid-cols-2 items-start">
          <BatchJsonForm entity="crags" example={CRAG_EXAMPLE} />
          <BatchJsonForm entity="routes" example={ROUTE_EXAMPLE} />
        </div>
      </div>
    </div>
  );
}
