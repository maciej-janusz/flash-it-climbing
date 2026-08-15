import { serverApi } from "@/lib/api/serverApi";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AddCragClientForm } from "./AddCragClientForm";
import type { Country } from "@/types/api";
import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'AddCrag' });
  return { title: t('title') };
}
export default async function AddCragPage() {
  let countries: Country[] = [];
  try {
    const res = await serverApi("/v1/routebase/countries");
    const rawCountries = await res.json();
    countries = rawCountries.map((c: any) => ({
      ...c,
      id: String(c.id || c._id || "")
    }));
  } catch (err) {
    console.error("Failed to fetch countries", err);
  }

  return (
    <ProtectedRoute>
      <AddCragClientForm countries={countries} />
    </ProtectedRoute>
  );
}
