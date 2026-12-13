/** Shapes returned by the CityPulse BFF (see bff/app/main.py and SPEC.md §5). */
import type { CrowdLevel } from './tokens/crowd';

export type Interest = 'Museums' | 'Heritage' | 'Outdoors';

export interface CrowdState {
  level: CrowdLevel | null;
  occupancy: number | null;
  percent: number | null;
  status: 'LIVE' | 'SIMULATED' | 'NO_RECENT_DATA';
  /** epoch ms of the worker's last computation */
  updatedAt: number | null;
  confidence: 'high' | 'medium' | 'low' | null;
  /** Where the entries in the window came from (contract gate-scan.v1 "source"). */
  sources?: EventSource[];
}

export type TimeChoice = 'now' | '+1h' | '+2h' | '+3h' | 'earlier';

export interface PlaceAt {
  attractionId: string;
  level: CrowdLevel | null;
  percent: number | null;
  expected: number | null;
  at: string | null;
  booked: number;
  usual: number;
}

/** GET /api/v1/crowd/at */
export interface CrowdAt {
  when: Exclude<TimeChoice, 'now'>;
  kind: 'past' | 'forecast';
  at: string;
  /** e.g. "Predicted from simulated history" */
  label: string;
  /** one plain sentence: why these values */
  why: string;
  places: PlaceAt[];
}

/** docs/contracts/gate-scan.v1.json, field "source" */
export type EventSource = 'simulated' | 'gate_scan' | 'partner_api' | 'visitor_report';

export interface SourceInfo {
  name: string;
  eventSource: EventSource;
  enabled: boolean;
  implemented: boolean;
  labelledSimulated: boolean;
}

export interface SourcesInfo {
  sources: SourceInfo[];
  /** True if any enabled source is labelled simulated (CROWD_SOURCES). */
  simulatedActive: boolean;
}

/** A style/theme tag; `source` is its row in docs/SOURCES.md. */
export interface PlaceTag {
  label: string;
  kind: 'style' | 'type' | 'setting';
  source: string;
}

export interface Attraction {
  id: string;
  name: string;
  category: string;
  location: { lat: number; lng: number };
  locationStatus: 'VERIFIED_APPROX' | 'ILLUSTRATIVE';
  capacity: number;
  capacityStatus: 'VERIFIED' | 'ILLUSTRATIVE';
  dwellMinutes: number;
  description: string;
  descriptionStatus: 'PLACEHOLDER' | 'SOURCED_DRAFT' | 'HUMAN_REVIEWED';
  /** Live crowd from gate scans. level is null when there is no recent data. */
  crowd: CrowdState;
  sources: string[];
  ratio: number | null;
  interest: Interest;
  dayTrip: boolean;
  /**
   * Optional opening flag. The seed data has no opening hours yet, so the BFF doesn't send it
   * today; when present, Home never recommends a place flagged UNVERIFIED_CLOSED.
   */
  openStatus?: 'OPEN' | 'UNVERIFIED_CLOSED';
  /** 0-3 verified tags (older BFF builds may omit the field) */
  tags?: PlaceTag[];
}

export interface Suggestion {
  id: string;
  name: string;
  category: string;
  level: CrowdLevel;
  distanceKm: number;
}

export interface PlanStop {
  order: number;
  id: string;
  name: string;
  level: CrowdLevel | null;
  legKm: number;
}

export interface Plan {
  hours: number;
  interests: Interest[];
  stops: PlanStop[];
  totalKm: number;
  note: string;
}

// ---------- Wallet & gate (SPEC §5) ----------

export type PassStatus = 'booked' | 'used' | 'cancelled';

export interface Pass {
  passId: string;
  attractionId: string;
  /** ISO 8601, UTC */
  slotStart: string;
  slotEnd: string;
  status: PassStatus;
  payment: { ref: string; amountPaise: number; note: string };
}

export interface QrToken {
  token: string;
  /** epoch seconds */
  expiresAt: number;
}

export interface PassCreated extends Pass {
  qr: QrToken;
}

export interface ScanResult {
  result: 'admitted';
  attractionId: string;
  scannedAt: string;
  serverMs: number;
}

export interface SystemAlerts {
  prometheus: 'up' | 'unreachable';
  alerts: { name: string; state: 'inactive' | 'pending' | 'firing'; summary: string; activeSince: string | null; value: string | null }[];
  checkedAt: string;
}

export interface DemoResetResult {
  simulated: true;
  deletedKeys: number;
  note: string;
}

export interface DemoScenarioResult {
  simulated: true;
  deletedKeys: number;
  places: { attractionId: string; target: CrowdLevel; requested: number; admitted: number }[];
  serverMs: number;
}

export interface SlowGateResult {
  demo: true;
  on: boolean;
  expiresInSeconds: number | null;
  delayMs: number;
}

/** One timed read of an endpoint, from its response headers. */
export interface TimedRead {
  cache: string | null; // X-Cache: HIT | MISS | BYPASS
  serverMs: number | null; // X-Response-Ms
  roundTripMs: number; // measured in the app
}

export interface RushResult {
  simulated: true;
  attractionId: string;
  requested: number;
  admitted: number;
  serverMs: number;
  note: string;
}

// ---------- Crowd history & system metrics ----------

export interface CrowdSample {
  t: number;
  percent: number;
  level: CrowdLevel;
  occupancy: number;
}

export interface CrowdHistory {
  attractionId: string;
  samples: CrowdSample[];
  /** newest first; level = stored level right after that entry */
  entries: { t: number; level: CrowdLevel | null }[];
  trend: 'increasing' | 'steady' | 'decreasing' | 'not_enough_data';
  trendDeltaPts: number | null;
  simulated: boolean;
}

export interface SystemMetrics {
  simulated: true;
  scans: {
    total: number;
    accepted: number;
    rejected: number;
    simulatedAccepted: number;
    byReason: Record<string, number>;
    latency: { p50: number | null; p95: number | null; samples: number };
  } | null;
  stored: { total: number; simulated: number } | null;
  cache?: Record<'content' | 'crowd', { hit: number; miss: number; ratio: number | null }> | null;
  /** Scan accepted (scannedAt) -> crowd level updated (worker processedAt), last 200 events. */
  pipeline?: {
    lastMs: number | null;
    lastAt: number | null;
    p50: number | null;
    p95: number | null;
    samples: number;
    simulatedShare: number | null;
  } | null;
  /** Seconds until the demo slow gate switches itself off; null when off. */
  slowGateSecondsLeft?: number | null;
  generatedAt: number;
  note: string;
}

export interface AudioStop {
  order: number;
  attractionId: string;
  title: string;
  script: string;
  textStatus: 'SOURCED_DRAFT' | 'HUMAN_REVIEWED' | 'MISSING' | string;
  lang: string;
  /** set when the requested language wasn't reviewed, so English is shown */
  fallbackFrom: string | null;
  audioUrl: string | null;
  location: { lat: number; lng: number };
  locationStatus: string;
  sources: string[];
}

export interface Walk {
  id: string;
  lang: string;
  stops: AudioStop[];
  version: number;
}

/** "Report crowd" (D36): one word from a visitor. No photo, location or client time is sent. */
export type ReportWord = 'quiet' | 'busy' | 'packed';

export interface CrowdReport {
  reportId: string;
  word: ReportWord;
  level: CrowdLevel;
  /** server time (UTC ISO) */
  receivedAt: string;
  /** receivedAt + 45 min */
  expiresAt: string;
  source: 'visitor_report';
}

export interface CrowdReports {
  attractionId: string;
  count: number;
  summary: CrowdLevel | null;
  latestAt: string | null;
  reports: CrowdReport[];
  expiryMinutes: number;
  note: string;
}
