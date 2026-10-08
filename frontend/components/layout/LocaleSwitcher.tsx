"use client";

import {useLocale} from 'next-intl';
import {usePathname, useRouter} from '@/i18n/routing';
import { Globe } from "lucide-react";
import { useState, useRef, useEffect } from "react";

export function LocaleSwitcher() {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  function changeLocale(nextLocale: string) {
    setIsOpen(false);
    // Use the next-intl router to replace path
    router.replace(pathname, {locale: nextLocale});
  }

  return (
    <div className="relative" ref={dropdownRef}>
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 hover:bg-white/10 transition-colors text-sm font-bold text-flash-text-muted hover:text-white uppercase tracking-wider"
      >
        <Globe className="w-4 h-4" />
        {locale === 'en' ? 'EN' : 'PL'}
      </button>

      {isOpen && (
        <div className="absolute top-1/2 -translate-y-1/2 left-full ml-4 md:top-full md:translate-y-0 md:left-auto md:right-0 md:ml-0 md:mt-2 py-2 w-32 bg-flash-bg-secondary border border-white/10 rounded-xl shadow-xl z-50 overflow-hidden">
          <button
            onClick={() => changeLocale('pl')}
            className={`w-full text-left px-4 py-2 text-sm font-bold transition-colors ${locale === 'pl' ? 'text-flash-primary bg-white/5' : 'text-flash-text-muted hover:text-white hover:bg-white/5'}`}
          >
            Polski
          </button>
          <button
            onClick={() => changeLocale('en')}
            className={`w-full text-left px-4 py-2 text-sm font-bold transition-colors ${locale === 'en' ? 'text-flash-primary bg-white/5' : 'text-flash-text-muted hover:text-white hover:bg-white/5'}`}
          >
            English
          </button>
        </div>
      )}
    </div>
  );
}
