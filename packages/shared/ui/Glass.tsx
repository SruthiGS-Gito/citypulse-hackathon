import { Platform, View, type ViewProps, type ViewStyle } from 'react-native';
import { useTheme } from '../theme';
import { radius, space } from '../tokens/layout';

/** Web only: frosted blur behind glass panels (ignored on native). */
export const glassBlur = (px = 14): ViewStyle =>
  (Platform.OS === 'web' ? { backdropFilter: `blur(${px}px)`, WebkitBackdropFilter: `blur(${px}px)` } : {}) as ViewStyle;

/** Translucent glass panel: white at ~7%, 1 px white border at 12%, 20 px radius, soft blur on web. */
export function GlassCard({
  style,
  padded = true,
  strong = false,
  ...rest
}: ViewProps & { padded?: boolean; strong?: boolean }) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: strong ? colors.glassStrong : colors.glass,
          borderColor: colors.glassBorder,
          borderWidth: 1,
          borderRadius: radius['2xl'],
          overflow: 'hidden',
          padding: padded ? space[5] : 0,
        },
        glassBlur(),
        style,
      ]}
      {...rest}
    />
  );
}
