/**
 * Time selector data (Now, +1 h, +2 h, +3 h, Earlier today).
 * "Now" is the live poll. Other choices come from GET /api/v1/crowd/at: "Earlier today" from
 * stored scans, +1..3 h from booked passes plus simulated history (labelled by the BFF as
 * "Predicted from simulated history"). The result keeps the PollState shape, so screens only
 * swap the hook.
 */
import { useMemo } from 'react';
import { api } from './api';
import { usePolling, type PollState } from './usePolling';
import type { Attraction, CrowdAt, TimeChoice } from './types';

export const TIME_CHOICES: { value: TimeChoice; label: string; a11y: string }[] = [
  { value: 'now', label: 'Now', a11y: 'Now, live' },
  { value: '+1h', label: '+1 h', a11y: 'In one hour, predicted' },
  { value: '+2h', label: '+2 h', a11y: 'In two hours, predicted' },
  { value: '+3h', label: '+3 h', a11y: 'In three hours, predicted' },
  { value: 'earlier', label: 'Earlier today', a11y: 'Earlier today, busiest hour so far' },
];

export function applyTimeline(items: Attraction[], tl: CrowdAt): Attraction[] {
  const by = new Map(tl.places.map((p) => [p.attractionId, p]));
  return items.map((a) => {
    const p = by.get(a.id);
    if (!p || p.level === null) {
      return {
        ...a,
        crowd: { level: null, occupancy: null, percent: null, status: 'NO_RECENT_DATA', updatedAt: null, confidence: null, sources: [] },
        ratio: null,
      };
    }
    return {
      ...a,
      crowd: {
        level: p.level,
        occupancy: p.expected,
        percent: p.percent,
        status: 'SIMULATED',
        updatedAt: p.at ? Date.parse(p.at) : null,
        confidence: tl.kind === 'forecast' ? 'low' : null,
        sources: ['simulated'],
      },
      ratio: p.percent === null ? null : p.percent / 100,
    };
  });
}

export interface AttractionsAt {
  places: PollState<Attraction[]> & { reload: () => void };
  /** null for "Now" or while the time data loads */
  timeline: CrowdAt | null;
  timelineError: boolean;
}

export function useAttractionsAt(when: TimeChoice): AttractionsAt {
  const live = usePolling((s) => api.attractions(s), 3000, []);
  const at = usePolling(when === 'now' ? null : (s) => api.crowdAt(when, s), 30000, [when]);
  return useMemo(() => {
    if (when === 'now') return { places: live, timeline: null, timelineError: false };
    if (live.status !== 'success') return { places: live, timeline: null, timelineError: false };
    if (at.status === 'loading') return { places: { status: 'loading', reload: live.reload }, timeline: null, timelineError: false };
    if (at.status === 'error') return { places: { ...live }, timeline: null, timelineError: true };
    return {
      places: { ...live, data: applyTimeline(live.data, at.data), stale: at.stale },
      timeline: at.data,
      timelineError: false,
    };
  }, [when, live, at]);
}
