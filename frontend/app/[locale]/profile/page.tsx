"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/providers/AuthContext";
import { getMyBetas, getLikedBetas, updateProfile, uploadAvatar, deleteAvatar } from "@/lib/api";
import { BetaCard } from "@/components/route/BetaCard";
import { User, Mail, Calendar, Loader2, Edit3, Save, X, Camera, Trash2, Heart } from "lucide-react";
import { useRouter } from "@/i18n/routing";
import { useRef } from "react";
import { useToast } from "@/hooks/useToast";
import { useTranslations } from "next-intl";

export default function ProfilePage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const t = useTranslations('Profile');
  
  const [betas, setBetas] = useState<any[]>([]);
  const [likedBetas, setLikedBetas] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'my_betas' | 'liked_betas'>('my_betas');
  const [loading, setLoading] = useState(true);
  
  const [isEditing, setIsEditing] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (user) {
      setFirstName(user.first_name || "");
      setLastName(user.last_name || "");
    }
  }, [user]);

  const handleSaveProfile = async () => {
    try {
      setIsSaving(true);
      await updateProfile({ first_name: firstName, last_name: lastName });
      toast.success(t('save_profile_success'));
      setIsEditing(false);
      window.location.reload();
    } catch (err) {
      toast.error(t('save_profile_error'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setIsSaving(true);
      toast.success(t('uploading_avatar'));
      await uploadAvatar(file);
      toast.success(t('avatar_updated'));
      window.location.reload();
    } catch (err) {
      toast.error(t('upload_avatar_error'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteAvatar = async () => {
    if (!window.confirm(t('delete_avatar_confirm'))) return;
    try {
      setIsSaving(true);
      await deleteAvatar();
      toast.success(t('avatar_deleted'));
      window.location.reload();
    } catch (err) {
      toast.error(t('delete_avatar_error'));
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/");
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    async function loadBetas() {
      if (!user) return;
      try {
        setLoading(true);
        // Using large limit to fetch all for now, or just limit=20 as default
        const [myBetasData, likedBetasData] = await Promise.all([
          getMyBetas(1, 20),
          getLikedBetas(1, 20)
        ]);
        setBetas(myBetasData);
        setLikedBetas(likedBetasData);
      } catch (err) {
        console.error("Failed to load user betas:", err);
      } finally {
        setLoading(false);
      }
    }
    
    if (user) {
      loadBetas();
    }
  }, [user]);

  if (authLoading || (!authLoading && !user)) {
    return (
      <div className="min-h-screen flex items-center justify-center pt-24 bg-flash-bg text-white">
        <Loader2 className="w-10 h-10 animate-spin text-flash-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-flash-bg text-white pt-24 pb-12">
      <div className="max-w-7xl mx-auto px-4 md:px-8">
        
        {/* User Info Section */}
        <div className="glass-card rounded-3xl p-8 mb-12 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-flash-primary/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
          
          {!isEditing && (
            <button 
              onClick={() => setIsEditing(true)} 
              className="absolute z-20 top-6 right-6 p-2 bg-white/5 hover:bg-white/10 rounded-full transition-colors text-flash-text-muted hover:text-white"
              title={t('edit_profile')}
            >
              <Edit3 className="w-5 h-5" />
            </button>
          )}

          <div className="relative z-10 flex flex-col md:flex-row items-center gap-8">
            <div className="relative group">
              <div className="w-24 h-24 bg-gradient-to-br from-flash-primary/30 to-flash-accent/30 rounded-full flex items-center justify-center text-flash-primary overflow-hidden border border-flash-primary/20 group-hover:border-flash-primary transition-all relative">
                {user?.picture ? (
                  <img src={user.picture} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                  <User className="w-12 h-12" />
                )}
                {isEditing && (
                  <div 
                    className="absolute inset-0 bg-black/60 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Camera className="w-6 h-6 text-white" />
                  </div>
                )}
              </div>
              {isEditing && user?.picture && (
                <button 
                  onClick={handleDeleteAvatar}
                  disabled={isSaving}
                  className="absolute -top-1 -right-1 bg-red-500 hover:bg-red-600 text-white p-1.5 rounded-full z-30 transition-colors shadow-lg disabled:opacity-50"
                  title={t('delete_avatar')}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleAvatarUpload} 
                accept="image/*" 
                className="hidden" 
              />
            </div>
            
            <div className="flex-1 text-center md:text-left">
              {isEditing ? (
                <div className="mb-4 space-y-3">
                  <div className="flex flex-col md:flex-row gap-3">
                    <input 
                      type="text" 
                      value={firstName} 
                      onChange={e => setFirstName(e.target.value)}
                      placeholder={t('first_name_placeholder')}
                      className="bg-black/20 border border-white/10 focus:border-flash-primary rounded-xl px-4 py-2 text-white outline-none"
                    />
                    <input 
                      type="text" 
                      value={lastName} 
                      onChange={e => setLastName(e.target.value)}
                      placeholder={t('last_name_placeholder')}
                      className="bg-black/20 border border-white/10 focus:border-flash-primary rounded-xl px-4 py-2 text-white outline-none"
                    />
                  </div>
                  <div className="flex items-center justify-center md:justify-start gap-2">
                    <button 
                      onClick={handleSaveProfile}
                      disabled={isSaving}
                      className="flex items-center gap-2 bg-flash-primary hover:bg-flash-primary/90 text-white px-4 py-2 rounded-xl font-bold transition-colors disabled:opacity-50"
                    >
                      {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                      {t('save')}
                    </button>
                    <button 
                      onClick={() => {
                        setIsEditing(false);
                        setFirstName(user?.first_name || "");
                        setLastName(user?.last_name || "");
                      }}
                      disabled={isSaving}
                      className="flex items-center gap-2 bg-white/5 hover:bg-white/10 text-white px-4 py-2 rounded-xl font-bold transition-colors"
                    >
                      <X className="w-4 h-4" />
                      {t('cancel')}
                    </button>
                  </div>
                </div>
              ) : (
                <h1 className="text-3xl font-black mb-2">{user?.first_name} {user?.last_name}</h1>
              )}
              
              <div className="flex flex-col md:flex-row items-center md:items-start gap-4 text-flash-text-muted">
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4" />
                  <span>{user?.email}</span>
                </div>
                <div className="flex items-center gap-2">
                  <User className="w-4 h-4" />
                  <span>{t('creator_badge')}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs Section */}
        <div className="flex items-center gap-4 mb-8 border-b border-white/10 pb-4">
          <button 
            onClick={() => setActiveTab('my_betas')}
            className={`text-xl font-bold transition-colors ${activeTab === 'my_betas' ? 'text-white' : 'text-flash-text-muted hover:text-white/80'}`}
          >
            {t('your_betas')} <span className="text-sm font-normal px-2 py-0.5 bg-white/10 rounded-full">{betas.length}</span>
          </button>
          <button 
            onClick={() => setActiveTab('liked_betas')}
            className={`text-xl font-bold transition-colors ${activeTab === 'liked_betas' ? 'text-white' : 'text-flash-text-muted hover:text-white/80'}`}
          >
            {t('liked_betas')} <span className="text-sm font-normal px-2 py-0.5 bg-white/10 rounded-full">{likedBetas.length}</span>
          </button>
        </div>

        {/* Betas List Section */}
        <div>
          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-flash-primary" />
            </div>
          ) : activeTab === 'my_betas' ? (
            betas.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {betas.map((beta) => (
                  <BetaCard key={beta._id || beta.id} beta={beta} />
                ))}
              </div>
            ) : (
              <div className="glass-card rounded-3xl p-12 flex flex-col items-center justify-center text-center">
                <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mb-4">
                  <Calendar className="w-8 h-8 text-white/20" />
                </div>
                <h3 className="text-xl font-bold text-white mb-2">{t('no_betas_title')}</h3>
                <p className="text-flash-text-muted max-w-md">
                  {t('no_betas_desc')}
                </p>
              </div>
            )
          ) : (
            likedBetas.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {likedBetas.map((beta) => (
                  <BetaCard key={beta._id || beta.id} beta={beta} />
                ))}
              </div>
            ) : (
              <div className="glass-card rounded-3xl p-12 flex flex-col items-center justify-center text-center">
                <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mb-4">
                  <Heart className="w-8 h-8 text-white/20" />
                </div>
                <h3 className="text-xl font-bold text-white mb-2">{t('no_liked_betas_title')}</h3>
                <p className="text-flash-text-muted max-w-md">
                  {t('no_liked_betas_desc')}
                </p>
              </div>
            )
          )}
        </div>

      </div>
    </div>
  );
}
