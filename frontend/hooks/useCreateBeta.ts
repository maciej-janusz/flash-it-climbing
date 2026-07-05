import { betaApi } from "@/lib/betaApi";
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

  const handleCreateBeta = async () => {
    if (!user || creating || !route) return;
    setCreating(true);
    
    const result = await betaApi.createBeta(route.id);
    if (result.success && result.id) {
      router.push(`/beta/${result.id}/edit`);
    } else {
      toast.error(t("create_error") + result.error);
      setCreating(false);
    }
  };

  return { handleCreateBeta, creating };
}
