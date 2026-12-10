import { useCallback, useEffect, useRef, useState } from "react";

import { errorMessage } from "../utils/errors";

export interface AsyncState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
  setData: (data: T | null) => void;
}

/**
 * Runs `fn` on mount and whenever `deps` change. Ignores results from outdated calls.
 * `reload()` refetches without clearing the current data (no flicker).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function useAsync<T>(fn: () => Promise<T>, deps: any[]): AsyncState<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const run = useRef(0);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  const load = useCallback(async (initial: boolean) => {
    const id = ++run.current;
    if (initial) setLoading(true);
    try {
      const result = await fnRef.current();
      if (id === run.current) {
        setData(result);
        setError(null);
      }
    } catch (e) {
      if (id === run.current) setError(errorMessage(e));
    } finally {
      if (id === run.current) setLoading(false);
    }
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void load(true); }, deps);
  const reload = useCallback(() => load(false), [load]);
  return { data, loading, error, reload, setData };
}
