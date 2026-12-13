/** Thin BFF client. The base URL comes from EXPO_PUBLIC_API_URL (default: local BFF on :4000). */
import { getHolderId } from './holder';
import type {
  Attraction,
  CrowdHistory,
  CrowdReport,
  CrowdReports,
  ReportWord,
  Interest,
  Pass,
  PassCreated,
  Plan,
  QrToken,
  RushResult,
  DemoResetResult,
  SystemAlerts,
  DemoScenarioResult,
  ScanResult,
  Suggestion,
  SlowGateResult,
  SystemMetrics,
  TimedRead,
  CrowdAt,
  SourcesInfo,
  TimeChoice,
  Walk,
} from './types';

export const BFF_URL: string = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';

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

/** GET a path and report X-Cache / X-Response-Ms plus the app-side round trip (cache demo). */
async function timedRead(path: string): Promise<TimedRead> {
  const t0 = Date.now();
  let res: Response;
  try {
    res = await fetch(`${BFF_URL}${path}`, { headers: { Accept: 'application/json' }, cache: 'no-store' });
  } catch {
    throw new ApiError(0, 'Cannot reach the CityPulse server', 'NETWORK');
  }
  await res.text(); // read the whole body so the round trip includes it
  if (!res.ok) throw new ApiError(res.status, `Server responded ${res.status}`);
  const ms = res.headers.get('X-Response-Ms');
  return { cache: res.headers.get('X-Cache'), serverMs: ms ? Number(ms) : null, roundTripMs: Date.now() - t0 };
}

const holder = () => ({ 'X-Holder-Id': getHolderId() });
const id = encodeURIComponent;

export const api = {
  attractions: (signal?: AbortSignal) => request<Attraction[]>('/api/v1/attractions', { signal }),
  attraction: (aid: string, signal?: AbortSignal) =>
    request<Attraction>(`/api/v1/attractions/${id(aid)}`, { signal }),
  history: (aid: string, signal?: AbortSignal) =>
    request<CrowdHistory>(`/api/v1/attractions/${id(aid)}/history`, { signal }),
  crowdAt: (when: Exclude<TimeChoice, 'now'>, signal?: AbortSignal) =>
    request<CrowdAt>(`/api/v1/crowd/at?when=${encodeURIComponent(when)}`, { signal }),
  sources: (signal?: AbortSignal) => request<SourcesInfo>('/api/v1/sources', { signal }),
  systemMetrics: (signal?: AbortSignal) => request<SystemMetrics>('/api/v1/system/metrics', { signal }),
  walk: (walkId: string, lang: string, signal?: AbortSignal) =>
    request<Walk>(`/api/v1/walks/${id(walkId)}?lang=${encodeURIComponent(lang)}`, { signal }),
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
  crowdReports: (aid: string, signal?: AbortSignal) =>
    request<CrowdReports>(`/api/v1/attractions/${id(aid)}/crowd-reports`, { signal }),
  /** Sends only the word. The server sets the time; nothing else is accepted. */
  reportCrowd: (aid: string, level: ReportWord) =>
    request<CrowdReport>(`/api/v1/attractions/${id(aid)}/crowd-reports`, {
      method: 'POST',
      body: { level },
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
  systemAlerts: (signal?: AbortSignal) => request<SystemAlerts>('/api/v1/system/alerts', { signal }),
  demoReset: (gateKey: string) =>
    request<DemoResetResult>('/api/v1/demo/reset', { method: 'POST', headers: { 'X-Gate-Key': gateKey } }),
  demoSlowGate: (gateKey: string, on: boolean) =>
    request<SlowGateResult>('/api/v1/demo/slow-gate', { method: 'POST', body: { on }, headers: { 'X-Gate-Key': gateKey } }),
  demoCacheEvict: (gateKey: string) =>
    request<{ demo: true; evicted: boolean }>('/api/v1/demo/cache/evict', { method: 'POST', headers: { 'X-Gate-Key': gateKey } }),
  timedAttractions: () => timedRead('/api/v1/attractions'),
  demoScenario: (gateKey: string) =>
    request<DemoScenarioResult>('/api/v1/demo/scenario', { method: 'POST', headers: { 'X-Gate-Key': gateKey } }),
};
