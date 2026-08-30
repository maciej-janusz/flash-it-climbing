"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "@/i18n/routing";
import { useTranslations } from "next-intl";
import { Mail, ArrowRight, Loader2 } from "lucide-react";
import { useAuth } from "@/components/providers/AuthContext";
import { useToast } from "@/hooks/useToast";
import { useDeleteAccount } from "@/hooks/useDeleteAccount";
import { ProfileSetupBasicData } from "@/components/profile-setup/ProfileSetupBasicData";
import { ProfileSetupPreferences } from "@/components/profile-setup/ProfileSetupPreferences";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { TagOut } from "@/types/api";
import { authApi } from "@/lib/api/authApi";
import { translateAuthError } from "@/lib/api/authErrorCodes";

export function ProfileSetupClientForm({ tags }: { tags: TagOut[] }) {
  const { user, loading, refreshUser } = useAuth();
  const router = useRouter();
  const t = useTranslations("ProfileSetup");
  const tProfile = useTranslations("Profile");
  const toast = useToast();

  const [height, setHeight] = useState<string>("");
  const [birthYear, setBirthYear] = useState<string>("");
  const [gender, setGender] = useState<string>("");
  const [sportLevelOs, setSportLevelOs] = useState<string>("");
  const [sportLevelRp, setSportLevelRp] = useState<string>("");
  const [sportLevelFlash, setSportLevelFlash] = useState<string>("");
  const [boulderLevelRp, setBoulderLevelRp] = useState<string>("");
  const [boulderLevelFlash, setBoulderLevelFlash] = useState<string>("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const [isPending, startTransition] = useTransition();
  const deleteAccount = useDeleteAccount();

  useEffect(() => {
    if (!loading && user === null) {
      router.push("/");
    }
  }, [user, loading, router]);

  useEffect(() => {
    if (user) {
      if (user.height) setHeight(user.height.toString());
      if (user.birth_year) setBirthYear(user.birth_year.toString());
      if (user.gender) setGender(user.gender);
      if (user.sport_level) {
        if (user.sport_level.os) setSportLevelOs(user.sport_level.os);
        if (user.sport_level.rp) setSportLevelRp(user.sport_level.rp);
        if (user.sport_level.flash) setSportLevelFlash(user.sport_level.flash);
      }
      if (user.boulder_level) {
        if (user.boulder_level.rp) setBoulderLevelRp(user.boulder_level.rp);
        if (user.boulder_level.flash) setBoulderLevelFlash(user.boulder_level.flash);
      }
      if (user.route_preferences) {
        setSelectedTags(user.route_preferences);
      }
    }
  }, [user]);

  const toggleTag = (tag: string) => {
    if (selectedTags.includes(tag)) {
      setSelectedTags(selectedTags.filter((t) => t !== tag));
    } else {
      setSelectedTags([...selectedTags, tag]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const newErrors: Record<string, boolean> = {};
    if (height && (isNaN(parseInt(height)) || parseInt(height) < 50 || parseInt(height) > 250))
      newErrors.height = true;
    if (
      birthYear &&
      (isNaN(parseInt(birthYear)) ||
        parseInt(birthYear) < 1900 ||
        parseInt(birthYear) > new Date().getFullYear())
    )
      newErrors.birthYear = true;

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    setErrors({});

    startTransition(async () => {
      try {
        await authApi.updateProfile({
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
          route_preferences: selectedTags,
          is_profile_completed: true,
        });

        toast.success(tProfile("save_profile_success"));
        await refreshUser();
        router.push("/");
      } catch (err) {
        toast.error(translateAuthError(err instanceof Error ? err.message : undefined, tProfile, "save_profile_error"));
      }
    });
  };

  if (loading) return null;

  return (
    <div className="min-h-screen pb-24 pt-12 relative overflow-hidden">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[500px] bg-flash-primary/10 blur-[120px] rounded-full pointer-events-none" />

      <div className="max-w-4xl mx-auto relative z-10">
        <div className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-white to-white/60 mb-4">
            {t("title")}
          </h1>
          <p className="text-flash-text-muted text-lg max-w-xl mx-auto">{t("subtitle")}</p>
        </div>

        {user && !user.is_verified && (
          <div className="bg-orange-500/10 border border-orange-500/30 rounded-2xl p-5 mb-8 flex items-start gap-4 shadow-[0_0_30px_-10px_rgba(249,115,22,0.2)]">
            <div className="p-3 bg-orange-500/20 rounded-xl">
              <Mail className="w-6 h-6 text-orange-400 shrink-0" />
            </div>
            <div>
              <h3 className="text-orange-400 font-bold text-lg mb-1">{t("verify_email_title")}</h3>
              <p className="text-orange-400/80 text-sm leading-relaxed">{t("verify_email_desc")}</p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-8">
          <ProfileSetupBasicData
            gender={gender}
            setGender={setGender}
            height={height}
            setHeight={setHeight}
            birthYear={birthYear}
            setBirthYear={setBirthYear}
            errors={errors}
            setErrors={setErrors}
          />

          <ProfileSetupPreferences
            sportLevelOs={sportLevelOs}
            setSportLevelOs={setSportLevelOs}
            sportLevelRp={sportLevelRp}
            setSportLevelRp={setSportLevelRp}
            sportLevelFlash={sportLevelFlash}
            setSportLevelFlash={setSportLevelFlash}
            boulderLevelRp={boulderLevelRp}
            setBoulderLevelRp={setBoulderLevelRp}
            boulderLevelFlash={boulderLevelFlash}
            setBoulderLevelFlash={setBoulderLevelFlash}
            tags={tags}
            selectedTags={selectedTags}
            toggleTag={toggleTag}
          />

          <div className="pt-8 flex flex-col gap-6">
            <button
              type="submit"
              disabled={isPending}
              className="w-full bg-gradient-to-r from-flash-primary to-flash-accent hover:from-flash-primary-hover hover:to-flash-primary text-black py-5 rounded-2xl font-black text-xl transition-all duration-300 shadow-[0_0_40px_-10px_rgba(242,92,5,0.5)] hover:shadow-[0_0_60px_-10px_rgba(242,92,5,0.7)] hover:scale-[1.01] flex items-center justify-center gap-3 disabled:opacity-50"
            >
              {isPending ? <Loader2 className="w-6 h-6 animate-spin" /> : t("save_continue")}{" "}
              {!isPending && <ArrowRight className="w-6 h-6" />}
            </button>

            <button
              type="button"
              onClick={deleteAccount.requestDelete}
              disabled={deleteAccount.isDeletingAccount}
              className="w-full text-red-500/60 hover:text-red-500 hover:bg-red-500/10 py-4 rounded-xl font-bold transition-all text-sm"
            >
              {tProfile("delete_account")}
            </button>
          </div>
        </form>
      </div>

      <ConfirmModal
        isOpen={deleteAccount.isConfirmOpen}
        title={deleteAccount.confirmTitle}
        message={deleteAccount.confirmMessage}
        confirmLabel={deleteAccount.confirmLabel}
        cancelLabel={deleteAccount.cancelLabel}
        onConfirm={deleteAccount.confirmDelete}
        onCancel={deleteAccount.cancelDelete}
      />
    </div>
  );
}
