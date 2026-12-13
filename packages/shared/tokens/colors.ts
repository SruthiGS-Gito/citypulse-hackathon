/**
 * Colour tokens. Dark: night-city look (D27), navy background, glass cards, cyan accent.
 * Light (D33): calm off-white with white cards and one blue accent. Tailwind v3 hex values written out by hand (no Tailwind dependency).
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
  navy: { 950: '#070E20', 900: '#0A1328', 850: '#0D1733', 800: '#101B3D', 700: '#1A2752', 600: '#26356A' },
  slate: {
    50: '#F8FAFC', 100: '#F1F5F9', 200: '#E2E8F0', 300: '#CBD5E1', 400: '#94A3B8',
    500: '#64748B', 600: '#475569', 700: '#334155', 800: '#1E293B', 900: '#0F172A',
  },
  cyan: { 50: '#ECFEFF', 100: '#CFFAFE', 200: '#A5F3FC', 300: '#67E8F9', 400: '#22D3EE', 500: '#06B6D4', 600: '#0891B2', 700: '#0E7490', 800: '#155E75', 900: '#164E63' },
  rose: {
    50: '#FFF1F2', 100: '#FFE4E6', 200: '#FECDD3', 300: '#FDA4AF', 400: '#FB7185',
    500: '#F43F5E', 600: '#E11D48', 700: '#BE123C', 800: '#9F1239', 900: '#881337', 950: '#4C0519',
  },
} as const;

const p = palette;

/** Surfaces that always sit on a photo (hero search box), so they don't change with the theme. */
export const onPhoto = {
  field: 'rgba(255, 255, 255, 0.12)',
  fieldBorder: 'rgba(255, 255, 255, 0.25)',
} as const;

/** Semantic colours. Every screen picks from here so dark mode is one switch. */
export const theme = {
  // Light (D33): soft off-white page, white cards, dark grey text (never pure black), one calm
  // blue accent, subtle borders. No saturated backgrounds: crowd colours only on badges and pins.
  light: {
    background: '#F6F7F9',
    backgroundTop: '#F7F8FA',
    backgroundBottom: '#F1F3F6',
    surface: p.white,
    surfaceMuted: '#F1F3F6',
    surfaceRaised: p.white,
    glass: p.white,
    glassBorder: '#E3E6EB',
    glassStrong: p.white,
    border: '#E3E6EB',
    borderStrong: '#7B8494', // 3:1+ on every light surface (WCAG 1.4.11), control edges
    text: '#1F2937', // gray-800
    textMuted: '#374151', // gray-700
    textSubtle: '#4B5563', // gray-600
    primary: '#1D4ED8', // blue-700: active nav, primary buttons
    primaryHover: '#1E40AF',
    onPrimary: p.white,
    onPrimaryAccent: '#DBEAFE',
    accent: '#1D4ED8', // the one accent: icons, links, live dot, chart line
    accentSoft: 'rgba(29, 78, 216, 0.08)',
    onAccent: p.white,
    cta: '#1D4ED8', // calm blue, not a saturated yellow block, in light mode
    onCta: p.white,
    demo: p.amber[800],
    onDemo: p.white,
    offlineBanner: '#374151',
    onOfflineBanner: p.white,
    danger: p.rose[700],
    dangerSurface: p.rose[50],
    simulatedChipBg: '#EEF0F3',
    simulatedChipText: '#374151',
    focusRing: '#1F2937',
    track: '#E3E6EB',
    mapLand: '#EEF0F3',
    mapSea: '#DCE4EE',
    mapGrid: 'rgba(31, 41, 55, 0.05)',
    scrim: 'rgba(31, 41, 55, 0.45)',
  },
  dark: {
    background: p.navy[900],
    backgroundTop: p.navy[900],
    backgroundBottom: p.navy[800],
    surface: p.navy[850],
    surfaceMuted: 'rgba(255, 255, 255, 0.06)',
    surfaceRaised: p.navy[700],
    glass: 'rgba(255, 255, 255, 0.07)',
    glassBorder: 'rgba(255, 255, 255, 0.12)',
    glassStrong: 'rgba(13, 23, 51, 0.88)',
    border: 'rgba(255, 255, 255, 0.10)',
    borderStrong: '#64748B', // slate-500: 3:1+ on navy surfaces (WCAG 1.4.11)
    text: p.slate[50],
    textMuted: p.slate[300],
    textSubtle: p.slate[400],
    primary: p.cyan[700],
    primaryHover: p.cyan[600],
    onPrimary: p.white,
    onPrimaryAccent: p.cyan[100],
    accent: p.cyan[400],
    accentSoft: 'rgba(34, 211, 238, 0.14)',
    onAccent: '#04222B',
    cta: p.amber[400],
    onCta: p.stone[950],
    demo: p.amber[400],
    onDemo: p.stone[950],
    offlineBanner: p.amber[900],
    onOfflineBanner: p.amber[50],
    danger: p.rose[300],
    dangerSurface: 'rgba(76, 5, 25, 0.35)',
    simulatedChipBg: 'rgba(255, 255, 255, 0.08)',
    simulatedChipText: p.slate[300],
    focusRing: p.white,
    track: 'rgba(255, 255, 255, 0.10)',
    mapLand: '#111E42',
    mapSea: '#0A1630',
    mapGrid: 'rgba(255, 255, 255, 0.05)',
    scrim: 'rgba(7, 14, 32, 0.6)',
  },
} as const;

export type ThemeName = keyof typeof theme;
export type ThemeColors = Record<keyof (typeof theme)['light'], string>;
