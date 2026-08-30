"use client";

import { useRef, useState } from "react";
import { CreateCragRequestSchema, type Country, type GeoPoint } from "@/types/api";
import { Input } from "../ui/Input";
import { Select } from "../ui/Select";
import { useTranslations } from "next-intl";
import { parseCoordinates, isMapsShortLink } from "@/lib/utils/geo";
import { routebaseApi } from "@/lib/api/routebaseApi";
import { CheckCircle2, AlertCircle } from "lucide-react";

export interface CragFormData {
  name: string;
  area: string;
  country_id: string;
  location?: GeoPoint | null;
}

export const isCragValid = (data: CragFormData) => {
  return CreateCragRequestSchema.safeParse(data).success;
};

interface CragFormProps {
  countries: Country[];
  value: CragFormData;
  onChange: (data: CragFormData) => void;
}

export function CragForm({ countries, value, onChange }: CragFormProps) {
  const [coordsInput, setCoordsInput] = useState("");
  const latestCoordsInputRef = useRef("");
  // Mirrors the `value` prop so the short-link resolution below can merge into
  // whatever the other fields currently are, not whatever they were when the
  // coordinates field was typed into.
  const latestValueRef = useRef(value);
  latestValueRef.current = value;

  const t = useTranslations('CragForm');

  const handleChange = (field: keyof CragFormData, val: string) => {
    onChange({ ...value, [field]: val });
  };

  const handleCoordsChange = (val: string) => {
    setCoordsInput(val);
    latestCoordsInputRef.current = val;
    const parsed = parseCoordinates(val);

    onChange({
      ...value,
      location: parsed ? { type: "Point", coordinates: [parsed.longitude, parsed.latitude] } : null
    });

    if (!parsed && isMapsShortLink(val)) {
      routebaseApi.resolveMapsShortLink(val).then((location) => {
        // The field may have changed (or been cleared) while the request was in
        // flight -- only apply a result that still matches what's on screen.
        if (latestCoordsInputRef.current === val && location) {
          onChange({ ...latestValueRef.current, location });
        }
      });
    }
  };

  return (
    <div className="space-y-6 pt-6 border-t border-white/5 mt-4 animate-slide-down">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-1">
          <Input
            required
            label={t('crag_name_label')}
            placeholder={t('crag_name_placeholder')}
            value={value.name}
            onChange={(e) => handleChange("name", e.target.value)}
            error={
              value.name === "" ? t('name_required') :
              value.name.trim().length < 2 ? t('min_2_chars') :
              undefined
            }
          />
        </div>

        <div className="space-y-1">
          <Input
            required
            label={t('crag_area_label')}
            placeholder={t('crag_area_placeholder')}
            value={value.area}
            onChange={(e) => handleChange("area", e.target.value)}
            error={
              value.area === "" ? t('area_required') :
              value.area.trim().length < 2 ? t('min_2_chars') :
              undefined
            }
          />
        </div>

        <div className="md:col-span-2 space-y-1">
          <Select
            required
            label={t('crag_country_label')}
            value={value.country_id}
            onChange={(e) => handleChange("country_id", e.target.value)}
            options={[
              { value: "", label: t('crag_country_placeholder') },
              ...countries.map(c => ({ value: c.id, label: c.name }))
            ]}
            error={value.country_id === "" ? t('crag_country_error') : undefined}
          />
        </div>

        <div className="md:col-span-2 space-y-1">
          <Input
            label={t('crag_coords_label')}
            placeholder={t('crag_coords_placeholder')}
            value={coordsInput}
            onChange={(e) => handleCoordsChange(e.target.value)}
          />
          {coordsInput && (
            <div className={`text-sm mt-2 flex items-center gap-2 ${value.location ? 'text-green-500' : 'text-yellow-500'}`}>
              {value.location ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Lat: {value.location.coordinates[1].toFixed(5)}, Lng: {value.location.coordinates[0].toFixed(5)}</span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-4 h-4" />
                  <span>{t('coords_unrecognized')}</span>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
