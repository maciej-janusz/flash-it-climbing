import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from "@/lib/api/api";

const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 5000;

type SaveDisplayState = 'idle' | 'saving' | 'saved' | 'error' | 'conflict';
type EntryKind = 'field' | 'structural' | 'upload';

interface Waiter {
  resolve: (value: unknown) => void;
  reject: (err: unknown) => void;
}

interface QueueEntry {
  kind: EntryKind;
  run: (signal: AbortSignal) => Promise<unknown>;
  waiters: Waiter[];
  // Set the moment this entry fails and is kept around for retry — drain() skips it
  // until RETRY_DELAY_MS has passed, so a single failure doesn't get hammered every tick.
  failedAt: number | null;
}

let uidCounter = 0;
const nextUid = () => `__unkeyed_${++uidCounter}`;

/** A 400/422 drops the entry for good; any other failure stays queued and is retried. */
export const isValidationError = (err: unknown) => err instanceof ApiError && (err.status === 422 || err.status === 400);
const isConflictError = (err: unknown) => err instanceof ApiError && err.status === 409;
const isAbortError = (err: unknown) => err instanceof DOMException && err.name === 'AbortError';

/**
 * One save queue per document. Every betadocs/topos mutation — structural (insert/delete/
 * reorder) or field-level (text/holds/lines/canvas/name) — now goes through the backend's
 * shared `commit()`, which applies an optimistic-concurrency `version` check on every write,
 * not just structural ones; and sections/holds/lines are addressed by a stable id rather
 * than array position, so a structural op's retry can no longer invalidate another save's
 * target. Given that, this queue's single-flight-per-document serialization isn't there to
 * protect index safety — it's what guarantees field saves converge on the latest value
 * (coalescing) instead of racing on the wire, and keeps the UI's `saveState` a true summary
 * of the whole queue rather than whichever request happens to settle last.
 *
 * Three entry kinds, keyed differently:
 * - 'field'  : keyed by a stable string (e.g. `text:<item-id>`, `holds:<item-id>`). A newer
 *              save for the same key replaces a still-queued one, or aborts one already in
 *              flight and takes its slot immediately — only the latest value for a key is
 *              ever sent.
 * - 'structural' : add/delete/reorder section. Never coalesced. If one fails, it still
 *              blocks everything queued after it (own retry included) until it resolves.
 *              Two reasons remain even with id-based addressing: (1) each structural op
 *              captures a complete snapshot of the item list/order at enqueue time — letting
 *              a later structural op run first, then having this one's retry land with its
 *              now-stale snapshot, would silently revert the later op's effect; (2) this
 *              queue has no per-item awareness, so it can't except "a field save for an
 *              unrelated item is fine" from "a field save for the item this create/delete
 *              hasn't resolved yet is not" — the latter would 404 server-side. Its promise
 *              settles only on the final outcome: it resolves once a retry lands, and
 *              rejects only on 400/422 (dropped) or 409. A 409 (DOCUMENT_VERSION_CONFLICT)
 *              means blind retry is actively unsafe (our own view of the document may be
 *              stale), so that stops retrying entirely and freezes the queue — the header
 *              surfaces this distinctly.
 * - 'upload' : unkeyed, queued in order, never blocks anything else.
 */
export function useSaveState() {
  const [saveState, setSaveState] = useState<SaveDisplayState>('idle');
  const [pendingCount, setPendingCount] = useState(0);

  const pendingRef = useRef<Map<string, QueueEntry>>(new Map());
  const currentRef = useRef<{ key: string; controller: AbortController } | null>(null);
  const conflictRef = useRef(false);
  const retryCountRef = useRef(0);
  const idleTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const syncPendingCount = () => setPendingCount(pendingRef.current.size);

  const scheduleIdle = () => {
    if (idleTimeoutRef.current) clearTimeout(idleTimeoutRef.current);
    setSaveState('saved');
    idleTimeoutRef.current = setTimeout(() => setSaveState('idle'), 2500);
  };

  const scheduleRetryTimer = () => {
    if (retryTimerRef.current || retryCountRef.current >= MAX_RETRIES) return;
    retryTimerRef.current = setTimeout(() => {
      retryTimerRef.current = null;
      retryCountRef.current += 1;
      drain();
    }, RETRY_DELAY_MS);
  };

  function settleSuccess(key: string, controller: AbortController, result: unknown) {
    if (currentRef.current?.controller !== controller) return; // superseded already
    currentRef.current = null;

    const entry = pendingRef.current.get(key);
    pendingRef.current.delete(key);
    retryCountRef.current = 0;
    entry?.waiters.forEach(w => w.resolve(result));
    syncPendingCount();

    if (pendingRef.current.size === 0) {
      scheduleIdle();
    }
    drain();
  }

  function settleFailure(key: string, controller: AbortController, err: unknown) {
    if (currentRef.current?.controller !== controller) return; // superseded already
    currentRef.current = null;

    if (isAbortError(err)) {
      // Deliberately cancelled because a newer value for this key took its place —
      // nothing to reject, the newer entry is already queued under the same key.
      drain();
      return;
    }

    const entry = pendingRef.current.get(key);
    if (!entry) { drain(); return; }

    if (entry.kind === 'structural' && isConflictError(err)) {
      // Our view of the document is stale (or an earlier retry landed ambiguously) —
      // resending our now-stale snapshot could silently corrupt the document, so we stop
      // retrying and freeze the whole queue instead of guessing.
      conflictRef.current = true;
      entry.waiters.forEach(w => w.reject(err));
      pendingRef.current.delete(key);
      syncPendingCount();
      setSaveState('conflict');
      return;
    }

    if (isValidationError(err)) {
      // Retrying won't help — the value itself is invalid, not the connection.
      entry.waiters.forEach(w => w.reject(err));
      pendingRef.current.delete(key);
      syncPendingCount();
      drain();
      return;
    }

    // A structural op stays queued and is retried until it lands, so its callers keep
    // waiting for that final outcome — rejecting them now would make them undo a change
    // the server is still going to apply. Field/upload callers hear about each failure.
    if (entry.kind !== 'structural') {
      entry.waiters.forEach(w => w.reject(err));
      entry.waiters = [];
    }

    entry.failedAt = Date.now();
    setSaveState('error');
    drain();
    scheduleRetryTimer();
  }

  function drain() {
    if (conflictRef.current || currentRef.current !== null) return;
    const pending = pendingRef.current;
    if (pending.size === 0) return;

    const now = Date.now();
    let chosenKey: string | null = null;

    for (const [key, entry] of pending) {
      const cooling = entry.failedAt !== null && now - entry.failedAt < RETRY_DELAY_MS;
      if (entry.kind === 'structural') {
        // A structural op still occupies the front of the line while it's unresolved — not
        // for index safety (addressing is by stable id now), but because this queue can't
        // tell "unrelated item, safe to run" apart from "the item this op hasn't landed for
        // yet" — see the class docstring above.
        if (cooling) return;
        chosenKey = key;
        break;
      }
      if (cooling) continue; // a cooling-down field/upload doesn't block unrelated work
      chosenKey = key;
      break;
    }

    if (chosenKey === null) {
      // Everything left is cooling down from a recent failure — nothing to run right now,
      // but don't leave the display stuck on whatever it showed before (e.g. still 'saving'
      // from an unrelated entry that just finished): there's real unresolved work pending.
      setSaveState('error');
      return;
    }

    const entry = pending.get(chosenKey)!;
    const controller = new AbortController();
    currentRef.current = { key: chosenKey, controller };
    setSaveState('saving');

    entry.run(controller.signal).then(
      (result) => settleSuccess(chosenKey!, controller, result),
      (err) => settleFailure(chosenKey!, controller, err)
    );
  }

  function enqueue<T>(kind: EntryKind, key: string, run: (signal: AbortSignal) => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const waiter: Waiter = { resolve: resolve as (v: unknown) => void, reject };
      const pending = pendingRef.current;
      const existing = pending.get(key);

      if (existing) {
        existing.run = run as (signal: AbortSignal) => Promise<unknown>;
        existing.waiters.push(waiter);
        existing.failedAt = null; // a fresh value supersedes any cooldown from a prior failed attempt
      } else {
        pending.set(key, { kind, run: run as (signal: AbortSignal) => Promise<unknown>, waiters: [waiter], failedAt: null });
      }

      if (kind === 'field' && currentRef.current?.key === key) {
        // Same field is in flight right now — cancel it and take its slot immediately
        // rather than waiting for the stale request to finish first.
        currentRef.current.controller.abort();
        currentRef.current = null;
      }

      if (idleTimeoutRef.current) { clearTimeout(idleTimeoutRef.current); idleTimeoutRef.current = null; }
      syncPendingCount();
      drain();
    });
  }

  // enqueue/drain are plain functions redefined every render, but they only ever touch
  // refs — never render-scoped state or props — so their identity is irrelevant and an
  // empty deps array is intentional here, not a staleness bug.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const saveField = useCallback(<T,>(key: string, run: (signal: AbortSignal) => Promise<T>) => enqueue<T>('field', key, run), []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const saveStructural = useCallback(<T,>(run: () => Promise<T>) => enqueue<T>('structural', nextUid(), () => run()), []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const saveUpload = useCallback(<T,>(run: () => Promise<T>) => enqueue<T>('upload', nextUid(), () => run()), []);

  const retryNow = useCallback(() => {
    if (conflictRef.current) return; // only a reload can resolve this, see settleFailure
    retryCountRef.current = 0;
    for (const entry of pendingRef.current.values()) entry.failedAt = null;
    drain();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (currentRef.current !== null || pendingRef.current.size > 0) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  useEffect(() => {
    return () => {
      if (idleTimeoutRef.current) clearTimeout(idleTimeoutRef.current);
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    };
  }, []);

  return {
    saveState,
    pendingCount,
    saveField,
    saveStructural,
    saveUpload,
    retryNow,
  };
}
