/**
 * Typography tokens: one sans, Inter (D27). Loaded with @expo-google-fonts/inter@0.4.3
 * (MIT code, OFL-1.1 font; verified on npm 2026-12-12). Keys match that package's exports.
 */

export const fontFamily = {
  heading: {
    medium: 'Inter_600SemiBold',
    semibold: 'Inter_700Bold',
    bold: 'Inter_800ExtraBold',
  },
  body: {
    regular: 'Inter_400Regular',
    medium: 'Inter_500Medium',
    semibold: 'Inter_600SemiBold',
    bold: 'Inter_700Bold',
  },
  /** Used before fonts load, or if loading fails. */
  fallback: { heading: 'System', body: 'System' },
} as const;

/** Font sizes in px (React Native uses unitless numbers). */
/** The type scale (DESIGN.md): 12 / 14 / 16 / 20 / 28 / 40. Every size below is one of these. */
export const typeScale = [12, 14, 16, 20, 28, 40] as const;

export const fontSize = {
  micro: 12,
  caption: 12,
  xs: 12,
  sm: 14,
  base: 16,
  lg: 16,
  xl: 20,
  '2xl': 20,
  '3xl': 28,
  '4xl': 28,
  '5xl': 40, // hero headline (laptop)
} as const;

/** 1.5 for all running text; large headings use `tight` so two-line titles stay compact. */
export const lineHeight = { tight: 1.25, normal: 1.5, relaxed: 1.5 } as const;

export const letterSpacing = { tight: -0.5, normal: 0, wide: 0.6, wider: 1.2 } as const;
