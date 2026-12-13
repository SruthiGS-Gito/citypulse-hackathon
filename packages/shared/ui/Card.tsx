import { View, type ViewProps } from 'react-native';
import { useTheme } from '../theme';
import { elevation, radius, space } from '../tokens/layout';

/** THE card: every card-shaped surface in the app uses this (or GlassCard, which is the same). */
export function Card({ style, padded = true, ...rest }: ViewProps & { padded?: boolean }) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: radius.card,
          overflow: 'hidden',
          padding: padded ? space[6] : 0,
          shadowColor: '#000',
          ...elevation.card,
        },
        style,
      ]}
      {...rest}
    />
  );
}
