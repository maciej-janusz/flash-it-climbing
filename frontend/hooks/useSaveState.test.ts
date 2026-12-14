import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useSaveState } from './useSaveState';
import { ApiError } from '@/lib/api/api';

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (err: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

// Advances fake timers *and* lets already-pending microtasks (promise .then chains) settle
// in between — plain vi.advanceTimersByTime doesn't flush microtasks, which is what our
// queue's success/failure handlers run on.
const tick = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));

describe('useSaveState', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('runs a field save and settles saving -> saved -> idle', async () => {
    const { result } = renderHook(() => useSaveState());
    const d = deferred<string>();

    let savePromise!: Promise<string>;
    act(() => {
      savePromise = result.current.saveField('name', async () => d.promise);
    });

    expect(result.current.saveState).toBe('saving');
    expect(result.current.pendingCount).toBe(1);

    await act(async () => {
      d.resolve('ok');
      await savePromise;
    });

    expect(result.current.saveState).toBe('saved');
    expect(result.current.pendingCount).toBe(0);

    await tick(2500);
    expect(result.current.saveState).toBe('idle');
  });

  it('a newer save for the same key waits for the one in flight, then sends the latest value; both callers get it', async () => {
    const { result } = renderHook(() => useSaveState());

    const firstGate = deferred<string>();
    let firstSignal!: AbortSignal;
    const firstRun = vi.fn((signal: AbortSignal) => { firstSignal = signal; return firstGate.promise; });
    const secondRun = vi.fn(async () => 'second-value');

    let p1!: Promise<string>;
    let p2!: Promise<string>;
    act(() => { p1 = result.current.saveField('text:0', firstRun); });
    act(() => { p2 = result.current.saveField('text:0', secondRun); });

    // Never aborted: the server would still apply it, and could apply it after the newer one.
    expect(firstSignal.aborted).toBe(false);
    expect(secondRun).not.toHaveBeenCalled();

    await act(async () => { firstGate.resolve('first-value'); });
    await tick(0);

    expect(secondRun).toHaveBeenCalledTimes(1);
    await expect(p1).resolves.toBe('second-value');
    await expect(p2).resolves.toBe('second-value');
    expect(result.current.pendingCount).toBe(0);
  });

  it('never has two requests in flight at once, across keys and kinds', async () => {
    // Every write carries the document version as If-Match and adopts the next one from
    // its response: a second request sent before the first answered would claim the same
    // version and be rejected as a conflict. So whatever is queued, at most one runs.
    const { result } = renderHook(() => useSaveState());
    let inFlight = 0;
    let maxInFlight = 0;
    const gates: Array<ReturnType<typeof deferred<string>>> = [];
    const run = () => {
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      const gate = deferred<string>();
      gates.push(gate);
      return gate.promise.finally(() => { inFlight -= 1; });
    };

    act(() => {
      result.current.saveField('text:a', run);
      result.current.saveField('text:b', run);
      result.current.saveStructural(run);
      result.current.saveUpload(run);
      result.current.saveField('text:a', run); // newer value for a key already in flight
    });

    for (let i = 0; i < 10 && gates.length > 0; i++) {
      expect(inFlight).toBe(1);
      await act(async () => { gates.shift()!.resolve('ok'); });
      await tick(0);
    }

    expect(maxInFlight).toBe(1);
    expect(result.current.pendingCount).toBe(0);
  });

  it('a dropped outdated value does not reject callers when a newer value is queued behind it', async () => {
    const { result } = renderHook(() => useSaveState());

    const firstGate = deferred<string>();
    const secondRun = vi.fn(async () => 'fixed-name');
    let p1!: Promise<string>;
    act(() => { p1 = result.current.saveField('name', () => firstGate.promise); });
    act(() => { result.current.saveField('name', secondRun); });

    await act(async () => { firstGate.reject(new ApiError('BETA_NAME_ALREADY_EXISTS', 400)); });
    await tick(0);

    expect(secondRun).toHaveBeenCalledTimes(1);
    await expect(p1).resolves.toBe('fixed-name');
  });

  it('a save for a different key is not blocked by a cooling-down failure on another key', async () => {
    const { result } = renderHook(() => useSaveState());

    const runA = vi.fn(async () => { throw new Error('network down'); });
    act(() => { result.current.saveField('text:1', runA).catch(() => {}); });
    await tick(0);

    expect(runA).toHaveBeenCalledTimes(1);
    expect(result.current.saveState).toBe('error');
    expect(result.current.pendingCount).toBe(1);

    const runB = vi.fn(async () => 'b-ok');
    act(() => { result.current.saveField('text:2', runB); });
    await tick(0);

    expect(runB).toHaveBeenCalledTimes(1);
    expect(result.current.pendingCount).toBe(1); // only text:1 remains

    await tick(5000); // auto-retry timer
    expect(runA).toHaveBeenCalledTimes(2);
  });

  it('regression: an unrelated successful save does not mask a still-pending failure', async () => {
    // This is the exact bug fixed earlier: saveState/pendingCount must reflect the queue
    // as a whole, not just whichever save last happened to settle.
    const { result } = renderHook(() => useSaveState());

    const runA = vi.fn(async () => { throw new Error('fails'); });
    act(() => { result.current.saveField('text:1', runA).catch(() => {}); });
    await tick(0);
    expect(result.current.saveState).toBe('error');

    const runB = vi.fn(async () => 'ok');
    let pB!: Promise<string>;
    act(() => { pB = result.current.saveField('text:2', runB); });
    await act(async () => { await pB; });

    expect(result.current.saveState).toBe('error');
    expect(result.current.pendingCount).toBe(1);
  });

  it('a failed structural op blocks later structural and field saves until it resolves', async () => {
    const { result } = renderHook(() => useSaveState());

    const structRun = vi.fn()
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce('done');

    act(() => { result.current.saveStructural(structRun).catch(() => {}); });
    await tick(0);
    expect(structRun).toHaveBeenCalledTimes(1);
    expect(result.current.saveState).toBe('error');

    const fieldRun = vi.fn(async () => 'field-ok');
    act(() => { result.current.saveField('text:0', fieldRun); });
    await tick(0);
    expect(fieldRun).not.toHaveBeenCalled(); // stuck behind the structural op

    await tick(5000); // auto-retry of the structural op
    expect(structRun).toHaveBeenCalledTimes(2);

    await tick(0);
    expect(fieldRun).toHaveBeenCalledTimes(1); // unblocked now that it succeeded
  });

  it('a 409 on a structural op freezes the whole queue and retryNow becomes a no-op', async () => {
    const { result } = renderHook(() => useSaveState());

    const structRun = vi.fn(async () => { throw new ApiError('DOCUMENT_VERSION_CONFLICT', 409); });
    act(() => { result.current.saveStructural(structRun).catch(() => {}); });
    await tick(0);

    expect(result.current.saveState).toBe('conflict');

    const fieldRun = vi.fn(async () => 'x');
    act(() => { result.current.saveField('text:0', fieldRun); });
    await tick(10000);
    expect(fieldRun).not.toHaveBeenCalled();

    act(() => { result.current.retryNow(); });
    await tick(0);
    expect(structRun).toHaveBeenCalledTimes(1); // retryNow does nothing while in conflict
    expect(result.current.saveState).toBe('conflict');
  });

  it('a validation error (400/422) drops the entry instead of retrying', async () => {
    const { result } = renderHook(() => useSaveState());
    const runA = vi.fn(async () => { throw new ApiError('BETA_NAME_ALREADY_EXISTS', 400); });

    let p!: Promise<unknown>;
    act(() => { p = result.current.saveField('name', runA).catch(e => e); });
    await act(async () => { await p; });

    expect(result.current.pendingCount).toBe(0);
    expect(result.current.saveState).not.toBe('error');

    await tick(5000);
    expect(runA).toHaveBeenCalledTimes(1); // never retried
  });

  it('caps auto-retries at MAX_RETRIES and re-arms them on manual retryNow', async () => {
    const { result } = renderHook(() => useSaveState());
    const runA = vi.fn(async () => { throw new Error('down'); });

    act(() => { result.current.saveField('name', runA).catch(() => {}); });
    await tick(0);
    expect(runA).toHaveBeenCalledTimes(1);

    await tick(5000);
    await tick(5000);
    await tick(5000);
    expect(runA).toHaveBeenCalledTimes(4); // 1 initial + 3 auto-retries

    await tick(20000);
    expect(runA).toHaveBeenCalledTimes(4); // capped — no more automatic attempts

    act(() => { result.current.retryNow(); });
    await tick(0);
    expect(runA).toHaveBeenCalledTimes(5); // manual retry re-arms the counter
  });

  it('a structural op keeps its caller waiting through transient failures and resolves once a retry lands', async () => {
    const { result } = renderHook(() => useSaveState());
    const structRun = vi.fn()
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce('landed');
    const settled = vi.fn();

    act(() => { result.current.saveStructural(structRun).then(v => settled('ok', v), e => settled('err', e)); });
    await tick(0);
    expect(result.current.saveState).toBe('error');
    expect(settled).not.toHaveBeenCalled();

    await tick(5000);
    expect(settled).toHaveBeenCalledWith('ok', 'landed');
  });

  it('a structural op rejects its caller once dropped by a validation error', async () => {
    const { result } = renderHook(() => useSaveState());
    const err = new ApiError('INVALID_SECTION_INDEX', 400);
    const settled = vi.fn();

    act(() => { result.current.saveStructural(async () => { throw err; }).then(v => settled('ok', v), e => settled('err', e)); });
    await tick(0);

    expect(settled).toHaveBeenCalledWith('err', err);
    expect(result.current.pendingCount).toBe(0);
  });

  it('a field save keeps its caller waiting through transient failures and resolves once a retry lands', async () => {
    const { result } = renderHook(() => useSaveState());
    const run = vi.fn()
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce('landed');
    const settled = vi.fn();

    act(() => { result.current.saveField('lines:s1', run).then(v => settled('ok', v), e => settled('err', e)); });
    await tick(0);
    expect(result.current.saveState).toBe('error');
    expect(settled).not.toHaveBeenCalled(); // a rollback now would undo what the retry sends

    await tick(5000);
    expect(settled).toHaveBeenCalledWith('ok', 'landed');
  });

  it('a 404 drops a structural op instead of jamming the queue behind it', async () => {
    const { result } = renderHook(() => useSaveState());
    const err = new ApiError('BETA_NOT_FOUND', 404);
    const settled = vi.fn();

    act(() => { result.current.saveStructural(async () => { throw err; }).catch(settled); });
    const fieldRun = vi.fn(async () => 'ok');
    act(() => { result.current.saveField('text:0', fieldRun); });
    await tick(0);

    expect(settled).toHaveBeenCalledWith(err);
    expect(fieldRun).toHaveBeenCalledTimes(1);
    expect(result.current.pendingCount).toBe(0);
  });

  it('a 409 on a field save freezes the queue too', async () => {
    const { result } = renderHook(() => useSaveState());
    const settled = vi.fn();

    act(() => { result.current.saveField('text:0', async () => { throw new ApiError('DOCUMENT_VERSION_CONFLICT', 409); }).catch(settled); });
    await tick(0);
    expect(result.current.saveState).toBe('conflict');
    expect(settled).toHaveBeenCalledTimes(1);

    const next = vi.fn(async () => 'x');
    act(() => { result.current.saveField('text:1', next); });
    await tick(10000);
    expect(next).not.toHaveBeenCalled();
  });

  it('a failed upload is dropped and reported, never retried in the background', async () => {
    const { result } = renderHook(() => useSaveState());
    const run = vi.fn(async () => { throw new Error('network'); });
    const settled = vi.fn();

    act(() => { result.current.saveUpload(run).catch(settled); });
    await tick(0);
    expect(settled).toHaveBeenCalledTimes(1);
    expect(result.current.pendingCount).toBe(0);

    await tick(20000);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('warns on beforeunload while something is pending, and stops once settled', async () => {
    const { result } = renderHook(() => useSaveState());

    const dispatch = () => {
      const event = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };

    expect(dispatch()).toBe(false);

    const d = deferred<string>();
    let savePromise!: Promise<string>;
    act(() => { savePromise = result.current.saveField('name', () => d.promise); });
    expect(dispatch()).toBe(true);

    await act(async () => {
      d.resolve('ok');
      await savePromise;
    });
    expect(result.current.pendingCount).toBe(0);
    expect(dispatch()).toBe(false);
  });
});
