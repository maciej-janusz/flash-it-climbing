import { serverApi } from "@/lib/api/serverApi";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AddCragClientForm } from "./AddCragClientForm";
import type { Country } from "@/types/api";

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
