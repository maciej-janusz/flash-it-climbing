import { useState } from "react";
import { useRouter } from "@/i18n/routing";
import { useAuth } from "@/components/providers/AuthContext";
import { useToast } from "@/hooks/useToast";
import { createBeta } from "@/lib/api";
import type { Route } from "@/types/api";

export function useCreateBeta({ route }: { route: Route }) {
  const router = useRouter();
  const { user } = useAuth();
  const toast = useToast();
  const [creating, setCreating] = useState(false);

  const handleCreateBeta = async () => {
    if (!user || creating || !route) return;
    setCreating(true);
    
    const result = await createBeta(route.id);
    if (result.success && result.id) {
      router.push(`/beta/${result.id}/edit`);
    } else {
      toast.error("Błąd podczas tworzenia dokumentu Beta: " + result.error);
      setCreating(false);
    }
  };

  return { handleCreateBeta, creating };
}
