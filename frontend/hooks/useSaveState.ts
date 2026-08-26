import { useState, useCallback, useRef, useEffect } from 'react';
import { ApiError } from "@/lib/api/api";

const MAX_RETRIES = 3;

export function useSaveState() {
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [failedTasks, setFailedTasks] = useState<Array<() => Promise<unknown>>>([]);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const retryCountRef = useRef(0);

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (saveState === 'saving' || saveState === 'error' || failedTasks.length > 0) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [saveState, failedTasks.length]);

  const withSaveState = useCallback(async <T,>(action: () => Promise<T>) => {
    setSaveState('saving');
    try {
      const result = await action();
      setSaveState('saved');
      retryCountRef.current = 0;
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = setTimeout(() => setSaveState('idle'), 2500);
      return result;
    } catch (err) {
      setSaveState('error');
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
      
      const isValidationError = err instanceof ApiError && (err.status === 422 || err.status === 400);
      if (!isValidationError) {
        setFailedTasks(prev => [...prev, action]);
      }
      
      throw err;
    }
  }, []);

  // Retries whatever is currently queued. Used both by the 5s auto-retry timer and by
  // the header badge's manual "click to retry" — a manual click always attempts,
  // regardless of how many auto-retries already failed, since it means a person is
  // looking at the screen right now (e.g. right after logging back in).
  const retryFailedTasks = useCallback(async () => {
    if (failedTasks.length === 0) return;

    setSaveState('saving');
    const tasksToRetry = [...failedTasks];
    setFailedTasks([]);
    let hasError = false;

    for (const task of tasksToRetry) {
      try {
        await task();
      } catch (err) {
        hasError = true;
        const isValidationError = err instanceof ApiError && (err.status === 422 || err.status === 400);
        if (!isValidationError) {
          setFailedTasks(prev => [...prev, task]);
        }
      }
    }

    if (hasError) {
      setSaveState('error');
    } else {
      retryCountRef.current = 0;
      setSaveState('saved');
      saveTimeoutRef.current = setTimeout(() => setSaveState('idle'), 2500);
    }
  }, [failedTasks]);

  // Auto-retry after 5 seconds, capped at MAX_RETRIES consecutive attempts (e.g. a dead
  // session keeps producing 401s). Past the cap, the queue is left alone rather than
  // dropped — nothing here ever throws work away silently. The error badge stays up and
  // a manual click on it still retries immediately, e.g. once the user logs back in.
  useEffect(() => {
    if (failedTasks.length > 0 && saveState === 'error' && retryCountRef.current < MAX_RETRIES) {
      const timer = setTimeout(() => {
        retryCountRef.current += 1;
        retryFailedTasks();
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [failedTasks.length, saveState, retryFailedTasks]);

  return {
    saveState,
    setSaveState,
    withSaveState,
    retryFailedTasks,
    failedTasks
  };
}
