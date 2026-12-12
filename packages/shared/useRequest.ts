import { useCallback, useEffect, useState } from 'react';

export type RequestState<T> =
  | { status: 'loading' }
  | { status: 'error'; error: Error }
  | { status: 'success'; data: T };

/** Runs `fn` on mount and whenever `deps` change. Aborts stale requests. `reload()` retries. */
export function useRequest<T>(
  fn: ((signal: AbortSignal) => Promise<T>) | null,
  deps: unknown[],
): RequestState<T> & { reload: () => void } {
  const [state, setState] = useState<RequestState<T>>({ status: 'loading' });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!fn) return;
    const ctrl = new AbortController();
    setState({ status: 'loading' });
    fn(ctrl.signal)
      .then((data) => setState({ status: 'success', data }))
      .catch((error: Error) => {
        if (error.name !== 'AbortError') setState({ status: 'error', error });
      });
    return () => ctrl.abort();
    // deps are passed in by the caller on purpose
  }, [...deps, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload };
}
