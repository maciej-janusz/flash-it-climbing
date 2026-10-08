"use client";
import { routebaseApi } from "@/lib/api/routebaseApi";

import { useState, useRef, useEffect, useLayoutEffect } from "react";
import { createPortal, flushSync } from "react-dom";
import { Link } from "@/i18n/routing";
import { Search, ArrowRight } from "lucide-react";
import type { Route, Crag } from "@/types/api";
import { useDebounce } from "@/hooks/useDebounce";
import { useTranslations } from "next-intl";

type Tab = "routes" | "crags";

type SearchBarProps = {
  /** Only one rendered instance should own the global Cmd/Ctrl+K shortcut — see Header.tsx,
   * which mounts a desktop and a mobile SearchBar side by side (shown/hidden via CSS
   * breakpoints, both always present in the DOM). Without this gate both instances
   * would react to the same keydown, and the hidden one's portal — which escapes its
   * `md:hidden` ancestor by rendering into document.body — would win the focus race. */
  enableShortcut?: boolean;
};

/**
 * A search bar component with tab switching (routes/crags) and debounced search functionality.
 */
export function SearchBar({ enableShortcut = false }: SearchBarProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [debouncedQuery, query, setQuery] = useDebounce("", 300);
  const [tab, setTab] = useState<Tab>("routes");
  const [results, setResults] = useState<Route[] | Crag[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const anchorRef = useRef<HTMLDivElement>(null);
  const portalRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia('(min-width: 768px)').matches : false
  );
  const [anchorRect, setAnchorRect] = useState<{ top: number; left: number; width: number } | null>(null);
  const t = useTranslations('SearchBar');

  useEffect(() => {
    // Responses can land out of order (a slow "ma" after a fast "marie", or a routes
    // request after switching to crags) — only the latest query/tab may write results.
    let stale = false;

    async function performSearch() {
      const q = debouncedQuery.trim();
      if (q.length < 2) {
        setResults([]);
        setSearched(false);
        return;
      }

      setLoading(true);
      setSearched(true);
      try {
        const data = tab === "routes"
          ? await routebaseApi.searchRoutes(q)
          : await routebaseApi.searchCrags(q);
        if (!stale) setResults(data);
      } catch (err) {
        console.error("Search failed:", err);
        if (!stale) setResults([]);
      } finally {
        if (!stale) setLoading(false);
      }
    }
    performSearch();
    return () => { stale = true; };
  }, [debouncedQuery, tab]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (
        anchorRef.current && !anchorRef.current.contains(target) &&
        portalRef.current && !portalRef.current.contains(target)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (!enableShortcut) return;
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        // Mount the portal synchronously so the focus() call below runs in the
        // same tick the input is created, which desktop Safari is more likely
        // to honor for a gesture-triggered focus than a later microtask.
        flushSync(() => setIsOpen((open) => !open));
        inputRef.current?.focus();
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, [enableShortcut]);

  // Belt-and-suspenders for the click-to-open path and for Safari when the
  // synchronous focus() above doesn't take: retry once after paint.
  useEffect(() => {
    if (!isOpen) return;
    const el = inputRef.current;
    if (!el || document.activeElement === el) return;
    el.focus();
    const raf = requestAnimationFrame(() => {
      if (document.activeElement !== el) el.focus();
    });
    return () => cancelAnimationFrame(raf);
  }, [isOpen]);

  // Tracks Tailwind's `md` breakpoint so the portaled panel knows whether to anchor
  // itself under the search box (desktop) or sit as a viewport-relative overlay
  // (mobile) — see the anchorRect effect below.
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const handler = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // Portaled to document.body so `fixed` positioning isn't hijacked by the header's
  // backdrop-blur (a filter/transform ancestor becomes the containing block for fixed
  // descendants, not the viewport) — so position is measured here instead. useLayoutEffect
  // so the rect is ready before paint, avoiding a visible jump to (0,0) on open.
  useLayoutEffect(() => {
    if (!isOpen || !isDesktop) return;
    const updateRect = () => {
      if (anchorRef.current) {
        const r = anchorRef.current.getBoundingClientRect();
        // anchorRect.top: the panel is meant to cover the compact search box in
        // place (it stops rendering while the panel's open — see the button below —
        // so nothing is left showing under it) and expand downward from there. That
        // only reads correctly if the panel's z-index actually clears the header's
        // (see the z-[var(--z-modal)] on the portal below); it does not on its own.
        setAnchorRect({ top: r.top, left: r.left, width: r.width });
      }
    };
    updateRect();
    window.addEventListener("resize", updateRect);
    return () => window.removeEventListener("resize", updateRect);
  }, [isOpen, isDesktop]);

  return (
    <div ref={anchorRef} className="relative flex-1 max-w-xl w-full">
      {/* Always rendered, even while open — only hidden via `invisible` (which,
          unlike unmounting or `hidden`, keeps its layout box). The desktop panel
          below anchors itself to this element's own rect; if it unmounted instead,
          the wrapper would collapse to zero height the moment it did, and every
          later resize-triggered remeasurement would then anchor to that collapsed
          box instead of where the button actually sits. */}
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        tabIndex={isOpen ? -1 : 0}
        aria-hidden={isOpen}
        className={`flex md:w-full items-center justify-center md:justify-between gap-2 rounded-full md:rounded-2xl border border-white/5 bg-white/5 p-3 md:px-4 md:py-2.5 text-left text-sm text-flash-text-muted transition-all hover:bg-white/10 hover:border-white/10 shadow-sm ${isOpen ? "invisible pointer-events-none" : ""}`}
      >
        <div className="flex items-center gap-3">
          <Search className="w-5 h-5 md:w-4 md:h-4 text-flash-primary opacity-80" />
          <span className="hidden md:inline">{t('placeholder_all')}</span>
        </div>
        <kbd className="hidden md:inline-flex h-5 items-center gap-1 rounded border border-white/10 bg-black/30 px-1.5 font-mono text-[10px] font-medium text-flash-text-disabled">
          <span className="text-xs">⌘</span>K
        </kbd>
      </button>
      {isOpen && createPortal(
        <>
          <div
            className="md:hidden fixed inset-0 z-[var(--z-modal)] bg-black/60 backdrop-blur-sm animate-fade-in"
            onClick={() => setIsOpen(false)}
          />
          <div
            ref={portalRef}
            className={
              isDesktop
                // Deliberately covers the header's own search box in place (see the
                // anchorRect.top comment above) — needs to clear the header's own
                // z-[var(--z-header)], not just sit in the --z-overlay tier below it.
                ? "fixed z-[var(--z-modal)] rounded-[2rem] border border-white/10 bg-black/95 backdrop-blur-md shadow-[0_0_60px_-15px_rgba(0,0,0,1)] animate-slide-down overflow-hidden flex flex-col"
                : "fixed inset-x-4 top-[calc(var(--header-height)+0.75rem)] z-[var(--z-modal)] rounded-[2rem] border border-white/10 bg-black/95 backdrop-blur-md shadow-[0_0_60px_-15px_rgba(0,0,0,1)] animate-slide-down overflow-hidden flex flex-col"
            }
            style={isDesktop && anchorRect ? { top: anchorRect.top, left: anchorRect.left, width: anchorRect.width } : undefined}
          >
          {/* Header/Input area */}
          <div className="flex items-center px-6 py-4 gap-4 border-b border-white/5">
            <Search className="w-6 h-6 text-flash-primary" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tab === "routes" ? t('placeholder_routes') : t('placeholder_crags')}
              className="flex-1 bg-transparent border-none outline-none text-lg text-white placeholder:text-flash-text-disabled"
            />
            <div className="hidden sm:flex bg-white/5 p-1 rounded-xl border border-white/5">
              {(["routes", "crags"] as const).map((tabName) => (
                <button
                  key={tabName}
                  type="button"
                  // Buttons take focus on mousedown by default, which would pull it away
                  // from the query input mid-search (and dismiss the mobile keyboard).
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setTab(tabName)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all ${
                    tab === tabName
                      ? "bg-flash-primary text-black shadow-lg shadow-flash-primary/20"
                      : "text-flash-text-muted hover:text-white"
                  }`}
                >
                  {tabName === "routes" ? t('tab_routes') : t('tab_crags')}
                </button>
              ))}
            </div>
          </div>

          {/* Mobile Quick Tabs (Visible only on small screens) */}
          <div className="sm:hidden flex bg-black/40 p-1 border-b border-white/5">
            {(["routes", "crags"] as const).map((tabName) => (
              <button
                key={tabName}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setTab(tabName)}
                className={`flex-1 py-2 text-xs font-black transition-all ${
                  tab === tabName
                    ? "text-flash-primary bg-white/5 rounded-lg"
                    : "text-flash-text-muted"
                }`}
              >
                {tabName === "routes" ? t('tab_routes') : t('tab_crags')}
              </button>
            ))}
          </div>

          {/* Results Area */}
          <div className="max-h-[350px] overflow-y-auto p-3 bg-black/40">
            {!searched && query.length < 2 ? (
              <div className="py-8 text-center text-flash-text-disabled text-sm font-medium">
                {t('min_chars')}
              </div>
            ) : loading ? (
              <div className="py-12 flex flex-col items-center justify-center gap-3">
                 <div className="w-6 h-6 border-2 border-flash-primary border-t-transparent rounded-full animate-spin" />
                 <p className="text-[10px] font-black text-flash-text-disabled uppercase tracking-[0.3em]">{t('searching')}</p>
              </div>
            ) : results.length === 0 ? (
               <div className="py-12 text-center flex flex-col items-center gap-2">
                 <p className="text-sm font-bold text-flash-text-disabled uppercase tracking-widest opacity-80">
                   {t('no_results')} &bdquo;{debouncedQuery.trim()}&rdquo;
                 </p>
                 <span className="text-xs text-flash-text-muted">{t('try_different')}</span>
               </div>
            ) : tab === "routes" ? (
              <ul className="space-y-1">
                {(results as Route[]).map((r) => (
                  <li key={r.id}>
                    <Link
                      href={`/route/${r.id}`}
                      onClick={() => setIsOpen(false)}
                      className="flex items-center justify-between rounded-xl px-4 py-3 transition hover:bg-white/5 group"
                    >
                      <div className="flex flex-col">
                        <span className="font-bold text-white group-hover:text-flash-primary transition-colors">
                          {r.name}
                        </span>
                        <span className="text-[10px] font-black text-flash-text-muted uppercase tracking-widest opacity-60 mt-0.5">
                          {r.crag_name}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono font-extrabold text-sm text-flash-primary drop-shadow-glow">
                          {r.grade}
                        </span>
                        <ArrowRight className="w-4 h-4 text-flash-text-disabled group-hover:text-flash-primary transition-colors transform group-hover:translate-x-1" />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <ul className="space-y-1">
                {(results as Crag[]).map((c) => (
                  <li key={c.id}>
                    <Link
                      href={`/crag/${c.id}`}
                      onClick={() => setIsOpen(false)}
                      className="flex items-center justify-between rounded-xl px-4 py-3 transition hover:bg-white/5 group"
                    >
                      <div className="flex flex-col">
                        <span className="font-bold text-white group-hover:text-flash-primary transition-colors">
                          {c.name}
                        </span>
                        <span className="text-[10px] font-black text-flash-text-muted uppercase tracking-widest opacity-60 mt-0.5">
                          {c.area} · {c.country_name}
                        </span>
                      </div>
                      <ArrowRight className="w-4 h-4 text-flash-text-disabled group-hover:text-flash-primary transition-colors transform group-hover:translate-x-1" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Footer Area with Add Route Link */}
          <div className="p-4 bg-flash-bg-secondary border-t border-white/5 flex items-center justify-between shadow-inner">
            <span className="text-xs text-flash-text-muted font-medium">{t('not_found')}</span>
            <Link
              href={
                tab === "crags" && debouncedQuery.trim()
                  ? `/add-crag?name=${encodeURIComponent(debouncedQuery.trim())}`
                  : tab === "crags"
                  ? "/add-crag"
                  : "/add-route"
              }
              onClick={() => setIsOpen(false)}
              className="text-xs font-bold text-flash-primary hover:text-white transition-colors flex items-center gap-1.5 group px-3 py-1.5 bg-flash-primary/10 rounded-lg hover:bg-flash-primary/20"
            >
               {tab === "crags" ? t('add_crag') : t('add_route')} <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>
        </div>
        </>,
        document.body
      )}
    </div>
  );
}
