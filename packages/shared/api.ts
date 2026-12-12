/** Thin BFF client. The base URL comes from EXPO_PUBLIC_BFF_URL (default: local BFF on :4000). */
import type { Attraction, Interest, Plan, Suggestion } from './types';

export const BFF_URL: string = process.env.EXPO_PUBLIC_BFF_URL ?? 'http://localhost:4000';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BFF_URL}${path}`, { signal, headers: { Accept: 'application/json' } });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new ApiError(0, 'Cannot reach the CityPulse server');
  }
  if (!res.ok) throw new ApiError(res.status, `Server responded ${res.status}`);
  return (await res.json()) as T;
}

export const api = {
  attractions: (signal?: AbortSignal) => getJson<Attraction[]>('/api/v1/attractions', signal),
  suggestions: (id: string, signal?: AbortSignal) =>
    getJson<Suggestion[]>(`/api/v1/attractions/${encodeURIComponent(id)}/suggestions`, signal),
  plan: (hours: number, interests: Interest[], signal?: AbortSignal) => {
    const q = new URLSearchParams({ hours: String(hours) });
    interests.forEach((i) => q.append('interests', i));
    return getJson<Plan>(`/api/v1/plan?${q.toString()}`, signal);
  },
};
