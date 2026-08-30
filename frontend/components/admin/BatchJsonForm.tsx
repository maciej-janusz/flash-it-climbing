"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { AlertTriangle, CheckCircle2, Loader2, SkipForward, Upload } from "lucide-react";
import { routebaseApi } from "@/lib/api/routebaseApi";
import { useToast } from "@/hooks/useToast";
import { translateErrorCode } from "@/lib/api/errorCodes";
import type { BatchResult } from "@/types/routebase";

interface BatchJsonFormProps {
  entity: "crags" | "routes";
  /** Shown greyed out in the empty field, so the expected payload is never a guess. */
  example: string;
}

type Parsed = { ok: true; value: unknown[] } | { ok: false; error: string } | { ok: null };

export function BatchJsonForm({ entity, example }: BatchJsonFormProps) {
  const t = useTranslations("Admin");
  const tErrors = useTranslations("Errors");
  const toast = useToast();

  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<BatchResult | null>(null);

  const parsed = useMemo<Parsed>(() => {
    if (!text.trim()) return { ok: null };
    try {
      const value = JSON.parse(text);
      if (!Array.isArray(value)) return { ok: false, error: t("json_not_array") };
      if (value.length === 0) return { ok: false, error: t("json_empty_array") };
      return { ok: true, value };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : t("json_invalid") };
    }
  }, [text, t]);

  const handleSubmit = async () => {
    if (parsed.ok !== true) return;
    setSubmitting(true);
    setResult(null);
    try {
      const batch = await routebaseApi.batchCreate(entity, parsed.value);
      setResult(batch);
      if (batch.skipped.length === 0) setText("");
      toast.success(t("batch_done", { created: batch.created.length, skipped: batch.skipped.length }));
    } catch (err: unknown) {
      const code = err instanceof Error ? err.message : undefined;
      toast.error(translateErrorCode(code, tErrors, t("batch_failed")));
    } finally {
      setSubmitting(false);
    }
  };

  const count = parsed.ok === true ? parsed.value.length : 0;

  return (
    <section className="rounded-2xl border border-white/10 bg-white/5 p-6">
      <h2 className="text-xl font-black mb-1">{t(entity === "crags" ? "batch_crags" : "batch_routes")}</h2>
      <p className="text-sm text-flash-text-muted mb-4">
        <code className="font-mono text-xs text-flash-primary">POST /v1/routebase/{entity}</code>
      </p>

      <label htmlFor={`batch-${entity}`} className="sr-only">
        {t(entity === "crags" ? "batch_crags" : "batch_routes")}
      </label>
      <textarea
        id={`batch-${entity}`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        disabled={submitting}
        spellCheck={false}
        rows={12}
        placeholder={example}
        className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 font-mono text-xs leading-relaxed text-white placeholder:text-flash-text-disabled outline-none transition-all focus:ring-2 focus:ring-flash-primary/40 focus:border-flash-primary/40 disabled:opacity-50"
      />

      {parsed.ok === false && (
        <p className="mt-2 flex items-start gap-2 text-xs font-bold text-red-400">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-px" />
          <span className="font-mono font-normal">{parsed.error}</span>
        </p>
      )}

      <button
        onClick={handleSubmit}
        disabled={parsed.ok !== true || submitting}
        className="btn-primary w-full mt-4 px-6 py-3 rounded-xl flex items-center justify-center gap-2"
      >
        {submitting ? (
          <Loader2 className="w-5 h-5 animate-spin" />
        ) : (
          <>
            <Upload className="w-4 h-4" />
            {t("batch_submit", { count })}
          </>
        )}
      </button>

      {result && (
        <div className="mt-5 pt-5 border-t border-white/10 space-y-3">
          <p className="flex items-center gap-2 text-sm font-bold text-emerald-400">
            <CheckCircle2 className="w-4 h-4" />
            {t("batch_created", { count: result.created.length })}
          </p>

          {result.skipped.length > 0 && (
            <div>
              <p className="flex items-center gap-2 text-sm font-bold text-amber-400 mb-2">
                <SkipForward className="w-4 h-4" />
                {t("batch_skipped", { count: result.skipped.length })}
              </p>
              <ul className="space-y-1">
                {result.skipped.map((s) => (
                  <li key={`${s.index}-${s.name}`} className="text-xs text-flash-text-muted break-words">
                    <span className="font-mono text-flash-text-disabled">[{s.index}]</span>{" "}
                    <span className="text-white">{s.name}</span>
                    <span className="ml-2">— {t(`batch_reason_${s.reason}`)}</span>
                    {s.message && <span className="ml-2 font-mono text-flash-text-disabled">{s.message}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
