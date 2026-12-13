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
export const fontSize = {
  micro: 10,
  caption: 11,
  xs: 12,
  sm: 14,
  base: 16,
  lg: 18,
  xl: 20,
  '2xl': 24,
  '3xl': 30,
  '4xl': 36,
  '5xl': 44, // hero headline (laptop)
} as const;

export const lineHeight = { tight: 1.15, normal: 1.4, relaxed: 1.6 } as const;

export const letterSpacing = { tight: -0.5, normal: 0, wide: 0.6, wider: 1.2 } as const;
