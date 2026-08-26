import { serverApi } from "@/lib/api/serverApi";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AddCragClientForm } from "./AddCragClientForm";
import { toCountry, type Country, type RawCountry } from "@/types/api";
import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'AddCrag' });
  return { title: t('title') };
}
export default async function AddCragPage({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const sp = await searchParams;
  const initialName = typeof sp.name === "string" ? sp.name : "";

  let countries: Country[] = [];
  try {
    const res = await serverApi("/v1/routebase/countries");
    const rawCountries: RawCountry[] = await res.json();
    countries = rawCountries.map(toCountry);
  } catch (err) {
    console.error("Failed to fetch countries", err);
  }

  return (
    <ProtectedRoute>
      <AddCragClientForm countries={countries} initialName={initialName} />
    </ProtectedRoute>
  );
}
