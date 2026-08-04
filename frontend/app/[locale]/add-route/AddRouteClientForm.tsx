"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "@/i18n/routing";
import { Plus, Mountain, Map, X, Rocket } from "lucide-react";
import type { Crag, Country, CreateCragRequest, CreateRouteRequest } from "@/types/api";
import { CreateCragRequestSchema, CreateRouteRequestSchema } from "@/types/api";

import { Button } from "@/components/ui/Button";
import { GlassCard } from "@/components/ui/GlassCard";
import { CragSelector } from "@/components/crag/CragSelector";
import { CragForm, CragFormData, isCragValid } from "@/components/crag/CragForm";
import { RouteDetailsForm, RouteFormData, isRouteNameValid } from "@/components/crag/RouteDetailsForm";
import { useToast } from "@/hooks/useToast";
import { useTranslations } from "next-intl";
import { createRouteAction } from "./actions";

export function AddRouteClientForm({ countries, initialCrag }: { countries: Country[], initialCrag?: Crag | null }) {
  const t = useTranslations('AddRoute');
  const router = useRouter();
  const toast = useToast();
  
  const [routeData, setRouteData] = useState<RouteFormData>({ name: "", grade: "6a", type: "lead" });
  const [selectedCrag, setSelectedCrag] = useState<Crag | null>(initialCrag || null);
  const [isAddingNewCrag, setIsAddingNewCrag] = useState(false);
  const [newCragData, setNewCragData] = useState<CragFormData>({ name: "", area: "", country_id: "", location: null });

  const [state, formAction, isPending] = useActionState(createRouteAction, null);

  useEffect(() => {
    if (state?.success) {
      if (isAddingNewCrag) {
        toast.success(t('new_crag_success'));
      }
      toast.success(t('route_create_success'));
      if (state.data?.routeId) {
        router.push(`/route/${state.data.routeId}`);
      } else {
        router.push("/");
      }
    } else if (state && !state.success) {
      toast.error(state.error || t('route_create_error'));
    }
  }, [state, router, t, toast, isAddingNewCrag]);

  const canSubmit = isRouteNameValid(routeData.name) && 
    (isAddingNewCrag ? isCragValid(newCragData) : !!selectedCrag);

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <header className="animate-fade-in text-center">
        <h1 className="text-4xl font-black text-white mb-2 tracking-tighter">{t('title')}</h1>
        <p className="text-flash-text-muted font-medium">{t('subtitle')}</p>
      </header>

      <form action={() => {
        if (!canSubmit) {
          toast.error(t('validation_error'));
          return;
        }
        if (!isAddingNewCrag && !selectedCrag?.id) {
          toast.error(t('crag_required_error'));
          return;
        }
        if (isAddingNewCrag) {
          const cragRes = CreateCragRequestSchema.safeParse(newCragData);
          if (!cragRes.success) {
            toast.error(cragRes.error.errors[0].message || t('validation_error'));
            return;
          }
        }
        const routeRes = CreateRouteRequestSchema.safeParse({
          name: routeData.name,
          grade: routeData.grade,
          type: routeData.type,
          crag_id: isAddingNewCrag ? "dummy_id" : selectedCrag?.id || "",
        });
        if (!routeRes.success) {
          toast.error(routeRes.error.errors[0].message || t('validation_error'));
          return;
        }
        
        formAction({
          routeData: {
            name: routeData.name,
            grade: routeData.grade,
            type: routeData.type,
            crag_id: selectedCrag?.id || "",
          },
          cragData: isAddingNewCrag ? (newCragData as CreateCragRequest) : undefined,
          isAddingNewCrag,
        });
      }} className="space-y-8 animate-fade-in" style={{ animationDelay: "100ms" }}>
        <GlassCard title={t('route_details')} icon={<Mountain className="w-5 h-5" />}>
          <RouteDetailsForm value={routeData} onChange={setRouteData} />
        </GlassCard>

        <GlassCard title={t('crag_section')} icon={<Map className="w-5 h-5" />}>
          <div className="space-y-6">
            <CragSelector 
              selectedCrag={selectedCrag} 
              onSelect={setSelectedCrag} 
              disabled={isAddingNewCrag || isPending}
            />

            {!selectedCrag && (
              <>
                <div className="relative flex items-center py-2">
                  <div className="flex-grow border-t border-white/5"></div>
                  <span className="flex-shrink mx-4 text-[10px] font-black text-flash-text-disabled uppercase tracking-[0.3em]">{t('or')}</span>
                  <div className="flex-grow border-t border-white/5"></div>
                </div>

                <Button
                  type="button"
                  variant={isAddingNewCrag ? "secondary" : "outline"}
                  className="w-full flex items-center gap-2"
                  onClick={() => setIsAddingNewCrag(!isAddingNewCrag)}
                  disabled={isPending}
                >
                  {isAddingNewCrag ? (
                    <>
                      <X className="w-4 h-4" /> {t('cancel_adding_crag')}
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" /> {t('add_new_crag')}
                    </>
                  )}
                </Button>
              </>
            )}

            {isAddingNewCrag && !selectedCrag && (
              <CragForm countries={countries} value={newCragData} onChange={setNewCragData} />
            )}
          </div>
        </GlassCard>

        <Button 
          type="submit" 
          loading={isPending} 
          disabled={!canSubmit || isPending}
          className="w-full py-6 text-lg flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Rocket className="w-6 h-6" /> {t('publish_route')}
        </Button>
      </form>
    </div>
  );
}
