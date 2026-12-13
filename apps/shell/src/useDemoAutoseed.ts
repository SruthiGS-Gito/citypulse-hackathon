import { useEffect } from 'react';
import { Platform } from 'react-native';
import { api } from '@citypulse/shared';

const GATE_KEY = process.env.EXPO_PUBLIC_DEMO_GATE_KEY ?? '';
/** DEMO_AUTOSEED: set EXPO_PUBLIC_DEMO_AUTOSEED=1 in apps/shell/.env.local to turn it on. */
const AUTOSEED = process.env.EXPO_PUBLIC_DEMO_AUTOSEED === '1';
const FLAG = 'citypulse.autoseeded';

/**
 * Demo mode only: when the app loads and no place has a live reading, run the existing demo
 * scenario once per browser session. Its scans go through the normal path and are flagged
 * simulated by the BFF, so every honesty label still applies.
 */
export function useDemoAutoseed() {
  useEffect(() => {
    if (!AUTOSEED || !GATE_KEY) return;
    const store = Platform.OS === 'web' && typeof window !== 'undefined' ? window.sessionStorage : null;
    if (store?.getItem(FLAG)) return;
    const ctrl = new AbortController();
    api
      .attractions(ctrl.signal)
      .then((places) => {
        const anyLive = places.some((a) => a.crowd.status !== 'NO_RECENT_DATA');
        store?.setItem(FLAG, '1');
        if (!anyLive) return api.demoScenario(GATE_KEY);
        return undefined;
      })
      .catch(() => undefined); // server down: try again next load
    return () => ctrl.abort();
  }, []);
}
