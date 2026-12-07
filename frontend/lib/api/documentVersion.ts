import { api } from "./api";

/**
 * Client side of the documents' optimistic concurrency (backend:
 * app/services/doc_versioning.py).
 *
 * The editor seeds the version it loaded; every write sends it as `If-Match` and adopts
 * the new version from the response's `ETag`. A write based on an outdated version is
 * answered with 409 DOCUMENT_VERSION_CONFLICT — the document changed elsewhere (another
 * tab or device) — instead of overwriting that change.
 *
 * Kept per document id at module level because the request functions are plain functions
 * shared by the editor and its cells. This only stays consistent because the save queue
 * (hooks/useSaveState.ts) never has two writes for one document in flight at once.
 */
const versions = new Map<string, number>();

export function setDocumentVersion(documentId: string, version: number | undefined | null) {
  if (typeof version === "number") versions.set(documentId, version);
  else versions.delete(documentId);
}

export function getDocumentVersion(documentId: string): number | undefined {
  return versions.get(documentId);
}

export function clearDocumentVersion(documentId: string) {
  versions.delete(documentId);
}

/** `"3"`, `W/"3"` or `3` -> 3. */
export function parseEtagVersion(etag: string | null): number | undefined {
  if (!etag) return undefined;
  const match = /^(?:W\/)?"?(\d+)"?$/.exec(etag.trim());
  return match ? Number(match[1]) : undefined;
}

/** `api()` for a write to a versioned document. Without a known version (e.g. an editor
 * that hasn't seeded one) no If-Match is sent and the server falls back to its own check. */
export async function documentWrite(documentId: string, path: string, options: RequestInit = {}): Promise<Response> {
  const version = versions.get(documentId);
  const headers = {
    ...((options.headers as Record<string, string>) || {}),
    ...(version !== undefined ? { "If-Match": `"${version}"` } : {}),
  };
  const res = await api(path, { ...options, headers });
  const next = parseEtagVersion(res.headers.get("ETag"));
  if (next !== undefined) versions.set(documentId, next);
  return res;
}
