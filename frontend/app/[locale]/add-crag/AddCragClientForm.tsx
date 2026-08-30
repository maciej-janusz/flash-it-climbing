"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/routing";
import { Mountain, Rocket, ArrowLeft } from "lucide-react";
import type { Country } from "@/types/api";
import { CreateCragRequestSchema } from "@/types/api";

import { Button } from "@/components/ui/Button";
import { GlassCard } from "@/components/ui/GlassCard";
import { CragForm, CragFormData, isCragValid } from "@/components/crag/CragForm";
import { useToast } from "@/hooks/useToast";
import { useSafeBack } from "@/hooks/useSafeBack";
import { useTranslations } from "next-intl";
import { routebaseApi } from "@/lib/api/routebaseApi";
import { translateErrorCode } from "@/lib/api/errorCodes";

export function AddCragClientForm({ countries, initialName }: { countries: Country[]; initialName?: string }) {
  const t = useTranslations("AddCrag");
  const tErrors = useTranslations("Errors");
  const router = useRouter();
  const toast = useToast();

  const [cragData, setCragData] = useState<CragFormData>({
    name: initialName || "",
    area: "",
    country_id: "",
    location: null,
  });
  const [isPending, setIsPending] = useState(false);
  const goBack = useSafeBack("/explore");

  const handleSubmit = async () => {
    const result = CreateCragRequestSchema.safeParse(cragData);
    if (!result.success) {
      toast.error(t("validation_error"));
      return;
    }

    setIsPending(true);
    const res = await routebaseApi.createCrag(result.data);
    setIsPending(false);

    if (res.success) {
      toast.success(t("create_success"));
      router.push("/explore");
    } else {
      toast.error(translateErrorCode(res.error, tErrors, t("create_error")));
    }
  };

  const canSubmit = isCragValid(cragData);

  return (
    <div className="max-w-4xl mx-auto space-y-8 py-8">
      <button
        type="button"
        onClick={goBack}
        className="inline-flex items-center gap-2 text-flash-text-muted hover:text-white transition-colors text-sm font-bold uppercase tracking-widest"
      >
        <ArrowLeft className="w-4 h-4" /> {t("back_to_explore")}
      </button>

      <header className="animate-fade-in">
        <h1 className="text-4xl font-black text-white mb-2 tracking-tighter">{t("title")}</h1>
        <p className="text-flash-text-muted font-medium">{t("subtitle")}</p>
      </header>

      <form
        action={() => handleSubmit()}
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
