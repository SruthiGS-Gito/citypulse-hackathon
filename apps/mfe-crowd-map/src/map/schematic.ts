/**
 * Schematic map projection for the Home "Explore the city" panel.
 *
 * Real positions are too uneven to show on one small panel: seven places sit within ~0.6 km of
 * each other in the Museum compound, while the beaches are 5-11 km away. So distances from the
 * compound centre are square-rooted (bearing kept), then pins that still overlap are nudged
 * apart. The result is labelled "Approximate positions, not to scale" in the UI.
 */
import type { Attraction } from '@citypulse/shared';

/** Museum compound centre (approx.), the panel's origin. */
export const CENTRE = { lat: 8.508, lng: 76.954 } as const;

const KM_PER_DEG_LAT = 110.6;
const KM_PER_DEG_LNG = 111.32 * Math.cos((CENTRE.lat * Math.PI) / 180);

export interface Point {
  x: number;
  y: number;
}

/** km east (x) / north (y) of the centre. */
export function toKm(loc: { lat: number; lng: number }): Point {
  return { x: (loc.lng - CENTRE.lng) * KM_PER_DEG_LNG, y: (loc.lat - CENTRE.lat) * KM_PER_DEG_LAT };
}

/** Square-root distance compression, bearing unchanged. Returns "schematic km". */
export function compress(p: Point): Point {
  const r = Math.hypot(p.x, p.y);
  if (r === 0) return { x: 0, y: 0 };
  const k = Math.sqrt(r) / r;
  return { x: p.x * k, y: p.y * k };
}

export interface Layout {
  pins: Record<string, Point>;
  /** pixels per schematic km on each axis, for drawing the 5 km ring (radii sqrt(5) * scale) */
  scaleX: number;
  scaleY: number;
  origin: Point;
}

/**
 * Pixel positions for each attraction inside a width x height panel.
 * Deterministic: same input, same output (no randomness in the nudging).
 */
export function layoutPins(
  items: Pick<Attraction, 'id' | 'location'>[],
  width: number,
  height: number,
  { pad = 28, minGap = 34 }: { pad?: number; minGap?: number } = {},
): Layout {
  const pts = items.map((a) => ({ id: a.id, p: compress(toKm(a.location)) }));
  const maxX = Math.max(1, ...pts.map(({ p }) => Math.abs(p.x)));
  const maxY = Math.max(1, ...pts.map(({ p }) => Math.abs(p.y)));
  // Fill the panel: x and y may be stretched differently (at most 2x apart). Not to scale anyway.
  let scaleX = (width / 2 - pad) / maxX;
  let scaleY = (height / 2 - pad) / maxY;
  if (scaleX > 2 * scaleY) scaleX = 2 * scaleY;
  if (scaleY > 2 * scaleX) scaleY = 2 * scaleX;
  const origin = { x: width / 2, y: height / 2 };

  const placed = pts.map(({ id, p }) => ({ id, x: origin.x + p.x * scaleX, y: origin.y - p.y * scaleY }));

  // Nudge overlapping pins apart (simple pairwise repulsion, fixed iteration count).
  for (let iter = 0; iter < 60; iter++) {
    let moved = false;
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i];
        const b = placed[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let d = Math.hypot(dx, dy);
        if (d >= minGap) continue;
        if (d === 0) {
          // identical points: separate along a fixed direction based on index
          dx = Math.cos(i + j);
          dy = Math.sin(i + j);
          d = 1;
        }
        const push = (minGap - d) / 2;
        a.x -= (dx / d) * push;
        a.y -= (dy / d) * push;
        b.x += (dx / d) * push;
        b.y += (dy / d) * push;
        moved = true;
      }
    }
    if (!moved) break;
  }

  const pins: Record<string, Point> = {};
  for (const p of placed) {
    pins[p.id] = {
      x: Math.min(width - pad / 2, Math.max(pad / 2, p.x)),
      y: Math.min(height - pad / 2, Math.max(pad / 2, p.y)),
    };
  }
  return { pins, scaleX, scaleY, origin };
}

/** Short names so callouts fit on a phone. */
export function shortName(name: string): string {
  return name
    .replace(/^Thiruvananthapuram /, '')
    .replace(' Museum of History and Heritage', ' Museum')
    .replace(' Science and Technology Museum', ' Science Museum')
    .replace(' Palace Museum', ' Palace');
}
