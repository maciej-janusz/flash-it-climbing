/** Extracts the backend error slug from a raw JSON error response body. The app's
 * global exception handler (backend/app/core/exceptions.py) wraps every plain-string
 * HTTPException detail as [{"msg": "SOME_SLUG", "type": "http_error"}], so a bare
 * {"detail": "..."} never actually reaches the client -- only the array form does.
 * fastapi-users' own {code, reason} dicts (e.g. invalid password) pass through as-is. */
export function extractErrorCode(body: unknown): string | undefined {
  if (!body || typeof body !== "object") return undefined;
  const detail = (body as { detail?: unknown }).detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    const first = detail[0];
    if (first && typeof first === "object" && typeof (first as { msg?: unknown }).msg === "string") {
      return (first as { msg: string }).msg;
    }
    return undefined;
  }
  if (detail && typeof detail === "object" && typeof (detail as { code?: unknown }).code === "string") {
    return (detail as { code: string }).code;
  }
  return undefined;
}
