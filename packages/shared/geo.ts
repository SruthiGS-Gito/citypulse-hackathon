/** Straight-line distance and walk-time estimates. Approximate, and labelled as such in the UI. */

/** Museum compound centre (approx.), the reference point for walk times on Home. */
export const COMPOUND = { lat: 8.508, lng: 76.954 } as const;

export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

/** 4.5 km/h, straight line x 1.3 for streets. Returns null past 5 km (D13: not a walk). */
export function walkMinutes(from: { lat: number; lng: number }, to: { lat: number; lng: number }): number | null {
  const km = haversineKm(from, to);
  if (km > 5) return null;
  return Math.max(1, Math.round(((km * 1.3) / 4.5) * 60));
}

export const walkLabel = (min: number | null) => (min === null ? 'Day trip (over 5 km)' : `~${min} min walk`);

/** Straight-line km from the Museum compound (for "nearest first" tie-breaks). */
export const toKmFromCompound = (loc: { lat: number; lng: number }) => haversineKm(COMPOUND, loc);
