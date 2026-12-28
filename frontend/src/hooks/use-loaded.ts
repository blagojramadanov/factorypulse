import { useEffect, useState } from 'react';

export interface Loaded<T> {
  data: T | null; // null = nothing loaded yet
  failed: boolean; // the last request failed
  isLoading: boolean; // a request is running; `data` may still be the old data
  retry: () => void;
}

// Loads data on demand. While new data is loading, the old data stays visible,
// so the page does not jump.
// - load: a new function loads at once. Callers create it with useCallback.
// - version: a new number loads the same data again, for example after a live event.
export function useLoaded<T>(load: () => Promise<T>, version: number): Loaded<T> {
  const [attempt, setAttempt] = useState(0); // goes up with every retry
  const [result, setResult] = useState<{ data: T | null; failed: boolean }>({
    data: null,
    failed: false,
  });
  // Which request the shown result belongs to. Another one = still loading.
  const [doneFor, setDoneFor] = useState<(() => Promise<T>) | null>(null);

  useEffect(() => {
    // Becomes false when something else is requested or the component is gone.
    // So a late answer cannot replace newer data.
    let isCurrent = true;

    load().then(
      (data) => {
        if (!isCurrent) return;
        setResult({ data, failed: false });
        setDoneFor(() => load);
      },
      () => {
        if (!isCurrent) return;
        setResult((current) => ({ ...current, failed: true })); // keep the old data
        setDoneFor(() => load);
      },
    );

    return () => {
      isCurrent = false; // cleanup function
    };
  }, [load, version, attempt]);

  return {
    ...result,
    isLoading: doneFor !== load,
    retry: () => setAttempt((current) => current + 1),
  };
}
