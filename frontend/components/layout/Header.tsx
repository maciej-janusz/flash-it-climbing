"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Link } from "@/i18n/routing";
import { useTranslations } from "next-intl";
import { Menu, X, LogIn, User as UserIcon, LogOut, ArrowRight, ShieldAlert } from "lucide-react";
import { SearchBar } from "./SearchBar";
import { useAuth } from "@/components/providers/AuthContext";
import { Button } from "@/components/ui/Button";
import { LocaleSwitcher } from "./LocaleSwitcher";
import { useUnreadCount } from "@/hooks/useUnreadCount";

export function Header() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { user, logout, openAuthModal } = useAuth();
  const t = useTranslations('Header');
  const unreadCount = useUnreadCount(user?.id);
  // The menu is a full-screen fixed overlay. Without locking the page underneath, a
  // swipe over it scrolls the content behind the menu instead of doing nothing.
  // The lock goes on <html>: that is this document's scrolling element, so setting
  // overflow on <body> alone has no effect.
  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = previous;
    };
  }, [isMobileMenuOpen]);

  return (
    <>
      {/* Height comes from --header-height so that everything which has to sit below the
          header — the mobile menu overlay, the mobile search panel, the scheme editor
          toolbars — reads the same single value instead of repeating the number. */}
      <header className="sticky top-0 z-50 h-[var(--header-height)] glass border-b border-white/5 shadow-sm">
        <div className="relative z-50 mx-auto flex h-full max-w-7xl items-center justify-between px-4 md:px-8 bg-transparent">
        <Link
          href="/"
          className="flex items-center gap-3 transition-transform hover:scale-[1.02] active:scale-[0.98]"
          onClick={() => setIsMobileMenuOpen(false)}
        >
          {/* Sized on the image itself. `h-full` here resolved against a parent whose
              own height came from this image, so it fell back to the SVG's intrinsic
              200x100 and spilled out of the header on every page. */}
          <Image
            src="/logo.svg"
            alt="Flash It"
            width={120}
            height={48}
            priority
            unoptimized
            className="h-10 md:h-12 w-auto object-contain"
          />
        </Link>
        
        <div className="hidden md:block flex-1 max-w-2xl mx-8">
          <SearchBar />
        </div>
        
        <nav className="hidden md:flex items-center gap-6">
          <Link href="/explore" className="text-sm font-bold text-flash-text-muted hover:text-white transition-colors uppercase tracking-wider">
            {t('explore')}
          </Link>
          <LocaleSwitcher />
          {/* The logout control is a sibling of the profile link, not a child of it: a
              <button> nested inside an <a> is invalid HTML and leaves the two controls
              fighting over the same click. */}
          {user ? (
            <div className="flex items-center gap-2">
              {user.is_superuser && (
                <Link
                  href="/admin/reports"
                  className="p-2 text-flash-text-muted hover:text-flash-primary transition-colors"
                  title={t("admin_nav")}
                >
                  <ShieldAlert className="w-5 h-5" />
                </Link>
              )}
              <Link href="/profile" className="flex items-center gap-3 group cursor-pointer relative hover:bg-white/5 px-3 py-1.5 rounded-2xl transition-colors">
                <div className="relative">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-flash-primary/30 to-flash-accent/30 border border-flash-primary/20 flex items-center justify-center text-flash-primary group-hover:scale-110 transition-transform duration-300 overflow-hidden relative">
                    {user.picture && user.picture.startsWith("http") ? (
                      <Image src={user.picture} alt="Avatar" fill sizes="32px" className="object-cover" />
                    ) : (
                      <UserIcon className="w-4 h-4" />
                    )}
                  </div>
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 bg-red-500 text-white text-[10px] font-black rounded-full flex items-center justify-center leading-none">
                      {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                  )}
                </div>
                <div className="hidden lg:block">
                  <p className="text-sm font-black text-white">{user.full_name?.split(" ")[0]}</p>
                </div>
              </Link>
              <button
                onClick={() => logout()}
                className="p-2 text-flash-text-muted hover:text-red-400 transition-colors"
                title={t('logout')}
                aria-label={t('logout')}
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <Button 
              size="sm" 
              variant="outline" 
              className="flex items-center gap-2"
              onClick={() => openAuthModal("login")}
            >
              <LogIn className="w-4 h-4" /> {t('login')}
            </Button>
          )}
        </nav>

        <div className="flex items-center gap-2 md:hidden">
           <div className="w-10 h-10 flex items-center justify-center">
             <SearchBar />
           </div>
           <button 
             onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
             className="text-flash-primary p-2 focus:outline-none"
             aria-label="Toggle Menu"
           >
             <span className="text-3xl">{isMobileMenuOpen ? <X className="w-8 h-8" /> : <Menu className="w-8 h-8" />}</span>
           </button>
        </div>
      </div>
    </header>

      {/* Mobile Menu Overlay */}
      {isMobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-40 bg-black/95 backdrop-blur-3xl animate-fade-in flex flex-col pt-[var(--header-height)]">
          <div className="p-6 flex flex-col flex-1 overflow-y-auto gap-8">
            
            <nav className="flex flex-col gap-6 flex-1">
              <Link 
                href="/explore" 
                className="text-3xl font-black text-white hover:text-flash-primary transition-colors flex items-center justify-between group py-2"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                {t('explore_areas')}
                <ArrowRight className="w-8 h-8 text-flash-text-disabled group-hover:text-flash-primary group-hover:translate-x-2 transition-all" />
              </Link>
              
              <div className="flex-1 min-h-[2rem]" /> {/* Spacer */}

              {user ? (
                <div className="flex flex-col gap-4 mt-auto pb-8">
                  {user.is_superuser && (
                    <Link
                      href="/admin/reports"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="flex items-center gap-3 p-4 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 transition-colors text-flash-text-muted hover:text-white"
                    >
                      <ShieldAlert className="w-5 h-5" />
                      <span className="text-base font-bold">{t('admin_nav')}</span>
                    </Link>
                  )}
                  <Link href="/profile" onClick={() => setIsMobileMenuOpen(false)} className="flex items-center gap-4 p-5 rounded-3xl bg-white/5 border border-white/10 mb-2 shadow-inner hover:bg-white/10 transition-colors">
                    <div className="relative">
                      <div className="w-14 h-14 rounded-full bg-gradient-to-br from-flash-primary/30 to-flash-accent/30 flex items-center justify-center text-flash-primary shadow-lg overflow-hidden border border-flash-primary/20 relative">
                        {user.picture && user.picture.startsWith("http") ? (
                          <Image src={user.picture} alt="Avatar" fill sizes="56px" className="object-cover" />
                        ) : (
                          <UserIcon className="w-7 h-7" />
                        )}
                      </div>
                      {unreadCount > 0 && (
                        <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 bg-red-500 text-white text-xs font-black rounded-full flex items-center justify-center leading-none">
                          {unreadCount > 99 ? "99+" : unreadCount}
                        </span>
                      )}
                    </div>
                    <div>
                      <p className="text-xs text-flash-text-muted uppercase tracking-widest font-black mb-1">{t('logged_in_as')}</p>
                      <p className="text-xl font-black text-white">{user.full_name}</p>
                    </div>
                  </Link>

                  <button 
                    onClick={() => {
                      logout();
                      setIsMobileMenuOpen(false);
                    }}
                    className="text-lg font-black text-red-400 py-5 bg-red-500/10 border border-red-500/20 rounded-2xl flex items-center justify-center gap-3 active:scale-95 transition-all"
                  >
                    <LogOut className="w-5 h-5" /> {t('logout')}
                  </button>
                </div>
              ) : (
                <div className="mt-auto pb-8 pt-8 border-t border-white/10">
                  <Button 
                    className="w-full py-6 text-lg rounded-2xl flex items-center justify-center gap-3 shadow-lg shadow-flash-primary/20"
                    onClick={() => {
                      openAuthModal("login");
                      setIsMobileMenuOpen(false);
                    }}
                  >
                    <LogIn className="w-6 h-6" /> {t('login')}
                  </Button>
                </div>
              )}
              <div className="flex justify-center pb-8">
                <LocaleSwitcher />
              </div>
            </nav>
          </div>
        </div>
      )}
    </>
  );
}
