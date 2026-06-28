"use client";

import { Ruler, Calendar, User } from "lucide-react";
import { useTranslations } from "next-intl";

interface ProfileSetupBasicDataProps {
  gender: string;
  setGender: (val: string) => void;
  height: string;
  setHeight: (val: string) => void;
  birthYear: string;
  setBirthYear: (val: string) => void;
  errors: Record<string, boolean>;
  setErrors: (errs: Record<string, boolean>) => void;
}

export function ProfileSetupBasicData({
  gender,
  setGender,
  height,
  setHeight,
  birthYear,
  setBirthYear,
  errors,
  setErrors,
}: ProfileSetupBasicDataProps) {
  const t = useTranslations("ProfileSetup");
  const tProfile = useTranslations("Profile");

  return (
    <div className="bg-white/5 border border-white/10 rounded-3xl p-6 md:p-8 backdrop-blur-md relative overflow-hidden shadow-xl">
      <div className="absolute top-0 left-0 w-1.5 h-full bg-gradient-to-b from-blue-500 to-cyan-400" />
      <h2 className="text-2xl font-black text-white mb-8 flex items-center gap-3">
        <User className="text-blue-400 w-7 h-7" /> {tProfile("user_data")}
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Gender */}
        <div className="relative group md:col-span-2">
          <label className="block text-sm font-bold mb-3 text-flash-text-muted group-focus-within:text-white transition-colors">
            {t("gender")}
          </label>
          <div className="flex flex-col sm:flex-row gap-4">
            <button
              type="button"
              onClick={() => setGender("male")}
              className={`flex-1 py-4 px-6 rounded-2xl border-2 flex items-center justify-center gap-3 font-bold transition-all duration-300 ${
                gender === "male"
                  ? "bg-blue-500/10 border-blue-500 text-blue-400 shadow-[0_0_20px_-5px_rgba(59,130,246,0.4)] scale-[1.02]"
                  : "bg-black/40 border-white/5 text-white/60 hover:bg-white/5 hover:text-white hover:border-white/20"
              }`}
            >
              {t("gender_male")}
            </button>
            <button
              type="button"
              onClick={() => setGender("female")}
              className={`flex-1 py-4 px-6 rounded-2xl border-2 flex items-center justify-center gap-3 font-bold transition-all duration-300 ${
                gender === "female"
                  ? "bg-pink-500/10 border-pink-500 text-pink-400 shadow-[0_0_20px_-5px_rgba(236,72,153,0.4)] scale-[1.02]"
                  : "bg-black/40 border-white/5 text-white/60 hover:bg-white/5 hover:text-white hover:border-white/20"
              }`}
            >
              {t("gender_female")}
            </button>
          </div>
        </div>

        {/* Height */}
        <div className="relative group">
          <label
            className={`block text-sm font-bold mb-3 ${
              errors.height ? "text-red-500" : "text-flash-text-muted group-focus-within:text-white transition-colors"
            }`}
          >
            {t("height")}
          </label>
          <div className="relative">
            <Ruler
              className={`absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 ${
                errors.height ? "text-red-500" : "text-white/30 group-focus-within:text-blue-400 transition-colors"
              }`}
            />
            <input
              type="number"
              value={height}
              onChange={(e) => {
                setHeight(e.target.value);
                if (errors.height) setErrors({ ...errors, height: false });
              }}
              className={`w-full bg-black/40 border-2 rounded-2xl py-4 pl-12 pr-12 text-white font-bold outline-none transition-all ${
                errors.height
                  ? "border-red-500 shadow-[0_0_15px_-3px_rgba(239,68,68,0.3)]"
                  : "border-white/5 focus:border-blue-400 focus:shadow-[0_0_20px_-5px_rgba(59,130,246,0.3)] hover:border-white/20"
              }`}
              placeholder="180"
            />
            <span className="absolute right-5 top-1/2 -translate-y-1/2 text-white/30 font-bold text-sm pointer-events-none">
              cm
            </span>
          </div>
          {errors.height && <p className="text-red-500 text-xs mt-2 font-bold">{t("invalid_height")}</p>}
        </div>

        {/* Birth Year */}
        <div className="relative group">
          <label
            className={`block text-sm font-bold mb-3 ${
              errors.birthYear ? "text-red-500" : "text-flash-text-muted group-focus-within:text-white transition-colors"
            }`}
          >
            {t("birth_year")}
          </label>
          <div className="relative">
            <Calendar
              className={`absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 ${
                errors.birthYear ? "text-red-500" : "text-white/30 group-focus-within:text-blue-400 transition-colors"
              }`}
            />
            <input
              type="number"
              value={birthYear}
              onChange={(e) => {
                setBirthYear(e.target.value);
                if (errors.birthYear) setErrors({ ...errors, birthYear: false });
              }}
              className={`w-full bg-black/40 border-2 rounded-2xl py-4 pl-12 pr-6 text-white font-bold outline-none transition-all ${
                errors.birthYear
                  ? "border-red-500 shadow-[0_0_15px_-3px_rgba(239,68,68,0.3)]"
                  : "border-white/5 focus:border-blue-400 focus:shadow-[0_0_20px_-5px_rgba(59,130,246,0.3)] hover:border-white/20"
              }`}
              placeholder="1995"
            />
          </div>
          {errors.birthYear && <p className="text-red-500 text-xs mt-2 font-bold">{t("invalid_year")}</p>}
        </div>
      </div>
    </div>
  );
}
