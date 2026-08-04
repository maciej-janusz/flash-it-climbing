import { betaApi } from "@/lib/api/betaApi";
import { useState } from "react";
import { useRouter } from "@/i18n/routing";
import { useAuth } from "@/components/providers/AuthContext";
import { useToast } from "@/hooks/useToast";
import type { Route } from "@/types/api";
import { useTranslations } from "next-intl";

export function useCreateBeta({ route }: { route: Route }) {
  const router = useRouter();
  const { user } = useAuth();
  const toast = useToast();
  const [creating, setCreating] = useState(false);
  const t = useTranslations("BetaDocs");

  const handleCreateBeta = async (returnTo?: string) => {
    if (!user || creating || !route) return;
    setCreating(true);
    
    const result = await betaApi.createBeta(route.id);
    if (result.success && result.id) {
      const returnToParam = returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : '';
      router.push(`/beta/${result.id}/edit${returnToParam}`);
    } else {
      toast.error(t("create_error") + result.error);
      setCreating(false);
    }
  };

  return { handleCreateBeta, creating };
}
