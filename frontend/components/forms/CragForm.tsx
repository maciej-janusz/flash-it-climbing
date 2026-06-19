"use client";

import { useState } from "react";
import type { Country, GeoPoint } from "@/types/api";
import { Input } from "../ui/Input";
import { Select } from "../ui/Select";
import { useTranslations } from "next-intl";
import { parseCoordinates, GeoCoordinates } from "@/lib/geo";
import { CheckCircle2, AlertCircle } from "lucide-react";

interface CragFormProps {
  countries: Country[];
  onChange: (data: { name: string; area: string; country_id: string; location?: GeoPoint | null }) => void;
}

export function CragForm({ countries, onChange }: CragFormProps) {
  const [data, setData] = useState({ name: "", area: "", country_id: "" });
  const [coordsInput, setCoordsInput] = useState("");
  const [parsedCoords, setParsedCoords] = useState<GeoCoordinates | null>(null);

  const t = useTranslations('CragForm');

  const handleChange = (field: string, value: string) => {
    const newData = { ...data, [field]: value };
    setData(newData);
    
    onChange({
      ...newData,
      location: parsedCoords ? { type: "Point", coordinates: [parsedCoords.longitude, parsedCoords.latitude] } : null
    });
  };

  const handleCoordsChange = (value: string) => {
    setCoordsInput(value);
    const parsed = parseCoordinates(value);
    setParsedCoords(parsed);
    
    onChange({
      ...data,
      location: parsed ? { type: "Point", coordinates: [parsed.longitude, parsed.latitude] } : null
    });
  };

  const isNameValid = (name: string) => name.trim().length >= 2;
  const isAreaValid = (area: string) => area.trim().length >= 2;
  const isCountryValid = (id: string) => id !== "";

  return (
    <div className="space-y-6 pt-6 border-t border-white/5 mt-4 animate-slide-down">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-1">
          <Input
            required
            label={t('crag_name_label')}
            placeholder={t('crag_name_placeholder')}
            value={data.name}
            onChange={(e) => handleChange("name", e.target.value)}
            error={data.name && !isNameValid(data.name) ? t('min_2_chars') : undefined}
          />
        </div>

        <div className="space-y-1">
          <Input
            required
            label={t('crag_area_label')}
            placeholder={t('crag_area_placeholder')}
            value={data.area}
            onChange={(e) => handleChange("area", e.target.value)}
            error={data.area && !isAreaValid(data.area) ? t('min_2_chars') : undefined}
          />
        </div>

        <div className="md:col-span-2 space-y-1">
          <Select
            required
            label={t('crag_country_label')}
            value={data.country_id}
            onChange={(e) => handleChange("country_id", e.target.value)}
            options={[
              { value: "", label: t('crag_country_placeholder') },
              ...countries.map(c => ({ value: c.id, label: c.name }))
            ]}
            error={!isCountryValid(data.country_id) ? t('crag_country_error') : undefined}
          />
        </div>

        <div className="md:col-span-2 space-y-1">
          <Input
            label={t('crag_coords_label') || "Współrzędne (opcjonalnie)"}
            placeholder={t('crag_coords_placeholder') || "np. 50.123, 19.456 lub link z Google Maps"}
            value={coordsInput}
            onChange={(e) => handleCoordsChange(e.target.value)}
          />
          {coordsInput && (
            <div className={`text-sm mt-2 flex items-center gap-2 ${parsedCoords ? 'text-green-500' : 'text-yellow-500'}`}>
              {parsedCoords ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Rozpoznano: Lat: {parsedCoords.latitude.toFixed(5)}, Lng: {parsedCoords.longitude.toFixed(5)}</span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-4 h-4" />
                  <span>Nie rozpoznano formatu współrzędnych. Użyj formatu z kropką dziesiętną.</span>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
