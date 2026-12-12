/**
 * Typography tokens.
 * Headings: Fraunces. Body: Plus Jakarta Sans.
 * Loaded with Expo font packages (verified on npm 2026-12-12, publisher: expo/google-fonts repo):
 *   @expo-google-fonts/fraunces@0.4.3, @expo-google-fonts/plus-jakarta-sans@0.4.2, expo-font@58.0.12
 * NOT INSTALLED YET. Font keys below match those packages' exports (checked in the published index.js).
 */

export const fontFamily = {
  heading: {
    medium: 'Fraunces_500Medium',
    semibold: 'Fraunces_600SemiBold',
    bold: 'Fraunces_700Bold',
  },
  body: {
    regular: 'PlusJakartaSans_400Regular',
    medium: 'PlusJakartaSans_500Medium',
    semibold: 'PlusJakartaSans_600SemiBold',
    bold: 'PlusJakartaSans_700Bold',
  },
  /** Used before fonts load, or if loading fails. */
  fallback: { heading: 'Georgia', body: 'System' },
} as const;

/** Font sizes in px (React Native uses unitless numbers). */
export const fontSize = {
  micro: 10, // badges like "DEMO"
  caption: 11, // eyebrow / section labels
  xs: 12,
  sm: 14,
  base: 16,
  lg: 18,
  xl: 20, // card headings
  '2xl': 24, // screen sub-headings
  '3xl': 30, // screen titles (phone)
  '4xl': 36, // screen titles (laptop), big metrics
} as const;

export const lineHeight = { tight: 1.15, normal: 1.4, relaxed: 1.6 } as const;

/** Uppercase eyebrow labels use wide tracking (px). */
export const letterSpacing = { normal: 0, wide: 0.6, wider: 1.2 } as const;
