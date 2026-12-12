/** Spacing, radii, touch targets and breakpoints (px). Values read off the visual reference. */

/** 4px base scale. */
export const space = {
  0: 0, 1: 4, 1.5: 6, 2: 8, 2.5: 10, 3: 12, 3.5: 14, 4: 16, 5: 20, 6: 24, 7: 28, 8: 32, 12: 48, 16: 64,
} as const;

export const radius = {
  sm: 6, // small chips ("Simulated data")
  md: 8,
  lg: 12, // buttons, inputs
  xl: 16, // inner panels, list rows, nav items
  '2xl': 24, // cards
  full: 9999, // crowd badges, pills
} as const;

/** Minimum tap-target heights. */
export const touch = { min: 44, comfortable: 48, tabBar: 52 } as const;

export const breakpoints = {
  sm: 640, // minor tweaks (show labels in header buttons)
  md: 768, // >= md: sidebar replaces bottom tabs
  lg: 1024, // >= lg: two-column layouts (7/5 split)
} as const;

export const layout = {
  sidebarWidth: { md: 256, lg: 288 },
  maxContentWidth: 1280,
  screenGutter: 16,
  bottomTabClearance: 96, // padding so content isn't hidden behind the phone tab bar
} as const;

export const elevation = {
  card: { shadowOpacity: 0.06, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
} as const;
