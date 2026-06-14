"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Loader2 } from "lucide-react";
import { useAuth } from "@/components/providers/AuthContext";
import { useToast } from "@/hooks/useToast";
import { createBeta } from "@/lib/api";
import type { Route } from "@/types/api";

export function CreateBetaEmptyState({ route, betasNames }: { route: Route; betasNames: string[] }) {
  const router = useRouter();
  const { user, openAuthModal } = useAuth();
  const toast = useToast();
  const [creating, setCreating] = useState(false);

  const handleCreateBeta = async () => {
    if (!user || creating || !route) return;
    setCreating(true);
    const baseName = `Beta: ${route.name}`;
    let finalName = baseName;
    let counter = 2;
    while (betasNames.includes(finalName)) {
      finalName = `${baseName} #${counter}`;
      counter++;
    }
    
    const result = await createBeta(route.id, finalName);
    if (result.success && result.id) {
      router.push(`/beta/${result.id}/edit`);
    } else {
      toast.error("Błąd podczas tworzenia dokumentu Beta: " + result.error);
      setCreating(false);
    }
  };

  if (user) {
    return (
      <button 
        onClick={handleCreateBeta} 
        disabled={creating} 
        className="text-flash-primary font-bold hover:underline underline-offset-4 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} 
        Bądź pionierem, dodaj BetaDocs
      </button>
    );
  }

  return (
    <button 
      onClick={() => openAuthModal("login")} 
      className="text-flash-primary font-bold hover:underline underline-offset-4"
    >
      Zaloguj się
    </button>
  );
}
