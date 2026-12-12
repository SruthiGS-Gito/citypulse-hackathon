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

export interface RushResult {
  simulated: true;
  attractionId: string;
  requested: number;
  admitted: number;
  serverMs: number;
  note: string;
}
