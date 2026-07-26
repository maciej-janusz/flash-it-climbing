"use client";
import { routebaseApi } from "@/lib/routebaseApi";

import { useState, useEffect } from "react";
import { useRouter } from "@/i18n/routing";
import { Plus, Mountain, Map, X, Rocket } from "lucide-react";
import type { Crag, Country, RouteType, CreateCragRequest } from "@/types/api";

import { Button } from "@/components/ui/Button";
import { GlassCard } from "@/components/ui/GlassCard";
import { CragSelector } from "@/components/crag/CragSelector";
import { CragForm, CragFormData, isCragValid } from "@/components/forms/CragForm";
import { RouteDetailsForm, RouteFormData, isRouteNameValid } from "@/components/forms/RouteDetailsForm";
import { useToast } from "@/hooks/useToast";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { useTranslations } from "next-intl";

export default function AddRoutePage() {
  const t = useTranslations('AddRoute');
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [countries, setCountries] = useState<Country[]>([]);
  
  const [routeData, setRouteData] = useState<RouteFormData>({ name: "", grade: "6a", type: "lead" });
  const [selectedCrag, setSelectedCrag] = useState<Crag | null>(null);
  const [isAddingNewCrag, setIsAddingNewCrag] = useState(false);
  const [newCragData, setNewCragData] = useState<CragFormData>({ name: "", area: "", country_id: "", location: null });

  const canSubmit = isRouteNameValid(routeData.name) && 
    (isAddingNewCrag ? isCragValid(newCragData) : !!selectedCrag);

  useEffect(() => {
    routebaseApi.getCountries().then(setCountries);
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    
    if (!canSubmit) {
      toast.error(t('validation_error'));
      return;
    }
    
    setLoading(true);

    try {
      let cragId = selectedCrag?.id || "";

      if (isAddingNewCrag) {
        const cragRes = await routebaseApi.createCrag(newCragData as CreateCragRequest);
        if (cragRes.success && cragRes.id) {
          cragId = cragRes.id;
          toast.success(t('new_crag_success'));
        } else {
          toast.error(cragRes.error || t('crag_create_error'));
          setLoading(false);
          return;
        }
      }

      if (!cragId) {
        toast.error(t('crag_required_error'));
        setLoading(false);
        return;
      }

      const routeRes = await routebaseApi.createRoute({ name: routeData.name, grade: routeData.grade, type: routeData.type, crag_id: cragId });

      if (routeRes.success) {
        toast.success(t('route_create_success'));
        if (routeRes.id) {
          router.push(`/route/${routeRes.id}`);
        } else {
          router.push("/");
        }
      } else {
        toast.error(routeRes.error || t('route_create_error'));
      }
    } catch (error: unknown) {
      console.error(error);
      toast.error(t('unexpected_error'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <ProtectedRoute>
      <div className="max-w-3xl mx-auto space-y-8">
        <header className="animate-fade-in text-center">
          <h1 className="text-4xl font-black text-white mb-2 tracking-tighter">{t('title')}</h1>
          <p className="text-flash-text-muted font-medium">{t('subtitle')}</p>
        </header>

        <form onSubmit={handleSubmit} className="space-y-8 animate-fade-in" style={{ animationDelay: "100ms" }}>
          <GlassCard title={t('route_details')} icon={<Mountain className="w-5 h-5" />}>
            <RouteDetailsForm value={routeData} onChange={setRouteData} />
          </GlassCard>

          <GlassCard title={t('crag_section')} icon={<Map className="w-5 h-5" />}>
            <div className="space-y-6">
              <CragSelector 
                selectedCrag={selectedCrag} 
                onSelect={setSelectedCrag} 
                disabled={isAddingNewCrag}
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
            loading={loading} 
            disabled={!canSubmit || loading}
            className="w-full py-6 text-lg flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Rocket className="w-6 h-6" /> {t('publish_route')}
          </Button>
        </form>
      </div>
    </ProtectedRoute>
  );
}
