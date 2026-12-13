import { api, usePolling, type Pass } from '@citypulse/shared';

/** The earliest booked pass whose slot hasn't ended yet (polled every 10 s). */
export function useNextPass() {
  const passes = usePolling((s) => api.myPasses(s), 10_000, []);
  const next: Pass | undefined =
    passes.status === 'success'
      ? passes.data
          .filter((p) => p.status === 'booked' && Date.parse(p.slotEnd) > Date.now())
          .sort((a, b) => Date.parse(a.slotStart) - Date.parse(b.slotStart))[0]
      : undefined;
  return { passes, next };
}
