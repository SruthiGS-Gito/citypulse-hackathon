import { Platform, View, type ViewProps, type ViewStyle } from 'react-native';
import { useTheme } from '../theme';
import { Card } from './Card';

/** Web only: frosted blur behind glass panels (ignored on native). */
export const glassBlur = (px = 14): ViewStyle =>
  (Platform.OS === 'web' ? { backdropFilter: `blur(${px}px)`, WebkitBackdropFilter: `blur(${px}px)` } : {}) as ViewStyle;

/**
 * Kept for older call sites: GlassCard is now exactly the one Card (DESIGN.md): surface fill,
 * 1 px border, 16 px radius, 24 px padding, the card shadow. `strong` is ignored.
 */
export function GlassCard({ strong: _strong, ...rest }: ViewProps & { padded?: boolean; strong?: boolean }) {
  return <Card {...rest} />;
}
