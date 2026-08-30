/** Translates a backend error slug (see backend/app/core/exceptions.py and the
 * various HTTPException(detail=...) call sites) using the "Errors" i18n namespace,
 * where each key is the slug itself. Falls back to `fallback` for unknown/missing
 * codes -- pass a translated string, not a key. */
export function translateErrorCode(
  code: string | undefined,
  tErrors: { (key: string): string; has: (key: string) => boolean },
  fallback: string,
): string {
  if (code && tErrors.has(code)) return tErrors(code);
  return fallback;
}
