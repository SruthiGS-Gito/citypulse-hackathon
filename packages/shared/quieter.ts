import type { CrowdLevel } from './tokens/crowd';
import type { CrowdSample } from './types';

const RANK: Record<CrowdLevel, number> = { green: 1, amber: 2, red: 3 };

/**
 * Did this place become quieter recently? True only when the newest stored sample is Low
 * and an earlier sample inside the look-back window was Moderate or High.
 * Returns the level it dropped from and when the first Low sample after it was stored.
 */
export function quieterDrop(samples: CrowdSample[], now: number, lookbackMs = 30 * 60_000): { from: CrowdLevel; at: number } | null {
  const recent = samples.filter((s) => s.t >= now - lookbackMs && s.t <= now).sort((a, b) => a.t - b.t);
  const last = recent[recent.length - 1];
  if (!last || last.level !== 'green') return null;
  for (let i = recent.length - 2; i >= 0; i--) {
    if (RANK[recent[i].level] > RANK.green) return { from: recent[i].level, at: recent[i + 1].t };
  }
  return null;
}
