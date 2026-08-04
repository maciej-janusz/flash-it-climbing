"use client";
import { useEffect, useState, useTransition } from "react";
import { updateProfileAction, deleteAccountAction } from "@/app/[locale]/profile-setup/actions";
import { Loader2, Save, X } from "lucide-react";
import { useTranslations, useLocale } from "next-intl";
import { useToast } from "@/hooks/useToast";
import { CLIMBING_GRADES } from "@/lib/utils/grades";
import { useAuth } from "@/components/providers/AuthContext";
import { useRouter } from "@/i18n/routing";
import { TagOut } from "@/types/api";

interface ProfileEditorProps {
  user: any;
  setIsEditing: (val: boolean) => void;
  refreshUser: () => Promise<void>;
}

export function ProfileEditor({ user, setIsEditing, refreshUser }: ProfileEditorProps) {
  const t = useTranslations("Profile");
  const tTags = useTranslations("Tags");
  const tSetup = useTranslations("ProfileSetup");
  const toast = useToast();
  const { logout } = useAuth();
  const router = useRouter();
  const locale = useLocale();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [height, setHeight] = useState<string>("");
  const [birthYear, setBirthYear] = useState<string>("");
  const [gender, setGender] = useState<string>("");
  const [sportLevelOs, setSportLevelOs] = useState<string>("");
  const [sportLevelRp, setSportLevelRp] = useState<string>("");
  const [sportLevelFlash, setSportLevelFlash] = useState<string>("");
  const [boulderLevelRp, setBoulderLevelRp] = useState<string>("");
  const [boulderLevelFlash, setBoulderLevelFlash] = useState<string>("");
  const [routePreferences, setRoutePreferences] = useState<string[]>([]);
  const [availableTags, setAvailableTags] = useState<TagOut[]>([]);
  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setFirstName(user.first_name || "");
      setLastName(user.last_name || "");
      setHeight(user.height ? String(user.height) : "");
      setBirthYear(user.birth_year ? String(user.birth_year) : "");
      setGender(user.gender || "");
      setSportLevelOs(user.sport_level?.os || "");
      setSportLevelRp(user.sport_level?.rp || "");
      setSportLevelFlash(user.sport_level?.flash || "");
      setBoulderLevelRp(user.boulder_level?.rp || "");
      setBoulderLevelFlash(user.boulder_level?.flash || "");
      setRoutePreferences(user.route_preferences || []);
    }
  }, [user]);

  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}/v1/metadata/tags`, {
      headers: { "Accept-Language": locale }
    })
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setAvailableTags(data);
      })
      .catch((err) => console.error("Failed to fetch tags", err));
  }, []);

  const tagsByCategory = availableTags.reduce((acc, tag) => {
    if (!acc[tag.category]) acc[tag.category] = [];
    acc[tag.category].push(tag);
    return acc;
  }, {} as Record<string, TagOut[]>);

  const [isPending, startTransition] = useTransition();

  const handleSaveProfile = () => {
    const newErrors: Record<string, boolean> = {};
    if (firstName.length < 2) newErrors.firstName = true;
    if (lastName.length < 2) newErrors.lastName = true;
    if (height && (isNaN(parseInt(height)) || parseInt(height) < 50 || parseInt(height) > 250)) newErrors.height = true;
    if (birthYear && (isNaN(parseInt(birthYear)) || parseInt(birthYear) < 1900 || parseInt(birthYear) > new Date().getFullYear())) newErrors.birthYear = true;

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      toast.error(t("save_profile_error"));
      return;
    }
    setErrors({});

    startTransition(async () => {
      setIsSaving(true);
      const state = await updateProfileAction(null, {
        first_name: firstName,
        last_name: lastName,
        height: height ? parseInt(height) : null,
        birth_year: birthYear ? parseInt(birthYear) : null,
        gender: gender || null,
        sport_level: {
          os: sportLevelOs || null,
          rp: sportLevelRp || null,
          flash: sportLevelFlash || null,
        },
        boulder_level: {
          rp: boulderLevelRp || null,
          flash: boulderLevelFlash || null,
        },
        route_preferences: routePreferences,
      });

      if (state.success) {
        toast.success(t("save_profile_success"));
        setIsEditing(false);
        await refreshUser();
      } else {
        toast.error(state.error || t("save_profile_error"));
      }
      setIsSaving(false);
    });
  };

  const handleDeleteAccount = () => {
    if (!window.confirm(t("delete_account_confirm"))) return;
    if (!window.confirm(t("delete_account_confirm_secondary"))) return;
    startTransition(async () => {
      setIsSaving(true);
      const res = await deleteAccountAction();
      if (res.success) {
        logout();
        toast.success(t("account_deleted"));
        router.push("/");
      } else {
        toast.error(res.error || t("delete_account_error"));
      }
      setIsSaving(false);
    });
  };

  return (
    <div className="mb-4 space-y-3">
      <div className="flex flex-col md:flex-row gap-3">
        <div className="flex-1">
          <label className={`block text-xs mb-1 ${errors.firstName ? "text-red-500" : "text-flash-text-muted"}`}>
            {t("first_name")}
          </label>
          <input
            type="text"
            value={firstName}
            onChange={(e) => {
              setFirstName(e.target.value);
              if (errors.firstName) setErrors({ ...errors, firstName: false });
            }}
            placeholder={t("first_name_placeholder")}
            className={`bg-black/20 border focus:border-flash-primary rounded-xl px-4 py-2 text-white outline-none transition-colors w-full ${
              errors.firstName ? "border-red-500" : "border-white/10"
            }`}
          />
        </div>
        <div className="flex-1">
          <label className={`block text-xs mb-1 ${errors.lastName ? "text-red-500" : "text-flash-text-muted"}`}>
            {t("last_name")}
          </label>
          <input
            type="text"
            value={lastName}
            onChange={(e) => {
              setLastName(e.target.value);
              if (errors.lastName) setErrors({ ...errors, lastName: false });
            }}
            placeholder={t("last_name_placeholder")}
            className={`bg-black/20 border focus:border-flash-primary rounded-xl px-4 py-2 text-white outline-none transition-colors w-full ${
              errors.lastName ? "border-red-500" : "border-white/10"
            }`}
          />
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-3">
        <div className="flex-1">
          <label className={`block text-xs mb-1 ${errors.height ? "text-red-500" : "text-flash-text-muted"}`}>
            {tSetup("height")}
          </label>
          <input
            type="number"
            value={height}
            onChange={(e) => {
              setHeight(e.target.value);
              if (errors.height) setErrors({ ...errors, height: false });
            }}
            placeholder={tSetup("height_placeholder")}
            className={`w-full bg-black/20 border focus:border-flash-primary rounded-xl px-4 py-2 text-white outline-none transition-colors ${
              errors.height ? "border-red-500" : "border-white/10"
            }`}
          />
        </div>
        <div className="flex-1">
          <label className="block text-xs text-flash-text-muted mb-1">{tSetup("gender")}</label>
          <select
            value={gender}
            onChange={(e) => setGender(e.target.value)}
            className="w-full bg-black/20 border border-white/10 focus:border-flash-primary rounded-xl px-4 py-2 text-white outline-none appearance-none"
          >
            <option value="">{tSetup("select_gender")}</option>
            <option value="male">{tSetup("gender_male")}</option>
            <option value="female">{tSetup("gender_female")}</option>
          </select>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-3">
        <div className="flex-1">
          <label className={`block text-xs mb-1 ${errors.birthYear ? "text-red-500" : "text-flash-text-muted"}`}>
            {tSetup("birth_year")}
          </label>
          <input
            type="number"
            value={birthYear}
            onChange={(e) => {
              setBirthYear(e.target.value);
              if (errors.birthYear) setErrors({ ...errors, birthYear: false });
            }}
            placeholder={tSetup("birth_year_placeholder")}
            className={`w-full bg-black/20 border focus:border-flash-primary rounded-xl px-4 py-2 text-white outline-none transition-colors ${
              errors.birthYear ? "border-red-500" : "border-white/10"
            }`}
          />
        </div>
      </div>

      <div className="space-y-4">
        <label className="block text-sm font-medium text-flash-text-muted">{tSetup("sport_level")}</label>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-xs text-flash-text-muted mb-1">{tSetup("sport_level_os")}</label>
            <select
              value={sportLevelOs}
              onChange={(e) => setSportLevelOs(e.target.value)}
              className="w-full bg-black/20 border border-white/10 focus:border-flash-primary rounded-xl px-4 py-2 text-white appearance-none transition-colors"
            >
              <option value="">{tSetup("select_grade")}</option>
              {CLIMBING_GRADES.map((grade) => (
                <option key={grade} value={grade}>{grade}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-flash-text-muted mb-1">{tSetup("sport_level_rp")}</label>
            <select
              value={sportLevelRp}
              onChange={(e) => setSportLevelRp(e.target.value)}
              className="w-full bg-black/20 border border-white/10 focus:border-flash-primary rounded-xl px-4 py-2 text-white appearance-none transition-colors"
            >
              <option value="">{tSetup("select_grade")}</option>
              {CLIMBING_GRADES.map((grade) => (
                <option key={grade} value={grade}>{grade}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-flash-text-muted mb-1">{tSetup("sport_level_flash")}</label>
            <select
              value={sportLevelFlash}
              onChange={(e) => setSportLevelFlash(e.target.value)}
              className="w-full bg-black/20 border border-white/10 focus:border-flash-primary rounded-xl px-4 py-2 text-white appearance-none transition-colors"
            >
              <option value="">{tSetup("select_grade")}</option>
              {CLIMBING_GRADES.map((grade) => (
                <option key={grade} value={grade}>{grade}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <label className="block text-sm font-medium text-flash-text-muted">{tSetup("boulder_level")}</label>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-flash-text-muted mb-1">{tSetup("boulder_level_rp")}</label>
            <select
              value={boulderLevelRp}
              onChange={(e) => setBoulderLevelRp(e.target.value)}
              className="w-full bg-black/20 border border-white/10 focus:border-flash-primary rounded-xl px-4 py-2 text-white appearance-none transition-colors"
            >
              <option value="">{tSetup("select_grade")}</option>
              {CLIMBING_GRADES.map((grade) => (
                <option key={grade} value={grade.toUpperCase()}>{grade.toUpperCase()}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-flash-text-muted mb-1">{tSetup("boulder_level_flash")}</label>
            <select
              value={boulderLevelFlash}
              onChange={(e) => setBoulderLevelFlash(e.target.value)}
              className="w-full bg-black/20 border border-white/10 focus:border-flash-primary rounded-xl px-4 py-2 text-white appearance-none transition-colors"
            >
              <option value="">{tSetup("select_grade")}</option>
              {CLIMBING_GRADES.map((grade) => (
                <option key={grade} value={grade.toUpperCase()}>{grade.toUpperCase()}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div>
        <label className="block text-xs text-flash-text-muted mb-3">{tSetup("preferences")}</label>
        <div className="space-y-4">
          {Object.entries(tagsByCategory).map(([category, catTags]) => (
            <div key={category}>
              <h3 className="text-[10px] font-bold text-flash-text-muted/70 mb-2 uppercase tracking-wider">{category}</h3>
              <div className="flex flex-wrap gap-2">
                {catTags.map((tag) => {
                  const isSelected = routePreferences.includes(tag.id);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => {
                        if (isSelected) {
                          setRoutePreferences((prev) => prev.filter((t) => t !== tag.id));
                        } else {
                          setRoutePreferences((prev) => [...prev, tag.id]);
                        }
                      }}
                      className={`px-3 py-1 text-xs rounded-full border transition-colors ${
                        isSelected
                          ? "bg-flash-primary/20 border-flash-primary text-flash-primary"
                          : "bg-black/20 border-white/10 text-flash-text-muted hover:text-white"
                      }`}
                    >
                      {tag.name}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-center md:justify-start gap-2 pt-2">
        <button
          onClick={handleSaveProfile}
          disabled={isSaving}
          className="flex items-center gap-2 bg-flash-primary hover:bg-flash-primary/90 text-white px-4 py-2 rounded-xl font-bold transition-colors disabled:opacity-50"
        >
          {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {t("save")}
        </button>
        <button
          onClick={() => {
            setIsEditing(false);
          }}
          disabled={isSaving}
          className="flex items-center gap-2 bg-white/5 hover:bg-white/10 text-white px-4 py-2 rounded-xl font-bold transition-colors"
        >
          <X className="w-4 h-4" />
          {t("cancel")}
        </button>
      </div>

      <div className="flex items-center justify-between pt-6 mt-4 border-t border-white/10">
        <button
          type="button"
          onClick={handleDeleteAccount}
          disabled={isSaving}
          className="text-red-500 hover:text-red-400 text-sm font-bold transition-colors"
        >
          {t("delete_account")}
        </button>
      </div>
    </div>
  );
}
