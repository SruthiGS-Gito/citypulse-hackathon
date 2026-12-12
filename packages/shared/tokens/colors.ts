/**
 * Colour tokens. Extracted from the visual reference (docs/design/gemini-reference.jsx) as VALUES only.
 * The reference used Tailwind classes; these are the Tailwind v3 hex equivalents written out by hand,
 * so the app has no Tailwind dependency. Brand values (#FAF8F5, #121413, #1B4332, #2D6A4F) are taken
 * directly from the reference.
 */

/** Raw palette. Screens should not use these directly; use `theme.light` / `theme.dark` below. */
export const palette = {
  paper: '#FAF8F5',
  ink: '#121413',
  forest: '#1B4332',
  forestHover: '#2D6A4F',
  white: '#FFFFFF',
  stone: {
    50: '#FAFAF9', 100: '#F5F5F4', 200: '#E7E5E4', 300: '#D6D3D1', 400: '#A8A29E',
    500: '#78716C', 600: '#57534E', 700: '#44403C', 800: '#292524', 900: '#1C1917', 950: '#0C0A09',
  },
  emerald: {
    50: '#ECFDF5', 100: '#D1FAE5', 200: '#A7F3D0', 300: '#6EE7B7', 400: '#34D399',
    500: '#10B981', 600: '#059669', 700: '#047857', 800: '#065F46', 900: '#064E3B', 950: '#022C22',
  },
  amber: {
    50: '#FFFBEB', 100: '#FEF3C7', 200: '#FDE68A', 300: '#FCD34D', 400: '#FBBF24',
    500: '#F59E0B', 600: '#D97706', 700: '#B45309', 800: '#92400E', 900: '#78350F', 950: '#451A03',
  },
  rose: {
    50: '#FFF1F2', 100: '#FFE4E6', 200: '#FECDD3', 300: '#FDA4AF', 400: '#FB7185',
    500: '#F43F5E', 600: '#E11D48', 700: '#BE123C', 800: '#9F1239', 900: '#881337', 950: '#4C0519',
  },
} as const;

const p = palette;

/** Semantic colours. Every screen picks from here so dark mode is one switch. */
export const theme = {
  light: {
    background: p.paper,
    surface: p.white,
    surfaceMuted: p.stone[100],
    border: p.stone[200],
    borderStrong: p.stone[300],
    text: p.stone[900],
    textMuted: p.stone[600],
    textSubtle: p.stone[500],
    primary: p.forest, // active nav, primary buttons, pass card
    primaryHover: p.forestHover,
    onPrimary: p.white,
    onPrimaryAccent: p.amber[200], // eyebrow / logo letter on primary
    cta: p.amber[400], // "Show QR" style call-to-action
    onCta: p.stone[950],
    demo: p.amber[700], // "Demo tools" group accent
    onDemo: p.white,
    offlineBanner: p.amber[900],
    onOfflineBanner: p.amber[50],
    danger: p.rose[700],
    dangerSurface: p.rose[50],
    simulatedChipBg: p.stone[200],
    simulatedChipText: p.stone[700],
    focusRing: p.stone[900],
  },
  dark: {
    background: p.ink,
    surface: p.stone[900],
    surfaceMuted: p.stone[800],
    border: p.stone[800],
    borderStrong: p.stone[700],
    text: p.stone[100],
    textMuted: p.stone[400],
    textSubtle: p.stone[400],
    primary: p.emerald[700],
    primaryHover: p.emerald[600],
    onPrimary: p.white,
    onPrimaryAccent: p.amber[200],
    cta: p.amber[400],
    onCta: p.stone[950],
    demo: p.amber[700],
    onDemo: p.white,
    offlineBanner: p.amber[900],
    onOfflineBanner: p.amber[50],
    danger: p.rose[300],
    dangerSurface: 'rgba(76, 5, 25, 0.3)', // rose-950 @ 30%
    simulatedChipBg: p.stone[800],
    simulatedChipText: p.stone[300],
    focusRing: p.white,
  },
} as const;

export type ThemeName = keyof typeof theme;
export type ThemeColors = Record<keyof (typeof theme)['light'], string>;
