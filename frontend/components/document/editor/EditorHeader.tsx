import { Loader2, CheckCircle2, AlertCircle, ArrowLeft, Trash2, Eye } from 'lucide-react';
import { cn } from "@/lib/utils/utils";
import { Link, useRouter } from "@/i18n/routing";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useSafeBack } from "@/hooks/useSafeBack";

interface EditorHeaderProps {
  namespace?: string;
  viewHref?: string;
  documentName: string;
  handleNameChange: (name: string) => void;
  saveState: 'idle' | 'saving' | 'saved' | 'error' | 'conflict';
  retryNow: () => void;
  onDelete?: () => void;
}

export function EditorHeader({
  namespace,
  viewHref,
  documentName,
  handleNameChange,
  saveState,
  retryNow,
  onDelete
}: EditorHeaderProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const t = useTranslations(namespace ?? 'BetaDocs');
  // returnTo carries the page the editor was opened from (e.g. a profile/list card) --
  // prefer it over viewHref so leaving the editor doesn't force a detour through the
  // viewer the user never actually visited.
  const returnTo = searchParams.get('returnTo');
  const goBack = useSafeBack(returnTo || viewHref || '/');

  return (
    <div className="doc-title mb-8 md:mb-12 border-b border-flash-border pb-6 px-4 md:px-0">
      <div
        className="grid gap-x-4 gap-y-8 md:flex md:items-center md:gap-4"
        style={{
          gridTemplateColumns: "auto 1fr auto",
          gridTemplateAreas: `"nav . actions" "title title title"`,
        }}
      >
        <div style={{ gridArea: "nav" }} className="flex items-center gap-4">
          <button
            onClick={() => { router.refresh(); setTimeout(() => goBack(), 50); }}
            title={t('header_back')}
            className="flex items-center justify-center w-12 h-12 bg-flash-primary/10 hover:bg-flash-primary/20 rounded-xl border border-flash-primary/20 shrink-0 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-6 h-6 text-flash-primary" />
          </button>
          {viewHref && (
            // replace, not push: the Eye/Edit pair is a dedicated toggle, not a "visit" --
            // pushing would leave a stale editor/viewer entry in history for every toggle,
            // so the generic Back button would have to click through them before reaching
            // wherever the user actually came from. Carries the original returnTo forward
            // (rather than pointing back at this editor page) so Back on the viewer side
            // still skips straight to that origin.
            <Link
              href={{ pathname: viewHref, query: returnTo ? { returnTo } : undefined }}
              replace
              title={t('view_document')}
              className="flex items-center justify-center w-12 h-12 bg-white/5 hover:bg-white/10 rounded-xl border border-white/10 shrink-0 transition-colors cursor-pointer"
            >
              <Eye className="w-6 h-6 text-flash-text-muted" />
            </Link>
          )}
        </div>

        <div style={{ gridArea: "title" }} className="min-w-0 relative md:flex-1 md:-ml-3">
          <input
            type="text"
            value={documentName}
            onChange={(e) => handleNameChange(e.target.value)}
            title={documentName}
            className="text-xl sm:text-2xl md:text-4xl font-light tracking-tight bg-transparent border border-transparent hover:border-flash-border focus:border-flash-primary rounded-md px-3 py-1 outline-none text-flash-text w-full min-w-0 truncate transition-all"
            placeholder={t('header_doc_name')}
          />
        </div>

        <div style={{ gridArea: "actions" }} className="flex items-center gap-2 shrink-0">
          <div className={cn(
            "flex items-center gap-2 px-3 py-1.5 rounded-full text-xs md:text-sm font-medium transition-all duration-300",
            saveState === 'idle' ? "opacity-0 invisible" : "opacity-100 visible",
            saveState === 'saving' ? "bg-flash-primary/10 text-flash-primary border border-flash-primary/20" : "",
            saveState === 'saved' ? "bg-green-500/10 text-green-500 border border-green-500/20" : "",
            saveState === 'error' ? "bg-red-500/10 text-red-500 border border-red-500/20" : "",
            saveState === 'conflict' ? "bg-amber-500/10 text-amber-500 border border-amber-500/20" : ""
          )}>
            {saveState === 'saving' && <Loader2 className="w-3.5 h-3.5 md:w-4 md:h-4 animate-spin" />}
            {saveState === 'saved' && <CheckCircle2 className="w-3.5 h-3.5 md:w-4 md:h-4" />}
            {saveState === 'error' && (
              <button
                onClick={retryNow}
                className="flex items-center gap-1.5 hover:bg-red-500/20 px-2 py-1 -mx-2 -my-1 rounded-md transition-colors"
                title={t('header_save_error_hint')}
              >
                <AlertCircle className="w-3.5 h-3.5 md:w-4 md:h-4" />
                <span className="hidden md:inline">{t('header_save_error')}</span>
              </button>
            )}
            {saveState === 'conflict' && (
              // A version conflict means our local state is provably stale (see useSaveState) —
              // unlike a plain error, retrying with the same data isn't safe, only a reload is.
              <button
                onClick={() => window.location.reload()}
                className="flex items-center gap-1.5 hover:bg-amber-500/20 px-2 py-1 -mx-2 -my-1 rounded-md transition-colors"
                title={t('header_save_conflict_hint')}
              >
                <AlertCircle className="w-3.5 h-3.5 md:w-4 md:h-4" />
                <span className="hidden md:inline">{t('header_save_conflict')}</span>
              </button>
            )}
            {saveState !== 'error' && saveState !== 'conflict' && (
              <span className="hidden md:inline">
                {saveState === 'saving' && t('header_saving')}
                {saveState === 'saved' && t('header_saved')}
              </span>
            )}
          </div>

          {onDelete && (
            <button
              onClick={onDelete}
              title={t('header_delete')}
              className="flex items-center justify-center w-10 h-10 md:w-12 md:h-12 bg-red-500/10 hover:bg-red-500/20 rounded-xl border border-red-500/20 shrink-0 transition-colors cursor-pointer text-red-500"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
