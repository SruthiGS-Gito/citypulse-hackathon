/** Spacing, radii, touch targets and breakpoints (px). Values read off the visual reference. */

/** 8px grid: layout uses multiples of 8 (space[2], [4], [6], [8], [12], [16]); the 4px half-steps
 * (space[1], [3], [5]…) are for fine adjustment inside components only. */
export const grid = 8;

/** 4px base scale. */
export const space = {
  0: 0, 1: 4, 1.5: 6, 2: 8, 2.5: 10, 3: 12, 3.5: 14, 4: 16, 5: 20, 6: 24, 7: 28, 8: 32, 12: 48, 16: 64,
} as const;

export const radius = {
  sm: 6, // small chips ("Simulated data")
  md: 8,
  lg: 12, // buttons, inputs
  xl: 16, // inner panels, list rows, nav items
  '2xl': 20, // cards (glass)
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

/** Elevation levels: 0 flat, 1 cards, 2 menus/popovers, 3 the mini player and dialogs. */
export const elevation = {
  0: { shadowOpacity: 0, shadowRadius: 0, shadowOffset: { width: 0, height: 0 }, elevation: 0 },
  card: { shadowOpacity: 0.06, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  1: { shadowOpacity: 0.06, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  2: { shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 4 },
  3: { shadowOpacity: 0.18, shadowRadius: 24, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
} as const;

/** Media aspect ratios used by cards: every image in a row uses the same one. */
export const aspect = { wide: 16 / 9, photo: 4 / 3, square: 1 } as const;
