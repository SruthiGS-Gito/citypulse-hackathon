import { useWindowDimensions } from 'react-native';
import { breakpoints } from './tokens/layout';

/** isLaptop: sidebar instead of bottom tabs. isWide: two-column layouts. */
export function useBreakpoint() {
  const { width } = useWindowDimensions();
  return { width, isLaptop: width >= breakpoints.md, isWide: width >= breakpoints.lg };
}
