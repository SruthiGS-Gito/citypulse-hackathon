/**
 * Parent-first Home: which place to recommend, which to skip, and the plain words used.
 * Pure functions, no network.
 */
import { crowdRank, toKmFromCompound, type Attraction, type CrowdLevel, type Photo } from '@citypulse/shared';
import { levelOf } from '../map/SchematicMap';
import { pickTop } from './TopPicks';

/** Home's plain status words. Colour and icon stay the standard crowd ones. */
export function homeWord(level: CrowdLevel | null): string {
  return level === 'green' ? 'Quiet' : level === 'amber' ? 'Busy' : level === 'red' ? 'Packed' : 'No live data';
}

/**
 * One plain sentence about the queue. These are general expectations from the crowd level,
 * not measured wait times: we have no queue data, so no minutes are promised.
 */
export function queueLine(level: CrowdLevel | null): string {
  if (level === 'green') return 'Little or no queue likely';
  if (level === 'amber') return 'Expect a short queue';
  if (level === 'red') return 'Expect a long queue';
  return 'Usually quieter before 11 AM';
}

/** Walkable (within 5 km of the Museum compound, D13), not a day trip, not flagged closed. */
export function recommendable(a: Attraction): boolean {
  return !a.dayTrip && toKmFromCompound(a.location) <= 5 && a.openStatus !== 'UNVERIFIED_CLOSED';
}

export interface HomePicks {
  best: Attraction | undefined;
  /** busiest Busy/Packed place, to suggest skipping (never the best one) */
  skip: Attraction | undefined;
  /** three more places for the card row */
  more: Attraction[];
  /** true when no recommendable place has live data */
  noData: boolean;
}

export function homePicks(items: Attraction[], photos: Record<string, Photo>): HomePicks {
  const pool = items.filter(recommendable);
  const byQuietest = (a: Attraction, b: Attraction) => crowdRank[levelOf(a)!] - crowdRank[levelOf(b)!] || (a.ratio ?? 0) - (b.ratio ?? 0);
  const live = pool.filter((a) => levelOf(a) !== null).sort(byQuietest);
  // the hero always shows the place's own photo: pick only from places that have one, if any do
  const withPhoto = pool.filter((a) => !!photos[a.id]);
  const heroPool = withPhoto.length ? withPhoto : pool;
  const best = heroPool.filter((a) => levelOf(a) !== null).sort(byQuietest)[0] ?? pickTop(heroPool, photos, 1)[0];
  const skip = live
    .filter((a) => a.id !== best?.id && (levelOf(a) === 'amber' || levelOf(a) === 'red'))
    .sort((a, b) => crowdRank[levelOf(b)!] - crowdRank[levelOf(a)!] || (b.ratio ?? 0) - (a.ratio ?? 0))[0];
  const more = pickTop(
    pool.filter((a) => a.id !== best?.id && a.id !== skip?.id),
    photos,
    4,
  );
  return { best, skip, more, noData: live.length === 0 };
}

/** "Good morning" etc. by the hour in Thiruvananthapuram (IST, UTC+5:30). */
export function greeting(now = Date.now()): string {
  const h = new Date(now + 5.5 * 3_600_000).getUTCHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}
