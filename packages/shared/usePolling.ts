import { useCallback, useEffect, useRef, useState } from 'react';

export type PollState<T> =
  | { status: 'loading' }
  | { status: 'error'; error: Error }
  /** `stale` = the latest poll failed, so `data` is the last good answer (show it as such). */
  | { status: 'success'; data: T; stale: boolean; fetchedAt: number };

/**
 * Calls `fn` now and then every `intervalMs`. Keeps the last good data while refetching, so
 * the screen doesn't flash a loading state every few seconds. Stops when unmounted.
 */
export function usePolling<T>(
  fn: ((signal: AbortSignal) => Promise<T>) | null,
  intervalMs: number,
  deps: unknown[],
): PollState<T> & { reload: () => void } {
  const [state, setState] = useState<PollState<T>>({ status: 'loading' });
  const [tick, setTick] = useState(0);
  const last = useRef<{ data: T; fetchedAt: number } | null>(null);

  useEffect(() => {
    if (!fn) return;
    last.current = null;
    setState({ status: 'loading' });
    let ctrl: AbortController | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let alive = true;

    const run = async () => {
      ctrl = new AbortController();
      try {
        const data = await fn(ctrl.signal);
        if (!alive) return;
        last.current = { data, fetchedAt: Date.now() };
        setState({ status: 'success', data, stale: false, fetchedAt: last.current.fetchedAt });
      } catch (e) {
        if (!alive || (e as Error).name === 'AbortError') return;
        setState(
          last.current
            ? { status: 'success', data: last.current.data, stale: true, fetchedAt: last.current.fetchedAt }
            : { status: 'error', error: e as Error },
        );
      }
      if (alive) timer = setTimeout(run, intervalMs);
    };
    run();
    return () => {
      alive = false;
      ctrl?.abort();
      if (timer) clearTimeout(timer);
    };
    // deps are passed in by the caller on purpose
  }, [...deps, intervalMs, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload };
}

/** Re-render every `ms` (for "updated 4 s ago" labels and countdowns). */
export function useNow(ms = 1000): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

/** "just now", "12 s ago", "3 min ago". */
export function ago(epochMs: number, now: number): string {
  const s = Math.max(0, Math.round((now - epochMs) / 1000));
  if (s < 3) return 'just now';
  if (s < 60) return `${s} s ago`;
  return `${Math.round(s / 60)} min ago`;
}
