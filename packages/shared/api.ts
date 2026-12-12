/** Thin BFF client. The base URL comes from EXPO_PUBLIC_BFF_URL (default: local BFF on :4000). */
import { getHolderId } from './holder';
import type {
  Attraction,
  Interest,
  Pass,
  PassCreated,
  Plan,
  QrToken,
  RushResult,
  ScanResult,
  Suggestion,
} from './types';

export const BFF_URL: string = process.env.EXPO_PUBLIC_BFF_URL ?? 'http://localhost:4000';

/** `code` is the BFF's reason code (e.g. ALREADY_USED); 'NETWORK' when the server is unreachable. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code: string = 'HTTP_ERROR',
  ) {
    super(message);
  }
}

interface Options {
  method?: 'GET' | 'POST';
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

async function request<T>(path: string, { method = 'GET', body, headers, signal }: Options = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BFF_URL}${path}`, {
      method,
      signal,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new ApiError(0, 'Cannot reach the CityPulse server', 'NETWORK');
  }
  if (!res.ok) {
    let code = 'HTTP_ERROR';
    let message = `Server responded ${res.status}`;
    try {
      const err = (await res.json()) as { error?: { code?: string; message?: string } };
      code = err.error?.code ?? code;
      message = err.error?.message ?? message;
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(res.status, message, code);
  }
  return (await res.json()) as T;
}

const holder = () => ({ 'X-Holder-Id': getHolderId() });
const id = encodeURIComponent;

export const api = {
  attractions: (signal?: AbortSignal) => request<Attraction[]>('/api/v1/attractions', { signal }),
  attraction: (aid: string, signal?: AbortSignal) =>
    request<Attraction>(`/api/v1/attractions/${id(aid)}`, { signal }),
  suggestions: (aid: string, signal?: AbortSignal) =>
    request<Suggestion[]>(`/api/v1/attractions/${id(aid)}/suggestions`, { signal }),
  plan: (hours: number, interests: Interest[], signal?: AbortSignal) => {
    const q = new URLSearchParams({ hours: String(hours) });
    interests.forEach((i) => q.append('interests', i));
    return request<Plan>(`/api/v1/plan?${q.toString()}`, { signal });
  },

  // Wallet (anonymous holder id header)
  buyPass: (attractionId: string, slotStart: string) =>
    request<PassCreated>('/api/v1/passes', {
      method: 'POST',
      body: { attractionId, slotStart },
      headers: holder(),
    }),
  myPasses: (signal?: AbortSignal) => request<Pass[]>('/api/v1/passes', { signal, headers: holder() }),
  qr: (passId: string, signal?: AbortSignal) =>
    request<QrToken>(`/api/v1/passes/${id(passId)}/qr`, { signal, headers: holder() }),

  // Gate (demo tools): the gate key is passed in by the caller, never stored here.
  scan: (body: { token: string; gateId: string; attractionId: string; simulated: boolean }, gateKey: string) =>
    request<ScanResult>('/api/v1/scans', { method: 'POST', body, headers: { 'X-Gate-Key': gateKey } }),
  rush: (body: { attractionId: string; count: number; gateId?: string }, gateKey: string) =>
    request<RushResult>('/api/v1/demo/rush', { method: 'POST', body, headers: { 'X-Gate-Key': gateKey } }),
};
