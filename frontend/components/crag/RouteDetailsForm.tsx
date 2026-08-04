"use client";

import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import type { RouteType } from "@/types/api";
import { useTranslations } from "next-intl";

export interface RouteFormData {
  name: string;
  grade: string;
  type: RouteType;
}

export const isRouteNameValid = (n: string) => n.trim().length >= 2;

interface RouteDetailsFormProps {
  value: RouteFormData;
  onChange: (data: RouteFormData) => void;
}

export const GRADES = ["4a", "4a+", "4b", "4b+", "4c", "4c+", "5a", "5a+", "5b", "5b+", "5c", "5c+", "6a", "6a+", "6b", "6b+", "6c", "6c+", "7a", "7a+", "7b", "7b+", "7c", "7c+", "8a", "8a+", "8b", "8b+", "8c", "8c+", "9a", "9a+", "9b", "9b+", "9c", "9c+"];

export function RouteDetailsForm({ value, onChange }: RouteDetailsFormProps) {
  const t = useTranslations('AddRoute');

  const handleChange = (field: keyof RouteFormData, val: string) => {
    if (field === "type") {
      const newGrade = val === "boulder" ? value.grade.toUpperCase() : value.grade.toLowerCase();
      onChange({ ...value, type: val as RouteType, grade: newGrade });
    } else {
      onChange({ ...value, [field]: val });
    }
  };

  const availableGrades = value.type === "boulder" ? GRADES.map(g => g.toUpperCase()) : GRADES;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <div className="space-y-1">
        <Input
          required
          label={t('route_name')}
          value={value.name}
          onChange={(e) => handleChange("name", e.target.value)}
          placeholder={t('route_name_placeholder')}
          className={value.name && !isRouteNameValid(value.name) ? "border-red-500/50" : ""}
        />
        {value.name && !isRouteNameValid(value.name) && (
          <p className="text-[10px] text-red-400 ml-1 font-bold italic">{t('min_2_chars')}</p>
        )}
      </div>
      <Select
        label={t('grade')}
        value={value.grade}
        onChange={(e) => handleChange("grade", e.target.value)}
        options={availableGrades.map(g => ({ value: g, label: g }))}
      />
      <div className="md:col-span-2 space-y-2">
        <label className="text-xs font-black text-flash-text-muted uppercase tracking-widest ml-1">{t('type')}</label>
        <div className="flex bg-white/5 p-1 rounded-[1.25rem] border border-white/5">
          {(["lead", "boulder"] as const).map((tp) => (
            <button
              key={tp}
              type="button"
              onClick={() => handleChange("type", tp)}
              className={`flex-1 py-3 rounded-xl text-sm font-black transition-all ${
                value.type === tp 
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
  );
}
