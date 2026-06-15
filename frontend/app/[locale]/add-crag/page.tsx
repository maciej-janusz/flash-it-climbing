"use client";

import { useState, useEffect } from "react";
import { useRouter } from "@/i18n/routing";
import { Mountain, Rocket, ArrowLeft } from "lucide-react";
import { getCountries, createCrag } from "@/lib/api";
import type { Country, CreateCragRequest } from "@/types/api";

import { Button } from "@/components/ui/Button";
import { GlassCard } from "@/components/ui/GlassCard";
import { CragForm } from "@/components/forms/CragForm";
import { useToast } from "@/hooks/useToast";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { Link } from "@/i18n/routing";
import { useTranslations } from "next-intl";

export default function AddCragPage() {
  const t = useTranslations('AddCrag');
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [countries, setCountries] = useState<Country[]>([]);
  const [cragData, setCragData] = useState<CreateCragRequest>({ 
    name: "", 
    area: "", 
    country_id: "" 
  });

  useEffect(() => {
    getCountries().then(setCountries);
  }, []);

  // Validation
  const isNameValid = (name: string) => name.trim().length >= 2;
  const isAreaValid = (area: string) => area.trim().length >= 2;
  const isCountryValid = (id: string) => id !== "";

  const canSubmit = isNameValid(cragData.name) && 
                    isAreaValid(cragData.area) && 
                    isCountryValid(cragData.country_id);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    
    if (!canSubmit) {
      toast.error(t('validation_error'));
      return;
    }

    setLoading(true);

    try {
      const res = await createCrag(cragData);

      if (res.success) {
        toast.success(t('create_success'));
        router.push("/explore");
      } else {
        toast.error(res.error || t('create_error'));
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
      <div className="max-w-2xl mx-auto space-y-8 py-8 px-4">
        <Link 
          href="/explore" 
          className="inline-flex items-center gap-2 text-flash-text-muted hover:text-white transition-colors text-sm font-bold uppercase tracking-widest"
        >
          <ArrowLeft className="w-4 h-4" /> {t('back_to_explore')}
        </Link>

        <header className="animate-fade-in">
          <h1 className="text-4xl font-black text-white mb-2 tracking-tighter">{t('title')}</h1>
          <p className="text-flash-text-muted font-medium">{t('subtitle')}</p>
        </header>

        <form onSubmit={handleSubmit} className="space-y-8 animate-fade-in" style={{ animationDelay: "100ms" }}>
          <GlassCard title={t('crag_details')} icon={<Mountain className="w-5 h-5" />}>
            <div className="space-y-4">
              <CragForm countries={countries} onChange={setCragData} />
            </div>
          </GlassCard>

          <Button 
            type="submit" 
            loading={loading} 
            disabled={!canSubmit || loading}
            className="w-full py-6 text-lg flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Rocket className="w-6 h-6" /> {t('create_crag_btn')}
          </Button>
        </form>
      </div>
    </ProtectedRoute>
  );
}
