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
  // Bumped whenever a newer value replaces `run`. If it changed while a request was in
  // flight, that request carried an outdated value: the entry is not done yet.
  generation: number;
  // Set the moment this entry fails and is kept around for retry — drain() skips it
  // until RETRY_DELAY_MS has passed, so a single failure doesn't get hammered every tick.
  failedAt: number | null;
}

let uidCounter = 0;
const nextUid = () => `__unkeyed_${++uidCounter}`;

export const isValidationError = (err: unknown) => err instanceof ApiError && (err.status === 422 || err.status === 400);
/** A 400/404/422 drops the entry for good: the request itself can't succeed (invalid
 * value, or its target no longer exists), so retrying would only jam the queue. Any
 * other failure — network, 5xx, 401 until the user signs back in — stays queued. */
export const isDroppedError = (err: unknown) => isValidationError(err) || (err instanceof ApiError && err.status === 404);
export const isConflictError = (err: unknown) => err instanceof ApiError && err.status === 409;

/**
 * One save queue per document, running one request at a time.
 *
 * Every betadocs/topos write carries the document version this client last saw
 * (`If-Match`, see lib/api/documentVersion.ts) and adopts the new one from the response.
 * Single-flight is what makes that work: two requests in flight would both claim the
 * same version and the second would be rejected. It is also why an in-flight request is
 * never aborted — aborting only stops the browser from waiting, the server still applies
 * it, so a newer value for the same key could race it on the server and the older one
 * could land last. A newer value waits for the in-flight one and then replaces it.
 *
 * Three entry kinds:
 * - 'field'  : keyed by a stable string (e.g. `text:<item-id>`, `holds:<item-id>`). A newer
 *              save for the same key replaces a still-queued one — only the latest value
 *              for a key is ever sent, and every caller for that key resolves with it.
 * - 'structural' : add/delete/reorder section. Never coalesced. While unresolved it blocks
 *              everything queued after it (its own retry included): it captured the item
 *              list/order at enqueue time, so letting a later structural op overtake it
 *              could have its retry revert that later op; and a field save for a section
 *              whose create hasn't landed yet would 404.
 * - 'upload' : unkeyed, queued in order, never retried in the background — a failed upload
 *              is dropped and its caller told, so the UI never shows an image as failed
 *              while a retry quietly stores it after all. The user just uploads again.
 *
 * Field and structural callers wait for the final outcome: through transient failures
 * (which are retried) until the save lands, and are rejected only when it is dropped
 * (400/404/422) or on a conflict. Rejecting them on every transient failure would make
 * them roll back a change the queue is still going to send.
 *
 * A 409 (DOCUMENT_VERSION_CONFLICT) means the document changed elsewhere since this
 * client last saw it. Resending our now-stale view could overwrite that change, so the
 * whole queue freezes and the editor asks for a reload.
 */
export function useSaveState() {
  const [saveState, setSaveState] = useState<SaveDisplayState>('idle');
  const [pendingCount, setPendingCount] = useState(0);

  const pendingRef = useRef<Map<string, QueueEntry>>(new Map());
  // The signal handed to each request is never aborted (see the docstring); it is kept
  // so the request functions' signatures don't need to change.
  const currentRef = useRef<{ key: string; controller: AbortController; generation: number } | null>(null);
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
    if (currentRef.current?.controller !== controller) return;
    const { generation } = currentRef.current;
    currentRef.current = null;
    retryCountRef.current = 0;

    const entry = pendingRef.current.get(key);
    if (entry && entry.generation !== generation) {
      // A newer value arrived while this one was in flight — send that next; every
      // caller for this key resolves once the newest value has landed.
      entry.failedAt = null;
      drain();
      return;
    }
    pendingRef.current.delete(key);
    entry?.waiters.forEach(w => w.resolve(result));
    syncPendingCount();

    if (pendingRef.current.size === 0) {
      scheduleIdle();
    }
    drain();
  }

  function settleFailure(key: string, controller: AbortController, err: unknown) {
    if (currentRef.current?.controller !== controller) return;
    const { generation } = currentRef.current;
    currentRef.current = null;

    const entry = pendingRef.current.get(key);
    if (!entry) { drain(); return; }

    if (isConflictError(err)) {
      // Someone else changed the document since we last saw it — resending our stale view
      // could overwrite their change, so stop and freeze the whole queue instead.
      conflictRef.current = true;
      entry.waiters.forEach(w => w.reject(err));
      pendingRef.current.delete(key);
      syncPendingCount();
      setSaveState('conflict');
      return;
    }

    if (isDroppedError(err) && entry.generation !== generation) {
      // The rejected value has already been replaced by a newer one, which deserves its
      // own attempt rather than sharing the old value's fate.
      entry.failedAt = null;
      drain();
      return;
    }

    if (isDroppedError(err) || entry.kind === 'upload') {
      // Retrying won't help (invalid value, missing target), or it's an upload, which is
      // never retried behind its caller's back (see the docstring above).
      entry.waiters.forEach(w => w.reject(err));
      pendingRef.current.delete(key);
      syncPendingCount();
      drain();
      return;
    }

    // Stays queued and is retried until it lands, so its callers keep waiting for that
    // final outcome — rejecting them now would make them undo a change the server is
    // still going to apply.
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
    currentRef.current = { key: chosenKey, controller, generation: entry.generation };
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
        existing.generation += 1;
        existing.waiters.push(waiter);
        existing.failedAt = null; // a fresh value supersedes any cooldown from a prior failed attempt
      } else {
        pending.set(key, { kind, run: run as (signal: AbortSignal) => Promise<unknown>, waiters: [waiter], failedAt: null, generation: 0 });
      }

      // A save for this key already in flight is left to finish (see the docstring): the
      // entry updated above is sent right after it, with the newest value.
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
