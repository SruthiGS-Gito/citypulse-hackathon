/**
 * The "Simulated data" label is derived from where the data came from (D34), never hardcoded:
 * - per place: crowd.sources from the worker (contract field "source"), or status SIMULATED;
 * - app-wide: GET /api/v1/sources says whether an enabled source is labelled simulated.
 * Until the BFF answers (or when offline) we keep the label: honest by default.
 */
import { useEffect, useState } from 'react';
import { api } from './api';
import type { CrowdState, SourcesInfo } from './types';

export function isSimulatedCrowd(c: CrowdState | null | undefined): boolean {
  if (!c) return false;
  if (c.sources && c.sources.length > 0) return c.sources.includes('simulated');
  return c.status === 'SIMULATED';
}

let cached: SourcesInfo | null = null;
let inflight: Promise<SourcesInfo> | null = null;
const listeners = new Set<(s: SourcesInfo) => void>();

function load(): void {
  if (cached || inflight) return;
  inflight = api
    .sources()
    .then((s) => {
      cached = s;
      listeners.forEach((l) => l(s));
      return s;
    })
    .finally(() => {
      inflight = null;
    });
  inflight.catch(() => undefined);
}

/** True while any enabled crowd source is simulated (default true until known). */
export function useSimulatedSourcesActive(): boolean {
  const [info, setInfo] = useState<SourcesInfo | null>(cached);
  useEffect(() => {
    listeners.add(setInfo);
    load();
    return () => {
      listeners.delete(setInfo);
    };
  }, []);
  return info ? info.simulatedActive : true;
}
