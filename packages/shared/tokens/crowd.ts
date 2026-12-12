/**
 * Crowd-level mapping. API values stay green | amber | red (SPEC §8).
 * The UI never uses colour alone: every level is colour + icon + word.
 *
 * Icons are lucide icon names (kebab-case, as on lucide.dev). [UNSURE] The exact component
 * export names in lucide-react-native@1.90.0 (e.g. CircleCheck vs CheckCircle2) must be
 * checked when that package is installed.
 */
import { palette as p } from './colors';

export type CrowdLevel = 'green' | 'amber' | 'red';

export interface CrowdStyle {
  word: 'Quiet' | 'Busy' | 'Very busy';
  icon: 'circle-check' | 'clock' | 'triangle-alert';
  /** Accessible label for screen readers. */
  a11yLabel: string;
  /** Map pin / meter bar fill (solid). */
  solid: string;
  onSolid: string;
  badge: {
    light: { bg: string; text: string; border: string };
    dark: { bg: string; text: string; border: string };
  };
}

export const crowd: Record<CrowdLevel, CrowdStyle> = {
  green: {
    word: 'Quiet',
    icon: 'circle-check',
    a11yLabel: 'Crowd level: Quiet',
    solid: p.emerald[600],
    onSolid: p.white,
    badge: {
      light: { bg: p.emerald[100], text: p.emerald[900], border: p.emerald[300] },
      dark: { bg: 'rgba(2, 44, 34, 0.8)', text: p.emerald[200], border: 'rgba(4, 120, 87, 0.7)' },
    },
  },
  amber: {
    word: 'Busy',
    icon: 'clock',
    a11yLabel: 'Crowd level: Busy',
    solid: p.amber[500],
    onSolid: p.stone[950], // dark text on amber for contrast
    badge: {
      light: { bg: p.amber[100], text: p.amber[950], border: p.amber[300] },
      dark: { bg: 'rgba(69, 26, 3, 0.8)', text: p.amber[200], border: 'rgba(180, 83, 9, 0.7)' },
    },
  },
  red: {
    word: 'Very busy',
    icon: 'triangle-alert',
    a11yLabel: 'Crowd level: Very busy',
    solid: p.rose[600],
    onSolid: p.white,
    badge: {
      light: { bg: p.rose[100], text: p.rose[950], border: p.rose[300] },
      dark: { bg: 'rgba(76, 5, 25, 0.8)', text: p.rose[200], border: 'rgba(190, 18, 60, 0.7)' },
    },
  },
};

/** Sort order for "quietest first" lists. */
export const crowdRank: Record<CrowdLevel, number> = { green: 1, amber: 2, red: 3 };
