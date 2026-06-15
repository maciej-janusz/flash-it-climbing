"use client";

import { useState, useEffect } from "react";
import { useRouter } from "@/i18n/routing";
import { Plus, Mountain, Map, X, Rocket } from "lucide-react";
import { getCountries, createCrag, createRoute } from "@/lib/api";
import type { Crag, Country, RouteType } from "@/types/api";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { GlassCard } from "@/components/ui/GlassCard";
import { CragSelector } from "@/components/crag/CragSelector";
import { CragForm } from "@/components/forms/CragForm";
import { useToast } from "@/hooks/useToast";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { useTranslations } from "next-intl";

export default function AddRoutePage() {
  const t = useTranslations('AddRoute');
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [countries, setCountries] = useState<Country[]>([]);
  
  const [name, setName] = useState("");
  const [grade, setGrade] = useState("6a");
  const [type, setType] = useState<RouteType>("lead");
  const [selectedCrag, setSelectedCrag] = useState<Crag | null>(null);
  const [isAddingNewCrag, setIsAddingNewCrag] = useState(false);
  const [newCragData, setNewCragData] = useState({ name: "", area: "", country_id: "" });

  const grades = ["6a", "6a+", "6b", "6b+", "6c", "6c+", "7a", "7a+", "7b", "7b+", "7c", "7c+", "8a", "8a+", "8b", "8b+", "8c", "8c+", "9a", "9a+", "9b", "9b+", "9c", "9c+"];

  // Validation helpers
  const isRouteNameValid = (n: string) => n.trim().length >= 2;
  const isNewCragValid = (data: { name: string; area: string; country_id: string }) => 
    data.name.trim().length >= 2 && data.area.trim().length >= 2 && data.country_id !== "";

  const canSubmit = isRouteNameValid(name) && 
    (isAddingNewCrag ? isNewCragValid(newCragData) : !!selectedCrag);

  useEffect(() => {
    getCountries().then(setCountries);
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
        const cragRes = await createCrag(newCragData);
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

      const routeRes = await createRoute({ name, grade, type, crag_id: cragId });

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
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-1">
                <Input
                  required
                  label={t('route_name')}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t('route_name_placeholder')}
                  className={name && !isRouteNameValid(name) ? "border-red-500/50" : ""}
                />
                {name && !isRouteNameValid(name) && (
                  <p className="text-[10px] text-red-400 ml-1 font-bold italic">{t('min_2_chars')}</p>
                )}
              </div>
              <Select
                label={t('grade')}
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                options={grades.map(g => ({ value: g, label: g }))}
              />
              <div className="md:col-span-2 space-y-2">
                <label className="text-xs font-black text-flash-text-muted uppercase tracking-widest ml-1">{t('type')}</label>
                <div className="flex bg-white/5 p-1 rounded-[1.25rem] border border-white/5">
                  {(["lead", "boulder"] as const).map((tp) => (
                    <button
                      key={tp}
                      type="button"
                      onClick={() => setType(tp)}
                      className={`flex-1 py-3 rounded-xl text-sm font-black transition-all ${
                        type === tp 
                          ? "bg-flash-primary text-black shadow-lg shadow-flash-primary/20" 
                          : "text-flash-text-muted hover:text-white"
                      }`}
                    >
                      {tp === "lead" ? t('type_lead') : t('type_boulder')}
                    </button>
                  ))}
                </div>
              </div>
            </div>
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
                <CragForm countries={countries} onChange={setNewCragData} />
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
