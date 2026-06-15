"use client";

import { useState } from "react";
import type { Country } from "@/types/api";
import { Input } from "../ui/Input";
import { Select } from "../ui/Select";
import { useTranslations } from "next-intl";

interface CragFormProps {
  countries: Country[];
  onChange: (data: { name: string; area: string; country_id: string }) => void;
}

export function CragForm({ countries, onChange }: CragFormProps) {
  const [data, setData] = useState({ name: "", area: "", country_id: "" });
  const t = useTranslations('CragForm');

  const handleChange = (field: string, value: string) => {
    const newData = { ...data, [field]: value };
    setData(newData);
    onChange(newData);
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
      </div>
    </div>
  );
}
