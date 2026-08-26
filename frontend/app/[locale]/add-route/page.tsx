import { serverApi } from "@/lib/api/serverApi";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AddRouteClientForm } from "./AddRouteClientForm";
import { toCountry, type Country, type Crag, type RawCountry } from "@/types/api";
import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'AddRoute' });
  return { title: t('title') };
}
export default async function AddRoutePage({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const sp = await searchParams;
  const cragId = sp.crag_id as string | undefined;

  let initialCrag: Crag | null = null;
  if (cragId) {
    try {
      const cragRes = await serverApi(`/v1/routebase/crag/${cragId}`);
      const rawCrag = await cragRes.json();
      initialCrag = {
        ...rawCrag,
        id: String(rawCrag.id || rawCrag._id || cragId)
      };
    } catch (err) {
      console.error("Failed to fetch initial crag", err);
    }
  }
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
      <AddRouteClientForm countries={countries} initialCrag={initialCrag} />
    </ProtectedRoute>
  );
}
