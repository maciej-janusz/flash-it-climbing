"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "@/i18n/routing";
import { Mountain, Rocket, ArrowLeft } from "lucide-react";
import type { Country } from "@/types/api";
import { CreateCragRequestSchema } from "@/types/api";

import { Button } from "@/components/ui/Button";
import { GlassCard } from "@/components/ui/GlassCard";
import { CragForm, CragFormData, isCragValid } from "@/components/crag/CragForm";
import { useToast } from "@/hooks/useToast";
import { Link } from "@/i18n/routing";
import { useTranslations } from "next-intl";
import { createCragAction } from "./actions";

export function AddCragClientForm({ countries }: { countries: Country[] }) {
  const t = useTranslations("AddCrag");
  const router = useRouter();
  const toast = useToast();

  const [cragData, setCragData] = useState<CragFormData>({
    name: "",
    area: "",
    country_id: "",
    location: null,
  });

  const [state, formAction, isPending] = useActionState(createCragAction, null);

  useEffect(() => {
    if(!state) return;
    if (state.success) {
      toast.success(t("create_success"));
      router.push("/explore");
    } else {
      toast.error(state.error || t("create_error"));
    }
  }, [state, router, t, toast]);

  const canSubmit = isCragValid(cragData);

  return (
    <div className="max-w-2xl mx-auto space-y-8 py-8 px-4">
      <Link
        href="/explore"
        className="inline-flex items-center gap-2 text-flash-text-muted hover:text-white transition-colors text-sm font-bold uppercase tracking-widest"
      >
        <ArrowLeft className="w-4 h-4" /> {t("back_to_explore")}
      </Link>

      <header className="animate-fade-in">
        <h1 className="text-4xl font-black text-white mb-2 tracking-tighter">{t("title")}</h1>
        <p className="text-flash-text-muted font-medium">{t("subtitle")}</p>
      </header>

      <form
        action={() => {
          const result = CreateCragRequestSchema.safeParse(cragData);
          if (!result.success) {
            toast.error(t("validation_error"));
            return;
          }
          formAction(result.data);
        }}
        className="space-y-8 animate-fade-in"
        style={{ animationDelay: "100ms" }}
      >
        <GlassCard title={t("crag_details")} icon={<Mountain className="w-5 h-5" />}>
          <div className="space-y-4">
            <CragForm countries={countries} value={cragData} onChange={setCragData} />
          </div>
        </GlassCard>

        <Button
          type="submit"
          loading={isPending}
          disabled={!canSubmit || isPending}
          className="w-full py-6 text-lg flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Rocket className="w-6 h-6" /> {t("create_crag_btn")}
        </Button>
      </form>
    </div>
  );
}
