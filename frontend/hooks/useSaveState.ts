import { useState, useCallback, useRef, useEffect } from 'react';
import { ApiError } from '@/lib/api';

export function useSaveState() {
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [failedTasks, setFailedTasks] = useState<Array<() => Promise<any>>>([]);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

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

  const withSaveState = async <T,>(action: () => Promise<T>) => {
    setSaveState('saving');
    try {
      const result = await action();
      setSaveState('saved');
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
  };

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
      setSaveState('saved');
      saveTimeoutRef.current = setTimeout(() => setSaveState('idle'), 2500);
    }
  }, [failedTasks]);

  // Auto-retry after 5 seconds
  useEffect(() => {
    if (failedTasks.length > 0 && saveState === 'error') {
      const timer = setTimeout(() => {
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
