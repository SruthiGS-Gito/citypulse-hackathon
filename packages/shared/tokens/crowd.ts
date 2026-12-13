/**
 * Crowd-level mapping. API values stay green | amber | red (SPEC §8).
 * The UI never uses colour alone: every level is colour + icon + word.
 * Words follow the design (D27): Low / Moderate / High, and "No recent data" (legend: Unknown).
 */
import { palette as p } from './colors';

export type CrowdLevel = 'green' | 'amber' | 'red';

export interface CrowdStyle {
  word: string;
  /** legend word */
  short: string;
  icon: 'circle-check' | 'clock' | 'triangle-alert' | 'circle-help';
  a11yLabel: string;
  /** map pin / meter bar / ring fill (solid) */
  onSolid?: never;
  /** Dot / ring / bar fill and the icon colour on it, chosen per theme for 3:1 (graphics) and 4.5:1 (icon). */
  fill: Record<'light' | 'dark', { solid: string; on: string }>;
  badge: {
    light: { bg: string; text: string; border: string };
    dark: { bg: string; text: string; border: string };
  };
}

export const crowd: Record<CrowdLevel, CrowdStyle> = {
  green: {
    word: 'Low crowd',
    short: 'Low',
    icon: 'circle-check',
    a11yLabel: 'Crowd level: Low',
    fill: { light: { solid: p.emerald[600], on: p.stone[950] }, dark: { solid: p.emerald[500], on: p.stone[950] } },
    badge: {
      light: { bg: p.emerald[100], text: p.emerald[900], border: p.emerald[300] },
      dark: { bg: 'rgba(16, 185, 129, 0.16)', text: p.emerald[300], border: 'rgba(52, 211, 153, 0.45)' },
    },
  },
  amber: {
    word: 'Moderate',
    short: 'Moderate',
    icon: 'clock',
    a11yLabel: 'Crowd level: Moderate',
    fill: { light: { solid: p.amber[700], on: p.white }, dark: { solid: p.amber[400], on: p.stone[950] } },
    badge: {
      light: { bg: p.amber[100], text: p.amber[950], border: p.amber[300] },
      dark: { bg: 'rgba(251, 191, 36, 0.16)', text: p.amber[300], border: 'rgba(251, 191, 36, 0.45)' },
    },
  },
  red: {
    word: 'High crowd',
    short: 'High',
    icon: 'triangle-alert',
    a11yLabel: 'Crowd level: High',
    fill: { light: { solid: p.rose[600], on: p.white }, dark: { solid: p.rose[500], on: p.white } },
    badge: {
      light: { bg: p.rose[100], text: p.rose[950], border: p.rose[300] },
      dark: { bg: 'rgba(244, 63, 94, 0.16)', text: p.rose[300], border: 'rgba(251, 113, 133, 0.45)' },
    },
  },
};

/** No recent data: neutral grey, never a guessed colour. */
export const crowdNoData: CrowdStyle = {
  word: 'No recent data',
  short: 'Unknown',
  icon: 'circle-help',
  a11yLabel: 'Crowd level: no recent data',
  fill: { light: { solid: p.slate[500], on: p.white }, dark: { solid: p.slate[400], on: p.stone[950] } },
  badge: {
    light: { bg: p.slate[100], text: p.slate[700], border: p.slate[300] },
    dark: { bg: 'rgba(148, 163, 184, 0.14)', text: p.slate[300], border: 'rgba(148, 163, 184, 0.4)' },
  },
};

export const crowdStyle = (level: CrowdLevel | null): CrowdStyle => (level ? crowd[level] : crowdNoData);

/** Sort order for "quietest first" lists. */
export const crowdRank: Record<CrowdLevel, number> = { green: 1, amber: 2, red: 3 };
